import type { BCAdapter } from "../bc/adapter";
import { authenticatedMemberNumber } from "../bc/authenticated-member";
import { accountClient } from "./account-client";
import { AddonNotice, type AccessRecord, type AddonBan } from "./addon-ban-notice";
import { CloudError, type CloudClient } from "./client";

const MINUTE = 60_000;

/** This controller outlives the account's normal modules while access is denied. */
export class AddonAccess {
  readonly #view: AddonNotice;
  readonly #client: CloudClient;
  #noticeClient: CloudClient | undefined;
  #state: "waiting" | "allowed" | "restricted" = "waiting";
  #timer: ReturnType<typeof setTimeout> | undefined;
  #pending: Promise<void> | undefined;
  #epoch = 0;
  #closed = false;
  #lastSuccess = 0;
  #nextCheck = 0;
  #hasNotice = false;

  constructor(readonly member: number, private readonly adapter: BCAdapter, readonly changed: () => void) {
    this.#view = new AddonNotice(member, () => this.open(), () => void this.check(true),
      (revision, message) => this.#submitAppeal(revision, message));
    this.#client = accountClient(member, adapter);
  }

  get allowed(): boolean { return this.#state === "allowed"; }
  get visible(): boolean { return this.#view.visible; }
  #current(epoch: number): boolean {
    return !this.#closed && epoch === this.#epoch && authenticatedMemberNumber() === this.member;
  }

  open(): void {
    if (this.#closed || this.allowed || authenticatedMemberNumber() !== this.member) return;
    this.#view.open();
    if (!this.#hasNotice) this.#view.status("checking");
    void this.check();
  }
  close(): void { this.#view.close(); }

  async #submitAppeal(revision: string, message: string): Promise<AddonBan> {
    const epoch = this.#epoch;
    const client = this.#noticeClient;
    if (!this.#current(epoch) || !client || this.#state !== "restricted" || !this.#hasNotice) {
      throw new CloudError("account_changed");
    }
    try {
      const record = await client.request<AccessRecord>("PUT", "/v1/addon/appeal", { revision, message });
      if (!this.#current(epoch) || client !== this.#noticeClient || record.memberNumber !== this.member ||
          record.revision !== revision || record.ban?.appeal?.message !== message) {
        throw new CloudError("invalid_appeal_receipt");
      }
      return record.ban;
    } catch (error) {
      if (this.#current(epoch) && error instanceof CloudError && error.status === 409) void this.check();
      throw error;
    }
  }

  /** Reuse authenticated requests and heartbeats instead of polling an active session. */
  readonly observe = (allowed: boolean): void => {
    if (this.#closed || !this.allowed || authenticatedMemberNumber() !== this.member) return;
    if (allowed) {
      if (Date.now() - this.#lastSuccess >= 5000) {
        this.#lastSuccess = Date.now();
        this.#scheduleFallback();
      }
      return;
    }
    // A verified ban overrides any admission lookup already in flight.
    this.#epoch++;
    this.#pending = undefined;
    this.#schedule(MINUTE);
    this.#stop("restricted");
    if (this.visible) void this.check();
  };

  #stop(state: "restricted" | "waiting"): void {
    const panel = document.querySelector("#kikilink-root")?.shadowRoot?.querySelector<HTMLElement>(".kl-panel");
    this.#state = state;
    this.#view.mount();
    if (panel && !panel.hidden) {
      this.#view.open();
      this.#view.status("checking");
    }
    this.changed();
  }

  #scheduleFallback(): void {
    // Even the shortest temporary ban should be observed when sync is paused.
    this.#schedule(45_000 + Math.random() * 10_000);
  }
  #schedule(delay: number): void {
    clearTimeout(this.#timer);
    this.#nextCheck = Date.now() + delay;
    this.#timer = setTimeout(() => void this.check(), delay);
  }
  resume(): void {
    if (!this.#closed && Date.now() >= this.#nextCheck) void this.check();
  }
  check(explicit = false): Promise<void> {
    if (this.#closed) return Promise.resolve();
    if (this.#pending) return this.#pending;
    clearTimeout(this.#timer);
    const epoch = this.#epoch;
    const task = this.#check(epoch, explicit).finally(() => {
      if (this.#pending === task) this.#pending = undefined;
    });
    this.#pending = task;
    return task;
  }

  async #check(epoch: number, explicit: boolean): Promise<void> {
    try {
      const result = await this.#client.request<{ memberNumber: number; allowed: boolean }>(
        "POST", "/v1/addon/access", { memberNumber: this.member }, false);
      if (!this.#current(epoch)) return;
      if (result.memberNumber !== this.member || typeof result.allowed !== "boolean") throw new Error("invalid_admission");
      this.#lastSuccess = Date.now();
      if (result.allowed) {
        const activate = !this.allowed;
        this.#state = "allowed";
        this.#noticeClient?.destroy();
        this.#noticeClient = undefined;
        this.#hasNotice = false;
        this.#scheduleFallback();
        if (activate) this.changed();
        this.#view.reset();
        return;
      }

      this.#schedule(MINUTE);
      if (this.allowed) this.#stop("restricted");
      else {
        this.#state = "restricted";
        this.#view.mount();
      }
      if (!this.#view.visible) return;
      // Only the verified member can retrieve the private reason and duration.
      const client = this.#noticeClient ??= accountClient(this.member, this.adapter);
      await client.connect(!explicit);
      if (!this.#current(epoch)) return;
      if (!client.connected) { this.#hasNotice = false; this.#view.status("verify"); return; }
      const record = await client.request<AccessRecord>("GET", "/v1/addon/notice");
      if (!this.#current(epoch)) return;
      if (record.memberNumber !== this.member) throw new Error("account_changed");
      if (!record.ban) {
        this.#hasNotice = false;
        this.#view.status("checking");
        this.#schedule(1000);
        return;
      }
      this.#view.showBan(record.ban, record.revision);
      this.#hasNotice = true;
      if (record.ban.expiresAt !== null) {
        const remaining = record.ban.expiresAt - record.serverNow;
        this.#schedule(Math.min(MINUTE, Math.max(1000, remaining)));
      }
    } catch {
      if (!this.#current(epoch)) return;
      // A transient failure never clears a ban or grants a new account access.
      if (this.allowed && Date.now() - this.#lastSuccess >= 2 * MINUTE) {
        this.#stop("waiting");
      }
      if (!this.allowed) {
        this.#view.mount();
        if (!this.#hasNotice) this.#view.status(this.#state === "restricted" ? "verify" : "unavailable");
      }
      this.#schedule(Math.max(30_000, this.#client.retryDelay, this.#noticeClient?.retryDelay ?? 0));
    }
  }

  destroy(): void {
    this.#closed = true;
    clearTimeout(this.#timer);
    this.#client.destroy();
    this.#noticeClient?.destroy();
    this.#view.reset();
  }
}
