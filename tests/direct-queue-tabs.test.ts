// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { CloudError } from "../src/cloud/client";
import type { CommunityService } from "../src/cloud/community";
import { CloudDirect } from "../src/cloud/direct";
import { MemoryKeyValueStorage, SettingsStore, type KeyValueStorage } from "../src/core/settings";
import { ChatService } from "../src/modules/link-chat/chat-service";
import { MemoryChatRepository } from "../src/storage/memory-chat-repository";

const owner = 101, peer = 202, otherPeer = 303;
const key = `kikilink:cloud:direct-queue:${owner}:v1`;
const opened: CloudDirect[] = [];
afterEach(() => { for (const direct of opened.splice(0)) direct.destroy(); vi.useRealTimers(); vi.unstubAllGlobals(); });

function deferred<T>() {
  let resolve!: (result: T) => void, reject!: (reason: Error) => void;
  const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}

type ReceiptInput = { clientMessageId: string; createdAt: number };
function accepted(input: unknown, recipient = peer) {
  const { clientMessageId, createdAt } = input as ReceiptInput;
  return { id: crypto.randomUUID(), sequence: 4, state: "sent", sender: owner, recipient, clientMessageId, createdAt };
}
function page(path: string) {
  const url = new URL(path, "https://cloud.example");
  return { items: [], cursor: Number(url.searchParams.get("cursor") ?? 0), nextCursor: null };
}

function device(storage: KeyValueStorage = new MemoryKeyValueStorage()) {
  const repository = new MemoryChatRepository();
  function tab(connected = true) {
    const chat = new ChatService(repository, new SettingsStore(storage));
    const request = vi.fn(async (_method: string, path: string, _input?: unknown): Promise<unknown> => page(path));
    const client = { connected, request, memberNumber: owner, subscribe: () => () => {} };
    const community = { client, supported: true, directEnabled: true, relationships: new Map([peer, otherPeer].map(n => [n, { directMessages: true, canMessage: true }])),
      adapter: { getMemberName: (n: number) => `Peer ${n}` }, subscribe: () => () => {} } as unknown as CommunityService;
    const direct = new CloudDirect(community, chat, storage, { changed: () => {}, incoming: () => {}, active: () => false });
    opened.push(direct);
    return { direct, chat, client, community, request };
  }
  const saved = () => JSON.parse(storage.getItem(key) ?? "null") as {
    inbox: number; receipts: number; recoveryGeneration?: string;
    outgoing: Array<{ localId: string; clientMessageId: string; serverId?: string; recoveryHeld?: boolean }>;
    reads: Record<string, number>;
  };
  return { tab, saved };
}

