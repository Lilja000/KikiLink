// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from "vitest";
import { CloudDirect } from "../src/cloud/direct";
import { CloudClient, CloudError } from "../src/cloud/client";
import { createDeviceKey } from "../src/cloud/device-key";
import { directReceiptState, messageReceiptIndicator, updateMessageReceipt } from "../src/modules/link-chat/message-receipt";
import type { CommunityService } from "../src/cloud/community";
import { ChatService } from "../src/modules/link-chat/chat-service";
import { MemoryChatRepository } from "../src/storage/memory-chat-repository";
import { MemoryKeyValueStorage, SettingsStore } from "../src/core/settings";

const cleanup: Array<() => void> = [];
afterEach(() => { for (const dispose of cleanup.splice(0)) dispose(); vi.useRealTimers(); });

function sendReceipt(input: unknown, fields: { id?: string; sequence?: number; state?: string; recipient?: number } = {}) {
  const { clientMessageId, createdAt } = input as { clientMessageId: string; createdAt: number };
  return { id: crypto.randomUUID(), sequence: 1, state: "sent", sender: 101, recipient: 202, clientMessageId, createdAt, ...fields };
}

function setup(storage = new MemoryKeyValueStorage(), memberNumber = 101) {
  const repository = new MemoryChatRepository(), settings = new SettingsStore(storage), chat = new ChatService(repository, settings);
  const request = vi.fn(async (_method: string, path: string, _input?: unknown): Promise<unknown> => {
    if (path === "/v1/read-cursors") return { items: [] };
    return { items: [], cursor: 0, nextCursor: null };
  });
  let eventListener: (kind: string) => void = () => {};
  const community = { supported: true, directEnabled: true, relationships: new Map([[202, { directMessages: true, canMessage: true }]]),
    client: { memberNumber, connected: true, request, subscribe: (fn: (kind: string) => void) => { eventListener = fn; return () => {}; } },
    adapter: { getMemberName: (peer: number) => `Member ${peer}` }, subscribe: () => () => {} } as unknown as CommunityService;
  const options = { active: () => false, changed: vi.fn(), incoming: vi.fn(), sendingEnabled: () => settings.getSection("linkChat").directEnabled };
  const direct = new CloudDirect(community, chat, storage, options);
  cleanup.push(() => direct.destroy());
  return { repository, settings, chat, request, community, options, direct, storage, hint: (kind: string) => eventListener(kind) };
}
it("keeps a queued private route within its Cloud origin and base path", async () => {
  const h = setup();
  (h.community.client as unknown as { connected: boolean }).connected = false;
  h.direct.destroy();
  const open = (origin: string) => {
    const instance = new CloudDirect({ ...h.community, client: { ...h.community.client, origin } } as CommunityService, h.chat, h.storage, h.options);
    cleanup.push(() => instance.destroy());
    return instance;
  };
  const source = "https://cloud.example.test/first";
  const first = open(source);
  await first.send(202, "Friend", "Only for this Cloud");
  h.community.relationships.clear();
  expect(await open(source).deliveryRoute(202)).toBe(true);
  expect(await open("https://cloud.example.test/second").deliveryRoute(202)).toBe(false);
  expect(await open("https://different.example.test/first").deliveryRoute(202)).toBe(false);
  expect(await open("https://vps-18734a9e.vps.ovh.net").deliveryRoute(202)).toBe(false);
});

it("rechecks a former Cloud peer against the independent BC friendship without downgrading an outstanding send", async () => {
  const { direct, community, request, options } = setup();
  community.adapter.isKnownFriend = () => true;
  const receipt = crypto.randomUUID();
  let delivered = false;
  request.mockImplementation(async (method, path, input) => {
    if (method === "POST" && path.endsWith("/messages")) return sendReceipt(input, { id: receipt });
    if (path.includes("/receipts") && delivered) return { items: [{ messageId: receipt, recipient: 202, state: "delivered" }], cursor: 1, nextCursor: null };
    return { items: [], cursor: 0, nextCursor: null };
  });
  await direct.send(202, "Friend", "Cloud message");
  await vi.waitFor(() => expect(options.changed).toHaveBeenCalledWith(202, expect.objectContaining({ delivery: "sent" })));
  const relation = community.relationships.get(202)!;
  Object.assign(relation, { state: "none", canMessage: false, directMessages: false });
  expect(await direct.deliveryRoute(202)).toBe(true);
  delivered = true;
  await direct.sync();
  expect(await direct.deliveryRoute(202)).toBe(false);
  relation.directMessages = true;
  expect(await direct.deliveryRoute(202)).toBe(true);
  community.relationships.clear();
  expect(await direct.deliveryRoute(202)).toBe(true);
  expect(await direct.deliveryRoute(202, true)).toBe(false);
});

it("keeps Cloud acceptance unchecked and shows checks only for recipient delivery and Read", async () => {
  const h = setup(), serverId = crypto.randomUUID(); let input: { clientMessageId: string } | undefined;
  h.request.mockImplementation(async (method, path, body) => {
    if (method === "POST" && path.endsWith("/messages")) { input = body as typeof input; throw new CloudError("network_unavailable"); }
    return path === "/v1/read-cursors" ? { items: [] } : { items: [], cursor: 0, nextCursor: null };
  });
  const outgoing = await h.direct.send(202, "Friend", "One message");
  await vi.waitFor(async () => expect((await h.chat.getMessages(202))[0]?.deliveryError).toContain("Not confirmed"));
  expect(outgoing.delivery).toBe("waiting");
  const indicator = messageReceiptIndicator(directReceiptState((await h.chat.getMessages(202))[0]?.delivery));
  expect(indicator.dataset.state).toBe("pending");
  expect(indicator.getAttribute("aria-hidden")).toBe("true");
  h.direct.destroy();
  let receipt: "none" | "delivered" | "read" = "none";
  h.request.mockImplementation(async (method, path, body) => {
    if (method === "POST" && path.endsWith("/messages")) { expect((body as typeof input)?.clientMessageId).toBe(input?.clientMessageId); return sendReceipt(body, { id: serverId }); }
    if (path.includes("/receipts")) return {
      items: receipt === "none" ? [] : [{ messageId: serverId, recipient: 202, state: receipt }],
      cursor: receipt === "none" ? 0 : receipt === "delivered" ? 1 : 2,
      nextCursor: null,
    };
    return path === "/v1/read-cursors" ? { items: [] } : { items: [], cursor: 0, nextCursor: null };
  });
  const reopened = new CloudDirect(h.community, h.chat, h.storage, h.options);
  h.community.relationships.clear(); expect(reopened.shouldUse(202)).toBe(true);
  await reopened.sync(); expect(await h.chat.getMessages(202)).toHaveLength(1);
  expect((await h.chat.getMessages(202))[0]?.delivery).toBe("sent");
  updateMessageReceipt(indicator, directReceiptState((await h.chat.getMessages(202))[0]?.delivery));
  expect(indicator.dataset.state).toBe("pending");
  expect(indicator.hasAttribute("title")).toBe(false);
  receipt = "delivered"; await reopened.sync(); expect((await h.chat.getMessages(202))[0]?.delivery).toBe("delivered");
  updateMessageReceipt(indicator, directReceiptState((await h.chat.getMessages(202))[0]?.delivery));
  expect(indicator.dataset.state).toBe("sent");
  receipt = "read"; await reopened.sync(); expect((await h.chat.getMessages(202))[0]?.delivery).toBe("read");
  updateMessageReceipt(indicator, directReceiptState((await h.chat.getMessages(202))[0]?.delivery));
  expect(indicator.dataset.state).toBe("read");
  expect(h.request.mock.calls.filter(([method, path]) => method === "POST" && path.endsWith("/messages"))).toHaveLength(2);
  const other = setup(h.storage, 303); other.community.relationships.clear(); expect(other.direct.shouldUse(202)).toBe(false);
  reopened.destroy(); other.direct.destroy();
});
it("does not acknowledge before local storage and deduplicates a replay after an acknowledgment failure", async () => {
  const h = setup(); const capture = vi.spyOn(h.chat, "captureCloud"); let acknowledged = false, failAck = true;
  h.request.mockImplementation(async (method, path) => {
    if (path.includes("/inbox")) return { items: acknowledged ? [] : [{ id: "remote", clientMessageId: crypto.randomUUID(), sequence: 5, sender: 202, recipient: 101, text: "Offline delivery", createdAt: Date.now() }], cursor: 5, nextCursor: null };
    if (method === "POST" && path.endsWith("acknowledge")) { expect((await h.chat.getMessages(202))[0]?.id).toBe("cloud-in:remote"); if (failAck) throw new CloudError("offline"); acknowledged = true; return {}; }
    return path === "/v1/read-cursors" ? { items: [] } : { items: [], cursor: 0, nextCursor: null };
  });
  capture.mockRejectedValueOnce(new Error("disk full")); await expect(h.direct.sync()).rejects.toThrow("disk full");
  expect(h.request.mock.calls.some(([, path]) => path.endsWith("acknowledge"))).toBe(false);
  await expect(h.direct.sync()).rejects.toThrow("offline");
  // Local delivery is visible even when its acknowledgement cannot reach Cloud.
  expect(h.options.incoming).toHaveBeenCalledOnce();
  expect(h.options.changed).toHaveBeenCalledWith(202, expect.objectContaining({ id: "cloud-in:remote" }));
  failAck = false; await h.direct.sync();
  expect(h.options.incoming).toHaveBeenCalledOnce();
  expect(await h.chat.getMessages(202)).toHaveLength(1); expect((await h.chat.getConversation(202))?.unread).toBe(1);
  h.direct.destroy();
});

