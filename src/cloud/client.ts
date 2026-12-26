import {preflightAccountControl, accountControlBody, accountControlReceipt, accountControlError, type AccountControlReview} from './account-control-generation';
export type MediaReportScope = number | { communityId: string; id: number };
export const mediaReportKey = (report?: MediaReportScope): string => typeof report === "object" ? `community:${report.communityId}:${report.id}` : String(report ?? "profile");
import type { CloudProfile } from "./types";
import {
  createDeviceKey,
  IndexedDbCloudDeviceStore,
  signDeviceChallenge,
  type CloudDeviceStore,
  type DeviceCredential,
  type DeviceKey,
} from "./device-key";

export const KIKILINK_CLOUD_ORIGIN =
  typeof __KIKILINK_CLOUD_ORIGIN__ === "string"
    ? __KIKILINK_CLOUD_ORIGIN__
    : "";
const cloudTestMember =
  typeof __KIKILINK_CLOUD_TEST_MEMBER__ === "number"
    ? __KIKILINK_CLOUD_TEST_MEMBER__
    : 0;
const cloudTestMembers =
  typeof __KIKILINK_CLOUD_TEST_MEMBERS__ !== "undefined"
    ? __KIKILINK_CLOUD_TEST_MEMBERS__
    : [];
export const cloudMemberEnabled = (memberNumber: number): boolean =>
  cloudTestMembers.length > 0
    ? cloudTestMembers.includes(memberNumber)
    : cloudTestMember === 0 || memberNumber === cloudTestMember;
export class CloudError extends Error {
  constructor(
    readonly code: string,
    readonly status = 0,
    readonly retryAfterMs = 0,
  ) {
    super(code);
  }
}
/** Network failures are reported as 503 by the authenticated transport. */
export function isTemporaryCloudReadError(error: unknown): boolean {
  return error instanceof CloudError && (error.status === 408 || error.status === 429 || error.status >= 500 && error.status <= 599);
}

function retryAfterMs(header: string | null, now: number): number {
  if (!header) return 0;
  const delay = /^\d+$/u.test(header) ? Number(header) * 1000 : Date.parse(header) - now;
  return Number.isFinite(delay) ? Math.min(86_400_000, Math.max(0, delay)) : 0;
}

// Spread reconnects across clients after an outage, including at the five-minute cap.
function reconnectDelay(attempt: number): number {
  const delay = Math.min(270_000, 30_000 * 2 ** Math.min(attempt, 4));
  return delay + Math.floor(Math.random() * delay / 10);
}

interface PendingIdentity {
  challengeId: string;
  exchange: string;
  expiresAt: number;
  verifierMember: number;
  wire: string;
  deliveryPending: boolean;
  proofsSent: number;
}
interface CloudSession {
  token: string;
  memberNumber: number;
  expiresAt: number;
  device?: DeviceCredential;
}
interface CloudResponse {
  response: Response;
  validate(): void;
}
interface CloudOptions {
  origin: string;
  memberNumber: number;
  getMemberNumber(): number | undefined;
  isBlocked(member: number): boolean;
  sendProof(target: number, payload: string): void;
  onAddonAccess?(allowed: boolean): void;
  fetchImpl?: typeof fetch;
  xhrFactory?: () => XMLHttpRequest;
  now?: () => number;
  deviceStore?: CloudDeviceStore;
  pageOrigin?: string;
  verificationDelays?: readonly number[];
  proofPreparationDelays?: readonly number[];
}
type RequestClass = "normal" | "display" | "incoming" | "send";
const conversationSendPath = /^\/v1\/(?:direct\/\d+|conversations\/[\w-]+|communities\/[\w-]+\/channels\/[\w-]+)\/messages$/u;
const feedCreatePath = /^\/v1\/feed(?:\/\d+\/comments)?$/u;
interface WaitingRequest {
  grant: () => void;
  remainingOvertakes: number;
}
function requestClass(method: string, path: string): RequestClass {
  const route = path.split("?", 1)[0]!;
  if (method === "GET") {
    if (route === "/v1/direct/inbox" || route === "/v1/direct/receipts") return "incoming";
    if (/^\/v1\/(?:profiles\/\d+|media\/[\w-]+)$/u.test(route)) return "display";
  }
  if (method === "POST" && (conversationSendPath.test(route) || feedCreatePath.test(route))) return "send";
  return "normal";
}
type CloudConnectionState =
  "idle" | "connecting" | "verifying" | "connected" | "unavailable";

export interface ChatFeatures {
  directMessageMedia: boolean;
  groupMessageMedia: boolean;
  messageReactions: boolean;
  chatReactionChoices: boolean;
}

/** Optional account-pinned service. Construction is passive; authenticated login starts it. */
export class CloudClient {
  readonly memberNumber: number;
  readonly #origin: string;
  readonly #fetch: typeof fetch;
  readonly #now: () => number;
  #session: CloudSession | undefined;
  #chatFeatures: ChatFeatures | undefined;
  #metadataRequest = 0;
  #lastChatMetadata = 0;
  #addonUsers: number | undefined;
  #addonUsersRefreshAt = 0;
  #addonUsersRead: Promise<void> | undefined;
  #sessionVersion=0;
  #pending: PendingIdentity | undefined;
  #closed = false;
  #nativeAccountUnavailable = false;
  #lifetime = new AbortController();
  #stream: AbortController | undefined;
  #eventLeases = 0;
  #failures = 0;
  #retryAt = 0;
  #cache = new Map<number, { value: CloudProfile; at: number; refreshAfter: number }>();
  #inflight = new Map<number, Promise<CloudProfile>>();
  #mediaInflight = new Map<string, Promise<Blob>>();
  #mediaCache = new Map<string, { blob: Blob; at: number }>();
  #mediaBytes = 0;
  #mediaVersion = 0;
  #blocked = new Set<number>();
  #profileVersion = 0;
  #listeners = new Set<(kind: string, cause?: string) => void>();
  #activeRequests = 0;
  #requestWaiters: WaitingRequest[] = [];
  #epoch = 0;
  #deviceKey: DeviceKey | undefined;
  readonly #deviceStore: CloudDeviceStore | undefined;
  #connectTask: Promise<void> | undefined;
  #refreshTimer: ReturnType<typeof setTimeout> | undefined;
  #refreshFailures = 0;
  #sessionRejections = 0;
  #sessionRetryAt = 0;
  #authRetryAfter = 0;
  #rejectedSessionPath: string | undefined;
  #autoStopped = false;
  #connectionState: CloudConnectionState = "idle";
  #connectionError = "";
  #storageTask: Promise<unknown> = Promise.resolve();
  #uploads = new Set<AbortController>();

