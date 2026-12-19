import { bcTrafficAudit, resetBCTrafficAudit } from "../bc/traffic-audit";
import { BCAdapter } from "../bc/adapter";
import { authenticatedMemberNumber } from "../bc/authenticated-member";
import { AddonAccess } from "../cloud/addon-access";
import { cloudMemberEnabled, KIKILINK_CLOUD_ORIGIN } from "../cloud/client";
import { LinkChatModule } from "../modules/link-chat/link-chat-module";
import { LinkReactionsModule } from "../modules/link-reactions/link-reactions-module";
import {
  AccountDataStorage,
  AccountSyncedChatRepository,
  accountChatDatabaseName,
} from "../storage/account-data-storage";
import { IndexedDbChatRepository } from "../storage/indexeddb-chat-repository";
import { MemoryChatRepository } from "../storage/memory-chat-repository";
import { ResilientChatRepository } from "../storage/resilient-chat-repository";
import type { ChatRepository } from "../storage/chat-repository";
import { EventBus } from "./event-bus";
import { KIKILINK_DEV_TEST, KIKILINK_DISTRIBUTION, KIKILINK_PLATFORM_PREVIEW } from "./distribution";
import { Logger } from "./logger";
import { ModuleRegistry } from "./module-registry";
import { SettingsStore } from "./settings";
import type { KikiLinkEvents, KikiLinkPublicApi } from "./types";

const ACCOUNT_MONITOR_MS = 1_000;