it.each([
  { status: 503, retryAfterMs: 0, cooldown: 0, delay: 5000 },
  { status: 429, retryAfterMs: 45000, cooldown: 0, delay: 45000 },
  { status: 503, retryAfterMs: 0, cooldown: 30000, delay: 30000 },
])("recovers an ambiguous send without a new event, respecting backoff: %j", async ({ status, retryAfterMs, cooldown, delay }) => {
  vi.useFakeTimers();
  const h = setup(); let attempts = 0;
  Object.defineProperty(h.community.client, "retryDelay", { get: () => cooldown });
  h.request.mockImplementation(async (method, path, body) => {
    if (method === "POST" && path.endsWith("/messages")) {
      if (++attempts === 1) throw new CloudError("temporarily_unavailable", status, retryAfterMs);
      return sendReceipt(body);
    }
    return path === "/v1/read-cursors" ? { items: [] } : { items: [], cursor: 0, nextCursor: null };
  });
  await h.direct.send(202, "Friend", "Keep this exact message");
  await vi.advanceTimersByTimeAsync(0);
  expect(attempts).toBe(1);
  await vi.advanceTimersByTimeAsync(delay - 1); expect(attempts).toBe(1);
  await vi.advanceTimersByTimeAsync(1); expect(attempts).toBe(2);
  const posts = h.request.mock.calls.filter(([method, path]) => method === "POST" && path.endsWith("/messages"));
  expect(posts[1]![2]).toEqual(posts[0]![2]);
  expect(await h.chat.getMessages(202)).toHaveLength(1);
  expect((await h.chat.getMessages(202))[0]?.delivery).toBe("sent");
  const calls = h.request.mock.calls.length;
  await vi.advanceTimersByTimeAsync(120000);
  expect(h.request).toHaveBeenCalledTimes(calls);
});

it("recovers a failed inbox read without waiting for another message or tab switch", async () => {
  vi.useFakeTimers();
  const h = setup(); let reads = 0;
  h.request.mockImplementation(async (_method, path) => {
    if (path.includes("/inbox")) {
      if (++reads === 1) throw new CloudError("offline", 503);
      return { items: [{ id: "missed-hint", clientMessageId: crypto.randomUUID(), sequence: 1, sender: 202, recipient: 101, text: "Recovered", createdAt: Date.now() }], cursor: 1, nextCursor: null };
    }
    return path === "/v1/read-cursors" ? { items: [] } : { items: [], cursor: 0, nextCursor: null };
  });
  await expect(h.direct.sync()).rejects.toThrow("offline");
  await vi.advanceTimersByTimeAsync(5000);
  expect((await h.chat.getMessages(202))[0]?.content).toBe("Recovered");
  expect(h.options.incoming).toHaveBeenCalledOnce();
});

it("resumes a pending Direct send after its access token is rejected without changing its ID", async () => {
  vi.useFakeTimers();
  const h = setup(); h.direct.destroy();
  const key = await createDeviceKey();
  key.device = { id: crypto.randomUUID(), expiresAt: Date.now() + 86400000 };
  const posts: unknown[] = [];
  let exchanges = 0;
  const sendProof = vi.fn();
  const fetchImpl = vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
    const path = new URL(String(url)).pathname;
    let body: unknown;
    if (path === "/v1/auth/device-challenges") body = { challengeId: crypto.randomUUID(), nonce: "n".repeat(43), expiresAt: Date.now() + 60000 };
    else if (path === "/v1/auth/device-exchange") body = { memberNumber: 101, token: (++exchanges === 1 ? "a" : "b").repeat(43), expiresAt: Date.now() + 3600000, device: key.device };
    else if (path === "/v1/direct/202/messages") {
      posts.push(JSON.parse(String(init!.body)));
      if (posts.length === 1) return new Response(JSON.stringify({ error: "session_expired" }), { status: 401 });
      body = sendReceipt(posts.at(-1));
    } else body = path === "/v1/read-cursors" ? { items: [] } : { items: [], cursor: 0, nextCursor: null };
    return new Response(JSON.stringify(body));
  });
  const client = new CloudClient({ origin: "https://cloud.example.test", memberNumber: 101, getMemberNumber: () => 101, isBlocked: () => false,
    sendProof, fetchImpl, pageOrigin: "https://bc.example.test", deviceStore: { load: async () => key, save: async () => {}, pause: async () => {} } });
  cleanup.push(() => client.destroy());
  await client.connect();
  const direct = new CloudDirect({ ...h.community, client } as CommunityService, h.chat, h.storage, h.options);
  cleanup.push(() => direct.destroy());
  await direct.send(202, "Friend", "Retry after authentication renewal");
  await vi.advanceTimersByTimeAsync(1000);
  await vi.waitFor(() => expect(posts).toHaveLength(2));
  expect(posts[1]).toEqual(posts[0]);
  expect(await h.chat.getMessages(202)).toHaveLength(1);
  expect((await h.chat.getMessages(202))[0]?.delivery).toBe("sent");
  expect(sendProof).not.toHaveBeenCalled();
  const calls = fetchImpl.mock.calls.length;
  await vi.advanceTimersByTimeAsync(120000);
  expect(fetchImpl).toHaveBeenCalledTimes(calls);
});

