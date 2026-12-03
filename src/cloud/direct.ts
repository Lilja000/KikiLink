import { CloudError } from "./client";
import { nativeFriendSnapshotIsFresh } from "../bc/friend-state";
import { DirectQueueStorage, DirectQueueWriteError } from "./direct-queue-storage";
import type { CommunityService } from "./community";
import type { ChatService } from "../modules/link-chat/chat-service";
import type { KeyValueStorage } from "../core/settings";
import type { LinkMessage, MessageMention } from "../core/types";
import { archiveHistoryPage, archiveWait, type CloudHistoryArchiveAccess } from './history-archive-model';

interface Envelope {
  id: string; clientMessageId: string; sequence: number; sender: number; recipient: number;
  createdAt: number; text?: string; mediaIds?: string[]; audioIds?: string[]; roomName?: string; state: "sent" | "delivered" | "revoked" | "expired";
  readCursor?: number; mentions?: MessageMention[];
}
interface HistoryPage { items: Envelope[]; cursor: number; nextCursor: number | null; readCursor: number; peerReadCursor: number }
interface HistoryState { loaded: boolean; cursor: number; newest: number; hasOlder: boolean; error: string; task?: Promise<void> | undefined }
export type DirectMessageLocation =
  | { kind: "found"; messages: LinkMessage[] }
  | { kind: "more"; cursor: number }
  | { kind: "unavailable" | "cancelled" };
interface Outgoing { peer: number; name: string; localId: string; clientMessageId: string; text: string; mediaIds?: string[]; audioIds?: string[]; createdAt: number; roomName?: string; serverId?: string; attempted?: boolean; failed?: boolean; recoveryHeld?: boolean }
interface DirectState { recoveryGeneration?: string; retiredGenerations?: string[]; inbox: number; receipts: number; outgoing: Outgoing[]; cloudPeers: number[]; reads: Record<string, number>; historyClearedAt?: number; historyHidden?: Record<string, number> }
const validMediaIds = (ids: unknown): ids is string[] => Array.isArray(ids) && ids.length <= 4 &&
  ids.every(id => typeof id === "string" && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/u.test(id)) && new Set(ids).size === ids.length;
// The released v1 queue had no source tag. Only its historical Cloud may replay it.
const legacyDirectOrigin = "https://vps-18734a9e.vps.ovh.net";
const empty = (): DirectState => ({ inbox: 0, receipts: 0, outgoing: [], cloudPeers: [], reads: {} });


