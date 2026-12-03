import { afterEach, expect, it, vi } from 'vitest';
import { MemoryKeyValueStorage, type KeyValueStorage } from '../src/core/settings';
import { DirectQueueStorage, DirectQueueWriteError } from '../src/cloud/direct-queue-storage';

afterEach(() => vi.unstubAllGlobals());

it('uses the physical queue and supports recovery copies without mutating the original', () => {
  const raw = new Map<string, string>([['queue', 'old']]);
  const storage: KeyValueStorage = {
    getItem: () => 'stale mirror', getPersistedItemResult: key => ({ ok: true, value: raw.get(key) ?? null }),
    setItem(key, value) { raw.set(key, value); }, removeItem(key) { raw.delete(key); },
  };
  const queue = new DirectQueueStorage(storage, 'queue');
  queue.write(queue.read()!, 'backup');
  expect(queue.read('backup')).toBe('old');
  queue.write('new');
  expect(queue.read()).toBe('new');
  expect(queue.read('backup')).toBe('old');
});

it.each(['committed', 'dropped', 'unreadable', 'conflict'] as const)('classifies a %s write without changing its identity', scenario => {
  const storage = new MemoryKeyValueStorage();
  storage.setItem('queue', 'old');
  const write = storage.setItem.bind(storage);
  vi.spyOn(storage, 'setItem').mockImplementation((key, value) => {
    if (scenario === 'committed') write(key, value);
    if (scenario === 'conflict') write(key, 'another writer');
    if (scenario === 'unreadable') vi.spyOn(storage, 'getItemResult').mockReturnValue({ ok: false });
    throw new Error('device write interrupted');
  });
  const queue = new DirectQueueStorage(storage, 'queue');
  if (scenario === 'committed') expect(() => queue.write('new')).not.toThrow();
  else {
    let error: unknown;
    try { queue.write('new'); } catch (cause) { error = cause; }
    expect(error).toBeInstanceOf(DirectQueueWriteError);
    expect((error as DirectQueueWriteError).uncertain).toBe(scenario !== 'dropped');
  }
  expect(storage.setItem).toHaveBeenCalledOnce();
});

it('serializes nested same-realm memory changes without Web Locks or IndexedDB', async () => {
  vi.stubGlobal('navigator', {}); vi.stubGlobal('indexedDB', undefined);
  const storage = new MemoryKeyValueStorage();
  const first = new DirectQueueStorage(storage, 'queue'), second = new DirectQueueStorage(storage, 'queue');
  let nested!: Promise<void>;
  await first.runExclusive(() => {
    nested = second.runExclusive(() => second.write(second.read() + '2'));
    first.write('1');
  });
  await nested;
  expect(first.read()).toBe('12');
});

it('requires a cross-tab lock for shared browser bytes and never invokes a failed lock request twice', async () => {
  vi.stubGlobal('navigator', {}); vi.stubGlobal('indexedDB', undefined);
  const raw: KeyValueStorage = { getItem: () => null, setItem() {}, removeItem() {} };
  const queue = new DirectQueueStorage(raw, 'queue');
  const work = vi.fn(() => { throw new Error('operation failed'); });
  await expect(queue.runExclusive(work)).rejects.toThrow('Cannot coordinate');
  expect(work).not.toHaveBeenCalled();
  vi.stubGlobal('navigator', { locks: { request: async (_key: string, fn: () => void) => fn() } });
  await expect(queue.runExclusive(work)).rejects.toThrow('operation failed');
  expect(work).toHaveBeenCalledOnce();
});

/** Give two callers an identical IDB head but deliberately stale, distinct localStorage snapshots.
 * A simulated commit failure discards staged changes before it fires the abort event. */
function sharedDatabase() {
  const records = new Map<string, string>();
  let fail = false;
  const database = {
    transaction() {
      const pending = new Map<string, string>();
      let cancelled = false;
      const tx = {
        onabort: undefined as (() => void) | undefined,
        oncomplete: undefined as (() => void) | undefined,
        abort() { cancelled = true; },
        objectStore: () => ({
          put(value: string, key: string) { pending.set(key, value); },
          get(key: string) {
            const req = { result: records.get(key), onsuccess: undefined as (() => void) | undefined };
            queueMicrotask(() => {
              req.onsuccess?.();
              if (cancelled || fail) { fail = false; tx.onabort?.(); return; }
              for (const [name, value] of pending) records.set(name, value);
              tx.oncomplete?.();
            });
            return req;
          },
        }),
      };
      return tx;
    },
  };
  vi.stubGlobal('indexedDB', { open: () => {
    const req = { result: database, onsuccess: undefined as (() => void) | undefined };
    queueMicrotask(() => req.onsuccess?.()); return req;
  } });
  return { failCommit: () => { fail = true; } };
}

it('imports the legacy queue once and preserves two tabs’ writes and deletion despite stale device mirrors', async () => {
  sharedDatabase();
  const devices = [new MemoryKeyValueStorage(), new MemoryKeyValueStorage()];
  const tabs = devices.map(raw => { raw.setItem('queue', 'old'); return new DirectQueueStorage(raw, 'queue'); });
  const a = tabs[0]!, b = tabs[1]!;
  const append = (tab: DirectQueueStorage, value: string) => tab.runExclusive(() => tab.write(tab.read() + value));
  await append(a, 'A');
  await append(b, 'B');
  await expect(a.runExclusive(() => a.read())).resolves.toBe('oldAB');
  await a.runExclusive(() => a.write(''));
  await expect(b.runExclusive(() => b.read())).resolves.toBe('');
  expect(devices[1]!.getItem('queue')).toBe('oldAB');
});

it('commits the authoritative queue before mirroring and rejects failed commits exactly once', async () => {
  const db = sharedDatabase();
  const local = new MemoryKeyValueStorage();
  local.setItem('queue', 'old');
  const queue = new DirectQueueStorage(local, 'queue');
  db.failCommit();
  const attempt = vi.fn(() => queue.write('unaccepted'));
  await expect(queue.runExclusive(attempt)).rejects.toThrow();
  expect(attempt).toHaveBeenCalledOnce();
  expect(queue.read()).toBe('old');
  vi.spyOn(local, 'setItem').mockImplementation(() => { throw new Error('quota'); });
  await queue.runExclusive(() => queue.write('committed'));
  await expect(queue.runExclusive(() => queue.read())).resolves.toBe('committed');
  expect(local.getItem('queue')).toBe('old');
});