it.each(["denied", "destroyed", "stopped"])("does not retry a %s send", async mode => {
  vi.useFakeTimers();
  const h = setup();
  h.request.mockImplementation(async (method, path) => {
    if (method === "POST" && path.endsWith("/messages")) throw new CloudError("unavailable", mode === "denied" ? 403 : 503);
    return path === "/v1/read-cursors" ? { items: [] } : { items: [], cursor: 0, nextCursor: null };
  });
  const message = await h.direct.send(202, "Friend", "Do not retry");
  await vi.advanceTimersByTimeAsync(0);
  if (mode === "destroyed") h.direct.destroy();
  if (mode === "stopped") await h.direct.stopRetrying(message.id);
  await vi.advanceTimersByTimeAsync(120000);
  expect(h.request.mock.calls.filter(([method, path]) => method === "POST" && path.endsWith("/messages"))).toHaveLength(1);
});
it("removes a queue entry if local capture fails before network transmission", async () => {
  const h = setup(); vi.spyOn(h.chat, "captureCloud").mockRejectedValue(new Error("disk full"));
  await expect(h.direct.send(202, "Friend", "Cannot save")).rejects.toThrow("has not been sent");
  await h.direct.sync(); expect(h.request.mock.calls.some(([method, path]) => method === "POST" && path.endsWith("messages"))).toBe(false); h.direct.destroy();
});
it("does not reject an accepted Direct send when its view observer throws", async () => {
  const h = setup();
  h.options.changed.mockImplementation(() => { throw new Error("view unavailable"); });
  h.request.mockImplementation(async (method, path, body) => method === "POST" && path.endsWith("/messages")
    ? sendReceipt(body)
    : path === "/v1/read-cursors" ? { items: [] } : { items: [], cursor: 0, nextCursor: null });
  const message = await h.direct.send(202, "Friend", "Accept exactly once");
  await h.direct.sync();
  expect((await h.chat.getMessages(202)).map(m => m.id)).toEqual([message.id]);
  expect((await h.chat.getMessages(202))[0]?.delivery).toBe("sent");
  const posts = h.request.mock.calls.filter(([method, path]) => method === "POST" && path.endsWith("/messages"));
  expect(posts).toHaveLength(1);
  expect(posts[0]![2]).toMatchObject({ clientMessageId: message.clientMessageId });
});
it("keeps the draft unsent when storage silently drops the initial queue write", async () => {
  const h = setup();
  vi.spyOn(h.storage, "setItem").mockImplementationOnce(() => {});
  await expect(h.direct.send(202, "Friend", "Persist before sending")).rejects.toThrow("has not been sent");
  expect(h.request).not.toHaveBeenCalled();
  expect(await h.chat.getMessages(202)).toEqual([]);
});

it("recovers an existing queue after a transient device read failure during startup", async () => {
  const h = setup();
  (h.community.client as unknown as { connected: boolean }).connected = false;
  const first = await h.direct.send(202, "Friend", "Previous unsent message");
  h.direct.destroy();
  let readable = false;
  const read = h.storage.getItem.bind(h.storage);
  vi.spyOn(h.storage, "getItem").mockImplementation(key => readable ? read(key) : null);
  vi.spyOn(h.storage, "getItemResult").mockImplementation(key => readable ? { ok: true, value: read(key) } : { ok: false });
  const reopened = new CloudDirect(h.community, h.chat, h.storage, h.options);
  cleanup.push(() => reopened.destroy());
  readable = true;
  const second = await reopened.send(202, "Friend", "Next unsent message");
  const saved = JSON.parse(read("kikilink:cloud:direct-queue:101:v1")!);
  expect(saved.outgoing.map((row: { localId: string }) => row.localId)).toEqual([first.id, second.id]);
});

it("uses the persisted identity when a storage write reports failure after committing", async () => {
  const h = setup();
  const save = h.storage.setItem.bind(h.storage);
  vi.spyOn(h.storage, "setItem").mockImplementationOnce((key, value) => {
    save(key, value);
    throw new Error("storage bookkeeping failed after commit");
  });
  h.request.mockImplementation(async (_method, path, input) => path.endsWith("/messages") ? sendReceipt(input) : { items: [], cursor: 0, nextCursor: null });
  const message = await h.direct.send(202, "Friend", "Persisted before error");
  await h.direct.sync();
  expect(h.request.mock.calls.filter(([method, path]) => method === "POST" && path.endsWith("/messages"))).toHaveLength(1);
  expect(await h.chat.getMessages(202)).toEqual([expect.objectContaining({ id: message.id, delivery: "sent" })]);
});

it("waits for device storage to confirm an ambiguous initial write before posting the same ID", async () => {
  const h = setup();
  const save = h.storage.setItem.bind(h.storage);
  let readable = true;
  vi.spyOn(h.storage, "setItem").mockImplementationOnce((key, value) => { save(key, value); readable = false; });
  vi.spyOn(h.storage, "getItemResult").mockImplementation(key => readable ? { ok: true, value: h.storage.getItem(key) } : { ok: false });
  h.request.mockImplementation(async (_method, path, input) => path.endsWith("/messages") ? sendReceipt(input) : { items: [], cursor: 0, nextCursor: null });
  const message = await h.direct.send(202, "Friend", "Wait for device confirmation");
  expect(h.request).not.toHaveBeenCalled();
  readable = true;
  await h.direct.sync();
  const posts = h.request.mock.calls.filter(([method, path]) => method === "POST" && path.endsWith("/messages"));
  expect(posts).toHaveLength(1);
  expect(posts[0]![2]).toMatchObject({ clientMessageId: message.clientMessageId });
});

it("keeps the original send for recovery if Cloud changes during the local delivery update", async () => {
  const h = setup();
  h.community.directRecovery = { generation: "a".repeat(32), restored: false };
  h.request.mockImplementation(async (_method, path, input) => path.endsWith("/messages")
    ? sendReceipt(input, { state: "delivered" }) : { items: [], cursor: 0, nextCursor: null });
  const update = h.chat.updateDelivery.bind(h.chat);
  let finish!: () => void;
  const started = new Promise<void>(resolve => {
    vi.spyOn(h.chat, "updateDelivery").mockImplementationOnce(async (...args) => {
      resolve();
      await new Promise<void>(complete => { finish = complete; });
      return update(...args);
    });
  });
  const message = await h.direct.send(202, "Friend", "Keep until recovery is checked");
  await started;
  h.community.directRecovery = { generation: "b".repeat(32), restored: true };
  finish();
  await new Promise(resolve => setTimeout(resolve, 0));
  await h.direct.sync();
  expect(h.direct.retryable(message.id)).toBe(true);
  expect((await h.chat.getMessages(202))[0]?.deliveryError).toContain("Cloud was restored");
  expect(h.request.mock.calls.filter(([method, path]) => method === "POST" && path.endsWith("/messages"))).toHaveLength(1);
});