/** Delivery for confirmed Cloud friends and mutually matched peers, separate from the historical chat import path. */
export class CloudDirect {
  #state = empty();
  #key: string;
  #closed = false;
  #historyEpoch = 0;
  #recoveryEpoch = 0;
  #histories = new Map<number, HistoryState>();
  #task: Promise<void> | undefined;
  #unsubscribers: Array<() => void> = [];
  #sending = new Map<string, Promise<void>>();
  #preparing = new Set<string>();
  #wasEnabled = false;
  #readTimer: ReturnType<typeof setTimeout> | undefined;
  #readTask: Promise<void> | undefined;
  #inboxTask: Promise<boolean> | undefined;
  #inboxPending = false;
  #receiptTask: Promise<boolean> | undefined;
  #receiptAgain = false;
  #receiptTimer: ReturnType<typeof setTimeout> | undefined;
  #syncAgain = false;
  #syncTimer: ReturnType<typeof setTimeout> | undefined;
  #retryTimer: ReturnType<typeof setTimeout> | undefined;
  #retryAttempt = 0;
  #retryGeneration = 0;
  #retryNotBefore = 0;
  #queue: DirectQueueStorage;
  #raw: string | null | undefined;
  #canonicalLoaded = false;
  constructor(readonly community: CommunityService, readonly chat: ChatService, readonly storage: KeyValueStorage,
    readonly options: { sendingEnabled?(): boolean; active(peer: number): boolean; changed(peer?: number, message?: LinkMessage): void; incoming(message: LinkMessage): void }) {
    const legacyKey = `kikilink:cloud:direct-queue:${community.client.memberNumber}:v1`, source = community.client.origin;
    this.#key = source && source !== legacyDirectOrigin ? `${legacyKey}:source:${encodeURIComponent(source)}` : legacyKey;
    this.#queue = new DirectQueueStorage(storage, this.#key);
    try { this.#loadQueue(); } catch { /* Retry the device read when storage becomes available. */ }
    this.#unsubscribers.push(community.client.subscribe(kind => {
      if (kind === "session") this.#recoveryEpoch++;
      if (kind === "session" || kind === "relationships" || kind === "media-invalidated") {
        this.#historyEpoch++;
        for (const peer of this.#histories.keys()) this.chat.releaseCloudHistory(peer);
        this.#histories.clear();
      }
      if (["session", "ready", "direct", "read"].includes(kind)) { this.#syncAgain = true; void this.sync().catch(() => {}); }
    }), community.subscribe(() => {
      const enabled = community.supported && community.directEnabled;
      if (enabled && !this.#wasEnabled) void this.sync().catch(() => {});
      this.#wasEnabled = enabled;
    }));
    const resume = () => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
      this.#syncAgain = true; void this.sync().catch(() => {});
    };
    if (typeof window !== "undefined") {
      window.addEventListener("online", resume);
      this.#unsubscribers.push(() => window.removeEventListener("online", resume));
    }
    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", resume);
      this.#unsubscribers.push(() => document.removeEventListener("visibilitychange", resume));
    }
    chat.onCloudRead = (peer, sequence, generation) => {
      if (!community.supported || !community.directEnabled || this.#closed) return;
      void this.#commit(() => {
        if (generation !== this.#state.recoveryGeneration) return;
        const scope = `direct:${peer}`;
        this.#state.reads[scope] = Math.max(this.#state.reads[scope] ?? 0, sequence);
      }).then(() => {
        if (this.#closed || this.#readTimer !== undefined) return;
        this.#readTimer = setTimeout(() => { this.#readTimer = undefined; void this.#flushReads().catch(() => {}); }, 200);
      }).catch(error => this.#scheduleRetry(error));
    };
  }
  async flushReadCursors(): Promise<void> {
    await this.#flushReads();
    if (Object.keys(this.#state.reads).length) throw new Error("Read state is saved on this device and will sync when connected.");
  }
  #flushReads(): Promise<void> {
    if (this.#readTask) return this.#readTask;
    const task = (async () => {
      if (this.#closed || !this.community.client.connected || !this.community.directEnabled || Date.now() < this.#retryNotBefore) return;
      await this.#commit();
      const epoch = this.#recoveryEpoch;
      for (let page = 0; page < 20; page++) {
        if (Date.now() < this.#retryNotBefore) return;
        const items = Object.entries(this.#state.reads).slice(0, 100).map(([scope, cursor]) => ({ scope, cursor }));
        if (!items.length) return;
        await this.#request("PUT", "/v1/read-cursors", { items });
        if (this.#closed || epoch !== this.#recoveryEpoch) return;
        await this.#commit(() => {
          if (epoch !== this.#recoveryEpoch) return;
          for (const { scope, cursor } of items) if (this.#state.reads[scope] === cursor) delete this.#state.reads[scope];
        });
      }
    })().catch(error => { this.#scheduleRetry(error); throw error; })
      .finally(() => { this.#readTask = undefined; });
    this.#readTask = task; return task;
  }
  retryable(localId: string): boolean {
    try { this.#loadQueue(); } catch { /* A temporary device read failure keeps the last known controls. */ }
    return this.#state.outgoing.some(m => m.localId === localId && (!m.serverId || m.recoveryHeld));
  }
  async stopRetrying(localId: string): Promise<void> {
    const queued = await this.#commit(() => {
      const row = this.#state.outgoing.find(m => m.localId === localId && (!m.serverId || m.recoveryHeld));
      if (row) this.#remove(row);
      return row;
    }, "local");
    if (!queued) return;
    const updated = await this.chat.updateDelivery(queued.peer, queued.localId, { delivery: "failed", deliveryError: "Local retries stopped. A message already accepted by the server may still arrive." });
    this.#changed(queued.peer, updated);
  }
  clearPending(peer?: number): Promise<void> {
    return this.#commit(() => { this.#state.outgoing = peer === undefined ? [] : this.#state.outgoing.filter(m => m.peer !== peer); }, "local");
  }
  #remove(queued: Outgoing): void { this.#state.outgoing = this.#state.outgoing.filter(m => m !== queued); }
  #invalidateHistory(): void {
    this.#historyEpoch++;
    for (const peer of this.#histories.keys()) this.chat.releaseCloudHistory(peer);
    this.#histories.clear();
  }
  #prepareRecovery(): void {
    const recovery = this.community.directRecovery;
    if (!recovery) {
      if (this.#state.recoveryGeneration) throw new Error("Cloud recovery state is unavailable. Reconnect before syncing Direct.");
      return;
    }
    if (!/^[a-f0-9]{32}$/u.test(recovery.generation) || typeof recovery.restored !== "boolean") throw new Error("Invalid Cloud recovery generation.");
    if (this.#state.recoveryGeneration === recovery.generation) { this.chat.cloudReadGeneration = recovery.generation; return; }
    const original = this.#raw ?? null;
    const prior = this.#state.recoveryGeneration;
    const retired = this.#state.retiredGenerations ?? [];
    if (prior) {
      const backup = this.#queue.read(`${this.#key}:recovery:${prior}`);
      if (retired.includes(recovery.generation) || backup && (JSON.parse(backup) as DirectState).recoveryGeneration === recovery.generation)
        throw new Error("This Cloud recovery generation was superseded. Reconnect before syncing Direct.");
    }
    const reset = !!prior || recovery.restored;
    if (reset && original !== null) {
      if (original.length > 2 * 1024 * 1024) throw new Error("Direct recovery state exceeds the preservation limit.");
      const key = `${this.#key}:recovery:${recovery.generation}`, previous = this.#queue.read(key);
      if (previous !== null && previous !== original) throw new Error("A different Direct recovery original already exists. Reload before syncing.");
      if (previous === null) this.#queue.write(original, key, null);
    }
    const next: DirectState = { ...this.#state, recoveryGeneration: recovery.generation,
      ...(prior ? { retiredGenerations: [...new Set([...retired, prior])] } : {}),
      ...(reset ? { inbox: 0, receipts: 0, reads: {}, outgoing: this.#state.outgoing.map(m => ({ ...m, recoveryHeld: true })) } : {}) };
    const bytes = JSON.stringify(next);
    this.#queue.write(bytes, this.#key, original);
    this.#adopt(bytes);
  }
  async #request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const epoch = this.#recoveryEpoch, generation = this.community.directRecovery?.generation;
    if (generation) {
      if (method === "GET") path += `${path.includes("?") ? "&" : "?"}recoveryGeneration=${generation}`;
      else body = { ...(body as Record<string, unknown>), recoveryGeneration: generation };
    }
    const result = await this.community.client.request<T>(method, path, body);
    if (this.#closed || epoch !== this.#recoveryEpoch || generation !== this.community.directRecovery?.generation)
      throw new CloudError("session_changed");
    return result;
  }
  #loadQueue(): void {
    // An IndexedDB commit remains authoritative even if its compatibility mirror is stale.
    if (typeof indexedDB === "undefined" || !this.#canonicalLoaded) this.#adopt(this.#queue.read());
  }
  #adopt(raw: string | null): void {
    if (raw === this.#raw) return;
    const old = this.#state;
    const saved = raw === null ? null : JSON.parse(raw) as DirectState;
    if (saved && (!Number.isSafeInteger(saved.inbox) || saved.inbox < 0 || !Number.isSafeInteger(saved.receipts) || saved.receipts < 0 || !Array.isArray(saved.outgoing)))
      throw new Error("Cannot read the local Direct queue.");
    const state = saved ?? empty();
    const sameGeneration = state.recoveryGeneration === old.recoveryGeneration;
    state.reads = Object.fromEntries(Object.entries(state.reads ?? {}).filter(([k, v]) => /^direct:[1-9]\d*$/u.test(k) && Number.isSafeInteger(v) && v >= 0).slice(-2000));
    state.cloudPeers = Array.isArray(state.cloudPeers) ? state.cloudPeers.filter(peer => Number.isSafeInteger(peer) && peer > 0).slice(-2000) : [];
    state.outgoing = state.outgoing.filter(m => m && Number.isSafeInteger(m.peer) && m.peer > 0 && typeof m.text === "string" && m.text.length <= 4000 &&
      (m.mediaIds === undefined || validMediaIds(m.mediaIds)) && (m.audioIds === undefined || validMediaIds(m.audioIds) && m.audioIds.length <= 1) &&
      validMediaIds([m.clientMessageId]) && m.localId === `cloud-out:${m.clientMessageId}`).slice(0, 100).map(item => {
        const existing = sameGeneration && old.outgoing.find(other => other.localId === item.localId && other.peer === item.peer);
        if (!existing) return item;
        delete existing.serverId; delete existing.recoveryHeld; delete existing.failed; delete existing.attempted;
        return Object.assign(existing, item);
      });
    this.#state = state; this.#raw = raw;
    if (!sameGeneration) {
      this.#recoveryEpoch++;
      this.chat.cloudReadGeneration = state.recoveryGeneration;
    }
    if (!sameGeneration || old.historyClearedAt !== state.historyClearedAt || JSON.stringify(old.historyHidden) !== JSON.stringify(state.historyHidden))
      this.#invalidateHistory();
  }
  // Every persistent mutation starts with the latest bytes under the same account lock.
  // Never hold the lock while waiting for history, account data, or the network.
  #commit<T = void>(change?: () => T, mode: "write" | "local" | "read" | "local-read" = "write"): Promise<T> {
    let observed: string | null | undefined;
    let staged: string | null | undefined;
    return this.#queue.runExclusive(() => {
      if (this.#closed) throw new Error("Direct was closed.");
      const { adapter, client } = this.community;
      if (adapter.getOwnMemberNumber && adapter.getOwnMemberNumber() !== client.memberNumber) throw new CloudError("account_changed");
      const previousGeneration = this.#state.recoveryGeneration;
      const raw = this.#queue.read();
      observed = raw;
      if (mode !== "local" && mode !== "local-read" && this.#raw !== undefined && raw !== this.#raw) {
        const persisted = raw === null ? undefined : (JSON.parse(raw) as DirectState).recoveryGeneration;
        if (persisted !== previousGeneration && persisted !== this.community.directRecovery?.generation)
          throw new Error("Direct recovery changed in another tab. Reconnect before syncing.");
      }
      this.#adopt(raw);
      if (mode !== "local" && mode !== "local-read") this.#prepareRecovery();
      staged = this.#raw;
      if (!change) return undefined as T;
      if (mode === "read" || mode === "local-read") return change();
      const before = this.#raw ?? null;
      try {
        const result = change();
        const bytes = JSON.stringify(this.#state);
        if (bytes !== before && (before !== null || bytes !== JSON.stringify(empty()))) {
          this.#queue.write(bytes, this.#key, before);
          this.#raw = bytes; staged = bytes;
        }
        return result;
      } catch (error) {
        this.#raw = undefined; // A failed or ambiguous write must reread durable state.
        if (!(error instanceof DirectQueueWriteError && error.uncertain)) this.#adopt(before);
        throw error;
      }
    }).then(result => {
      this.#canonicalLoaded = true;
      return result;
    }, error => {
      // IDB may abort after our synchronous callback staged a change. Restore the
      // last committed snapshot before exposing retry controls or another operation.
      if (observed !== undefined && staged !== undefined && this.#raw === staged &&
          !(error instanceof DirectQueueWriteError && error.uncertain)) {
        this.#raw = undefined;
        this.#adopt(observed);
      }
      this.#canonicalLoaded = false;
      throw error;
    });
  }
  #changed(peer?: number, message?: LinkMessage): void {
    try { this.options.changed(peer, message); } catch { /* View failures cannot change delivery acceptance. */ }
  }
  #incoming(message: LinkMessage): void {
    try { this.options.incoming(message); } catch { /* Notifications are independent of durable inbox delivery. */ }
  }
  historyState(peer: number): { available: boolean; loaded: boolean; hasOlder: boolean; loading: boolean; error: string } {
    const state = this.#histories.get(peer);
    return { available: !!this.community.directHistory && this.canUse(peer), loaded: !!state?.loaded,
      hasOlder: state?.hasOlder ?? true, loading: !!state?.task, error: state?.error ?? "" };
  }
  /** Read-only export access: no capture, acknowledgements, reads, queue updates or history cache. */
  createHistoryArchiveAccess(peer:number,peerName=this.community.adapter.getMemberName(peer)):CloudHistoryArchiveAccess {
    const client=this.community.client,owner=client.memberNumber,epoch=this.#historyEpoch,guard=this.chat.cloudHistoryGuard(peer);
    if(!Number.isSafeInteger(peer)||peer<=0||peer===owner||!this.historyState(peer).available||typeof peerName!=='string'||peerName.length>1000)
      throw new Error('Cloud history is unavailable for this direct chat.');
    const boundary=()=>{
      const raw=this.storage.getItem(this.#key);
      if(raw!==null&&raw.length>2*1024*1024)throw new Error('Saved Cloud history policy is unsupported.');
      const saved=raw===null?{}:JSON.parse(raw);
      const read=(value:DirectState|Partial<DirectState>)=>{
        if(!value||typeof value!=='object'||Array.isArray(value))throw new Error('Saved Cloud history policy is unsupported.');
        const hidden=value.historyHidden;
        if(hidden!==undefined&&(!hidden||typeof hidden!=='object'||Array.isArray(hidden)))throw new Error('Saved Cloud history policy is unsupported.');
        const times=[value.historyClearedAt===undefined?0:value.historyClearedAt,hidden?.[peer]===undefined?0:hidden[peer]!];
        if(times.some(t=>!Number.isSafeInteger(t)||t<0||t>8640000000000000))throw new Error('Saved Cloud history policy is unsupported.');
        return Math.max(...times);
      };
      return Math.max(read(this.#state),read(saved),this.chat.cloudArchiveCutoff(peer));
    };
    const cutoff=boundary();
    const current=()=>{try{return !this.#closed&&epoch===this.#historyEpoch&&guard()&&client.memberNumber===owner&&(this.community.adapter.getOwnMemberNumber?.()??owner)===owner&&this.historyState(peer).available&&boundary()===cutoff;}catch{return false;}};
    const community=this.community;
    return {owner,peer,peerName,cutoff,client,current,get recoveryGeneration(){return community.directRecovery?.generation??null;},read:async(cursor,active,signal)=>{
      const check=()=>{if(!current()||!active()||signal.aborted||!client.connected)throw new Error('Connect to Cloud and review this chat again.');};
      check();if(!Number.isSafeInteger(cursor)||cursor<0||cursor>=Number.MAX_SAFE_INTEGER)throw new Error('Invalid Cloud history boundary.');
      await archiveWait(this.#commit(undefined, "local-read"),signal);check();
      const value=await archiveWait(this.#request('GET',`/v1/direct/${peer}/messages?limit=40&direction=backward&cursor=${cursor}`),signal);
      await archiveWait(this.#commit(undefined, "local-read"),signal);
      check();return archiveHistoryPage(value,owner,peer,cursor);
    }};
  }
  async forgetHistory(peer?: number): Promise<void> {
    const at = Date.now();
    await this.#commit(() => {
      if (peer === undefined) this.#state.historyClearedAt = Math.max(at, this.#state.historyClearedAt ?? 0);
      else this.#state.historyHidden = { ...this.#state.historyHidden, [peer]: Math.max(at, this.#state.historyHidden?.[peer] ?? 0) };
    }, "local");
    this.#invalidateHistory();
  }
  releaseHistory(peer: number): void {
    this.#histories.delete(peer); this.chat.releaseCloudHistory(peer);
  }
  #historyCurrent(peer?: number): () => boolean {
    const epoch = this.#historyEpoch, generation = this.community.directRecovery?.generation, guard = this.chat.cloudHistoryGuard(peer);
    return () => !this.#closed && epoch === this.#historyEpoch && generation === this.community.directRecovery?.generation && this.community.client.connected && guard();
  }
  #validateEnvelope(envelope: Envelope): void {
    if (!Number.isSafeInteger(envelope.sequence) || envelope.sequence <= 0 ||
      !Number.isSafeInteger(envelope.createdAt) || envelope.createdAt <= 0 || typeof envelope.text !== "string" ||
      !validMediaIds([envelope.id]) || !validMediaIds([envelope.clientMessageId]) || !['sent', 'delivered'].includes(envelope.state) ||
      envelope.mediaIds !== undefined && !validMediaIds(envelope.mediaIds) || envelope.audioIds !== undefined && (!validMediaIds(envelope.audioIds) || envelope.audioIds.length > 1))
      throw new Error("Invalid Direct history envelope");
  }
  /** Read-only context: scanning never imports old unread rows, acknowledges or moves a read cursor. */
  async locateMessage(peer: number, id: string, current: () => boolean, cursor = 0): Promise<DirectMessageLocation> {
    if (!validMediaIds([id]) || !Number.isSafeInteger(cursor) || cursor < 0 || !this.historyState(peer).available)
      return { kind: "unavailable" };
    await this.#commit(undefined, "local-read");
    const guard = this.#historyCurrent(peer), valid = () => guard() && current() && this.canUse(peer);
    if (!valid()) return { kind: "cancelled" };
    const cached = cursor === 0 ? (await this.chat.getMessages(peer, Number.MAX_SAFE_INTEGER)).find(m => m.cloudId === id) : undefined;
    if (!valid()) return { kind: "cancelled" };
    const hinted = cached?.cloudGeneration === this.community.directRecovery?.generation && !!cached?.cloudSequence && Number.isSafeInteger(cached.cloudSequence + 1);
    if (hinted) cursor = cached!.cloudSequence! + 1;
    const hiddenAt = Math.max(this.#state.historyClearedAt ?? 0, this.#state.historyHidden?.[peer] ?? 0);
    for (let n = 0; n < 10; n++) {
      let page: HistoryPage;
      try { page = await this.#request<HistoryPage>("GET", `/v1/direct/${peer}/messages?limit=40&direction=backward&cursor=${cursor}`); }
      catch (error) {
        if (!valid()) return { kind: "cancelled" };
        if (error instanceof CloudError && [403, 404, 410].includes(error.status)) return { kind: "unavailable" };
        throw error;
      }
      if (!valid()) return { kind: "cancelled" };
      await this.#commit(undefined, "local-read");
      if (!valid()) return { kind: "cancelled" };
      this.#validatePage(page, cursor, false, peer);
      const target = page.items.find(e => e.id === id);
      if (target) {
        if (target.createdAt <= hiddenAt) return { kind: "unavailable" };
        const messages = page.items.filter(e => e.createdAt > hiddenAt).map((e): LinkMessage => {
          const outgoing = e.sender === this.community.client.memberNumber;
          return { id: outgoing ? `cloud-out:${e.clientMessageId}` : `cloud-in:${e.id}`,
            direction: outgoing ? "outgoing" : "incoming", peerNumber: peer, peerName: this.community.adapter.getMemberName(peer),
            content: e.text!, sentAt: e.createdAt, includeRoom: !!e.roomName, ...(e.roomName ? { roomName: e.roomName } : {}),
            read: outgoing || e.sequence <= page.readCursor, cloudId: e.id, cloudSequence: e.sequence, ...(this.community.directRecovery ? { cloudGeneration: this.community.directRecovery.generation } : {}), clientMessageId: e.clientMessageId,
            ...(e.mentions ? { cloudMentions: e.mentions } : {}), ...(e.mediaIds ? { cloudMediaIds: e.mediaIds } : {}),
            ...(e.audioIds ? { cloudAudioIds: e.audioIds } : {}),
            ...(outgoing ? { delivery: e.state === "sent" ? "sent" : e.sequence <= page.peerReadCursor ? "read" : "delivered" } : {}),
          };
        });
        const visible = this.chat.presentMessages(messages);
        return visible.some(message => message.cloudId === id) ? { kind: "found", messages: visible } : { kind: "unavailable" };
      }
      if (hinted || page.nextCursor === null) return { kind: "unavailable" };
      cursor = page.nextCursor;
    }
    // A finite batch is not proof of deletion: let the user continue the same search.
    return { kind: "more", cursor };
  }
  async #restore(envelope: Envelope, readCursor: number, peerReadCursor: number, current: () => boolean, source: "inbox" | "history" | "summary") {
    const own = this.community.client.memberNumber, outgoing = envelope.sender === own;
    const peer = outgoing ? envelope.recipient : envelope.sender;
    if (![envelope.sender, envelope.recipient].includes(own) || envelope.sender === envelope.recipient ||
      !Number.isSafeInteger(peer) || peer <= 0 || !Number.isSafeInteger(envelope.sequence) || envelope.sequence <= 0 ||
      !Number.isSafeInteger(envelope.createdAt) || envelope.createdAt <= 0 || typeof envelope.text !== "string" ||
      !validMediaIds([envelope.id]) || !validMediaIds([envelope.clientMessageId]) || !['sent', 'delivered'].includes(envelope.state) ||
      envelope.mediaIds !== undefined && !validMediaIds(envelope.mediaIds) || envelope.audioIds !== undefined && (!validMediaIds(envelope.audioIds) || envelope.audioIds.length > 1))
      throw new Error("Invalid Direct history envelope");
    if (!current() || this.#restricted(peer) || envelope.createdAt <= Math.max(this.#state.historyClearedAt ?? 0, this.#state.historyHidden?.[peer] ?? 0)) return;
    const delivery = envelope.state === "delivered" ? envelope.sequence <= peerReadCursor ? "read" : "delivered" : "sent";
    // History stays silent. If it captures an unread row before the inbox, the inbox can still notify once.
    const inbox = source === "inbox" ? "receive"
      : !outgoing && envelope.state === "sent" && envelope.sequence > this.#state.inbox ? "defer-notification" : undefined;
    const result = await this.chat.restoreCloud({ direction: outgoing ? "outgoing" : "incoming", peerNumber: peer,
      peerName: this.community.adapter.getMemberName(peer), content: envelope.text, sentAt: envelope.createdAt,
      includeRoom: !!envelope.roomName, ...(envelope.roomName ? { roomName: envelope.roomName } : {}) }, {
      id: outgoing ? `cloud-out:${envelope.clientMessageId}` : `cloud-in:${envelope.id}`,
      cloudId: envelope.id, cloudSequence: envelope.sequence, ...(this.community.directRecovery ? { cloudGeneration: this.community.directRecovery.generation } : {}), clientMessageId: envelope.clientMessageId, ...(envelope.mentions ? { cloudMentions: envelope.mentions } : {}),
      ...(envelope.mediaIds?.length ? { cloudMediaIds: [...envelope.mediaIds] } : {}),
      ...(envelope.audioIds?.length ? { cloudAudioIds: [...envelope.audioIds] } : {}),
      ...(outgoing ? { delivery, deliveryError: "" } : {}),
    }, outgoing || envelope.sequence <= readCursor, current, source === "history", inbox);
    if (!current() || !result) return;
    if (outgoing && this.#state.outgoing.some(m => m.peer === peer && m.clientMessageId === envelope.clientMessageId)) {
      await this.#commit(() => {
        if (!current()) return;
        const queued = this.#state.outgoing.find(m => m.peer === peer && m.clientMessageId === envelope.clientMessageId);
        if (!queued) return;
        queued.serverId = envelope.id; delete queued.recoveryHeld; queued.failed = false;
        if (envelope.state === "delivered") this.#remove(queued);
      });
    }
    return result;
  }
  async loadHistory(peer: number, older = false): Promise<void> {
    if (!this.historyState(peer).available) return Promise.resolve();
    await this.#commit();
    const state = this.#histories.get(peer) ?? { loaded: false, cursor: 0, newest: 0, hasOlder: true, error: "" };
    this.#histories.set(peer, state);
    if (state.task) return state.task;
    if (older && state.loaded && !state.hasOlder) return Promise.resolve();
    const guard = this.#historyCurrent(peer), current = () => guard() && this.#histories.get(peer) === state;
    const cursor = older && state.loaded ? state.cursor : 0;
    const task = (async () => {
      state.error = "";
      const page = await this.#request<HistoryPage>("GET", `/v1/direct/${peer}/messages?limit=40&direction=backward&cursor=${cursor}`);
      if (!current()) return;
      this.#validatePage(page, cursor, false, peer);
      for (const envelope of page.items) await this.#restore(envelope, page.readCursor, page.peerReadCursor, current, "history");
      if (!current()) return;
      // Delivery follows successful capture; history reads alone never produce read receipts.
      const incoming = page.items.filter(e => e.recipient === this.community.client.memberNumber && e.state === "sent");
      if (incoming.length) await this.#request("POST", "/v1/direct/acknowledge", { ids: incoming.map(e => e.id) });
      if (!current()) return;
      state.cursor = page.cursor; state.newest = Math.max(state.newest, ...page.items.map(e => e.sequence));
      state.hasOlder = page.nextCursor !== null; state.loaded = true;
    })().catch(error => {
      if (!current()) return;
      state.error = "Cloud history could not load. Retry when connected.";
      throw error;
    }).finally(() => { if (state.task === task) state.task = undefined; });
    state.task = task; return task;
  }
  #validatePage(page: HistoryPage, cursor: number, forward: boolean, peer: number): void {
    const own = this.community.client.memberNumber;
    if (!Array.isArray(page.items) || page.items.length > 40 || !Number.isSafeInteger(page.cursor) || page.cursor < 0 ||
      !Number.isSafeInteger(page.readCursor) || page.readCursor < 0 || !Number.isSafeInteger(page.peerReadCursor) || page.peerReadCursor < 0 ||
      page.items.some((e, i) => !(e.sender === own && e.recipient === peer || e.sender === peer && e.recipient === own) ||
        i > 0 && e.sequence <= page.items[i - 1]!.sequence || (forward ? e.sequence <= cursor : cursor > 0 && e.sequence >= cursor)) ||
      page.cursor !== (page.items.length ? (forward ? page.items.at(-1)!.sequence : page.items[0]!.sequence) : cursor) ||
      page.nextCursor !== null && (page.nextCursor !== page.cursor || !page.items.length)) throw new Error("Invalid Direct history page");
    for (const envelope of page.items) this.#validateEnvelope(envelope);
  }
  async #restoreConversations(): Promise<void> {
    if (!this.community.directHistory) return;
    const current = this.#historyCurrent();
    let cursor = 0;
    for (let n = 0; n < 50 && current(); n++) {
      const page = await this.#request<{ items: Array<{ peer: number; latest: Envelope; readCursor: number; peerReadCursor: number }>; nextCursor: number | null }>("GET", `/v1/direct/conversations?limit=40&cursor=${cursor}`);
      if (!current()) return;
      if (page.nextCursor !== null && (!Number.isSafeInteger(page.nextCursor) || page.nextCursor <= cursor)) throw new Error("Direct conversation pagination did not advance");
      for (const item of page.items) {
        const guard = this.#historyCurrent(item.peer), valid = () => current() && guard();
        if (!(item.latest.sender === item.peer || item.latest.recipient === item.peer)) throw new Error("Invalid Direct conversation");
        const result = await this.#restore(item.latest, item.readCursor, item.peerReadCursor, valid, "summary");
        if (!valid()) return;

        const state = this.#histories.get(item.peer);
        if (state?.loaded && !state.task && item.latest.sequence > state.newest) {
          const pageCurrent = () => valid() && this.#histories.get(item.peer) === state;
          // Fill gaps from other devices without resetting the backward paging boundary.
          for (let p = 0; p < 25 && pageCurrent(); p++) {
            const more = await this.#request<HistoryPage>("GET", `/v1/direct/${item.peer}/messages?limit=40&direction=forward&cursor=${state.newest}`);
            if (!pageCurrent()) break;
            this.#validatePage(more, state.newest, true, item.peer);
            for (const envelope of more.items) await this.#restore(envelope, more.readCursor, more.peerReadCursor, pageCurrent, "history");
            if (!pageCurrent()) break;
            state.newest = more.cursor;
            if (more.nextCursor === null) break;
          }
          this.#changed(item.peer);
        } else if (result?.fresh) this.#changed(item.peer);
      }
      if (page.items.some(item => !this.#state.cloudPeers.includes(item.peer))) await this.#commit(() => {
        if (current()) this.#state.cloudPeers = [...new Set([...this.#state.cloudPeers, ...page.items.map(item => item.peer)])].slice(-2000);
      });
      if (page.nextCursor === null) return;
      cursor = page.nextCursor;
    }
  }
  // Recovery runs only after unfinished work fails. Successful catch-up stops it;
  // there is no idle poll and ambiguous sends always retain their original ID.
  #scheduleRetry(error?: unknown): void {
    if (this.#closed || !this.community.client.connected || !this.community.supported || !this.community.directEnabled) return;
    if (error instanceof CloudError && error.status >= 400 && error.status < 500 && ![408, 429].includes(error.status)) return;
    this.#retryGeneration++;
    const serverDelay = error instanceof CloudError ? error.retryAfterMs : 0;
    this.#retryNotBefore = Math.max(this.#retryNotBefore, Date.now() + Math.max(serverDelay, this.community.client.retryDelay ?? 0));
    if (this.#retryTimer !== undefined) return;
    const backoff = Math.min(60000, 5000 * 2 ** Math.min(this.#retryAttempt++, 4));
    const retry = () => {
      const remaining = this.#retryNotBefore - Date.now();
      if (remaining > 0) { this.#retryTimer = setTimeout(retry, remaining); return; }
      this.#retryTimer = undefined;
      void this.sync().catch(() => {});
    };
    this.#retryTimer = setTimeout(retry, Math.max(backoff, this.#retryNotBefore - Date.now()));
  }
  #cloudRoute(peer: number, unregistered = false): boolean {
    const previous = this.#state.cloudPeers.includes(peer);
    const relation = this.community.supported && this.community.directEnabled
      ? this.community.relationships.get(peer) : undefined;
    if (this.#restricted(peer) || this.#state.outgoing.some(message => message.peer === peer)) return true;
    if (relation?.state === "revoked" || relation?.state === "declined" || relation?.state === "cancelled") return true;
    if (relation?.directMessages && (relation.canMessage || relation.canMessageMatch === true)) return true;
    // A native friend can receive an ordinary BC Beep without Cloud friendship.
    // Keep an established private thread on Cloud while that peer still supports it.
    if ((relation || unregistered) && (!previous || !relation?.directMessages || unregistered)) {
      const adapter = this.community.adapter;
      if (adapter.isKnownFriend?.(peer) || nativeFriendSnapshotIsFresh(adapter) && adapter.getOnlineFriend?.(peer)) return false;
    }
    return previous || !unregistered && !!relation?.directMessages;
  }
  shouldUse(peer: number): boolean {
    try { this.#loadQueue(); } catch { return true; }
    return this.#cloudRoute(peer) || typeof indexedDB !== "undefined" && !this.#canonicalLoaded;
  }
  // Positive routes can send immediately. A native fallback requires a current,
  // authoritative negative decision even when the localStorage mirror is missing.
  deliveryRoute(peer: number, unregistered = false): boolean | Promise<boolean> {
    if (this.#cloudRoute(peer, unregistered)) return true;
    return this.#commit(() => this.#cloudRoute(peer, unregistered), "local-read");
  }
  #restricted(peer: number): boolean {
    return this.community.client.isProfileBlocked?.(peer) === true ||
      (this.community.adapter.getPlayerRelationships?.(peer) ?? []).some(kind => kind === "blacklist" || kind === "ghosted");
  }
  canUse(peer: number): boolean {
    const relation = this.community.relationships.get(peer);
    if (!this.community.supported || !this.community.directEnabled || !relation?.directMessages) return false;
    return !this.#restricted(peer) && (relation.canMessage || relation.canMessageMatch === true);
  }
  async send(peer: number, name: string, text: string, roomName?: string, mediaIds: string[] = [], audioIds: string[] = []): Promise<LinkMessage> {
    if (this.options.sendingEnabled?.() === false) throw new Error("Direct chat is turned off in your settings.");
    if (!this.canUse(peer)) throw new Error("Direct messaging requires a confirmed Cloud friendship or a current mutual like.");
    if (!validMediaIds(mediaIds) || (!text.trim() && !mediaIds.length && !audioIds.length) || !validMediaIds(audioIds) || audioIds.length > 1) throw new Error("Choose an attachment or write a message.");
    if (audioIds.length && !this.community.messageAudio) throw new Error("Audio messages require the updated Cloud server.");
    if (mediaIds.length && !this.community.directMessageMedia) throw new Error("Private Direct images require the updated Cloud server.");
    const clientMessageId = crypto.randomUUID(), localId = `cloud-out:${clientMessageId}`, createdAt = Date.now();
    const queued: Outgoing = { peer, name, localId, clientMessageId, text, ...(mediaIds.length ? { mediaIds: [...mediaIds] } : {}), ...(audioIds.length ? { audioIds: [...audioIds] } : {}), createdAt, ...(roomName ? { roomName } : {}) };
    // Persist stable identity before any network side effect.
    let queueConfirmed = true;
    this.#preparing.add(localId);
    try {
      await this.#commit(() => {
        if (!this.canUse(peer) || this.options.sendingEnabled?.() === false) throw new Error("Direct messaging is unavailable for this conversation.");
        if (this.#state.outgoing.length >= 100) throw new Error("The local delivery queue is full. Wait for delivery or stop retrying failed messages first.");
        this.#state.outgoing.push(queued);
        this.#state.cloudPeers = [...new Set([...this.#state.cloudPeers, peer])].slice(-2000);
      });
    } catch (error) {
      if (!(error instanceof DirectQueueWriteError && error.uncertain)) {
        this.#preparing.delete(localId);
        if (error instanceof DirectQueueWriteError) throw new Error("Cannot save the local delivery queue. Message has not been sent.");
        throw error;
      }
      queueConfirmed = false;
    }
    let message: LinkMessage;
    let captured = false;
    try {
      ({ message } = await this.#captureOutgoing(queued));
      captured = true;
    }
    catch {
      let rolledBack = false;
      try {
        rolledBack = await this.#commit(() => {
          if (!this.#state.outgoing.includes(queued) || queued.attempted || queued.serverId || queued.recoveryHeld) return false;
          this.#remove(queued);
          return true;
        });
      } catch { /* The durable identity can still be owned by another tab. */ }
      if (rolledBack) throw new Error("Could not save your outgoing message. It has not been sent.");
      // The durable queue still owns this ID. Reporting an unsent draft here
      // would let the composer create a second send while this one can recover.
      message = { id: localId, clientMessageId, direction: "outgoing", peerNumber: peer, peerName: name,
        content: text, sentAt: createdAt, includeRoom: !!roomName, ...(roomName ? { roomName } : {}),
        read: true, ...(mediaIds.length ? { cloudMediaIds: [...mediaIds] } : {}), ...(audioIds.length ? { cloudAudioIds: [...audioIds] } : {}), delivery: "waiting", deliveryError: "Saved in the local delivery queue. Waiting for chat storage." };
    } finally { this.#preparing.delete(localId); }
    this.#changed(peer, message);
    if (queueConfirmed) void this.#transmit(queued, captured).catch(error => this.#scheduleRetry(error));
    else this.#scheduleRetry();
    return message;
  }
  #captureOutgoing(queued: Outgoing): Promise<{ message: LinkMessage; fresh: boolean }> {
    return this.chat.captureCloud({ direction: "outgoing", peerNumber: queued.peer, peerName: queued.name, content: queued.text,
      sentAt: queued.createdAt, includeRoom: !!queued.roomName, ...(queued.roomName ? { roomName: queued.roomName } : {}) },
      { id: queued.localId, clientMessageId: queued.clientMessageId, ...(queued.mediaIds?.length ? { cloudMediaIds: [...queued.mediaIds] } : {}), ...(queued.audioIds?.length ? { cloudAudioIds: [...queued.audioIds] } : {}), delivery: "waiting" }, false);
  }
  async retry(localId: string): Promise<void> {
    if (this.options.sendingEnabled?.() === false) throw new Error("Direct chat is turned off in your settings.");
    const queued = await this.#commit(() => {
      const row = this.#state.outgoing.find(m => m.localId === localId); if (!row) return;
      if (row.recoveryHeld) { delete row.serverId; delete row.recoveryHeld; }
      row.failed = false;
      return row;
    });
    if (!queued) return;
    const updated = await this.chat.updateDelivery(queued.peer, queued.localId, { delivery: "waiting", deliveryError: "" });
    this.#changed(queued.peer, updated);
    await this.#transmit(queued);
  }
  #readyToTransmit(queued: Outgoing): boolean {
    if (this.#closed || !this.community.client.connected || !this.community.directEnabled || this.options.sendingEnabled?.() === false) return false;
    if (!this.#state.outgoing.includes(queued) || queued.recoveryHeld || queued.serverId || queued.failed) return false;
    if (Date.now() < this.#retryNotBefore) { this.#scheduleRetry(); return false; }
    return true;
  }
  #transmit(queued: Outgoing, captured = false): Promise<void> {
    if (this.#preparing.has(queued.localId) || !this.#readyToTransmit(queued)) return Promise.resolve();
    if (this.#sending.has(queued.localId)) return this.#sending.get(queued.localId)!;
    const task = (async () => {
      if (Date.now() - queued.createdAt > 30 * 86400000) {
        await this.#commit(() => { if (this.#readyToTransmit(queued)) this.#remove(queued); });
        const updated = await this.chat.updateDelivery(queued.peer, queued.localId, { delivery: "failed", deliveryError: "Delivery window expired" });
        this.#changed(queued.peer, updated); return;
      }
      const epoch = this.#recoveryEpoch, generation = this.community.directRecovery?.generation;
      const current = () => !this.#closed && epoch === this.#recoveryEpoch &&
        generation === this.community.directRecovery?.generation && this.#state.outgoing.includes(queued);
      let updated: LinkMessage | undefined;
      try {
        // Live sends already committed their row. A recovered queue may still need it.
        if (!captured) {
          if (this.#restricted(queued.peer)) throw new CloudError("direct_recipient_unavailable", 403);
          const { message } = await this.#captureOutgoing(queued);
          if (!current() || !this.#readyToTransmit(queued)) return;
          // A reload can interrupt the send or history import after the confirmed
          // chat row is saved but before its acknowledgement reaches the queue.
          const { cloudId, cloudSequence, delivery } = message;
          if (message.direction === "outgoing" && message.peerNumber === queued.peer &&
              message.clientMessageId === queued.clientMessageId && message.sentAt === queued.createdAt &&
              message.cloudGeneration === generation && cloudId && validMediaIds([cloudId]) &&
              cloudSequence !== undefined && Number.isSafeInteger(cloudSequence) && cloudSequence > 0 &&
              (delivery === "sent" || delivery === "delivered" || delivery === "read")) {
            return this.#commit(() => {
              if (!current() || !this.#readyToTransmit(queued)) return;
              if (delivery === "sent") queued.serverId = cloudId;
              else this.#remove(queued);
            });
          }
        }
        // A different tab may have cancelled this entry or held it during recovery.
        // Persist the attempt of a replay before it can race the creator's capture rollback.
        if (!captured && !queued.attempted) await this.#commit(() => {
          if (current() && this.#readyToTransmit(queued)) queued.attempted = true;
        });
        const attempt = await this.#commit(() => {
          if (!current() || !this.#readyToTransmit(queued)) return;
          if (this.#restricted(queued.peer)) throw new CloudError("direct_recipient_unavailable", 403);
          return { response: this.#request<Envelope>("POST", `/v1/direct/${queued.peer}/messages`, {
            clientMessageId: queued.clientMessageId, text: queued.text, ...(queued.mediaIds?.length ? { mediaIds: queued.mediaIds } : {}), ...(queued.audioIds?.length ? { audioIds: queued.audioIds } : {}), createdAt: queued.createdAt, ...(queued.roomName ? { roomName: queued.roomName } : {}),
          }).then(result => ({ result }), error => ({ error })) };
        }, "read");
        if (!attempt) return;
        const response = await attempt.response;
        if ("error" in response) throw response.error;
        const result = response.result;
        await this.#commit();
        if (!current()) return;
        // Only an acknowledgement of this operation can confirm it. An incomplete
        // or mismatched reply has the same retry semantics as a lost response.
        if (!result || !validMediaIds([result.id]) || !Number.isSafeInteger(result.sequence) || result.sequence <= 0 ||
          result.clientMessageId !== queued.clientMessageId || result.sender !== this.community.client.memberNumber ||
          result.recipient !== queued.peer || result.createdAt !== queued.createdAt || !["sent", "delivered", "expired", "revoked"].includes(result.state) ||
          result.mentions !== undefined && (!Array.isArray(result.mentions) || result.mentions.length > 40 || result.mentions.some(m =>
            !m || !Number.isSafeInteger(m.memberNumber) || m.memberNumber <= 0 || typeof m.username !== "string" || !/^[a-z0-9_]{3,24}$/u.test(m.username) ||
            !Number.isSafeInteger(m.start) || !Number.isSafeInteger(m.end) || m.start < 0 || m.end <= m.start || m.end > queued.text.length)))
          throw new Error("Invalid Direct send confirmation");
        const failed = result.state === "revoked" || result.state === "expired";
        updated = await this.chat.updateDelivery(queued.peer, queued.localId, { cloudId: result.id, cloudSequence: result.sequence, ...(this.community.directRecovery ? { cloudGeneration: this.community.directRecovery.generation } : {}), ...(result.mentions ? { cloudMentions: result.mentions } : {}),
          delivery: failed ? "failed" : result.state === "delivered" ? "delivered" : "sent", deliveryError: failed ? "Delivery permission or retention expired" : "" });
        if (!current()) return;
        const confirmed = await this.#commit(() => {
          if (!current()) return false;
          queued.serverId = result.id; queued.failed = failed;
          if (result.state === "delivered" || failed) this.#remove(queued);
          return true;
        }).catch(error => {
          // The confirmed chat row can reconcile this queue write on the next sync.
          this.#scheduleRetry(error);
          return false;
        });
        if (!confirmed) return;
      } catch (error) {
        const definiteFailure = error instanceof CloudError && [400, 403, 404, 409, 413].includes(error.status);
        const pending = await this.#commit(() => {
          if (!current() || queued.serverId || queued.recoveryHeld) return false;
          queued.failed = definiteFailure; return true;
        });
        if (!pending) return;
        if (!definiteFailure) this.#scheduleRetry(error);
        updated = await this.chat.updateDelivery(queued.peer, queued.localId, { delivery: definiteFailure ? "failed" : "waiting",
          deliveryError: error instanceof CloudError && error.code === "too_many_mentions" ? "Use up to 10 different usernames and 40 mentions in one message." : definiteFailure ? "Delivery is unavailable. Check your friendship or mutual like and retry." : "Not confirmed. Retry with the same message ID when connected." });
        if (updated) this.#changed(queued.peer, updated);
        return;
      }
      if (updated) this.#changed(queued.peer, updated);
    })().finally(() => { this.#sending.delete(queued.localId); });
    this.#sending.set(queued.localId, task); return task;
  }
  sync(): Promise<void> {
    if (this.#closed || !this.community.supported || !this.community.directEnabled || !this.community.client.connected) return Promise.resolve();
    if (Date.now() < this.#retryNotBefore) return Promise.resolve();
    this.#inboxPending = true;
    if (this.#task) {
      // Live events can arrive while background history, reads or an unrelated send is stalled.
      void this.#syncInbox().catch(error => this.#scheduleRetry(error));
      void this.#syncReceipts().catch(error => this.#scheduleRetry(error));
      return this.#task;
    }
    clearTimeout(this.#syncTimer);
    const retryGeneration = this.#retryGeneration;
    // Register the shared task before starting I/O that can synchronously signal a session change.
    const task = Promise.resolve().then(async () => {
      for (let pass = 0; pass < 3; pass++) {
        if (this.#closed || !this.community.supported || !this.community.directEnabled || !this.community.client.connected || Date.now() < this.#retryNotBefore) break;
        this.#syncAgain = false; await this.#sync();
        if (!this.#syncAgain || this.#closed || !this.community.client.connected) break;
      }
      if (retryGeneration === this.#retryGeneration && !this.#state.outgoing.some(queued => !queued.serverId && !queued.failed)) {
        clearTimeout(this.#retryTimer); this.#retryTimer = undefined;
        this.#retryAttempt = 0; this.#retryNotBefore = 0;
      }
    }).catch(error => { this.#scheduleRetry(error); throw error; }).finally(() => {
      if (this.#task !== task) return;
      this.#task = undefined;
      // A hint arriving after an inbox read is not lost just because catch-up is in flight.
      // One bounded follow-up services the event burst; there is no idle or per-peer poll.
      if (this.#syncAgain && !this.#closed && this.#retryTimer === undefined) this.#syncTimer = setTimeout(() => { void this.sync().catch(() => {}); }, 1000);
    });
    this.#task = task; return task;
  }
  async #sync(): Promise<void> {
    await this.#commit();
    const epoch = this.#recoveryEpoch;
    for (const queued of this.#state.outgoing.filter(m => m.recoveryHeld)) {
      const updated = await this.chat.updateDelivery(queued.peer, queued.localId, { delivery: "failed", deliveryError: "Cloud was restored. This send is paused. Retry explicitly with the same message ID if needed." });
      if (epoch !== this.#recoveryEpoch || this.#closed) return;
      this.#changed(queued.peer, updated);
    }
    // Read checks can be patched while inbox catch-up or an outgoing POST is pending.
    // Capture both outcomes immediately so a slow inbox cannot leave a rejection unhandled.
    const inbox = this.#syncInbox();
    const receipts = this.#syncReceipts().then(unresolved => ({ unresolved }), error => ({ error }));
    if (!await inbox || this.#closed || epoch !== this.#recoveryEpoch) return;
    // A receipt whose stable server ID was not known yet is replayed after its send
    // is reconciled. Already identified messages never wait for these POST requests.
    for (const queued of [...this.#state.outgoing]) {
      if (this.#closed || epoch !== this.#recoveryEpoch) return;
      await this.#transmit(queued);
    }
    const receiptResult = await receipts;
    if (this.#closed || epoch !== this.#recoveryEpoch) return;
    if ("error" in receiptResult) throw receiptResult.error;
    if (Date.now() < this.#retryNotBefore) return;
    if (receiptResult.unresolved) await this.#syncReceipts();
    await this.#flushReads();
    if (Date.now() < this.#retryNotBefore) return;
    const reads = await this.#request<{ items: Array<{ scope: string; cursor: number }> }>("GET", "/v1/read-cursors");
    if (this.#closed || epoch !== this.#recoveryEpoch) return;
    for (const read of reads.items) if (read.scope.startsWith("direct:")) await this.chat.reconcileCloudRead(Number(read.scope.slice(7)), read.cursor, this.#state.recoveryGeneration);
    await this.#restoreConversations();
    this.#changed();
  }
  #syncInbox(): Promise<boolean> {
    if (this.#inboxTask) return this.#inboxTask;
    const task = this.#readInbox().finally(() => { this.#inboxTask = undefined; });
    this.#inboxTask = task;
    return task;
  }
  async #readInbox(): Promise<boolean> {
    if (!this.#inboxPending) return true;
    if (this.#closed || !this.community.supported || !this.community.directEnabled || !this.community.client.connected) return false;
    await this.#commit();
    const client = this.community.client, epoch = this.#recoveryEpoch;
    // Coalesce hints while the page and its acknowledgement are pending, preserving the per-pass work bound.
    for (let pageCount = 0, snapshots = 0; this.#inboxPending && pageCount < 25 && snapshots < 3; pageCount++) {
      if (this.#closed || epoch !== this.#recoveryEpoch || Date.now() < this.#retryNotBefore) return false;
      this.#inboxPending = false;
      const useHistory = this.community.directHistory, inboxCurrent = this.#historyCurrent();
      const page = await this.#request<{ items: Envelope[]; cursor: number; nextCursor: number | null }>("GET", `/v1/direct/inbox?limit=40&cursor=${this.#state.inbox}`);
      if (this.#closed || epoch !== this.#recoveryEpoch || useHistory && !inboxCurrent()) return false;
      const visible = page.items.filter(envelope => !this.#restricted(envelope.sender));
      for (const envelope of visible) {
        if (envelope.recipient !== client.memberNumber || typeof envelope.text !== "string" || (envelope.mediaIds !== undefined && !validMediaIds(envelope.mediaIds)) || (envelope.audioIds !== undefined && (!validMediaIds(envelope.audioIds) || envelope.audioIds.length > 1))) throw new Error("Invalid Direct envelope");
        if (useHistory) {
          const guard = this.#historyCurrent(envelope.sender), current = () => inboxCurrent() && guard();
          const result = await this.#restore(envelope, envelope.readCursor ?? 0, 0, current, "inbox");
          if (result?.fresh) this.#changed(envelope.sender);
          if (result?.notifyInbox && envelope.state === "sent") this.#incoming(result.message);
        } else {
          const { message, fresh } = await this.chat.captureCloud({ direction: "incoming", peerNumber: envelope.sender,
            peerName: this.community.adapter.getMemberName(envelope.sender), content: envelope.text, sentAt: envelope.createdAt,
            includeRoom: !!envelope.roomName, ...(envelope.roomName ? { roomName: envelope.roomName } : {}) },
          { id: `cloud-in:${envelope.id}`, cloudId: envelope.id, cloudSequence: envelope.sequence, ...(this.community.directRecovery ? { cloudGeneration: this.community.directRecovery.generation } : {}), clientMessageId: envelope.clientMessageId, ...(envelope.mentions ? { cloudMentions: envelope.mentions } : {}), ...(envelope.mediaIds?.length ? { cloudMediaIds: [...envelope.mediaIds] } : {}), ...(envelope.audioIds?.length ? { cloudAudioIds: [...envelope.audioIds] } : {}) }, this.options.active(envelope.sender));
          if (this.#closed || epoch !== this.#recoveryEpoch) return false;
          // Show each captured message immediately. An acknowledgement failure or a
          // later storage error in this page must not hide messages already received.
          if (fresh) { this.#changed(message.peerNumber, message); this.#incoming(message); }
        }
      }
      if (this.#closed || epoch !== this.#recoveryEpoch || useHistory && !inboxCurrent()) return false;
      // A parallel receipt request may have established a server cooldown.
      if (Date.now() < this.#retryNotBefore) return false;
      // Acknowledge only after local capture, never when the server merely saved it.
      if (visible.length) await this.#request("POST", "/v1/direct/acknowledge", { ids: visible.map(item => item.id) });
      if (this.#closed || epoch !== this.#recoveryEpoch) return false;
      await this.#commit(() => { if (epoch === this.#recoveryEpoch) this.#state.inbox = Math.max(this.#state.inbox, page.cursor); });
      if (page.nextCursor === null) snapshots++;
      else this.#inboxPending = true;
    }
    if (this.#inboxPending) this.#syncAgain = true;
    return true;
  }
  #syncReceipts(): Promise<boolean> {
    if (this.#closed || !this.community.supported || !this.community.directEnabled || !this.community.client.connected || Date.now() < this.#retryNotBefore)
      return Promise.resolve(false);
    if (this.#receiptTask) { this.#receiptAgain = true; return this.#receiptTask; }
    clearTimeout(this.#receiptTimer);
    const task = (async () => {
      for (let pass = 0; pass < 3; pass++) {
        this.#receiptAgain = false;
        if (await this.#readReceipts()) return true;
        if (!this.#receiptAgain || this.#closed || !this.community.client.connected) break;
      }
      return false;
    })().finally(() => {
      this.#receiptTask = undefined;
      // Preserve a hint that raced a receipt response without waiting for inbox catch-up.
      if (this.#receiptAgain && !this.#closed && this.#retryTimer === undefined)
        this.#receiptTimer = setTimeout(() => { void this.#syncReceipts().catch(error => this.#scheduleRetry(error)); }, 1000);
    });
    this.#receiptTask = task;
    return task;
  }
  async #readReceipts(): Promise<boolean> {
    await this.#commit();
    const epoch = this.#recoveryEpoch;
    for (let n = 0; n < 25 && !this.#closed; n++) {
      const page = await this.#request<{ items: Array<{ messageId: string; recipient?: number; state: string }>; cursor: number; nextCursor: number | null }>("GET", `/v1/direct/receipts?limit=40&cursor=${this.#state.receipts}`);
      if (this.#closed || epoch !== this.#recoveryEpoch) return false;
      let unresolved = false;
      for (const receipt of page.items) {
        if (this.#closed || epoch !== this.#recoveryEpoch) return false;
        const queued = this.#state.outgoing.find(m => m.serverId === receipt.messageId);
        const peer = queued?.peer ?? receipt.recipient;
        if (!peer) {
          unresolved ||= this.#state.outgoing.some(m => !m.serverId);
          continue;
        }
        if (receipt.state === "read") {
          const updated = await this.chat.reconcileCloudReceipt(peer, receipt.messageId, "read");
          if (updated) this.#changed(peer, updated);
          else unresolved ||= this.#state.outgoing.some(m => m.peer === peer && !m.serverId);
          continue;
        }
        if (!["delivered", "revoked", "expired"].includes(receipt.state)) continue;
        const delivery = receipt.state === "delivered" ? "delivered" : "failed";
        const updated = queued
          ? await this.chat.updateDelivery(peer, queued.localId, { delivery,
            deliveryError: delivery === "delivered" ? "" : "Delivery permission or retention expired" })
          : delivery === "delivered"
            ? await this.chat.reconcileCloudReceipt(peer, receipt.messageId, "delivered")
            : undefined;
        if (this.#closed || epoch !== this.#recoveryEpoch) return false;
        if (queued) await this.#commit(() => { if (epoch === this.#recoveryEpoch && queued.serverId === receipt.messageId) this.#remove(queued); });
        if (updated) this.#changed(peer, updated);
        else unresolved ||= this.#state.outgoing.some(m => m.peer === peer && !m.serverId);
      }
      // Never advance past a receipt while its send is still ambiguous. It can be
      // safely replayed on reconnect; reconciliation is idempotent.
      if (this.#closed || epoch !== this.#recoveryEpoch) return false;
      if (unresolved) return true;
      await this.#commit(() => { if (epoch === this.#recoveryEpoch) this.#state.receipts = Math.max(this.#state.receipts, page.cursor); });
      if (page.nextCursor === null) break;
      if (n === 24) this.#receiptAgain = true;
    }
    return false;
  }
  destroy(): void { this.#closed = true; this.#historyEpoch++; for (const peer of this.#histories.keys()) this.chat.releaseCloudHistory(peer); this.#histories.clear(); clearTimeout(this.#readTimer); clearTimeout(this.#receiptTimer); clearTimeout(this.#syncTimer); clearTimeout(this.#retryTimer); this.chat.onCloudRead = undefined; for (const fn of this.#unsubscribers.splice(0)) fn(); }
}