  constructor(private readonly options: CloudOptions) {
    // Refuse before opening IndexedDB or creating any account-specific state.
    if (!cloudMemberEnabled(options.memberNumber))
      throw new CloudError("development_allowlist");
    const url = new URL(options.origin);
    const base = `${url.origin}${url.pathname === "/" ? "" : url.pathname.replace(/\/$/u, "")}`;
    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password || url.search || url.hash ||
      !/^\/(?:[A-Za-z0-9._~-]+\/?)*$/u.test(url.pathname) || base !== options.origin
    )
      throw new CloudError("invalid_cloud_origin");
    this.memberNumber = options.memberNumber;
    this.#origin = base;
    this.#fetch = options.fetchImpl ?? fetch.bind(globalThis);
    this.#now = options.now ?? Date.now;
    this.#deviceStore =
      options.deviceStore ??
      (typeof indexedDB !== "undefined"
        ? new IndexedDbCloudDeviceStore(base, this.memberNumber)
        : undefined);
  }
  #check(): void {
    if (this.#closed) throw new CloudError("account_changed");
    let current: number | undefined;
    try {
      current = this.options.getMemberNumber();
    } catch { /* The host may be between authenticated states. */ }
    if (current === undefined || !Number.isSafeInteger(current) || current <= 0) {
      if (!this.#nativeAccountUnavailable) this.#suspendNativeAccount();
      throw new CloudError("account_unavailable");
    }
    if (current !== this.memberNumber) {
      this.destroy();
      throw new CloudError("account_changed");
    }
    if (this.#nativeAccountUnavailable) {
      this.#nativeAccountUnavailable = false;
      const epoch = this.#epoch;
      queueMicrotask(() => this.#resumeNativeAccount(epoch));
    }
  }
  #resumeNativeAccount(epoch: number): void {
    if (epoch !== this.#epoch || this.#closed || this.#autoStopped || this.#nativeAccountUnavailable) return;
    if (this.#session && this.#session.expiresAt > this.#now()) return;
    if (this.retryDelay > 0) this.#scheduleReconnect(epoch, this.retryDelay);
    else void this.connect(true).catch(() => {});
  }
  #suspendNativeAccount(): void {
    this.#nativeAccountUnavailable = true;
    this.#invalidateAccountWork();
    this.#session = undefined;
    this.#pending = undefined;
    this.#profileVersion++;
    this.#inflight.clear();
    this.#cache.clear();
    this.stopEvents(true);
    clearTimeout(this.#refreshTimer);
    this.#setConnection("unavailable", "account_unavailable");
    this.#clearMedia();
    this.#notify("session");
  }
  #invalidateAccountWork(): number {
    const epoch = ++this.#epoch;
    this.#lifetime.abort();
    this.#lifetime = new AbortController();
    this.#connectTask = undefined;
    return epoch;
  }
  /** Called by the host's existing authenticated-account monitor. */
  updateNativeAccountState(): void {
    if (!this.#nativeAccountUnavailable) return;
    try { this.#check(); } catch { /* The account boundary is already enforced. */ }
  }
  get connected(): boolean {
    try {
      this.#check();
      return !!this.#session && this.#session.expiresAt > this.#now();
    } catch {
      return false;
    }
  }
  /** Public base URL only; authentication credentials stay inside this client. */
  get origin(): string { return this.#origin; }
  get chatFeatures(): Readonly<ChatFeatures> | undefined { return this.#chatFeatures; }

  // The event stream can reconnect to an updated server without a new login.
  // Reuse authenticated account reads, including those already made for recovery.
  #rememberChatFeatures(value: unknown, request: number): void {
    if (request <= this.#lastChatMetadata || !value || typeof value !== "object") return;
    const { directMessageMedia, groupMessageMedia, messageReactions, chatReactionChoices } = value as Partial<ChatFeatures>;
    if (typeof directMessageMedia !== "boolean" || typeof groupMessageMedia !== "boolean" ||
        typeof messageReactions !== "boolean") return;
    this.#lastChatMetadata = request;
    const previous = this.#chatFeatures;
    const choices = chatReactionChoices === true;
    if (previous && previous.directMessageMedia === directMessageMedia && previous.groupMessageMedia === groupMessageMedia &&
        previous.messageReactions === messageReactions && previous.chatReactionChoices === choices) return;
    this.#chatFeatures = { directMessageMedia, groupMessageMedia, messageReactions, chatReactionChoices: choices };
    if (previous) {
      const reactionsChanged = previous.messageReactions !== messageReactions || previous.chatReactionChoices !== choices;
      this.#notify("chat-features", reactionsChanged ? "reactions" : "media");
    }
  }

  get addonUsers(): number | undefined { return this.#addonUsers; }
  #rememberAddonUsers(count: unknown): void {
    if (typeof count !== "number" || !Number.isSafeInteger(count) || count < 0) return;
    this.#addonUsersRefreshAt = this.#now() + 300_000;
    if (count === this.#addonUsers) return;
    this.#addonUsers = count;
    this.#notify("addon-users");
  }
  /** Requested by the visible shell. Reading the aggregate never starts enrollment. */
  async refreshAddonUsers(): Promise<void> {
    if (this.#addonUsersRead) return this.#addonUsersRead;
    if (this.#closed || this.#now() < this.#addonUsersRefreshAt) return;
    this.#addonUsersRefreshAt = this.#now() + 60_000;
    this.#addonUsersRead = this.request<{ addonUsers?: number }>("GET", "/v1/stats/users", undefined, false)
      .then(value => this.#rememberAddonUsers(value?.addonUsers))
      .catch(async (error: unknown) => {
        if (!(error instanceof CloudError)) return;
        if ((error.status === 401 || error.status === 404) && this.connected) {
          // 2.0.9 servers already return the same aggregate in session metadata.
          await this.request("GET", "/v1/me").catch(() => {});
        } else if (error.retryAfterMs) {
          this.#addonUsersRefreshAt = Math.max(this.#addonUsersRefreshAt, this.#now() + error.retryAfterMs);
        }
      }).finally(() => { this.#addonUsersRead = undefined; });
    return this.#addonUsersRead;
  }
  get verifying(): boolean {
    return !!this.#pending && this.#pending.expiresAt > this.#now();
  }
  get connectionState(): string {
    return this.#connectionState;
  }
  get connectionError(): string {
    return this.#connectionError;
  }
  /** Remaining circuit-breaker delay; UI retries must not exhaust themselves during it. */
  get retryDelay(): number {
    return Math.max(0, Math.max(this.#retryAt, this.#sessionRetryAt, this.#authRetryAfter) - this.#now());
  }
  get reconnectAt(): number | undefined {
    if (this.#closed || this.#autoStopped || this.#nativeAccountUnavailable || this.#connectionState !== "unavailable") return;
    if (this.#sessionRetryAt > this.#now()) return this.#sessionRetryAt;
  }
  #setConnection(state: CloudConnectionState, error = ""): void {
    this.#connectionState = state;
    this.#connectionError = error;
    this.#notify("connection");
  }
  #checkEpoch(epoch: number): void {
    this.#check();
    if (epoch !== this.#epoch) throw new CloudError("session_changed");
  }
  #store(action: () => Promise<void>): Promise<unknown> {
    this.#storageTask = this.#storageTask
      .catch(() => {})
      .then(action)
      .catch(() => {});
    return this.#storageTask;
  }
  /** Called after BC's authenticated account lifecycle, including MainHall/ChatSearch. */
  connect(automatic = false, refresh = false): Promise<void> {
    if (automatic && this.#autoStopped) return Promise.resolve();
    if (this.connected && !refresh) return Promise.resolve();
    if (this.#connectTask) return this.#connectTask;
    const earliest = Math.max(this.#authRetryAfter, automatic ? this.#sessionRetryAt : 0);
    if (this.#now() < earliest)
      return Promise.reject(new CloudError("cloud_temporarily_unavailable", 503, earliest - this.#now()));
    if (!automatic) this.#autoStopped = false;
    clearTimeout(this.#refreshTimer);
    this.#sessionRetryAt = 0;
    const epoch = this.#epoch;
    const task = this.#connect(epoch, automatic)
      .catch((error: unknown) => {
        if (!this.#closed && epoch === this.#epoch) {
          this.#recoverConnection(error, epoch);
          this.#setConnection(
            "unavailable",
            error instanceof CloudError
              ? error.code
              : "cloud_temporarily_unavailable",
          );
        }
        throw error;
      })
      .finally(() => {
        if (this.#connectTask === task) this.#connectTask = undefined;
      });
    this.#connectTask = task;
    return task;
  }
  #recoverConnection(error: unknown, epoch: number): void {
    const expired = error instanceof CloudError && (error.code === "verification_expired" ||
      error.status === 401 && error.code === "challenge_invalid" && !!this.#pending);
    const waiting = error instanceof CloudError && error.status === 409 && error.code === "verification_pending";
    if (!expired && !waiting && !isTemporaryCloudReadError(error)) {
      this.#pending = undefined;
      return;
    }
    if (expired || !this.verifying) this.#pending = undefined;
    if (error instanceof CloudError && error.retryAfterMs > 0) this.#authRetryAfter = this.#now() + error.retryAfterMs;
    const attempt = this.#refreshFailures++;
    // A quick first renewal can save an active session before the old token expires.
    const delay = this.#hasUsableDevice() && attempt === 0 ? 5000 : reconnectDelay(attempt);
    this.#scheduleReconnect(epoch, delay, true);
  }
  #scheduleReconnect(epoch: number, delay: number, renew = false): void {
    const current = () => !this.#closed && !this.#autoStopped && !this.#nativeAccountUnavailable && epoch === this.#epoch;
    if (!current()) return;
    const wait = Math.max(this.retryDelay, delay);
    this.#sessionRetryAt = this.#now() + wait;
    clearTimeout(this.#refreshTimer);
    this.#refreshTimer = setTimeout(() => {
      this.#refreshTimer = undefined;
      // A 401 can invalidate an older renewal while it is still unwinding.
      void (this.#connectTask ?? Promise.resolve()).catch(() => {}).then(() => {
        if (!current() || (!renew && this.connected)) return;
        if (this.retryDelay > 0) return this.#scheduleReconnect(epoch, this.retryDelay, renew);
        return this.connect(true, renew);
      }).catch(() => {});
    }, wait);
  }
  #hasUsableDevice(): boolean {
    const device = this.#deviceKey?.device;
    return !!device && device.expiresAt > this.#now();
  }
  #ensureSession(): Promise<void> | undefined {
    if (!this.connected && !this.#autoStopped && this.#hasUsableDevice()) return this.connect(true);
  }
  async #connect(epoch: number, automatic: boolean): Promise<void> {
    this.#checkEpoch(epoch);
    if (!this.connected) this.#setConnection("connecting");
    if (this.#deviceStore) {
      const saved = await (
        this.#deviceStore.prepare
          ? this.#deviceStore.prepare(!automatic)
          : this.#deviceStore.load()
      ).catch(() => undefined);
      this.#checkEpoch(epoch);
      if (saved === "paused" && automatic) {
        this.#autoStopped = true;
        this.#invalidateAccountWork();
        this.#pending = undefined;
        this.#session = undefined;
        this.#deviceKey = undefined;
        this.#profileVersion++;
        this.#cache.clear();
        this.#inflight.clear();
        this.#blocked.clear();
        this.#clearMedia();
        clearTimeout(this.#refreshTimer);
        this.stopEvents(true);
        this.#notify("session");
        this.#setConnection("idle");
        return;
      }
      if (saved && saved !== "paused") {
        if (this.#deviceKey?.publicKey.x !== saved.publicKey.x || this.#deviceKey.publicKey.y !== saved.publicKey.y)
          this.#pending = undefined;
        this.#deviceKey = saved;
      }
    }
    if (this.#hasUsableDevice()) {
      try {
        await this.#resumeDevice(epoch);
        return;
      } catch (error) {
        this.#checkEpoch(epoch);
        if (!(error instanceof CloudError) || error.status !== 401) throw error;
        if (automatic) {
          if (error.code !== "device_unavailable") throw error;
          // A remote sign-out must not silently turn into a new BC enrollment.
          // Explicit Connect may authorize this device again with a fresh proof.
          this.#autoStopped = true;
          this.#pending = undefined; this.#deviceKey = undefined;
          this.#rejectSession(this.#session, "/v1/auth/device-challenges");
          const revokedEpoch = this.#epoch;
          for (const controller of this.#uploads) controller.abort();
          this.#blocked.clear();
          if (this.#deviceStore) await this.#store(() => this.#deviceStore!.pause());
          this.#checkEpoch(revokedEpoch); this.#setConnection("unavailable", "device_access_revoked");
          throw new CloudError("device_access_revoked", 401);
        }
        this.#deviceKey = undefined; // Explicit reconnection enrolls a fresh key.
      }
    }
    if (!this.#deviceKey && typeof crypto?.subtle !== "undefined") {
      const key = await createDeviceKey();
      this.#checkEpoch(epoch);
      this.#deviceKey = key;
    }
    this.#setConnection("verifying");
    const pending = this.#pending;
    if (pending && pending.expiresAt > this.#now()) {
      // A late verifier or lost exchange response only needs a Cloud request.
      if (pending.proofsSent) return this.finishIdentity();
      await this.#prepareProof(pending, epoch, [0]);
    } else {
      await this.beginIdentity();
    }
    let pendingReplies = 0;
    for (const delay of this.options.verificationDelays ?? [
      0, 250, 750, 1500, 3000, 5000,
    ]) {
      if (delay) await this.#wait(delay);
      this.#checkEpoch(epoch);
      try {
        await this.finishIdentity();
        return;
      } catch (error) {
        if (
          !(error instanceof CloudError) ||
          error.code !== "verification_pending"
        )
          throw error;
        // One bounded retry for a first public enrollment whose native Beep
        // raced delivery preparation. Device resumes never send BC proofs.
        const retry = this.#pending;
        if (++pendingReplies >= 4 && retry?.deliveryPending && retry.proofsSent === 1) {
          this.#checkEpoch(epoch);
          this.#sendProof(retry);
        }
      }
    }
    throw new CloudError("verification_unavailable", 503);
  }
  async #wait(delay: number): Promise<void> {
    const signal = this.#lifetime.signal;
    if (signal.aborted) throw new CloudError("session_changed");
    await new Promise<void>((resolve, reject) => {
      const stop = () => {
        clearTimeout(timer);
        reject(new CloudError("session_changed"));
      };
      const timer = setTimeout(() => {
        signal.removeEventListener("abort", stop);
        resolve();
      }, delay);
      signal.addEventListener("abort", stop, { once: true });
    });
  }
  async #resumeDevice(epoch: number): Promise<void> {
    const key = this.#deviceKey!,
      device = key.device!;
    const challenge = await this.request<{
      challengeId: string;
      nonce: string;
      expiresAt: number;
    }>(
      "POST",
      "/v1/auth/device-challenges",
      { deviceId: device.id, memberNumber: this.memberNumber },
      false,
    );
    this.#checkEpoch(epoch);
    if (
      !/^[a-f0-9-]{36}$/i.test(challenge.challengeId) ||
      !/^[A-Za-z0-9_-]{43}$/.test(challenge.nonce) ||
      !Number.isSafeInteger(challenge.expiresAt) ||
      challenge.expiresAt > this.#now() + 65000
    )
      throw new CloudError("invalid_device_challenge");
    if (challenge.expiresAt <= this.#now()) throw new CloudError("device_challenge_expired", 503);
    const signature = await signDeviceChallenge(
      key,
      challenge.challengeId,
      challenge.nonce,
      device.id,
      this.memberNumber,
      this.options.pageOrigin ?? location.origin,
    );
    this.#checkEpoch(epoch);
    if (challenge.expiresAt <= this.#now()) throw new CloudError("device_challenge_expired", 503);
    const session = await this.request<CloudSession>(
      "POST",
      "/v1/auth/device-exchange",
      {
        challengeId: challenge.challengeId,
        nonce: challenge.nonce,
        deviceId: device.id,
        memberNumber: this.memberNumber,
        signature,
      },
      false,
    ).catch((error: unknown) => {
      if (error instanceof CloudError && error.status === 401 && error.code === "device_challenge_invalid")
        throw new CloudError("device_challenge_expired", 503, error.retryAfterMs);
      throw error;
    });
    await this.#acceptSession(session, epoch);
  }
  async #acceptSession(session: CloudSession, epoch: number): Promise<void> {
    this.#checkEpoch(epoch);
    if (
      session.memberNumber !== this.memberNumber ||
      !/^[A-Za-z0-9_-]{43}$/.test(session.token) ||
      !Number.isSafeInteger(session.expiresAt) ||
      session.expiresAt <= this.#now() ||
      session.expiresAt > this.#now() + 3605000 ||
      (session.device &&
        (!/^[a-f0-9-]{36}$/i.test(session.device.id) ||
          !Number.isSafeInteger(session.device.expiresAt) ||
          session.device.expiresAt <= this.#now() ||
          session.device.expiresAt > this.#now() + 30 * 86400000 + 5000))
    )
      throw new CloudError("identity_mismatch");
    this.#pending = undefined;
    if (session.device && this.#deviceKey) {
      this.#deviceKey.device = session.device;
      const key = this.#deviceKey;
      if (this.#deviceStore)
        await this.#store(async () => {
          this.#checkEpoch(epoch);
          await this.#deviceStore!.save(key);
        });
      this.#checkEpoch(epoch);
    }
    this.#refreshFailures = 0;
    this.#sessionRetryAt = 0;
    this.#authRetryAfter = 0;
    const previous = this.#session;
    const routineRenewal = previous && previous.expiresAt > this.#now() &&
      session.device && previous.device?.id === session.device.id;
    const resumeEvents = !routineRenewal && (this.#stream !== undefined || this.#eventLeases > 0);
    if (previous && previous.device?.id !== session.device?.id) this.#invalidateAccountWork();
    if (!routineRenewal) this.stopEvents(true);
    this.#session = session;
    this.#sessionVersion++;
    if (this.#connectionState !== "connected") this.#setConnection("connected");
    if (!routineRenewal) this.#notify("session");
    if (resumeEvents) this.startEvents();
    clearTimeout(this.#refreshTimer);
    const remaining = session.expiresAt - this.#now();
    // A session without a remembered device has no proactive renewal. Start
    // recovery at expiry even when the addon window is closed.
    const renewIn = session.device && remaining > 60_000 ? remaining - 30_000 : remaining + 100;
    this.#refreshTimer = setTimeout(() => {
      this.#refreshTimer = undefined;
      if (this.#session === session) void this.connect(true, true).catch(() => {});
    }, Math.max(session.device ? 1000 : 30_000, renewIn));
  }
  #authenticated(path: string): void {
    this.options.onAddonAccess?.(true);
    if (this.#rejectedSessionPath !== path.split("?")[0]) return;
    this.#sessionRejections = 0;
    this.#rejectedSessionPath = undefined;
  }
  #rejectSession(session: CloudSession | undefined, path: string, retryAfter = 0): void {
    if (this.#session !== session) return;
    if (retryAfter > 0) this.#authRetryAfter = Math.max(this.#authRetryAfter, this.#now() + retryAfter);
    const attempt = this.#sessionRejections++;
    const delay = this.#hasUsableDevice()
      ? attempt === 0 ? 0 : Math.min(300_000, 5000 * 2 ** Math.min(attempt - 1, 6))
      : reconnectDelay(attempt);
    this.#rejectedSessionPath = path.split("?")[0];
    const epoch = ++this.#epoch;
    this.#session = undefined;
    this.#profileVersion++;
    this.#inflight.clear();
    this.#cache.clear();
    this.#clearMedia();
    this.stopEvents(true);
    clearTimeout(this.#refreshTimer);
    this.#scheduleReconnect(epoch, delay);
    this.#notify("session");
    this.#setConnection("unavailable", "authentication_required");
  }
  subscribe(listener: (kind: string, cause?: string) => void): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }
  #notify(kind: string, cause?: string): void {
    if (kind === "session") {
      this.#chatFeatures = undefined;
      this.#lastChatMetadata = this.#metadataRequest;
    }
    for (const listener of this.#listeners) {
      try {
        if (cause === undefined) listener(kind); else listener(kind, cause);
      } catch {
        /* UI listeners do not affect transport. */
      }
    }
  }
  async beginIdentity(): Promise<void> {
    const epoch = this.#epoch;
    this.#check();
    const challenge = await this.request<
      Pick<PendingIdentity, "challengeId" | "exchange" | "expiresAt" | "verifierMember"> & { proof: string; delivery?: "pending" }
    >(
      "POST",
      "/v1/auth/challenges",
      {
        memberNumber: this.memberNumber,
        ...(this.#deviceKey ? { publicKey: this.#deviceKey.publicKey } : {}),
      },
      false,
    );
    this.#checkEpoch(epoch);
    if (
      !/^[a-f0-9-]{36}$/i.test(challenge.challengeId) ||
      !/^[A-Za-z0-9_-]{43}$/.test(challenge.proof) ||
      !/^[A-Za-z0-9_-]{43}$/.test(challenge.exchange) ||
      !Number.isSafeInteger(challenge.expiresAt) ||
      challenge.expiresAt <= this.#now() ||
      challenge.expiresAt > this.#now() + 185000 ||
      !Number.isSafeInteger(challenge.verifierMember) ||
      challenge.verifierMember <= 0 ||
      challenge.verifierMember === this.memberNumber ||
      (challenge.delivery !== undefined && challenge.delivery !== "pending") ||
      this.options.isBlocked(challenge.verifierMember)
    )
      throw new CloudError("verifier_unavailable");
    const pending: PendingIdentity = {
      challengeId: challenge.challengeId,
      exchange: challenge.exchange,
      expiresAt: challenge.expiresAt,
      verifierMember: challenge.verifierMember,
      deliveryPending: challenge.delivery === "pending",
      wire: JSON.stringify({ t: "cloud-verify", v: 1, challengeId: challenge.challengeId, proof: challenge.proof }),
      proofsSent: 0,
    };
    this.#pending = pending;
    await this.#prepareProof(pending, epoch, this.options.proofPreparationDelays ?? [0, 500, 750, 1000, 1500, 2500, 4000]);
  }
  async #prepareProof(pending: PendingIdentity, epoch: number, delays: readonly number[]): Promise<void> {
    if (pending.deliveryPending) {
      let ready = false;
      for (const delay of delays) {
        if (delay) await this.#wait(delay);
        this.#checkEpoch(epoch);
        if (this.#pending !== pending || pending.expiresAt <= this.#now()) throw new CloudError("verification_expired");
        const result = await this.request<{ ready: boolean }>("POST", "/v1/auth/proof-ready",
          { challengeId: pending.challengeId, exchange: pending.exchange }, false);
        if (!result || typeof result.ready !== "boolean") throw new CloudError("verifier_unavailable");
        if (result.ready) { ready = true; break; }
      }
      if (!ready) throw new CloudError("verifier_unavailable", 503);
    }
    this.#checkEpoch(epoch);
    this.#sendProof(pending);
  }
  #sendProof(pending: PendingIdentity): void {
    if (this.#pending !== pending || pending.expiresAt <= this.#now()) throw new CloudError("verification_expired");
    if (this.options.isBlocked(pending.verifierMember)) throw new CloudError("verifier_unavailable");
    try {
      this.options.sendProof(pending.verifierMember, pending.wire);
      pending.proofsSent++;
    } catch {
      throw new CloudError("verification_delivery_unavailable", 503);
    }
  }
  async finishIdentity(): Promise<void> {
    const epoch = this.#epoch;
    this.#check();
    if (!this.#pending || this.#pending.expiresAt <= this.#now())
      throw new CloudError("verification_expired");
    const session = await this.request<CloudSession>(
      "POST",
      "/v1/auth/exchange",
      {
        challengeId: this.#pending.challengeId,
        exchange: this.#pending.exchange,
      },
      false,
    );
    await this.#acceptSession(session, epoch);
  }
  async request<T>(
    method: string,
    path: string,
    body?: unknown,
    authenticated = true,
    signal?: AbortSignal,
  ): Promise<T> {
    const metadata = authenticated && method === "GET" && path === "/v1/me" ? ++this.#metadataRequest : 0;
    const { response, validate } = await this.#response(method, path, body, authenticated, signal);
    validate();
    let value: T;
    if (response.status !== 204) {
      const bytes = await this.#boundedBody(response, 512 * 1024, signal);
      validate();
      try { value = JSON.parse(new TextDecoder().decode(bytes)) as T; }
      catch { throw new CloudError("invalid_response"); }
    } else value = undefined as T;
    if (metadata && value && typeof value === "object" && "memberNumber" in value && value.memberNumber === this.memberNumber) {
      if ("addonUsers" in value) this.#rememberAddonUsers(value.addonUsers);
      if ("features" in value) this.#rememberChatFeatures(value.features, metadata);
    }
    // Keep the last complete profile visible until the complete save response is ready.
    const boundProfile=path==='/v1/profiles/me'&&!!body&&typeof body==='object'&&'recoveryGeneration' in body;
    const boundBlock=path.startsWith('/v1/blocks/')&&!!body&&typeof body==='object'&&'recoveryGeneration' in body;
    if (method !== "GET" && !boundProfile && !boundBlock && (path.startsWith("/v1/blocks") || path === "/v1/profiles/me")) {
      this.#profileVersion++; this.#inflight.clear();
      if (path.startsWith("/v1/blocks")) {
        const member = Number(path.split("/").pop());
        if (Number.isSafeInteger(member) && member > 0) {
          if (method === "PUT") this.#blocked.add(member); else this.#blocked.delete(member);
        }
        this.#cache.clear(); this.#clearMedia(); this.#notify("profiles-cleared");
      } else {
        if (method === "DELETE") {
          this.#cache.delete(this.memberNumber);
          this.#notify(`profile:${this.memberNumber}`);
        } else if (method === "PUT" && !(body && typeof body === 'object' && 'recoveryGeneration' in body)) this.rememberProfile(value as CloudProfile);
      }
    }
    if (method === "DELETE" && !boundProfile && (path === "/v1/profiles/me" || /^\/v1\/relationships\/\d+$/u.test(path) || /^\/v1\/groups\/[^/]+(?:\/members\/\d+)?$/u.test(path))) this.#clearMedia();
    if (method === "PATCH" && path === "/v1/privacy/me") { this.#profileVersion++; this.#cache.clear(); this.#inflight.clear(); this.#notify("profiles-cleared"); this.#notify("privacy"); }
    return value;
  }
  /** Authenticated raw POST with real byte progress. Mutations are never replayed. */
  async upload<T>(path: string, body: Blob, options: {
    onProgress?: (percent: number) => void;
    signal?: AbortSignal;
    timeoutMs?: number;
  } = {}): Promise<T> {
    this.#check();
    if (!path.startsWith("/v1/") || path.includes("\\") || path.includes("#") ||
      path.split("?")[0]!.includes("..") || new URL(path, this.#origin).origin !== new URL(this.#origin).origin)
      throw new CloudError("invalid_path");
    if (!(body instanceof Blob) || !body.size) throw new CloudError("invalid_upload");
    if (options.signal?.aborted) throw new CloudError("request_cancelled");
    const epoch = this.#epoch;
    const recovery = this.#ensureSession();
    if (recovery) await recovery;
    this.#checkEpoch(epoch);
    if (!this.connected || this.#autoStopped) throw new CloudError("authentication_required", 401);
    if (this.#now() < this.#retryAt) throw new CloudError("cloud_temporarily_unavailable", 503);
    const controller = new AbortController();
    this.#uploads.add(controller);
    const signal = AbortSignal.any([this.#lifetime.signal, controller.signal,
      ...(options.signal ? [options.signal] : [])]);
    let acquired = false;
    try {
      const waiting = this.#acquireRequest(signal);
      if (waiting) await waiting;
      acquired = true;
      this.#checkEpoch(epoch);
      if (signal.aborted) throw new CloudError("request_cancelled");
      if (!this.connected) throw new CloudError("authentication_required", 401);
      const session = this.#session!;
      const url = new URL(this.#origin + path).href;
      return await new Promise<T>((resolve, reject) => {
        let xhr: XMLHttpRequest;
        try { xhr = this.options.xhrFactory?.() ?? new XMLHttpRequest(); }
        catch { reject(new CloudError("upload_unavailable")); return; }
        let settled = false;
        let guard: ReturnType<typeof setInterval> | undefined;
        const finish = (error?: unknown, value?: T) => {
          if (settled) return;
          settled = true;
          clearInterval(guard);
          signal.removeEventListener("abort", abort);
          xhr.onload = xhr.onerror = xhr.ontimeout = xhr.onabort = xhr.onprogress = null;
          xhr.upload.onprogress = null;
          if (error) { xhr.abort(); reject(error); }
          else resolve(value as T);
        };
        const abort = () => finish(new CloudError("request_cancelled"));
        const valid = () => {
          try {
            this.#checkEpoch(epoch);
            if (signal.aborted) throw new CloudError("request_cancelled");
            return true;
          } catch (error) { finish(error); return false; }
        };
        const progress = (percent: number) => {
          try { options.onProgress?.(percent); } catch { /* Rendering cannot break an upload. */ }
        };
        signal.addEventListener("abort", abort, { once: true });
        // Account switches can precede the host's lifecycle callback.
        guard = setInterval(valid, 250);
        xhr.upload.onprogress = event => {
          if (valid() && event.lengthComputable && event.total > 0)
            progress(Math.min(99, Math.max(0, Math.floor(event.loaded / event.total * 100))));
        };
        xhr.onprogress = event => { if (event.loaded > 512 * 1024) finish(new CloudError("response_too_large")); };
        xhr.onabort = abort;
        xhr.onerror = xhr.ontimeout = () => {
          if (!valid()) return;
          this.#failure();
          finish(new CloudError("cloud_temporarily_unavailable", 503));
        };
        xhr.onload = () => {
          if (!valid()) return;
          if (xhr.responseURL !== url) { finish(new CloudError("invalid_response_origin")); return; }
          if (xhr.responseText.length > 512 * 1024) { finish(new CloudError("response_too_large")); return; }
          let value: unknown;
          try { value = xhr.status === 204 ? undefined : JSON.parse(xhr.responseText); }
          catch {
            if (xhr.status >= 200 && xhr.status < 300) { finish(new CloudError("invalid_response")); return; }
          }
          if (xhr.status < 200 || xhr.status >= 300) {
            const code = value && typeof value === "object" && "error" in value && typeof value.error === "string"
              ? value.error : "cloud_request_failed";
            const retryAfter = retryAfterMs(xhr.getResponseHeader("Retry-After"), this.#now());
            if (xhr.status === 403 && code === "addon_banned" && this.#session === session) this.options.onAddonAccess?.(false);
            if (xhr.status === 401) {
              if (this.#session !== session) { finish(new CloudError("session_changed")); return; }
              this.#rejectSession(session, path, retryAfter);
            }
            if (xhr.status >= 500) this.#failure();
            finish(new CloudError(code, xhr.status, retryAfter));
            return;
          }
          this.#failures = 0;
          this.#authenticated(path);
          progress(100);
          finish(undefined, value as T);
        };
        try {
          xhr.open("POST", url, true);
          xhr.withCredentials = false;
          xhr.timeout = options.timeoutMs ?? 180000;
          xhr.setRequestHeader("Authorization", `Bearer ${session.token}`);
          xhr.setRequestHeader("Content-Type", body.type || "application/octet-stream");
          progress(0);
          if (valid()) xhr.send(body);
        } catch { finish(new CloudError("upload_unavailable")); }
      });
    } finally {
      this.#uploads.delete(controller);
      if (acquired) { this.#activeRequests--; this.#requestWaiters.shift()?.grant(); }
    }
  }
  async #response(
    method: string,
    path: string,
    body: unknown,
    authenticated: boolean,
    callerSignal?: AbortSignal,
    imageRead = false,
  ): Promise<CloudResponse> {
    this.#check();
    if (callerSignal?.aborted) throw new CloudError("request_cancelled");
    if (
      !path.startsWith("/v1/") ||
      path.includes("\\") ||
      path.includes("#") ||
      path.includes("..") ||
      new URL(path, this.#origin).origin !== new URL(this.#origin).origin
    )
      throw new CloudError("invalid_path");
    const requestEpoch = this.#epoch;
    const recovery = authenticated ? this.#ensureSession() : undefined;
    if (recovery) await recovery;
    this.#checkEpoch(requestEpoch);
    if (authenticated && !this.connected)
      throw new CloudError("authentication_required", 401);
    if (this.#now() < this.#retryAt)
      throw new CloudError("cloud_temporarily_unavailable", 503);
    // Image and profile endpoints can fail independently of message delivery.
    const countsForBreaker = !imageRead && requestClass(method, path) !== "display";
    const raw = body instanceof Blob;
    const headers: Record<string, string> = {};
    if (body !== undefined)
      headers["Content-Type"] = raw ? body.type : "application/json";
    const lifetime = this.#lifetime.signal;
    const queuedSignal = callerSignal ? AbortSignal.any([lifetime, callerSignal]) : lifetime;
    const waiting = this.#acquireRequest(queuedSignal, method, path);
    if (waiting) await waiting;
    const requestSession = this.#session;
    const validate = () => {
      this.#checkEpoch(requestEpoch);
      if (queuedSignal.aborted) throw new CloudError("request_cancelled");
    };
    try {
      validate();
      const signal = AbortSignal.any([queuedSignal, AbortSignal.timeout(raw ? 20000 : 8000)]);
      if (authenticated && !this.connected) throw new CloudError("authentication_required", 401);
      if (authenticated && requestSession) headers.Authorization = `Bearer ${requestSession.token}`;
      const response = await this.#fetch(this.#origin + path, {
        method,
        headers,
        credentials: "omit",
        redirect: "error",
        cache: "no-store",
        referrerPolicy: "no-referrer",
        signal,
        ...(body !== undefined
          ? { body: raw ? body : JSON.stringify(body) }
          : {}),
      });
      try { validate(); }
      catch (error) { void response.body?.cancel().catch(() => {}); throw error; }
      if (!response.ok) {
        let code = "cloud_request_failed";
        try {
          const data = JSON.parse(
            new TextDecoder().decode(await this.#boundedBody(response, 4096)),
          ) as { error?: string };
          if (data.error) code = data.error;
        } catch {
          /* Bounded generic error. */
        }
        validate();
        if (response.status === 403 && code === "addon_banned" && authenticated && this.#session === requestSession) {
          this.options.onAddonAccess?.(false);
        }
        const retryAfter = retryAfterMs(response.headers.get("Retry-After"), this.#now());
        if (response.status === 401 && authenticated) {
          if (this.#session !== requestSession) throw new CloudError("session_changed");
          this.#rejectSession(requestSession, path, retryAfter);
        }
        if (countsForBreaker && response.status >= 500) this.#failure();
        throw new CloudError(code, response.status, retryAfter);
      }
      if (countsForBreaker) this.#failures = 0;
      if (authenticated) this.#authenticated(path);
      return { response, validate };
    } catch (error) {
      if (callerSignal?.aborted) throw new CloudError("request_cancelled");
      if (error instanceof CloudError) throw error;
      validate();
      if (countsForBreaker) this.#failure();
      throw new CloudError("cloud_temporarily_unavailable", 503);
    } finally {
      this.#activeRequests--;
      this.#requestWaiters.shift()?.grant();
    }
  }
  #acquireRequest(signal: AbortSignal, method = "", path = ""): Promise<void> | undefined {
    if (signal.aborted) throw new CloudError("request_cancelled");
    if (this.#activeRequests < 6) { this.#activeRequests++; return; }
    // A saturated view still has room for an incoming hint and an outgoing send.
    const kind = requestClass(method, path);
    const limit = kind === "send" ? 26 : kind === "incoming" ? 25 : 24;
    if (this.#requestWaiters.length >= limit) throw new CloudError("too_many_requests", 429);
    return new Promise((resolve, reject) => {
      const cleanup = () => {
        clearTimeout(timer); signal.removeEventListener("abort", abort);
        const index = this.#requestWaiters.indexOf(waiter); if (index >= 0) this.#requestWaiters.splice(index, 1);
      };
      const grant = () => { cleanup(); this.#activeRequests++; resolve(); };
      const abort = () => { cleanup(); reject(new CloudError("request_cancelled")); };
      const timer = setTimeout(() => { cleanup(); reject(new CloudError("too_many_requests", 429)); }, 5000);
      const waiter = { grant, remainingOvertakes: kind === "display" ? 3 : 0 };
      let position = this.#requestWaiters.length;
      // Only pass trailing image/profile reads. Every earlier mutation is a barrier,
      // and a stream of messages can pass any single display read at most three times.
      if (kind === "incoming" || kind === "send") {
        while (position > 0 && this.#requestWaiters[position - 1]!.remainingOvertakes > 0) {
          this.#requestWaiters[--position]!.remainingOvertakes--;
        }
      }
      this.#requestWaiters.splice(position, 0, waiter);
      signal.addEventListener("abort", abort, { once: true });
    });
  }
  #failure(): void {
    this.#failures++;
    if (this.#failures >= 2) this.#retryAt = this.#now() + 30000;
  }
  async #boundedBody(response: Response, max: number, callerSignal?: AbortSignal): Promise<Uint8Array> {
    const epoch = this.#epoch;
    const reader = response.body?.getReader();
    if (!reader) return new Uint8Array();
    const parts: Uint8Array[] = [];
    let length = 0;
    try {
      for (;;) {
        const p = await reader.read();
        if (p.done) break;
        length += p.value.byteLength;
        if (length > max) throw new CloudError("response_too_large");
        parts.push(p.value);
      }
    } catch (error) {
      // Headers can arrive successfully before the connection drops mid-receipt.
      this.#checkEpoch(epoch);
      if (callerSignal?.aborted) throw new CloudError("request_cancelled");
      if (error instanceof CloudError) throw error;
      throw new CloudError("cloud_temporarily_unavailable", 503);
    } finally {
      await reader.cancel().catch(() => {});
    }
    const bytes = new Uint8Array(length);
    let offset = 0;
    for (const p of parts) {
      bytes.set(p, offset);
      offset += p.length;
    }
    return bytes;
  }
  isProfileBlocked(member: number): boolean { return this.#blocked.has(member) || this.options.isBlocked(member); }
  /**
   * Known addon identity for cached profiles, independent of live room presence.
   * Like a painted avatar's flower, this survives metadata expiry within the bounded account
   * cache. Block, denial, replacement/default, eviction and disconnect still remove the proof.
   * No profile cloning, storage, or network work runs per frame.
   */
  hasCachedAddonProfile(member: number): boolean {
    try {
      if (!this.connected || this.isProfileBlocked(member)) return false;
      const cached = this.#cache.get(member);
      return Boolean(cached && !cached.value.isDefault);
    } catch {
      // A guarded native relationship wrapper must hide the marker until it is readable again.
      return false;
    }
  }
  /** Synchronous, account-scoped snapshot; never opens storage or starts network work. */
  peekProfile(member: number): CloudProfile | undefined {
    if (!this.connected || this.isProfileBlocked(member)) return;
    const cached = this.#cache.get(member);
    if (!cached || this.#now() - cached.at >= 300000) return;
    this.#cache.delete(member); this.#cache.set(member, cached);
    return structuredClone(cached.value);
  }
  /** Only call after validating an explicit profile removal receipt. */
  forgetProfile(member:number):void {
    this.#profileVersion++;this.#cache.delete(member);this.#inflight.clear();this.#clearMedia();this.#notify(`profile:${member}`);
  }
  rememberProfile(value: CloudProfile): void {
    if (!this.connected || !value || !Number.isSafeInteger(value.memberNumber) || this.isProfileBlocked(value.memberNumber)) return;
    const previous = this.#cache.get(value.memberNumber)?.value;
    if (previous && !previous.isDefault && !value.isDefault &&
      value.revision < previous.revision && value.updatedAt <= previous.updatedAt) return;
    this.#cache.delete(value.memberNumber);
    this.#cache.set(value.memberNumber, { value: structuredClone(value), at: this.#now(), refreshAfter: this.#now() + 60000 });
    while (this.#cache.size > 100) this.#cache.delete(this.#cache.keys().next().value!);
    if (JSON.stringify(previous) !== JSON.stringify(value)) this.#notify(`profile:${value.memberNumber}`);
  }
  async profile(member: number, fresh = false, options?: { independent?: boolean }): Promise<CloudProfile> {
    this.#check();
    if (this.isProfileBlocked(member)) throw new CloudError("blocked", 404);
    const cached = this.#cache.get(member);
    if (!fresh && this.connected && cached && this.#now() - cached.at < 300000) {
      if (this.#now() >= cached.refreshAfter) void this.profile(member, true).catch(() => {});
      return structuredClone(cached.value);
    }
    const running = this.#inflight.get(member);
    // An explicit profile open may replace an older lookup for this member.
    // Default reads keep the existing deduplication and cache timing.
    if (running && !options?.independent) return running;
    const version = this.#profileVersion;
    const promise = this.request<CloudProfile>("GET", `/v1/profiles/${member}`)
      .then((value) => {
        this.#check();
        if (version !== this.#profileVersion || this.#inflight.get(member) !== promise || this.isProfileBlocked(member)) throw new CloudError("profile_changed");
        if (value.memberNumber !== member)
          throw new CloudError("invalid_profile");
        this.rememberProfile(value);
        return structuredClone(value);
      })
      .catch((error) => {
        if (version === this.#profileVersion && this.#inflight.get(member) === promise) {
          if (error instanceof CloudError && (error.status === 403 || error.status === 404)) {
            this.#cache.delete(member); this.#notify(`profile:${member}`, "unavailable");
          } else if (cached) cached.refreshAfter = this.#now() + 30000;
        }
        throw error;
      })
      .finally(() => { if (this.#inflight.get(member) === promise) this.#inflight.delete(member); });
    this.#inflight.set(member, promise);
    return promise;
  }
  async media(assetId: string, reportId?: MediaReportScope, options?: { fresh?: boolean; recoveryGeneration?: string }): Promise<Blob> {
    this.#check();
    const generation = options?.recoveryGeneration;
    if (generation !== undefined && !/^[a-f0-9]{32}$/u.test(generation)) throw new CloudError('invalid_recovery_generation');
    const epoch = this.#epoch;
    const recovery = this.#ensureSession();
    if (recovery) await recovery;
    this.#checkEpoch(epoch);
    if (!this.connected) throw new CloudError("not_connected");
    const key = `${this.#epoch}:${mediaReportKey(reportId)}:${assetId}:${generation ?? ''}`;
    const cached = this.#mediaCache.get(key);
    if (!options?.fresh && cached && this.#now() - cached.at < 300000) {
      this.#mediaCache.delete(key); this.#mediaCache.set(key, cached); return cached.blob;
    }
    const existing = this.#mediaInflight.get(key);
    if (existing) return existing;
    const version = this.#mediaVersion;
    const task = this.#readMedia(assetId, reportId, generation).then(blob => {
      if (version !== this.#mediaVersion) throw new CloudError("media_changed");
      // Moderation evidence remains an explicit, permission-checked read.
      if (reportId === undefined) {
        const previous = this.#mediaCache.get(key);
        if (previous) { this.#mediaBytes -= previous.blob.size; this.#mediaCache.delete(key); }
        this.#mediaCache.set(key, { blob, at: this.#now() }); this.#mediaBytes += blob.size;
        while (this.#mediaCache.size > 80 || this.#mediaBytes > 24 * 1024 ** 2) {
          const first = this.#mediaCache.keys().next().value!;
          this.#mediaBytes -= this.#mediaCache.get(first)!.blob.size; this.#mediaCache.delete(first);
        }
      }
      return blob;
    }).finally(() => {
      if (this.#mediaInflight.get(key) === task) this.#mediaInflight.delete(key);
    });
    this.#mediaInflight.set(key, task);
    return task;
  }
  invitationAvatar(groupId: string, assetId: string, invitedAt: number, generation?: string): Promise<Blob> {
    return this.#invitationImage(`/v1/group-invitations/${encodeURIComponent(groupId)}/avatar/${encodeURIComponent(assetId)}`, invitedAt, generation);
  }
  async historicalInvitationAvatar(mailboxId: number, assetId: string, invitedAt: number, generation?: string): Promise<Blob> {
    if (!Number.isSafeInteger(mailboxId) || mailboxId <= 0) throw new CloudError("invalid_invitation");
    return this.#invitationImage(`/v1/mailbox/${mailboxId}/group-avatar/${encodeURIComponent(assetId)}`, invitedAt, generation);
  }
  /** Card art is readable only with the current viewer's grant for this card revision. */
  async swipeCardImage(member: number, revision: number): Promise<Blob> {
    if (!Number.isSafeInteger(member) || member < 1 || !Number.isSafeInteger(revision) || revision < 1)
      throw new CloudError("invalid_card");
    if (member !== this.memberNumber && this.isProfileBlocked(member)) throw new CloudError("profile_blocked", 403);
    const image = await this.#readImage(`/v1/matching/swipe/cards/${member}/image?revision=${revision}`);
    if (member !== this.memberNumber && this.isProfileBlocked(member)) throw new CloudError("profile_blocked", 403);
    return image;
  }
  async #invitationImage(path: string, invitedAt: number, generation?: string): Promise<Blob> {
    this.#check();
    if (!Number.isSafeInteger(invitedAt) || invitedAt <= 0) throw new CloudError("invalid_invitation");
    if (generation !== undefined && !/^[a-f0-9]{32}$/u.test(generation)) throw new CloudError("invalid_recovery_generation");
    const query = new URLSearchParams({ invitedAt: String(invitedAt) });
    if (generation) query.set("recoveryGeneration", generation);
    const version = this.#mediaVersion;
    const blob = await this.#readImage(`${path}?${query}`, generation);
    if (version !== this.#mediaVersion) throw new CloudError("media_changed");
    return blob;
  }
  #clearMedia(): void {
    this.#mediaVersion++; this.#mediaCache.clear(); this.#mediaInflight.clear(); this.#mediaBytes = 0;
    this.#notify("media-invalidated");
  }
  async #readMedia(assetId: string, reportId?: MediaReportScope, generation?: string): Promise<Blob> {
    if (
      reportId !== undefined &&
      (typeof reportId === "number" ? !Number.isSafeInteger(reportId) || reportId <= 0 : !Number.isSafeInteger(reportId.id) || reportId.id <= 0 || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/u.test(reportId.communityId))
    )
      throw new CloudError("invalid_report");
    const path = reportId === undefined
        ? `/v1/media/${assetId}${generation ? `?recoveryGeneration=${generation}` : ''}`
        : typeof reportId === "object" ? `/v1/communities/${reportId.communityId}/reports/${reportId.id}/media/${assetId}${generation ? `?recoveryGeneration=${generation}` : ''}` : `/v1/moderation/reports/${reportId}/media/${assetId}${generation ? `?recoveryGeneration=${generation}` : ''}`;
    return this.#readImage(path, generation);
  }
  async #readImage(path: string, generation?: string): Promise<Blob> {
    const { response, validate } = await this.#response("GET", path, undefined, true, undefined, true);
    validate();
    if (generation && response.headers.get('x-recovery-generation') !== generation) throw new CloudError('recovery_generation_required', 409);
    if (response.headers.get("content-type")?.split(";")[0] !== "image/webp")
      throw new CloudError("invalid_image");
    const bytes = await this.#boundedBody(response, 3 * 1024 ** 2);
    validate();
    return new Blob([bytes as Uint8Array<ArrayBuffer>], { type: "image/webp" });
  }
  retainEvents(): () => void {
    this.#eventLeases++; this.startEvents();
    return () => { this.#eventLeases = Math.max(0, this.#eventLeases - 1); if (!this.#eventLeases) this.stopEvents(); };
  }
  startEvents(): void {
    if (this.#autoStopped || !this.connected || this.#stream) return;
    const controller = new AbortController();
    this.#stream = controller;
    void this.#events(controller);
  }
  async #events(controller: AbortController): Promise<void> {
    for (
      let attempt = 0;
      !controller.signal.aborted && this.connected;
      attempt++
    ) {
      // The server sends a heartbeat every 25 seconds. A half-open connection
      // can otherwise wait forever, losing all message hints until a tab reload.
      const requestController = new AbortController();
      const signal = AbortSignal.any([controller.signal, this.#lifetime.signal, requestController.signal]);
      let retryAfter = 0;
      let watchdog: ReturnType<typeof setTimeout> | undefined;
      const armWatchdog = () => {
        clearTimeout(watchdog);
        watchdog = setTimeout(() => requestController.abort(), 60000);
      };
      armWatchdog();
      try {
        const session = this.#session!;
        const response = await this.#fetch(this.#origin + "/v1/events", {
          headers: { Authorization: `Bearer ${session.token}` },
          credentials: "omit",
          redirect: "error",
          cache: "no-store",
          referrerPolicy: "no-referrer",
          signal,
        });
        this.#check();
        if (signal.aborted) break;
        if (!response.ok) retryAfter = retryAfterMs(response.headers.get("Retry-After"), this.#now());
        if (response.status === 401) this.#rejectSession(session, "/v1/events", retryAfter);
        if (response.status === 403 && this.#session === session) {
          const error = await response.json() as { error?: string };
          if (!signal.aborted && this.#session === session && error.error === "addon_banned") this.options.onAddonAccess?.(false);
        }
        if (!response.ok || !response.body)
          throw new Error("stream_unavailable");
        const reader = response.body.getReader(),
          decoder = new TextDecoder();
        let buffer = "";
        try {
          for (;;) {
            const part = await reader.read();
            this.#check();
            if (part.done || signal.aborted) break;
            if (part.value.byteLength) armWatchdog();
            buffer += decoder.decode(part.value, { stream: true });
            if (buffer.length > 16384) throw new Error("stream_limit");
            let end;
            while ((end = buffer.indexOf("\n\n")) >= 0) {
              const entry = buffer.slice(0, end);
              buffer = buffer.slice(end + 2);
              // A server can send "ready" and immediately close. Only a heartbeat
              // establishes that the stream stayed up long enough to reset backoff.
              if (entry === ": keepalive") {
                attempt = -1;
                if (this.#session === session) this.options.onAddonAccess?.(true);
              }
              if (/^event: addon-banned$/mu.test(entry) && this.#session === session) {
                this.options.onAddonAccess?.(false);
                break;
              }
              const kind = /^event: (direct-retention|music-sessions|matching|workshop-moderation|workshop|profile-friends|profile-activity|profile-location|profile-discovery|profile-communities|privacy|albums|spaces|calendar|community-reports|communities|channel-read|channel-messages|feed|groups|typing|reports|ready|relationships|mailbox|direct|direct-reactions|message-reactions|read|receipts|feed-read|preferences)\n/mu.exec(entry)?.[1];
              if (kind) { this.#authenticated("/v1/events");
                if (["profile-discovery", "privacy", "relationships", "ready"].includes(kind)) { this.#profileVersion++; this.#cache.clear(); this.#inflight.clear(); this.#notify("profiles-cleared", kind); } if (["relationships", "communities", "community-reports", "ready"].includes(kind)) this.#clearMedia(); this.#notify(kind); }
            }
          }
        } finally {
          await reader.cancel().catch(() => {});
        }
      } catch {
        /* Native BC continues. Reconnect only while an event consumer retains the stream. */
      } finally {
        clearTimeout(watchdog);
        requestController.abort();
      }
      if (!controller.signal.aborted)
        await new Promise<void>((resolve) => {
          const done = () => {
            clearTimeout(timer);
            controller.signal.removeEventListener("abort", done);
            resolve();
          };
          const delay = attempt <= 0 ? 1000 : reconnectDelay(attempt - 1);
          const timer = setTimeout(done, Math.max(delay, retryAfter));
          controller.signal.addEventListener("abort", done, { once: true });
        });
    }
    if (this.#stream === controller) this.#stream = undefined;
  }
  stopEvents(force = false): void {
    if (!force && this.#eventLeases > 0) return;
    this.#stream?.abort();
    this.#stream = undefined;
  }
  /** Apply only a validated block acknowledgement in its still-current account UI. */
  rememberBlock(member:number,blocked:boolean):void {
    if(!Number.isSafeInteger(member)||member<1||this.#closed)return;
    this.#profileVersion++;this.#inflight.clear();
    if(blocked)this.#blocked.add(member);else this.#blocked.delete(member);
    this.#cache.clear();this.#clearMedia();this.#notify('profiles-cleared');
  }
  async logout(allDevices = false, review?: AccountControlReview): Promise<void> {
    if(review&&(this.#closed||this.memberNumber!==review.owner||this.origin!==review.origin))throw new CloudError('session_changed');
    const logoutOwner=this.memberNumber;let logoutVersion=this.#sessionVersion;
    for (const controller of this.#uploads) controller.abort();
    this.#autoStopped = true;
    clearTimeout(this.#refreshTimer);
    // Discard any older automatic renewal before starting the sign-out request.
    const logoutEpoch = this.#invalidateAccountWork();
    this.#pending = undefined;
    this.stopEvents(true);
    try {
      // An expired access token must not leave a still-valid device grant behind.
      // This uses the saved signature only and never starts another native proof.
      if (!this.connected && this.#deviceKey?.device){
        await this.#resumeDevice(logoutEpoch);logoutVersion=this.#sessionVersion;
      }
      if (this.connected) {
        if(review)await preflightAccountControl(this,review,()=>!this.#closed&&logoutVersion===this.#sessionVersion);
        if(logoutVersion!==this.#sessionVersion)throw new CloudError('session_changed');
        const operationId=crypto.randomUUID(),action=allDevices?'logout-all':'logout';
        const result=await this.request('POST',allDevices?'/v1/auth/logout-all':'/v1/auth/logout',review?accountControlBody(review,operationId):{});
        if(logoutVersion!==this.#sessionVersion)throw new CloudError('session_changed');
        if(review)accountControlReceipt(result,review,operationId,action,{signedOut:allDevices?'all':'current'});
      }
    } catch(error) {throw accountControlError(error);
    } finally {
     if(!this.#closed&&logoutVersion===this.#sessionVersion&&this.memberNumber===logoutOwner){
      clearTimeout(this.#refreshTimer);
      const cleanupEpoch=this.#invalidateAccountWork();
      this.#session = undefined;
      this.#pending = undefined;
      this.#deviceKey = undefined;
      if (this.#deviceStore)
        await this.#store(() => this.#deviceStore!.pause());
      if(cleanupEpoch===this.#epoch&&logoutVersion===this.#sessionVersion&&!this.#closed&&this.memberNumber===logoutOwner){
        this.#setConnection("idle");this.#cache.clear();this.#clearMedia();this.#blocked.clear();this.stopEvents(true);this.#notify("session");
      }
     }
    }
  }
  destroy(): void {
    this.#closed = true;
    this.#lifetime.abort();
    clearTimeout(this.#refreshTimer);
    this.#deviceKey = undefined;
    this.stopEvents(true);
    this.#session = undefined;
    this.#pending = undefined;
    this.#cache.clear();
    this.#clearMedia(); this.#blocked.clear();
    this.#inflight.clear();
    this.#listeners.clear();
  }
}