it("retains the accepted ID when both local capture and durable queue rollback fail", async () => {
  const h = setup();
  const setItem = h.storage.setItem.bind(h.storage);
  let queueWrites = 0;
  vi.spyOn(h.storage, "setItem").mockImplementation((key, value) => {
    if (key.includes("direct-queue") && ++queueWrites === 2) throw new Error("cannot remove queued message");
    setItem(key, value);
  });
  const capture = vi.spyOn(h.chat, "captureCloud").mockRejectedValue(new Error("chat storage unavailable"));
  const message = await h.direct.send(202, "Friend", "Already in the durable queue");
  expect(message.delivery).toBe("waiting");
  expect(h.direct.retryable(message.id)).toBe(true);
  expect(h.request.mock.calls.some(([method, path]) => method === "POST" && path.endsWith("/messages"))).toBe(false);
  h.direct.destroy(); capture.mockRestore();
  h.request.mockImplementation(async (method, path, body) => method === "POST" && path.endsWith("/messages")
    ? sendReceipt(body)
    : path === "/v1/read-cursors" ? { items: [] } : { items: [], cursor: 0, nextCursor: null });
  const reopened = new CloudDirect(h.community, h.chat, h.storage, h.options);
  cleanup.push(() => reopened.destroy());
  await reopened.sync();
  expect((await h.chat.getMessages(202)).map(m => m.id)).toEqual([message.id]);
  const posts = h.request.mock.calls.filter(([method, path]) => method === "POST" && path.endsWith("/messages"));
  expect(posts).toHaveLength(1);
  expect(posts[0]![2]).toMatchObject({ clientMessageId: message.clientMessageId });
});
it("does not let concurrent sync transmit a send while initial capture can still roll back", async () => {
  const h = setup();
  let failCapture!: (error: Error) => void;
  vi.spyOn(h.chat, "captureCloud").mockImplementationOnce(() => new Promise((_resolve, reject) => { failCapture = reject; }));
  h.request.mockImplementation(async (method, path, body) => method === "POST" && path.endsWith("/messages")
    ? sendReceipt(body)
    : path === "/v1/read-cursors" ? { items: [] } : { items: [], cursor: 0, nextCursor: null });
  const pending = h.direct.send(202, "Friend", "Capture has not committed");
  const rejected = expect(pending).rejects.toThrow("has not been sent");
  await h.direct.sync();
  expect(h.request.mock.calls.some(([method, path]) => method === "POST" && path.endsWith("/messages"))).toBe(false);
  failCapture(new Error("capture aborted")); await rejected;
  await h.direct.sync();
  expect(h.request.mock.calls.some(([method, path]) => method === "POST" && path.endsWith("/messages"))).toBe(false);
});
it("transmits once after a slow initial capture succeeds despite a concurrent sync", async () => {
  const h = setup();
  const capture = h.chat.captureCloud.bind(h.chat);
  let finishCapture!: () => void;
  const captures = vi.spyOn(h.chat, "captureCloud").mockImplementationOnce(async (...args) => {
    await new Promise<void>(resolve => { finishCapture = resolve; });
    return capture(...args);
  });
  h.request.mockImplementation(async (method, path, body) => method === "POST" && path.endsWith("/messages")
    ? sendReceipt(body)
    : path === "/v1/read-cursors" ? { items: [] } : { items: [], cursor: 0, nextCursor: null });
  const pending = h.direct.send(202, "Friend", "Wait for capture");
  await h.direct.sync();
  expect(h.request.mock.calls.some(([method, path]) => method === "POST" && path.endsWith("/messages"))).toBe(false);
  finishCapture(); const message = await pending;
  await h.direct.sync();
  expect(captures).toHaveBeenCalledTimes(1);
  expect((await h.chat.getMessages(202)).map(m => m.id)).toEqual([message.id]);
  expect(h.request.mock.calls.filter(([method, path]) => method === "POST" && path.endsWith("/messages"))).toHaveLength(1);
});
it.each([
  { id: "" }, { sequence: -1 }, { state: "unknown" }, { sender: 303 }, { recipient: 404 },
  { clientMessageId: undefined }, { clientMessageId: crypto.randomUUID() }, { createdAt: 0 }, { mentions: [null] },
])("keeps an unconfirmed send when the Cloud reply is incomplete or belongs to another message (%j)", async invalid => {
  vi.useFakeTimers();
  const h = setup();
  const posts: unknown[] = [];
  h.request.mockImplementation(async (method, path, body) => {
    if (method === "POST" && path.endsWith("/messages")) {
      posts.push(body);
      const receipt = sendReceipt(body);
      return posts.length === 1 ? { ...receipt, ...invalid } : receipt;
    }
    return { items: [], cursor: 0, nextCursor: null };
  });
  const message = await h.direct.send(202, "Friend", "Confirm this exact send");
  await vi.advanceTimersByTimeAsync(0);
  const [pending] = await h.chat.getMessages(202);
  expect(pending).toMatchObject({ id: message.id, delivery: "waiting" });
  expect(pending?.cloudId).toBeUndefined();
  expect(h.direct.retryable(message.id)).toBe(true);
  await vi.advanceTimersByTimeAsync(5000);
  expect(posts).toHaveLength(2);
  expect(posts[1]).toEqual(posts[0]);
  expect(await h.chat.getMessages(202)).toEqual([expect.objectContaining({ id: message.id, delivery: "sent" })]);
});

it("checks the local block list again when a saved send finishes reopening its chat row", async () => {
  const h = setup();
  const connection = h.community.client as unknown as { connected: boolean; isProfileBlocked(peer: number): boolean };
  connection.connected = false;
  const message = await h.direct.send(202, "Friend", "Queued offline");
  connection.connected = true;
  let blocked = false;
  connection.isProfileBlocked = peer => peer === 202 && blocked;
  const capture = h.chat.captureCloud.bind(h.chat);
  let resume!: () => void;
  const started = new Promise<void>(resolve => {
    vi.spyOn(h.chat, "captureCloud").mockImplementationOnce(async (...args) => {
      await new Promise<void>(finish => { resume = finish; resolve(); });
      return capture(...args);
    });
  });
  const retry = h.direct.retry(message.id);
  await started;
  blocked = true;
  resume();
  await retry;
  expect(h.request.mock.calls.filter(([method, path]) => method === "POST" && path.endsWith("/messages"))).toHaveLength(0);
  expect((await h.chat.getMessages(202))[0]?.delivery).toBe("failed");
});