describe("Direct queue shared by tabs for the same member", () => {
  it("preserves the draft and makes no Cloud request if shared browser storage cannot coordinate", async () => {
    const store = new Map<string, string>();
    const disk: KeyValueStorage = {
      getItem: key => store.get(key) ?? null,
      setItem: (key, value) => { store.set(key, value); },
      removeItem: key => { store.delete(key); },
    };
    vi.stubGlobal("navigator", {}); vi.stubGlobal("indexedDB", undefined);
    const { direct, chat, request } = device(disk).tab();
    await chat.setDraft(peer, "Peer", "Keep my message");
    await expect(direct.send(peer, "Peer", "Keep my message")).rejects.toThrow();
    expect((await chat.getConversation(peer))?.draft).toBe("Keep my message");
    expect(request).not.toHaveBeenCalled();
    expect(disk.getItem(key)).toBeNull();
  });

  it("recovers both offline sends made by independently opened tabs with their original IDs", async () => {
    const d = device(), first = d.tab(false), second = d.tab(false);
    const [one, two] = await Promise.all([
      first.direct.send(peer, "One", "A"), second.direct.send(otherPeer, "Two", "B"),
    ]);
    first.direct.destroy(); second.direct.destroy();
    const reopened = d.tab();
    const submissions: string[] = [];
    reopened.request.mockImplementation(async (method, path, input) => {
      if (method === "POST" && path.endsWith("/messages")) {
        submissions.push((input as ReceiptInput).clientMessageId);
        return accepted(input, Number(path.split("/")[3]));
      }
      return page(path);
    });
    await reopened.direct.sync();
    expect(submissions.sort()).toEqual([one.clientMessageId, two.clientMessageId].sort());
    expect((await reopened.chat.getMessages(peer))[0]?.delivery).toBe("sent");
    expect((await reopened.chat.getMessages(otherPeer))[0]?.delivery).toBe("sent");
  });

  it.each([undefined, "b".repeat(32)])("does not submit again after a confirmed row is saved and its tab closes (generation %s)", async generation => {
    const d = device(), sending = d.tab(), closed = deferred<void>();
    if (generation) sending.community.directRecovery = { generation, restored: false };
    const posts: string[] = [];
    const server = async (method: string, path: string, body?: unknown) => {
      if (method === "POST" && path.endsWith("/messages")) {
        posts.push((body as ReceiptInput).clientMessageId);
        return accepted(body);
      }
      return page(path);
    };
    sending.request.mockImplementation(server);
    const save = sending.chat.updateDelivery.bind(sending.chat);
    vi.spyOn(sending.chat, "updateDelivery").mockImplementation(async (...args) => {
      const row = await save(...args);
      if (row?.delivery === "sent") {
        sending.direct.destroy();
        closed.resolve();
      }
      return row;
    });
    const row = await sending.direct.send(peer, "Peer", "Confirmed before reload");
    await closed.promise;
    const reopened = d.tab();
    if (generation) reopened.community.directRecovery = { generation, restored: false };
    reopened.request.mockImplementation(server);
    await reopened.direct.sync();
    expect((await reopened.chat.getMessages(peer))[0]?.delivery).toBe("sent");
    expect(posts).toEqual([row.clientMessageId]);
  });

  it.each(["previous generation", "missing sequence"] as const)("retries a queued send when the stored confirmation has a %s", async reason => {
    const d = device(), sending = d.tab(false), generation = "b".repeat(32);
    sending.community.directRecovery = { generation, restored: false };
    const row = await sending.direct.send(peer, "Peer", "Still needs confirmation");
    await sending.chat.updateDelivery(peer, row.id, {
      delivery: "sent", cloudId: crypto.randomUUID(),
      cloudGeneration: reason === "previous generation" ? "a".repeat(32) : generation,
      ...(reason === "missing sequence" ? {} : { cloudSequence: 4 }),
    });
    sending.direct.destroy();

    const reopened = d.tab();
    reopened.community.directRecovery = { generation, restored: false };
    const inputIds: string[] = [];
    let newServerId: string | undefined;
    reopened.request.mockImplementation(async (method, path, body) => {
      if (method === "POST" && path.endsWith("/messages")) {
        inputIds.push((body as ReceiptInput).clientMessageId);
        const result = accepted(body);
        newServerId = result.id;
        return result;
      }
      return page(path);
    });
    await reopened.direct.sync();
    expect(inputIds).toEqual([row.clientMessageId]);
    expect(d.saved().outgoing[0]?.serverId).toBe(newServerId);
  });

  it.each(["accepted", "network failure"] as const)("keeps a cancelled retry out of the queue after a stale %s", async outcome => {
    const d = device(), sending = d.tab(), cancelling = d.tab(false);
    const response = deferred<unknown>(), posted = deferred<unknown>();
    sending.request.mockImplementation(async (method, path, input) => {
      if (method === "POST" && path.endsWith("/messages")) { posted.resolve(input); return response.promise; }
      return page(path);
    });
    const row = await sending.direct.send(peer, "Peer", "Cancel local retries");
    const input = await posted.promise;
    await cancelling.direct.stopRetrying(row.id);
    const keep = await cancelling.direct.send(otherPeer, "Other peer", "Keep this separate intent");
    if (outcome === "accepted") response.resolve(accepted(input));
    else response.reject(new CloudError("network_unavailable", 503));
    // Wait for the in-flight send, without triggering explicit recovery of the second tab's intent.
    await new Promise(resolve => setTimeout(resolve, 0));
    const queue = d.saved().outgoing;
    expect(queue.map(entry => entry.localId)).toEqual([keep.id]);
    expect((await cancelling.chat.getMessages(peer))[0]?.delivery).not.toBe("waiting");
    sending.direct.destroy(); cancelling.direct.destroy();
    const reopened = d.tab(), attempts: string[] = [];
    reopened.request.mockImplementation(async (method, path, body) => {
      if (method === "POST" && path.endsWith("/messages")) { attempts.push((body as ReceiptInput).clientMessageId); return accepted(body, otherPeer); }
      return page(path);
    });
    await reopened.direct.sync();
    expect(attempts).toEqual([keep.clientMessageId]);
  });

  it("does not post a message cleared in another tab while its first local chat write is pending", async () => {
    const d = device(), sending = d.tab(), clearing = d.tab(false);
    const started = deferred<void>(), resume = deferred<void>();
    const capture = sending.chat.captureCloud.bind(sending.chat);
    vi.spyOn(sending.chat, "captureCloud").mockImplementationOnce(async (...args) => {
      started.resolve(); await resume.promise; return capture(...args);
    });
    const posting = sending.direct.send(peer, "Peer", "Clear before dispatch");
    await started.promise;
    const [intent] = d.saved().outgoing;
    expect(intent?.localId).toBeTruthy();
    await clearing.direct.clearPending(peer);
    resume.resolve();
    await posting.catch(() => {});
    await new Promise(resolve => setTimeout(resolve, 0));
    expect(d.saved().outgoing).toEqual([]);
    expect(sending.request.mock.calls.some(([method, path]) => method === "POST" && path.endsWith("/messages"))).toBe(false);
  });

  it("preserves the same retry identity when another tab submits before the first local capture fails", async () => {
    const d = device(), creator = d.tab(false), recovering = d.tab();
    const started = deferred<void>(), stalledCapture = deferred<never>();
    vi.spyOn(creator.chat, "captureCloud").mockImplementationOnce(() => { started.resolve(); return stalledCapture.promise; });
    const response = deferred<unknown>(), dispatched = deferred<unknown>();
    recovering.request.mockImplementation(async (method, path, body) => {
      if (method === "POST" && path.endsWith("/messages")) { dispatched.resolve(body); return response.promise; }
      return page(path);
    });
    const creating = creator.direct.send(peer, "Peer", "Send exactly once");
    await started.promise;
    const syncing = recovering.direct.sync();
    const body = await dispatched.promise;
    try {
      stalledCapture.reject(new Error("Device capture failed"));
      const original = await creating;
      expect(original.clientMessageId).toBe((body as ReceiptInput).clientMessageId);
      expect(d.saved().outgoing.map(item => item.clientMessageId)).toEqual([original.clientMessageId]);
    } finally {
      response.resolve(accepted(body)); await syncing;
    }
    expect(d.saved().outgoing[0]?.serverId).toBeTruthy();
    expect(await creator.chat.getMessages(peer)).toHaveLength(1);
  });

  it("does not roll back the recovery generation or automatically replay a held send from a stale tab", async () => {
    const d = device(), stale = d.tab(), oldGeneration = "a".repeat(32), restored = "b".repeat(32);
    stale.community.directRecovery = { generation: oldGeneration, restored: false };
    const response = deferred<unknown>(), posted = deferred<unknown>();
    const attempts: unknown[] = [];
    stale.request.mockImplementation(async (method, path, body) => {
      if (method === "POST" && path.endsWith("/messages")) { attempts.push(body); posted.resolve(body); return response.promise; }
      return page(path);
    });
    const message = await stale.direct.send(peer, "Peer", "Sent during recovery");
    const body = await posted.promise;
    const current = d.tab();
    current.community.directRecovery = { generation: restored, restored: true };
    await current.direct.sync();
    // A re-render of the stale tab reads the queue before its next network operation.
    stale.direct.retryable(message.id);
    response.resolve(accepted(body));
    await new Promise(resolve => setTimeout(resolve, 0));
    await stale.direct.sync().catch(() => {});
    const reopenedOld = d.tab();
    reopenedOld.community.directRecovery = { generation: oldGeneration, restored: false };
    await reopenedOld.direct.sync().catch(() => {});
    expect(reopenedOld.request.mock.calls.some(([method, path]) => method === "POST" && path.endsWith("/messages"))).toBe(false);
    await current.direct.sync();
    expect(d.saved()).toMatchObject({ recoveryGeneration: restored, outgoing: [
      { localId: message.id, clientMessageId: message.clientMessageId, recoveryHeld: true },
    ] });
    expect(d.saved().outgoing[0]?.serverId).toBeUndefined();
    expect(attempts).toHaveLength(1);
    expect(current.request.mock.calls.some(([method, path]) => method === "POST" && path.endsWith("/messages"))).toBe(false);
  });

  it("retains higher inbox and receipt cursors when an older tab finishes later", async () => {
    const d = device(), old = d.tab(), recent = d.tab();
    const inbox = deferred<unknown>(), receipts = deferred<unknown>(), inboxStarted = deferred<void>(), receiptsStarted = deferred<void>();
    old.request.mockImplementation(async (_method, path) => {
      if (path.includes("/inbox")) { inboxStarted.resolve(); return inbox.promise; }
      if (path.includes("/receipts")) { receiptsStarted.resolve(); return receipts.promise; }
      return page(path);
    });
    const receiptPage = (cursor: number) => ({ items: [{ messageId: crypto.randomUUID(), recipient: peer, state: "delivered" }], cursor, nextCursor: null });
    recent.request.mockImplementation(async (_method, path) => path.includes("/inbox") ? { items: [], cursor: 42, nextCursor: null }
      : path.includes("/receipts") ? receiptPage(31) : page(path));
    const earlier = old.direct.sync(); await Promise.all([inboxStarted.promise, receiptsStarted.promise]);
    await recent.direct.sync();
    inbox.resolve({ items: [], cursor: 12, nextCursor: null }); receipts.resolve(receiptPage(7));
    await earlier;
    const reopened = d.tab();
    await reopened.direct.sync();
    expect(reopened.request.mock.calls.map(([, path]) => path)).toEqual(expect.arrayContaining([
      "/v1/direct/inbox?limit=40&cursor=42", "/v1/direct/receipts?limit=40&cursor=31",
    ]));
  });

  it("keeps a newer read cursor when an earlier tab acknowledges an older value", async () => {
    const d = device(), older = d.tab(), later = d.tab(false);
    const ack = deferred<unknown>(), started = deferred<void>();
    const transmitted: number[] = [];
    older.request.mockImplementation(async (method, path, input) => {
      if (method === "PUT" && path === "/v1/read-cursors") {
        transmitted.push((input as { items: Array<{ cursor: number }> }).items[0]!.cursor);
        if (transmitted.length === 1) { started.resolve(); return ack.promise; }
      }
      return page(path);
    });
    older.chat.onCloudRead!(peer, 5);
    const flushing = older.direct.flushReadCursors();
    await started.promise;
    later.chat.onCloudRead!(peer, 9);
    // This call waits for local persistence even though the later tab cannot send the read.
    await later.direct.flushReadCursors().catch(() => {});
    ack.resolve({});
    await flushing;
    const reopened = d.tab();
    reopened.request.mockImplementation(async (method, path, input) => {
      if (method === "PUT" && path === "/v1/read-cursors") transmitted.push((input as { items: Array<{ cursor: number }> }).items[0]!.cursor);
      return page(path);
    });
    await reopened.direct.flushReadCursors();
    expect(transmitted).toEqual([5, 9]);
    expect(d.saved().reads).toEqual({});
  });
});