export class KikiLinkApp {
  readonly #logger = new Logger("core");
  readonly #bus = new EventBus<KikiLinkEvents>();
  readonly #adapter: BCAdapter;
  readonly #modules = new ModuleRegistry();
  readonly #linkChat = new LinkChatModule();
  readonly #linkReactions = new LinkReactionsModule();
  #settings: SettingsStore | undefined;
  #repository: ChatRepository | undefined;
  #accountStorage: AccountDataStorage | undefined;
  #adapterStart: Promise<void> | undefined;
  #accountMonitorTimer: ReturnType<typeof setInterval> | undefined;
  #access: AddonAccess | undefined;
  #openOnAdmission = false;
  #activeMemberNumber: number | undefined;
  #desiredMemberNumber: number | undefined;
  #transitionPromise: Promise<void> | undefined;
  #destroyPromise: Promise<void> | undefined;
  #startupFailure: { memberNumber: number | undefined; attempts: number; retryAt: number } | undefined;
  #versionBadge: HTMLSpanElement | undefined;
  #started = false;
  readonly #handleAccountBoundary = (event?: Event): void => {
    const memberNumber = authenticatedMemberNumber();
    const mismatch = memberNumber !== this.#activeMemberNumber ||
      memberNumber !== this.#desiredMemberNumber;
    if (mismatch) {
      const host = document.querySelector<HTMLElement>("#kikilink-root");
      if (host) host.hidden = true;
      if (host && (event?.type === "pointerdown" || event?.type === "keydown") &&
          event.composedPath().includes(host)) {
        if (event.cancelable) event.preventDefault();
        event.stopImmediatePropagation();
      }
    }
    this.#monitorAccount();
  };

  constructor(private readonly version: string) {
    this.#adapter = new BCAdapter(this.#bus, version);
    this.#modules.register(this.#linkChat);
    this.#modules.register(this.#linkReactions);
  }

  publicApi(): KikiLinkPublicApi {
    return {
      name: "KikiLink",
      getRuntimeInfo: () => ({
        distribution: KIKILINK_DISTRIBUTION,
        devTest: KIKILINK_DEV_TEST,
        ...(KIKILINK_PLATFORM_PREVIEW ? { platformPreview: true } : {}),
        active: this.#started,
      }),
      ...(typeof __KIKILINK_TRAFFIC_AUDIT__ !== "undefined" && __KIKILINK_TRAFFIC_AUDIT__ ? { networkAudit: bcTrafficAudit } : {}),
      open: () => this.#open(() => this.#linkChat.open()),
      openChat: (memberNumber, memberName) => this.#open(() => this.#linkChat.openChat(memberNumber, memberName)),
      openRoster: () => this.#open(() => this.#linkChat.openRoster()),
      openActivities: () => this.#open(() => this.#linkChat.openActivities()),
      close: () => { this.#access?.close(); this.#linkChat.close(); },
      getVersion: () => this.version,
      destroy: () => this.destroy(),
    };
  }

  async start(): Promise<void> {
    if (this.#started) return;
    this.#started = true;
    this.#mountVersionBadge();
    await waitForAuthenticatedPlayer(() => this.#started);
    if (!this.#started) return;

    window.addEventListener("focus", this.#handleAccountBoundary);
    window.addEventListener("pageshow", this.#handleAccountBoundary);
    document.addEventListener("visibilitychange", this.#handleAccountBoundary);
    document.addEventListener("pointerdown", this.#handleAccountBoundary, true);
    document.addEventListener("keydown", this.#handleAccountBoundary, true);
    // Account changes are rare and already have an immediate startup boundary. A one-second
    // monitor avoids four permanent checks per second without making an in-page switch feel slow.
    this.#accountMonitorTimer = setInterval(() => this.#monitorAccount(), ACCOUNT_MONITOR_MS);
    this.#monitorAccount();
    await this.#access?.check();
    await this.#runAccountTransitions();
  }

  async destroy(): Promise<void> {
    if (this.#destroyPromise) return this.#destroyPromise;
    if (!this.#started) return;
    this.#started = false;
    window.removeEventListener("focus", this.#handleAccountBoundary);
    window.removeEventListener("pageshow", this.#handleAccountBoundary);
    document.removeEventListener("visibilitychange", this.#handleAccountBoundary);
    document.removeEventListener("pointerdown", this.#handleAccountBoundary, true);
    document.removeEventListener("keydown", this.#handleAccountBoundary, true);
    if (this.#accountMonitorTimer !== undefined) clearInterval(this.#accountMonitorTimer);
    this.#accountMonitorTimer = undefined;
    this.#access?.destroy();
    this.#access = undefined;
    this.#desiredMemberNumber = undefined;
    const teardown = (async () => {
      await this.#transitionPromise;
      await this.#deactivateAccount();
      this.#versionBadge?.remove();
      this.#versionBadge = undefined;
      this.#bus.clear();
      this.#logger.info("Stopped");
    })();
    this.#destroyPromise = teardown;
    try { await teardown; }
    finally { this.#destroyPromise = undefined; }
  }

  #open(run: () => void): void {
    if (!this.#started) return;
    this.#monitorAccount();
    if (this.#access && !this.#access.allowed) this.#access.open();
    else if (this.#activeMemberNumber && this.#activeMemberNumber === this.#desiredMemberNumber) run();
  }

  #admittedMember(): number | undefined {
    const memberNumber = authenticatedMemberNumber();
    if (!memberNumber || !KIKILINK_CLOUD_ORIGIN || !cloudMemberEnabled(memberNumber)) return memberNumber;
    return this.#access?.member === memberNumber && this.#access.allowed ? memberNumber : undefined;
  }

  #monitorAccount(): void {
    if (!this.#started) return;
    const account = authenticatedMemberNumber();
    if (this.#access && this.#access.member !== account) {
      this.#access.destroy();
      this.#access = undefined;
      this.#openOnAdmission = false;
    }
    if (account && KIKILINK_CLOUD_ORIGIN && cloudMemberEnabled(account)) {
      this.#access ??= new AddonAccess(account, this.#adapter, () => {
        this.#openOnAdmission = this.#access?.visible === true;
        this.#monitorAccount();
      });
      this.#access.resume();
    }
    const memberNumber = this.#admittedMember();
    if (memberNumber === this.#desiredMemberNumber && memberNumber === this.#activeMemberNumber) {
      if (memberNumber === undefined) return;
      this.#linkChat.updateCloudNativeAccount();
      const host = document.querySelector<HTMLElement>("#kikilink-root");
      if (host) host.hidden = false;
      return;
    }

    const oldHost = document.querySelector<HTMLElement>("#kikilink-root");
    if (oldHost) oldHost.hidden = true;
    this.#desiredMemberNumber = memberNumber;
    void this.#runAccountTransitions();
  }

  #runAccountTransitions(): Promise<void> {
    if (this.#transitionPromise) return this.#transitionPromise;
    const startupFailure = this.#startupFailure;
    if (startupFailure && startupFailure.memberNumber === this.#desiredMemberNumber &&
        Date.now() < startupFailure.retryAt) return Promise.resolve();
    let failed = false;
    let attemptedMember = this.#desiredMemberNumber;
    const transition = (async () => {
      while (this.#started && this.#desiredMemberNumber !== this.#activeMemberNumber) {
        const target = this.#desiredMemberNumber;
        attemptedMember = target;
        await this.#deactivateAccount();
        if (!this.#started) break;
        const currentMember = this.#admittedMember();
        if (currentMember !== target) { this.#desiredMemberNumber = currentMember; continue; }
        if (target === undefined) continue;
        await this.#activateAccount(target);
      }
    })();
    this.#transitionPromise = transition.catch((error: unknown) => {
      failed = true;
      const previousFailure = this.#startupFailure;
      const attempts = previousFailure && previousFailure.memberNumber === attemptedMember
        ? previousFailure.attempts + 1 : 1;
      this.#startupFailure = { memberNumber: attemptedMember, attempts, retryAt: Date.now() + Math.min(30_000, 1_000 * 2 ** Math.min(attempts - 1, 5)) };
      this.#logger.error("Account startup failed; a delayed retry is scheduled", error);
    }).finally(() => {
      this.#transitionPromise = undefined;
      if (!failed && this.#started && this.#desiredMemberNumber !== this.#activeMemberNumber) {
        void this.#runAccountTransitions();
      }
    });
    return this.#transitionPromise;
  }

  async #activateAccount(memberNumber: number): Promise<void> {
    if (typeof __KIKILINK_TRAFFIC_AUDIT__ !== "undefined" && __KIKILINK_TRAFFIC_AUDIT__) bcTrafficAudit.start();
    const accountStorage = new AccountDataStorage(memberNumber);
    // Own partially initialized resources too, so a failed start is cleaned on retry/destroy.
    this.#accountStorage = accountStorage;
    const settings = new SettingsStore(accountStorage);
    const localRepository: ChatRepository =
      typeof indexedDB === "undefined"
        ? new MemoryChatRepository()
        : new ResilientChatRepository(
            new IndexedDbChatRepository(accountChatDatabaseName(memberNumber)),
            new MemoryChatRepository(),
          );
    this.#repository = localRepository;
    await accountStorage.attachChatRepository(localRepository);

    if (
      !this.#started ||
      this.#desiredMemberNumber !== memberNumber ||
      this.#admittedMember() !== memberNumber
    ) {
      localRepository.close();
      await accountStorage.destroy();
      this.#repository = undefined;
      this.#accountStorage = undefined;
      return;
    }

    const repository = new AccountSyncedChatRepository(localRepository, accountStorage);
    this.#settings = settings;
    this.#repository = repository;
    this.#accountStorage = accountStorage;
    await this.#modules.startAll({
      adapter: this.#adapter,
      bus: this.#bus,
      repository,
      settings,
      accountStorage,
      memberNumber,
      ...(this.#access ? { onAddonAccess: this.#access.observe } : {}),
      version: this.version,
    });

    // Login can change during module startup. Dispose stale modules before attaching the BC
    // adapter or revealing their account data, even if the account monitor has not run yet.
    const currentMember = this.#admittedMember();
    const host = document.querySelector<HTMLElement>("#kikilink-root");
    if (!this.#started || currentMember !== memberNumber || this.#desiredMemberNumber !== memberNumber) {
      if (host) host.hidden = true;
      if (this.#started) this.#desiredMemberNumber = currentMember;
      await this.#deactivateAccount();
      return;
    }

    this.#activeMemberNumber = memberNumber;
    this.#startupFailure = undefined;
    this.#adapterStart = this.#adapter.start().catch((error: unknown) => {
      this.#logger.error("Bondage Club connection failed", error);
    });
    if (host) host.hidden = false;
    if (this.#openOnAdmission) {
      this.#openOnAdmission = false;
      this.#linkChat.open();
    }
    this.#logger.info(`KikiLink ${this.version} ready`);
  }

  async #deactivateAccount(): Promise<void> {
    resetBCTrafficAudit();
    if (
      this.#activeMemberNumber === undefined &&
      !this.#settings &&
      !this.#repository &&
      !this.#accountStorage
    ) {
      return;
    }

    try {
      this.#adapter.stop();
    } catch (error) {
      this.#logger.warn("Bondage Club adapter teardown did not finish cleanly", error);
    }
    try {
      await this.#adapterStart;
    } catch (error) {
      this.#logger.warn("Bondage Club adapter startup ended during teardown", error);
    }
    this.#adapterStart = undefined;
    try {
      await this.#modules.stopAll();
    } catch (error) {
      this.#logger.warn("Module teardown did not finish cleanly", error);
    }
    try {
      await this.#accountStorage?.destroy();
    } catch (error) {
      this.#logger.warn("Account storage teardown did not finish cleanly", error);
    }
    try {
      this.#repository?.close();
    } catch (error) {
      this.#logger.warn("Chat storage teardown did not finish cleanly", error);
    }
    this.#repository = undefined;
    this.#settings = undefined;
    this.#accountStorage = undefined;
    this.#activeMemberNumber = undefined;
  }

  #mountVersionBadge(): void {
    const existing = document.getElementById("kikilink-version");
    if (existing) existing.remove();
    const badge = document.createElement("span");
    badge.id = "kikilink-version";
    badge.dataset.kikilinkVersion = this.version;
    badge.textContent = this.version;
    badge.setAttribute("aria-hidden", "true");
    Object.assign(badge.style, {
      position: "fixed",
      left: "3px",
      bottom: "2px",
      zIndex: "2147483646",
      color: "#fff",
      opacity: "0.18",
      font: "7px/1 monospace",
      letterSpacing: "0",
      pointerEvents: "none",
      userSelect: "none",
      mixBlendMode: "difference",
    });
    document.body.append(badge);
    this.#versionBadge = badge;
  }
}

async function waitForAuthenticatedPlayer(keepWaiting: () => boolean): Promise<void> {
  while (keepWaiting() && authenticatedMemberNumber() === undefined) {
    await new Promise<void>((resolve) => setTimeout(resolve, 100));
  }
}