it("acknowledges captured inbox messages even when view and notification observers throw", async () => {
  const h = setup();
  h.options.changed.mockImplementation(() => { throw new Error("view unavailable"); });
  h.options.incoming.mockImplementation(() => { throw new Error("notifications unavailable"); });
  h.request.mockImplementation(async (_method, path) => {
    if (path.includes("/inbox")) return { items: path.endsWith("cursor=0")
      ? [{ id: "received-despite-view", clientMessageId: crypto.randomUUID(), sequence: 1, sender: 202, recipient: 101, text: "Durably received", createdAt: Date.now() }]
      : [], cursor: 1, nextCursor: null };
    return path === "/v1/read-cursors" ? { items: [] } : { items: [], cursor: 0, nextCursor: null };
  });
  await h.direct.sync(); await h.direct.sync();
  expect(await h.chat.getMessages(202)).toHaveLength(1);
  expect(h.options.incoming).toHaveBeenCalledOnce();
  expect(h.request.mock.calls.filter(([method, path]) => method === "POST" && path.endsWith("/acknowledge"))).toHaveLength(1);
});
it("reconciles read markers without writing ephemeral message bodies to history", async () => {
  const h = setup(); h.settings.update(draft => { draft.linkChat.saveHistory = false; });
  await h.chat.captureCloud({ direction: "incoming", peerNumber: 202, peerName: "Friend", content: "Ephemeral", sentAt: Date.now(), includeRoom: false }, { id: "cloud-in:x", cloudSequence: 4 }, false);
  const write = vi.spyOn(h.repository, "addMessage"); await h.chat.reconcileCloudRead(202, 4);
  expect(write).not.toHaveBeenCalled(); expect((await h.chat.getConversation(202))?.unread).toBe(0); h.direct.destroy();
});
it("batches catch-up read cursors and retains failed writes for reconnect", async () => {
  const h = setup(); h.options.active = () => true; let first = true, fail = true;
  h.request.mockImplementation(async (method, path, body) => {
    if (path.includes('/inbox')) { const items = first ? Array.from({length:40}, (_, i) => ({ id:`received-${i}`, clientMessageId:crypto.randomUUID(), sequence:i+1, sender:202, recipient:101, text:`Message ${i}`, createdAt:Date.now() })) : []; first = false; return {items,cursor:40,nextCursor:null}; }
    if (method === 'PUT' && path === '/v1/read-cursors') { expect(body).toEqual({items:[{scope:'direct:202',cursor:40}]}); if (fail) throw new CloudError('offline'); return {}; }
    return path === '/v1/read-cursors' ? {items:[]} : {items:[],cursor:0,nextCursor:null};
  });
  await expect(h.direct.sync()).rejects.toThrow(); expect(h.request.mock.calls.filter(([method]) => method === 'PUT')).toHaveLength(1);
  h.direct.destroy(); fail = false;
  const reopened = new CloudDirect(h.community,h.chat,h.storage,h.options); await reopened.sync();
  expect(h.request.mock.calls.filter(([method]) => method === 'PUT')).toHaveLength(2); expect((await h.chat.getConversation(202))?.unread).toBe(0); reopened.destroy();
});
it("history deletion stops pending local retries without promising recall from the server", async () => {
  const h = setup(); h.request.mockImplementation(async (method,path) => { if(method === 'POST' && path.endsWith('messages')) throw new CloudError('offline'); return path === '/v1/read-cursors' ? {items:[]} : {items:[],cursor:0,nextCursor:null}; });
  const message = await h.direct.send(202,'Friend','Queued'); await vi.waitFor(async () => expect((await h.chat.getMessages(202))[0]?.deliveryError).toContain('Not confirmed'));
  await h.direct.clearPending(); await h.chat.clearHistory(); h.request.mockClear(); await h.direct.sync();
  expect(h.direct.retryable(message.id)).toBe(false); expect(await h.chat.getMessages(202)).toHaveLength(0);
  expect(h.request.mock.calls.some(([method,path]) => method === 'POST' && path.endsWith('messages'))).toBe(false); h.direct.destroy();
});

it("receives and acknowledges a live message while an unrelated Direct POST is stalled", async () => {
  vi.useFakeTimers();
  const h = setup();
  let finishSend!: () => void;
  let sent = false, inboxReads = 0, acknowledgements = 0;
  const incoming = { id: crypto.randomUUID(), clientMessageId: crypto.randomUUID(), sequence: 3, sender: 303,
    recipient: 101, text: "Already on Cloud", createdAt: Date.now() };
  h.request.mockImplementation(async (method, path, body) => {
    if (method === "POST" && path.endsWith("/messages")) return new Promise(resolve => { finishSend = () => resolve(sendReceipt(body, { sequence: 4 })); });
    if (path.includes("/inbox")) {
      inboxReads++;
      const previous = Number(new URL(path, "https://cloud.example").searchParams.get("cursor"));
      return { items: sent && previous < 3 ? [incoming] : [], cursor: sent ? 3 : previous, nextCursor: null };
    }
    if (path.endsWith("/acknowledge")) { acknowledgements++; return {}; }
    return path === "/v1/read-cursors" ? { items: [] } : { items: [], cursor: 0, nextCursor: null };
  });
  await h.direct.send(202, "Friend", "Sending elsewhere");
  const catchup = h.direct.sync();
  try {
    await vi.advanceTimersByTimeAsync(0);
    expect(inboxReads).toBe(1);
    sent = true;
    for (let i = 0; i < 20; i++) h.hint("direct");
    await vi.advanceTimersByTimeAsync(0);
    expect((await h.chat.getMessages(303)).map(m => m.content)).toEqual(["Already on Cloud"]);
    expect(h.options.incoming).toHaveBeenCalledOnce();
    expect(acknowledgements).toBe(1);
    expect(inboxReads).toBeLessThanOrEqual(3);
  } finally {
    finishSend(); await catchup;
  }
});

it("delivers live Direct during history catch-up and merges a delayed copy into the same message", async () => {
  vi.useFakeTimers();
  const h = setup();
  Object.defineProperty(h.community, "directHistory", { value: true });
  const incoming = { id: crypto.randomUUID(), clientMessageId: crypto.randomUUID(), sequence: 9, sender: 202,
    recipient: 101, text: "While history is loading", createdAt: Date.now(), state: "sent" };
  let releaseHistory!: (value: unknown) => void;
  let available = false;
  h.request.mockImplementation(async (_method, path) => {
    if (path.includes("/conversations?") && !releaseHistory) return new Promise(resolve => { releaseHistory = resolve; });
    if (path.includes("/inbox")) {
      const after = Number(new URL(path, "https://cloud.example").searchParams.get("cursor"));
      return { items: available && after < 9 ? [incoming] : [], cursor: available ? 9 : after, nextCursor: null };
    }
    return path === "/v1/read-cursors" ? { items: [] } : { items: [], cursor: 0, nextCursor: null };
  });
  const catchup = h.direct.sync();
  try {
    await vi.advanceTimersByTimeAsync(0);
    expect(releaseHistory).toBeTypeOf("function");
    available = true; h.hint("direct");
    await vi.advanceTimersByTimeAsync(0);
    expect((await h.chat.getMessages(202)).map(m => m.cloudId)).toEqual([incoming.id]);
    expect(h.options.incoming).toHaveBeenCalledOnce();
    expect(h.request).toHaveBeenCalledWith("POST", "/v1/direct/acknowledge", { ids: [incoming.id] });
  } finally {
    releaseHistory({ items: [{ peer: 202, latest: incoming, readCursor: 0, peerReadCursor: 0 }], nextCursor: null });
    await catchup;
  }
  expect(await h.chat.getMessages(202)).toHaveLength(1);
  expect((await h.chat.getConversation(202))?.unread).toBe(1);
  expect(h.options.incoming).toHaveBeenCalledOnce();
});

