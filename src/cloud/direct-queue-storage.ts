import { MemoryKeyValueStorage, type KeyValueStorage } from "../core/settings";
import { scopePersistenceName } from "../core/storage-scope";

export class DirectQueueWriteError extends Error {
  constructor(readonly uncertain: boolean) {
    super(uncertain ? "Cannot confirm the local Direct queue write." : "Could not save the local Direct queue.");
  }
}

const databases = new WeakMap<IDBFactory, Promise<IDBDatabase>>();
const storeName = "queues";

function openLockDatabase(factory: IDBFactory): Promise<IDBDatabase> {
  const pending = databases.get(factory);
  if (pending) return pending;
  const task = new Promise<IDBDatabase>((resolve, reject) => {
    const open = factory.open(scopePersistenceName("kikilink-direct-queues"), 1);
    let blocked = false;
    open.onupgradeneeded = () => {
      if (!open.result.objectStoreNames.contains(storeName)) open.result.createObjectStore(storeName);
    };
    open.onblocked = () => { blocked = true; reject(new Error("Direct queue coordination is blocked.")); };
    open.onerror = () => reject(open.error ?? new Error("Direct queue coordination is unavailable."));
    open.onsuccess = () => {
      const db = open.result;
      if (blocked) { db.close(); return; }
      const forget = () => { if (databases.get(factory) === task) databases.delete(factory); };
      db.onversionchange = () => { forget(); db.close(); };
      db.onclose = forget;
      resolve(db);
    };
  });
  databases.set(factory, task);
  void task.catch(() => { if (databases.get(factory) === task) databases.delete(factory); });
  return task;
}

// Firefox commits a localStorage snapshot at the end of its browser task. Resolve a
// Web Lock only after that checkpoint, or the next tab can read the preceding snapshot.
function storageCheckpoint(): Promise<void> {
  return new Promise(resolve => {
    const channel = new MessageChannel();
    channel.port1.onmessage = () => {
      channel.port1.close(); channel.port2.close(); resolve();
    };
    channel.port2.postMessage(null);
  });
}

export class DirectQueueStorage {
  readonly #lockName: string;
  #transaction: { value: string | null; changed: boolean } | undefined;
  constructor(private readonly storage: KeyValueStorage, private readonly key: string, scope = key) {
    this.#lockName = scopePersistenceName(`kikilink-direct-write:${scope}`);
  }

  read(key = this.key): string | null {
    if (key === this.key && this.#transaction) return this.#transaction.value;
    return this.#physicalRead(key);
  }

  #physicalRead(key: string): string | null {
    const result = this.storage.getPersistedItemResult?.(key) ?? this.storage.getItemResult?.(key);
    if (!result) return this.storage.getItem(key);
    if (!result.ok) throw new Error("Cannot read the local Direct queue.");
    return result.value;
  }

  write(value: string, key = this.key, previous = this.read(key)): void {
    if (value === previous) return;
    if (key === this.key && this.#transaction) {
      this.#transaction.value = value;
      this.#transaction.changed = true;
      return;
    }
    this.#physicalWrite(value, key, previous);
  }

  #physicalWrite(value: string, key: string, previous: string | null): void {
    if (value === previous) return;
    try {
      if (this.storage.setItemVerified) { this.storage.setItemVerified(key, value); return; }
      this.storage.setItem(key, value);
    } catch { /* A backing store can throw after committing the bytes. Verify before deciding. */ }
    let actual: string | null;
    try { actual = this.#physicalRead(key); }
    catch { throw new DirectQueueWriteError(true); }
    if (actual !== value) throw new DirectQueueWriteError(actual !== previous);
  }

  /** The callback reads, mutates and stages queue bytes synchronously. Callers await the
   * committed transaction before performing account, chat-history or network side effects. */
  async runExclusive<T>(operation: () => T): Promise<T> {
    // Independent browser processes can observe stale localStorage snapshots even after
    // acquiring an exclusive lock. Store and read the authoritative head in the very same
    // IDB transaction as its replacement. Existing queue bytes seed the first transaction.
    if (typeof indexedDB !== "undefined") {
      const db = await openLockDatabase(indexedDB);
      return new Promise<T>((resolve, reject) => {
        const tx = db.transaction(storeName, "readwrite");
        const store = tx.objectStore(storeName);
        const head = store.get(this.#lockName);
        let result: T;
        let committedValue: string | undefined;
        head.onsuccess = () => {
          try {
            if (head.result !== undefined && typeof head.result !== "string") throw new Error("Invalid local Direct queue.");
            const previous: string | null = head.result ?? this.#physicalRead(this.key);
            const state = { value: previous, changed: false };
            this.#transaction = state;
            result = operation();
            if ((state.changed || head.result === undefined) && state.value !== null) {
              committedValue = state.value;
              store.put(state.value, this.#lockName);
            }
          } catch (error) {
            tx.abort(); reject(error);
          } finally { this.#transaction = undefined; }
        };
        tx.onabort = () => reject(tx.error ?? new Error("Cannot commit the local Direct queue."));
        tx.oncomplete = () => {
          // Maintain the existing device copy for earlier clients. A restricted or full
          // localStorage cannot invalidate a confirmed IDB commit or replay its operation.
          if (committedValue !== undefined) {
            try { this.#physicalWrite(committedValue, this.key, this.#physicalRead(this.key)); }
            catch { /* The next current client reads the committed IDB head. */ }
          }
          resolve(result);
        };
      });
    }
    if (typeof navigator !== "undefined" && typeof navigator.locks?.request === "function")
      return navigator.locks.request(this.#lockName, async () => {
        try { return operation(); }
        finally { await storageCheckpoint(); }
      });
    // A memory adapter is private to one JavaScript realm. Synchronous microtasks serialize
    // even reentrant submissions there. Shared browser storage requires cross-tab coordination.
    if (this.storage instanceof MemoryKeyValueStorage) return Promise.resolve().then(operation);
    throw new Error("Cannot coordinate Direct writes in this browser.");
  }
}