it("keeps an incoming notification when a concurrent history snapshot reaches the client first", async () => {
  vi.useFakeTimers();
  const h = setup();
  Object.defineProperty(h.community, "directHistory", { value: true });
  const message = { id: crypto.randomUUID(), clientMessageId: crypto.randomUUID(), sequence: 9, sender: 202,
    recipient: 101, text: "Snapshot raced the inbox", createdAt: Date.now(), state: "sent" };
  let finishHistory!: (value: unknown) => void, finishInbox!: (value: unknown) => void;
  let receiving = false;
  h.request.mockImplementation(async (_method, path) => {
    if (path.includes("/conversations?") && !finishHistory) return new Promise(resolve => { finishHistory = resolve; });
    if (path.includes("/inbox") && receiving && !finishInbox) return new Promise(resolve => { finishInbox = resolve; });
    return path === "/v1/read-cursors" ? { items: [] } : { items: [], cursor: receiving ? 9 : 0, nextCursor: null };
  });
  const catchup = h.direct.sync(); await vi.advanceTimersByTimeAsync(0);
  receiving = true; h.hint("direct"); await vi.advanceTimersByTimeAsync(0);
  finishHistory({ items: [{ peer: 202, latest: message, readCursor: 0, peerReadCursor: 0 }], nextCursor: null });
  await vi.advanceTimersByTimeAsync(0);
  finishInbox({ items: [message], cursor: 9, nextCursor: null }); await catchup;
  expect(await h.chat.getMessages(202)).toHaveLength(1);
  expect((await h.chat.getConversation(202))?.unread).toBe(1);
  expect(h.options.incoming).toHaveBeenCalledOnce();
});

it("notifies once when a silent summary precedes a later inbox delivery, including reload and an ACK retry", async () => {
  const h = setup();
  Object.defineProperty(h.community, "directHistory", { value: true });
  const incoming = { id: crypto.randomUUID(), clientMessageId: crypto.randomUUID(), sequence: 9, sender: 202,
    recipient: 101, text: "Between snapshots", createdAt: Date.now(), state: "sent" };
  let available = false, failAck = true;
  h.request.mockImplementation(async (_method, path) => {
    if (path.includes("/inbox")) return { items: available ? [incoming] : [], cursor: available ? 9 : 0, nextCursor: null };
    if (path.includes("/conversations?")) return { items: [{ peer: 202, latest: incoming, readCursor: 0, peerReadCursor: 0 }], nextCursor: null };
    if (path.endsWith("/acknowledge") && failAck) throw new CloudError("temporary", 503);
    return path === "/v1/read-cursors" ? { items: [] } : { items: [], cursor: 0, nextCursor: null };
  });
  await h.direct.sync();
  expect(h.options.incoming).not.toHaveBeenCalled();
  h.direct.destroy();
  const chat = new ChatService(h.repository, h.settings);
  const reopened = new CloudDirect(h.community, chat, h.storage, h.options);
  cleanup.push(() => reopened.destroy());
  available = true;
  await expect(reopened.sync()).rejects.toThrow("temporary");
  expect(h.options.incoming).toHaveBeenCalledOnce();
  failAck = false; await reopened.sync();
  expect(h.options.incoming).toHaveBeenCalledOnce();
  expect((await chat.getMessages(202)).map(row => row.cloudId)).toEqual([incoming.id]);
  expect((await chat.getConversation(202))?.unread).toBe(1);
});

it("loads valid history while an unrelated inbox request is stalled and subsequently fails", async () => {
  vi.useFakeTimers();
  const h = setup();
  Object.defineProperty(h.community, "directHistory", { value: true });
  const incoming = { id: crypto.randomUUID(), clientMessageId: crypto.randomUUID(), sequence: 9, sender: 202,
    recipient: 101, text: "History independently available", createdAt: Date.now(), state: "sent" };
  let rejectInbox!: (reason: unknown) => void;
  h.request.mockImplementation(async (_method, path) => {
    if (path.includes("/inbox")) return new Promise((_resolve, reject) => { rejectInbox = reject; });
    if (path.includes("/202/messages")) return { items: [incoming], cursor: 9, readCursor: 0, peerReadCursor: 0, nextCursor: null };
    return path === "/v1/read-cursors" ? { items: [] } : { items: [], cursor: 0, nextCursor: null };
  });
  const catchup = h.direct.sync().catch(error => error);
  await vi.advanceTimersByTimeAsync(0);
  const history = h.direct.loadHistory(202);
  try {
    await vi.advanceTimersByTimeAsync(0);
    expect(h.direct.historyState(202).loaded).toBe(true);
    expect((await h.chat.getMessages(202)).map(row => row.cloudId)).toEqual([incoming.id]);
    expect(h.options.incoming).not.toHaveBeenCalled();
  } finally {
    rejectInbox(new CloudError("temporary", 503));
    expect(await catchup).toBeInstanceOf(CloudError);
    await history;
  }
});

it("does not lose a delivery event arriving while catch-up is already in flight", async () => {
  const h = setup(); let sentHint = false, inboxReads = 0;
  h.request.mockImplementation(async (_method, path) => {
    if (path.includes('/inbox')) { inboxReads++; return { items: inboxReads === 2 ? [{ id:'during-sync', clientMessageId:crypto.randomUUID(), sequence:1, sender:202, recipient:101, text:'Arrived during refresh', createdAt:Date.now() }] : [], cursor:inboxReads === 1 ? 0 : 1, nextCursor:null }; }
    if (path.includes('/receipts') && !sentHint) { sentHint = true; h.hint('direct'); }
    return path === '/v1/read-cursors' ? {items:[]} : {items:[],cursor:0,nextCursor:null};
  });
  await h.direct.sync(); expect(inboxReads).toBe(2); expect((await h.chat.getMessages(202))[0]?.content).toBe('Arrived during refresh'); h.direct.destroy();
});

it("reconciles a read receipt that arrives before the send response", async () => {
  const h = setup(), serverId = crypto.randomUUID(); let finish!: () => void;
  h.request.mockImplementation(async (method, path, body) => {
    if (method === "POST" && path.endsWith("/messages")) return new Promise(resolve => { finish = () => resolve(sendReceipt(body, { id: serverId })); });
    if (path.includes("/receipts")) return { items: [{ messageId: serverId, recipient: 202, state: "read" }], cursor: 1, nextCursor: null };
    return path === "/v1/read-cursors" ? { items: [] } : { items: [], cursor: 0, nextCursor: null };
  });
  await h.direct.send(202, "Friend", "Fast recipient");
  await vi.waitFor(() => expect(finish).toBeTypeOf("function"));
  const sync = h.direct.sync();
  // Let the inbox and receipt requests race the still-unresolved send.
  await new Promise(resolve => setTimeout(resolve, 10));
  finish();
  await sync;
  await vi.waitFor(async () => expect((await h.chat.getMessages(202))[0]?.delivery).toBe("read"));
  h.direct.destroy();
});

it("replays an ambiguous send before consuming its offline receipts", async () => {
  const h = setup(), serverId = crypto.randomUUID(); let available = false;
  h.request.mockImplementation(async (method, path, body) => {
    if (method === "POST" && path.endsWith("/messages")) {
      if (!available) throw new CloudError("network_unavailable");
      return sendReceipt(body, { id: serverId, state: "delivered" });
    }
    if (path.includes("/receipts")) return { items: [{ messageId: serverId, recipient: 202, state: "read" }], cursor: 1, nextCursor: null };
    return path === "/v1/read-cursors" ? { items: [] } : { items: [], cursor: 0, nextCursor: null };
  });
  await h.direct.send(202, "Friend", "Accepted before the connection broke");
  await vi.waitFor(async () => expect((await h.chat.getMessages(202))[0]?.deliveryError).toContain("Not confirmed"));
  available = true;
  await h.direct.sync();
  expect((await h.chat.getMessages(202))[0]?.delivery).toBe("read");
  h.direct.destroy();
});

it("patches an identified read receipt while an unrelated outgoing POST is still pending", async () => {
  const h = setup();
  h.community.relationships.set(303, { ...h.community.relationships.get(202)! });
  await h.chat.captureCloud({ direction: "outgoing", peerNumber: 202, peerName: "Friend", content: "Already delivered",
    sentAt: Date.now(), includeRoom: false }, { id: "known-local", cloudId: "known-server", cloudSequence: 1, delivery: "delivered" }, false);
  let finish!: () => void;
  h.request.mockImplementation(async (method, path, body) => {
    if (method === "POST" && path.endsWith("/messages")) return new Promise(resolve => { finish = () => resolve(sendReceipt(body, { recipient: 303, sequence: 2 })); });
    if (path.includes("/receipts")) return { items: [{ messageId: "known-server", recipient: 202, state: "read" }], cursor: 1, nextCursor: null };
    return path === "/v1/read-cursors" ? { items: [] } : { items: [], cursor: 0, nextCursor: null };
  });
  await h.direct.send(303, "Other friend", "Slow send");
  await vi.waitFor(() => expect(finish).toBeTypeOf("function"));
  const sync = h.direct.sync();
  try {
    await vi.waitFor(async () => expect((await h.chat.getMessages(202))[0]?.delivery).toBe("read"));
    expect(h.options.changed).toHaveBeenCalledWith(202, expect.objectContaining({ delivery: "read" }));
  } finally {
    finish(); await sync;
  }
});

it("handles a read hint promptly while an earlier inbox request is still pending", async () => {
  const h = setup();
  await h.chat.captureCloud({ direction: "outgoing", peerNumber: 202, peerName: "Friend", content: "Already delivered",
    sentAt: Date.now(), includeRoom: false }, { id: "known-local", cloudId: "known-server", cloudSequence: 1, delivery: "delivered" }, false);
  let read = false, finishInbox!: (value: unknown) => void;
  h.request.mockImplementation(async (_method, path) => {
    if (path.includes("/inbox") && !finishInbox) return new Promise(resolve => { finishInbox = resolve; });
    if (path.includes("/receipts")) return { items: read ? [{ messageId: "known-server", recipient: 202, state: "read" }] : [], cursor: read ? 1 : 0, nextCursor: null };
    return path === "/v1/read-cursors" ? { items: [] } : { items: [], cursor: 0, nextCursor: null };
  });
  const sync = h.direct.sync();
  await vi.waitFor(() => expect(finishInbox).toBeTypeOf("function"));
  read = true; h.hint("direct");
  try {
    await vi.waitFor(async () => expect((await h.chat.getMessages(202))[0]?.delivery).toBe("read"));
  } finally {
    finishInbox({ items: [], cursor: 0, nextCursor: null }); await sync;
  }
});

it("bounds read batching latency during a continuous stream of visible messages", async () => {
  vi.useFakeTimers();
  const h = setup();
  const receive = async (sequence: number) => h.chat.captureCloud({ direction: "incoming", peerNumber: 202, peerName: "Friend",
    content: `Visible ${sequence}`, sentAt: Date.now(), includeRoom: false }, { id: `visible-${sequence}`, cloudSequence: sequence }, true);
  await receive(1); await vi.advanceTimersByTimeAsync(100);
  await receive(2); await vi.advanceTimersByTimeAsync(100);
  expect(h.request).toHaveBeenCalledWith("PUT", "/v1/read-cursors", { items: [{ scope: "direct:202", cursor: 2 }] });
  await receive(3); await vi.advanceTimersByTimeAsync(200);
  expect(h.request).toHaveBeenCalledWith("PUT", "/v1/read-cursors", { items: [{ scope: "direct:202", cursor: 3 }] });
});

it("keeps a racing receipt follow-up behind server backoff and retains retry across inbox completion", async () => {
  vi.useFakeTimers();
  const h = setup();
  let receiptReads = 0, finishInbox!: (value: unknown) => void, failReceipt!: (reason: unknown) => void;
  h.request.mockImplementation(async (_method, path) => {
    if (path.includes("/inbox") && !finishInbox) return new Promise(resolve => { finishInbox = resolve; });
    if (path.includes("/receipts")) {
      if (++receiptReads === 2) return new Promise((_resolve, reject) => { failReceipt = reject; });
      return { items: [], cursor: 0, nextCursor: null };
    }
    return path === "/v1/read-cursors" ? { items: [] } : { items: [], cursor: 0, nextCursor: null };
  });
  const sync = h.direct.sync(); await vi.advanceTimersByTimeAsync(0);
  h.hint("direct"); await vi.advanceTimersByTimeAsync(0);
  h.hint("direct"); // This races the pending receipt response and asks for a bounded follow-up.
  failReceipt(new CloudError("rate_limited", 429, 45000));
  await vi.advanceTimersByTimeAsync(0);
  const callsBeforeInboxCompletes = h.request.mock.calls.length;
  finishInbox({ items: [], cursor: 0, nextCursor: null }); await sync;
  expect(receiptReads).toBe(2);
  expect(h.request).toHaveBeenCalledTimes(callsBeforeInboxCompletes);
  await vi.advanceTimersByTimeAsync(44999);
  expect(receiptReads).toBe(2);
  expect(h.request).toHaveBeenCalledTimes(callsBeforeInboxCompletes);
  await vi.advanceTimersByTimeAsync(1); expect(receiptReads).toBe(3);
});

it("keeps private image IDs and the same message identity across an ambiguous POST and queue reopen", async () => {
  const h = setup(); h.community.directMessageMedia = true;
  const mediaIds = [crypto.randomUUID()]; let first: unknown;
  h.request.mockImplementation(async (method, path, body) => {
    if (method === "POST" && path.endsWith("/messages")) { first = body; throw new CloudError("offline"); }
    return { items: [], cursor: 0, nextCursor: null };
  });
  const outgoing = await h.direct.send(202, "Friend", "", undefined, mediaIds);
  await vi.waitFor(() => expect(first).toBeDefined());
  expect((await h.chat.getMessages(202))[0]?.cloudMediaIds).toEqual(mediaIds);
  expect((await h.chat.getConversation(202))?.lastMessage).toBe("Image");
  h.direct.destroy();
  h.request.mockImplementation(async (method, path, body) => {
    if (method === "POST" && path.endsWith("/messages")) { expect(body).toEqual(first); return sendReceipt(body, { sequence: 3 }); }
    return { items: [], cursor: 0, nextCursor: null };
  });
  const resumed = new CloudDirect(h.community, h.chat, h.storage, h.options); cleanup.push(() => resumed.destroy());
  await resumed.sync();
  expect(await h.chat.getMessages(202)).toEqual([expect.objectContaining({ id: outgoing.id, cloudMediaIds: mediaIds, delivery: "sent" })]);
});
it("persists incoming private image references before acknowledgment and rejects malformed envelopes", async () => {
  const h = setup(), id = crypto.randomUUID(), mediaId = crypto.randomUUID(); let malformed = false;
  h.request.mockImplementation(async (method, path) => {
    if (path.includes("/inbox")) return { items: [{ id, clientMessageId: crypto.randomUUID(), sequence: 8, sender: 202, recipient: 101, text: "", mediaIds: [malformed ? "https://not-an-asset.invalid" : mediaId], createdAt: Date.now() }], cursor: 8, nextCursor: null };
    if (method === "POST" && path.endsWith("acknowledge")) expect((await h.chat.getMessages(202))[0]?.cloudMediaIds).toEqual([mediaId]);
    return { items: [], cursor: 0, nextCursor: null };
  });
  await h.direct.sync(); expect(h.options.incoming).toHaveBeenCalledOnce();
  const calls = h.request.mock.calls.filter(([, path]) => path.endsWith("acknowledge")).length;
  malformed = true; await expect(h.direct.sync()).rejects.toThrow("Invalid Direct envelope");
  expect(h.request.mock.calls.filter(([, path]) => path.endsWith("acknowledge"))).toHaveLength(calls);
});
it("does not queue private images on an old server or when the local queue cannot be saved", async () => {
  const h = setup(), image = crypto.randomUUID();
  await expect(h.direct.send(202, "Friend", "", undefined, [image])).rejects.toThrow("updated Cloud server");
  h.community.directMessageMedia = true;
  vi.spyOn(h.storage, "setItem").mockImplementationOnce(() => { throw new Error("full"); });
  await expect(h.direct.send(202, "Friend", "", undefined, [image])).rejects.toThrow("has not been sent");
  expect(h.request.mock.calls.some(([, path]) => path.endsWith("/messages"))).toBe(false);
  expect(await h.chat.getMessages(202)).toEqual([]);
});

it("keeps private audio IDs and the same message identity across an ambiguous POST and queue reopen", async () => {
  const h = setup(); h.community.messageAudio = true;
  const audioIds = [crypto.randomUUID()]; let first: unknown;
  h.request.mockImplementation(async (method, path, body) => {
    if (method === "POST" && path.endsWith("/messages")) { first = body; throw new CloudError("offline"); }
    return { items: [], cursor: 0, nextCursor: null };
  });
  const outgoing = await h.direct.send(202, "Friend", "", undefined, [], audioIds);
  await vi.waitFor(() => expect(first).toBeDefined());
  expect((await h.chat.getMessages(202))[0]?.cloudAudioIds).toEqual(audioIds);
  expect((await h.chat.getConversation(202))?.lastMessage).toBe("Audio");
  h.direct.destroy();
  h.request.mockImplementation(async (method, path, body) => {
    if (method === "POST" && path.endsWith("/messages")) { expect(body).toEqual(first); return sendReceipt(body, { sequence: 3 }); }
    return { items: [], cursor: 0, nextCursor: null };
  });
  const resumed = new CloudDirect(h.community, h.chat, h.storage, h.options); cleanup.push(() => resumed.destroy());
  await resumed.sync();
  expect(await h.chat.getMessages(202)).toEqual([expect.objectContaining({ id: outgoing.id, cloudAudioIds: audioIds, delivery: "sent" })]);
});
it("persists incoming private audio references before acknowledgment and rejects malformed envelopes", async () => {
  const h = setup(), id = crypto.randomUUID(), audioId = crypto.randomUUID(); let malformed = false;
  h.request.mockImplementation(async (method, path) => {
    if (path.includes("/inbox")) return { items: [{ id, clientMessageId: crypto.randomUUID(), sequence: 8, sender: 202, recipient: 101, text: "", audioIds: [malformed ? "https://not-an-asset.invalid" : audioId], createdAt: Date.now() }], cursor: 8, nextCursor: null };
    if (method === "POST" && path.endsWith("acknowledge")) expect((await h.chat.getMessages(202))[0]?.cloudAudioIds).toEqual([audioId]);
    return { items: [], cursor: 0, nextCursor: null };
  });
  await h.direct.sync(); expect(h.options.incoming).toHaveBeenCalledOnce();
  const calls = h.request.mock.calls.filter(([, path]) => path.endsWith("acknowledge")).length;
  malformed = true; await expect(h.direct.sync()).rejects.toThrow("Invalid Direct envelope");
  expect(h.request.mock.calls.filter(([, path]) => path.endsWith("acknowledge"))).toHaveLength(calls);
});


it("holds a previously queued Direct while sending is disabled and resumes with the original id", async () => {
  const h = setup();
  const client = h.community.client as unknown as { connected: boolean };
  client.connected = false;
  const message = await h.direct.send(202, "Friend", "Queued before going offline");
  const queuedId = message.clientMessageId;
  h.settings.update(draft => { draft.linkChat.directEnabled = false; });
  client.connected = true;
  const sends = () => h.request.mock.calls.filter(([method, path]) => method === "POST" && path.endsWith("/messages"));
  h.request.mockImplementation(async (_method, path, body) => {
    if (path.endsWith("/messages")) return sendReceipt(body);
    return { items: [], cursor: 0, nextCursor: null };
  });
  await h.direct.sync();
  await expect(h.direct.send(202, "Friend", "Disabled")).rejects.toThrow("turned off");
  await expect(h.direct.retry(message.id)).rejects.toThrow("turned off");
  expect(sends()).toHaveLength(0);
  expect((await h.chat.getMessages(202)).map(item => item.content)).toEqual(["Queued before going offline"]);
  h.settings.update(draft => { draft.linkChat.directEnabled = true; });
  await h.direct.sync();
  expect(sends()).toHaveLength(1);
  expect(sends()[0]?.[2]).toMatchObject({ clientMessageId: queuedId });
});

it("uses Cloud delivery for a mutual swipe match without friendship and stops when it is withdrawn", async () => {
  const { direct, community, request } = setup();
  const relation = community.relationships.get(202)!;
  Object.assign(relation, {state:"none",canMessage:false,canMessageMatch:true});
  expect(direct.shouldUse(202)).toBe(true);
  expect(direct.canUse(202)).toBe(true);
  const received = vi.fn();
  request.mockImplementation(async (method,path,payload) => {
    if (method === "POST" && path === "/v1/direct/202/messages") {
      received(payload); return sendReceipt(payload);
    }
    return {items:[],cursor:0,nextCursor:null};
  });
  await direct.send(202,"Match","Hello");
  await vi.waitFor(()=>expect(received).toHaveBeenCalledOnce());
  expect(relation.state).toBe("none");
  relation.canMessageMatch = false;
  expect(direct.canUse(202)).toBe(false);
  await expect(direct.send(202,"Match","Follow-up")).rejects.toThrow(/mutual like/i);
  expect(received).toHaveBeenCalledOnce();
});
