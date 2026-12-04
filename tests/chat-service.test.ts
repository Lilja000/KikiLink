import { describe, expect, it, vi } from "vitest";
import { MemoryKeyValueStorage, SettingsStore } from "../src/core/settings";
import type { ConversationMeta, LinkMessage } from "../src/core/types";
import type { ChatCaptureResult } from "../src/storage/chat-repository";
import { ChatService } from "../src/modules/link-chat/chat-service";
import { MemoryChatRepository } from "../src/storage/memory-chat-repository";

const WCE_LIKO_MAT_SUFFIX =
  '\uf124{"messageType":"Message","messageColor":"#C60000"}\u2063LikoMAT:en\u2063';

function deferred(): { promise: Promise<void>; resolve: () => void } {
  let resolve!: () => void;
  const promise = new Promise<void>((settle) => {
    resolve = settle;
  });
  return { promise, resolve };
}

async function flushMicrotasks(count = 12): Promise<void> {
  for (let index = 0; index < count; index += 1) await Promise.resolve();
}

class DeferredConversationRepository extends MemoryChatRepository {
  #nextPut:
    | {
        entered: ReturnType<typeof deferred>;
        release: ReturnType<typeof deferred>;
      }
    | undefined;
  #nextPrune:
    | {
        entered: ReturnType<typeof deferred>;
        release: ReturnType<typeof deferred>;
      }
    | undefined;
  #rejectNextPut = false;

  deferNextPut(): { entered: Promise<void>; release: () => void } {
    const entered = deferred();
    const release = deferred();
    this.#nextPut = { entered, release };
    return { entered: entered.promise, release: release.resolve };
  }

  rejectNextPut(): void {
    this.#rejectNextPut = true;
  }

  deferNextPrune(): { entered: Promise<void>; release: () => void } {
    const entered = deferred();
    const release = deferred();
    this.#nextPrune = { entered, release };
    return { entered: entered.promise, release: release.resolve };
  }

  override async putConversation(conversation: ConversationMeta): Promise<void> {
    await this.#beforeConversationWrite();
    await super.putConversation(conversation);
  }

  override async captureMessage(message: LinkMessage, conversation: ConversationMeta, keepNewest: number): Promise<ChatCaptureResult> {
    await this.#beforeConversationWrite();
    return super.captureMessage(message, conversation, keepNewest);
  }

  async #beforeConversationWrite(): Promise<void> {
    if (this.#rejectNextPut) {
      this.#rejectNextPut = false;
      throw new Error("Synthetic conversation write failure");
    }
    const pending = this.#nextPut;
    if (pending) {
      this.#nextPut = undefined;
      pending.entered.resolve();
      await pending.release.promise;
    }
  }

  override async deleteMessagesOlderThan(timestamp: number): Promise<number> {
    const pending = this.#nextPrune;
    if (pending) {
      this.#nextPrune = undefined;
      pending.entered.resolve();
      await pending.release.promise;
    }
    return super.deleteMessagesOlderThan(timestamp);
  }
}

function setupDeferred(): {
  service: ChatService;
  repository: DeferredConversationRepository;
  settings: SettingsStore;
} {
  const repository = new DeferredConversationRepository();
  const settings = new SettingsStore(new MemoryKeyValueStorage());
  return {
    service: new ChatService(repository, settings),
    repository,
    settings,
  };
}

function setup(): {
  service: ChatService;
  repository: MemoryChatRepository;
  settings: SettingsStore;
} {
  const repository = new MemoryChatRepository();
  const settings = new SettingsStore(new MemoryKeyValueStorage());
  return {
    service: new ChatService(repository, settings),
    repository,
    settings,
  };
}

describe("ChatService", () => {
  it("keeps recipient acknowledgements when a delayed POST confirms storage", async () => {
    const repository = new MemoryChatRepository();
    const chat = new ChatService(repository, new SettingsStore(new MemoryKeyValueStorage()));
    const { message } = await chat.captureCloud({
      peerNumber: 202, peerName: "Friend", direction: "outgoing", content: "Hello", sentAt: 100, includeRoom: false,
    }, { id: "cloud-out:test", delivery: "waiting" }, false);
    const scan = vi.spyOn(repository, "getMessages");
    await chat.updateDelivery(202, message.id, { delivery: "delivered" });
    await expect(chat.updateDelivery(202, message.id, { delivery: "sent", cloudSequence: 12 })).resolves.toMatchObject({ delivery: "delivered", cloudSequence: 12 });
    await chat.updateDelivery(202, message.id, { delivery: "read" });
    await expect(chat.updateDelivery(202, message.id, { delivery: "delivered" })).resolves.toMatchObject({ delivery: "read" });
    expect(await chat.updateDelivery(303, message.id, { delivery: "failed" })).toBeUndefined();
    expect(scan).not.toHaveBeenCalled();
  });

  it("hides saved self reconnect notices without deleting announcements, normal messages or raw history", async () => {
    const { repository, settings, service: legacy } = setup();
    const base = { direction: "incoming" as const, peerNumber: 999, peerName: "Kiki", includeRoom: true, roomName: "VOID" };
    await legacy.capture({ ...base, content: "An addon update is available.", sentAt: 100 }, false);
    await legacy.capture({ ...base, content: "Reconnected!", sentAt: 200 }, false);
    await legacy.capture({ ...base, content: "Reconnected!", sentAt: 300 }, false);
    const raw = await repository.getMessages(999);
    const service = new ChatService(repository, settings, 999);
    expect(await service.getMessages(999, 1)).toMatchObject([{ content: "An addon update is available." }]);
    expect(await service.getConversation(999)).toMatchObject({ lastMessage: "An addon update is available.", lastMessageAt: 100, unread: 1 });
    expect(await service.listConversations()).toMatchObject([{ lastMessage: "An addon update is available.", unread: 1 }]);
    expect(await service.captureRecent({ ...base, content: "Reconnected!", sentAt: 400 })).toBe(false);
    expect(await repository.getMessages(999)).toEqual(raw);
    await service.capture({ ...base, direction: "outgoing", content: "Reconnected!", sentAt: 500 }, false);
    await service.capture({ ...base, peerNumber: 123, content: "Reconnected!", sentAt: 600 }, false);
    await service.capture({ ...base, includeRoom: false, roomName: "Actual room", content: "Reconnected!", sentAt: 700 }, false);
    await service.captureCloud({ ...base, content: "Reconnected!", sentAt: 800 }, { id: "cloud-self", cloudId: "cloud-1" }, false);
    expect(await service.getMessages(999)).toHaveLength(4);
    expect(await service.getMessages(123)).toHaveLength(1);
    const reopened = new ChatService(repository, settings, 999);
    expect(await reopened.getMessages(999)).toHaveLength(4);
    expect(await new ChatService(repository, settings, 123).getMessages(999)).toHaveLength(6);
  });

  it("hides reconnect-only history and its unread preview in both durable and session history", async () => {
    for (const saveHistory of [true, false]) {
      const { repository, settings } = setup();
      settings.update(draft => { draft.linkChat.saveHistory = saveHistory; });
      const service = new ChatService(repository, settings, 999);
      await service.capture({ direction: "incoming", peerNumber: 999, peerName: "VOID", includeRoom: true,
        roomName: "VOID", content: "Reconnected!", sentAt: 100 }, false);
      expect(await service.getMessages(999)).toEqual([]);
      expect(await service.getConversation(999)).toMatchObject({ lastMessage: "", lastMessageAt: 0, unread: 0 });
      expect(await service.listConversations()).toMatchObject([{ lastMessage: "", unread: 0 }]);
    }
  });

  it("hides an old native self echo beside its original sent message without deleting history", async () => {
    const { repository, settings } = setup();
    const base = { peerNumber: 999, peerName: "Kiki", includeRoom: false };
    const raw = 'Test\n\n\uf124{"messageColor":"#B72626","messageType":"Message","messageId":"ilr2gxtaqkh"}';
    await repository.addMessage({ ...base, id: "notice", content: "An addon update is available.",
      direction: "incoming", sentAt: 100, read: false });
    await repository.addMessage({ ...base, id: "send", content: "Test", direction: "outgoing", sentAt: 1_000, read: true });
    await repository.addMessage({ ...base, id: "echo", content: raw, direction: "incoming", sentAt: 1_150, read: false });
    await repository.putConversation({ ...base, lastMessage: raw, lastMessageAt: 1_150,
      lastDirection: "incoming", unread: 2, pinned: false, draft: "" });
    const service = new ChatService(repository, settings, 999);
    expect(await service.getMessages(999, 1)).toMatchObject([{ id: "send", content: "Test" }]);
    expect(await service.getMessages(999)).toMatchObject([{ id: "notice" }, { id: "send" }]);
    expect(await service.getConversation(999)).toMatchObject({ lastMessage: "Test", lastMessageAt: 1_000, lastDirection: "outgoing", unread: 1 });
    expect(await service.listConversations()).toMatchObject([{ lastDirection: "outgoing", unread: 1 }]);
    expect(await repository.getMessages(999)).toMatchObject([{ id: "notice" }, { id: "send" }, { id: "echo", content: raw }]);
    expect(await new ChatService(repository, settings, 999).getMessages(999)).toHaveLength(2);
  });

  it("stores incoming Beeps and increments unread state", async () => {
    const { service } = setup();
    await service.capture(
      {
        direction: "incoming",
        peerNumber: 123,
        peerName: "Reina",
        content: "Hello",
        sentAt: 100,
        includeRoom: false,
      },
      false,
    );

    expect(await service.getMessages(123)).toMatchObject([
      { peerName: "Reina", content: "Hello", direction: "incoming", read: false },
    ]);
    expect(await service.getConversation(123)).toMatchObject({ unread: 1, lastMessage: "Hello" });
  });

  it("serializes concurrent captures per peer without losing unread or the newest preview", async () => {
    const { service, repository } = setupDeferred();
    const firstPut = repository.deferNextPut();
    const first = service.capture(
      {
        direction: "incoming",
        peerNumber: 321,
        peerName: "Queue",
        content: "One",
        sentAt: 100,
        includeRoom: false,
      },
      false,
    );
    await firstPut.entered;

    const second = service.capture(
      {
        direction: "incoming",
        peerNumber: 321,
        peerName: "Queue",
        content: "Two",
        sentAt: 200,
        includeRoom: false,
      },
      false,
    );
    // Give an unserialized second capture enough turns to read and commit stale metadata.
    await flushMicrotasks();
    firstPut.release();
    await Promise.all([first, second]);

    expect(await service.getConversation(321)).toMatchObject({
      unread: 2,
      lastMessage: "Two",
      lastMessageAt: 200,
    });
    expect((await service.getMessages(321)).map((message) => message.content)).toEqual([
      "One",
      "Two",
    ]);
  });

  it("does not let a concurrent metadata write roll a captured message preview back", async () => {
    const { service, repository } = setupDeferred();
    await service.capture(
      {
        direction: "incoming",
        peerNumber: 654,
        peerName: "Metadata",
        content: "Seed",
        sentAt: 100,
        includeRoom: false,
      },
      false,
    );

    const draftPut = repository.deferNextPut();
    const draft = service.setDraft(654, "Metadata", "unfinished reply");
    await draftPut.entered;
    const capture = service.capture(
      {
        direction: "incoming",
        peerNumber: 654,
        peerName: "Metadata",
        content: "Fresh message",
        sentAt: 200,
        includeRoom: false,
      },
      false,
    );
    await flushMicrotasks();
    draftPut.release();
    await Promise.all([draft, capture]);

    expect(await service.getConversation(654)).toMatchObject({
      draft: "unfinished reply",
      unread: 2,
      lastMessage: "Fresh message",
      lastMessageAt: 200,
    });
  });

  it("creates a missing conversation from setDraft without nesting the peer queue", async () => {
    const { service } = setup();

    await service.setDraft(987, "New peer", "hello");

    expect(await service.getConversation(987)).toMatchObject({
      peerName: "New peer",
      draft: "hello",
    });
  });

  it("continues processing a peer after a queued repository write rejects", async () => {
    const { service, repository } = setupDeferred();
    repository.rejectNextPut();

    await expect(service.ensureConversation(741, "Retry peer")).rejects.toThrow(
      "Synthetic conversation write failure",
    );
    await expect(service.ensureConversation(741, "Retry peer")).resolves.toMatchObject({
      peerName: "Retry peer",
    });
  });

  it("waits for an in-flight capture before clearing history so nothing is resurrected", async () => {
    const { service, repository } = setupDeferred();
    const capturePut = repository.deferNextPut();
    const capture = service.capture(
      {
        direction: "incoming",
        peerNumber: 852,
        peerName: "Before clear",
        content: "Must be cleared",
        sentAt: 100,
        includeRoom: false,
      },
      false,
    );
    await capturePut.entered;

    let clearFinished = false;
    const clear = service.clearHistory().then((result) => {
      clearFinished = true;
      return result;
    });
    await flushMicrotasks();
    expect(clearFinished).toBe(false);

    capturePut.release();
    await capture;
    await expect(clear).resolves.toBe(true);
    expect(await repository.getConversation(852)).toBeUndefined();
    expect(await repository.getMessages(852)).toEqual([]);
    expect(await service.listConversations()).toEqual([]);
  });

  it("runs peer mutations requested after clear only after the clear barrier", async () => {
    const { service, repository } = setupDeferred();
    const capturePut = repository.deferNextPut();
    const before = service.capture(
      {
        direction: "incoming",
        peerNumber: 853,
        peerName: "Before clear",
        content: "Old",
        sentAt: 100,
        includeRoom: false,
      },
      false,
    );
    await capturePut.entered;

    const clear = service.clearHistory();
    const after = service.capture(
      {
        direction: "incoming",
        peerNumber: 854,
        peerName: "After clear",
        content: "New",
        sentAt: 200,
        includeRoom: false,
      },
      false,
    );
    await flushMicrotasks();
    expect(await repository.getConversation(854)).toBeUndefined();

    capturePut.release();
    await Promise.all([before, clear, after]);
    expect(await repository.getConversation(853)).toBeUndefined();
    expect(await repository.getMessages(853)).toEqual([]);
    expect(await service.getConversation(854)).toMatchObject({
      lastMessage: "New",
    });
    expect(await service.getMessages(854)).toMatchObject([{ content: "New" }]);
  });

  it("keeps captures requested after a deferred prune outside that prune", async () => {
    const { service, repository } = setupDeferred();
    await service.capture(
      {
        direction: "incoming",
        peerNumber: 855,
        peerName: "Prune order",
        content: "Old message",
        sentAt: 1,
        includeRoom: false,
      },
      false,
    );

    const pruneDelete = repository.deferNextPrune();
    const prune = service.prune();
    await pruneDelete.entered;
    const after = service.capture(
      {
        direction: "incoming",
        peerNumber: 855,
        peerName: "Prune order",
        content: "Captured after prune",
        sentAt: 2,
        includeRoom: false,
      },
      false,
    );
    await flushMicrotasks();
    expect(await repository.getMessages(855)).toMatchObject([{ content: "Old message" }]);

    pruneDelete.release();
    await Promise.all([prune, after]);
    expect(await service.getMessages(855)).toMatchObject([
      { content: "Captured after prune" },
    ]);
  });

  it("marks an active conversation as read", async () => {
    const { service } = setup();
    await service.capture(
      {
        direction: "incoming",
        peerNumber: 123,
        peerName: "Reina",
        content: "One",
        sentAt: 100,
        includeRoom: false,
      },
      false,
    );
    await service.capture(
      {
        direction: "incoming",
        peerNumber: 123,
        peerName: "Reina",
        content: "Two",
        sentAt: 200,
        includeRoom: false,
      },
      true,
    );

    expect(await service.getConversation(123)).toMatchObject({ unread: 0, lastMessage: "Two" });
  });

  it("keeps disabled history only for the current session", async () => {
    const { service, repository, settings } = setup();
    settings.update((draft) => {
      draft.linkChat.saveHistory = false;
    });

    await service.capture(
      {
        direction: "outgoing",
        peerNumber: 456,
        peerName: "Sidney",
        content: "Temporary",
        sentAt: 300,
        includeRoom: true,
        roomName: "Main Hall",
      },
      true,
    );

    expect(await service.getMessages(456)).toHaveLength(1);
    expect(await repository.getMessages(456)).toHaveLength(0);
  });

  it("sorts pinned conversations before recent conversations", async () => {
    const { service } = setup();
    await service.capture(
      {
        direction: "incoming",
        peerNumber: 1,
        peerName: "Older",
        content: "First",
        sentAt: 100,
        includeRoom: false,
      },
      false,
    );
    await service.capture(
      {
        direction: "incoming",
        peerNumber: 2,
        peerName: "Newer",
        content: "Second",
        sentAt: 200,
        includeRoom: false,
      },
      false,
    );
    await service.togglePinned(1);

    expect((await service.listConversations()).map((item) => item.peerNumber)).toEqual([1, 2]);
  });

  it("imports native recent Beeps without duplicating messages already captured", async () => {
    const { service } = setup();
    const event = {
      direction: "outgoing" as const,
      peerNumber: 88,
      peerName: "Pup",
      content: "Already sent",
      sentAt: 1000,
      includeRoom: false,
    };

    expect(await service.captureRecent(event)).toBe(true);
    expect(await service.captureRecent({ ...event, sentAt: 1750 })).toBe(false);
    expect(await service.getMessages(88)).toHaveLength(1);
  });

  it("canonicalizes transport suffixes before storing and deduplicating native recent Beeps", async () => {
    const { service, repository } = setup();
    const event = {
      direction: "incoming" as const,
      peerNumber: 89,
      peerName: "Liko user",
      content: `Я не сохраняла ${WCE_LIKO_MAT_SUFFIX}`,
      sentAt: 1_000,
      includeRoom: false,
    };

    expect(await service.captureRecent(event)).toBe(true);
    expect(
      await service.captureRecent({
        ...event,
        content: "Я не сохраняла",
        sentAt: 1_750,
      }),
    ).toBe(false);

    expect(await repository.getMessages(89)).toMatchObject([{ content: "Я не сохраняла" }]);
    expect(await repository.getConversation(89)).toMatchObject({
      lastMessage: "Я не сохраняла",
    });
  });

  it("deduplicates a clean recent Beep against a legacy raw row while repairing it in place", async () => {
    const { service, repository } = setup();
    await repository.addMessage({
      id: "legacy-native-beep",
      direction: "incoming",
      peerNumber: 90,
      peerName: "Liko user",
      content: `Уже было ${WCE_LIKO_MAT_SUFFIX}`,
      sentAt: 1_000,
      includeRoom: false,
      read: true,
    });
    await repository.putConversation({
      peerNumber: 90,
      peerName: "Liko user",
      lastMessage: `Уже было ${WCE_LIKO_MAT_SUFFIX}`,
      lastMessageAt: 1_000,
      lastDirection: "incoming",
      unread: 0,
      pinned: false,
      draft: "",
    });

    expect(await service.captureRecent({
      direction: "incoming",
      peerNumber: 90,
      peerName: "Liko user",
      content: "Уже было",
      sentAt: 1_750,
      includeRoom: false,
    })).toBe(false);
    expect(await repository.getMessages(90)).toMatchObject([
      { id: "legacy-native-beep", content: "Уже было" },
    ]);
  });

  it("cleans old message reads and repairs previews while preserving authored near-matches", async () => {
    const { service, repository } = setup();
    const rawTransportContent = `Stored message ${WCE_LIKO_MAT_SUFFIX}`;
    const authoredNearMatch =
      'Keep this \uf124{"messageType":"Message","messageColor":"not-a-color"}';
    await repository.addMessage({
      id: "old-wire-message",
      direction: "incoming",
      peerNumber: 501,
      peerName: "Old client",
      content: rawTransportContent,
      sentAt: 100,
      includeRoom: false,
      read: true,
    });
    await repository.putConversation({
      peerNumber: 501,
      peerName: "Old client",
      lastMessage: rawTransportContent,
      lastMessageAt: 100,
      lastDirection: "incoming",
      unread: 0,
      pinned: false,
      draft: "",
    });
    await repository.addMessage({
      id: "authored-near-match",
      direction: "incoming",
      peerNumber: 502,
      peerName: "Author",
      content: authoredNearMatch,
      sentAt: 200,
      includeRoom: false,
      read: true,
    });
    await repository.putConversation({
      peerNumber: 502,
      peerName: "Author",
      lastMessage: authoredNearMatch,
      lastMessageAt: 200,
      lastDirection: "incoming",
      unread: 0,
      pinned: false,
      draft: "",
    });

    expect(await service.getMessages(501)).toMatchObject([{ content: "Stored message" }]);
    expect(await service.getMessages(502)).toMatchObject([{ content: authoredNearMatch }]);
    expect(await service.listConversations()).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ peerNumber: 501, lastMessage: "Stored message" }),
        expect.objectContaining({ peerNumber: 502, lastMessage: authoredNearMatch }),
      ]),
    );
    expect(await repository.getConversation(501)).toMatchObject({
      lastMessage: "Stored message",
    });
    expect(await repository.getConversation(502)).toMatchObject({
      lastMessage: authoredNearMatch,
    });
    expect(await repository.getMessages(501)).toMatchObject([{ content: "Stored message" }]);
    expect(await repository.getMessages(502)).toMatchObject([{ content: authoredNearMatch }]);
  });

  it("replaces an account name with an explicitly resolved nickname", async () => {
    const { service } = setup();
    await service.ensureConversation(77, "AccountName");
    await service.setPeerName(77, "Nickname");

    expect(await service.getConversation(77)).toMatchObject({ peerName: "Nickname" });
  });

  it("keeps the original source of public images received by Beep", async () => {
    const { service } = setup();
    const links = [
      ["catbox", "https://files.catbox.moe/original.png"],
      ["waifuvault", "https://waifuvault.moe/f/155dad29-71bf-49f3-b37d-ee7e96eb061a/kikilink-media.webp"],
      ["anondrop", "https://anondrop.net/Pic321/kikilink-media.webp"],
    ] as const;
    await service.capture({ direction: "incoming", peerNumber: 11, peerName: "Friend", sentAt: 100,
      includeRoom: false, content: links.map(([, url]) => url).join(" ") }, false);
    expect((await service.listMedia()).map(({ provider, url }) => [provider, url])).toEqual(links);
  });

  it("builds a newest-first, deduplicated media gallery across all chats", async () => {
    const { service } = setup();
    await service.capture(
      {
        direction: "incoming",
        peerNumber: 11,
        peerName: "Litterbox friend",
        content: "https://litter.catbox.moe/flower.webp",
        sentAt: 100,
        includeRoom: false,
      },
      false,
    );
    await service.capture(
      {
        direction: "outgoing",
        peerNumber: 22,
        peerName: "Other host friend",
        content: "Again https://litter.catbox.moe/flower.webp and https://images.example/new.png",
        sentAt: 200,
        includeRoom: false,
      },
      true,
    );

    expect(await service.listMedia()).toMatchObject([
      {
        url: "https://litter.catbox.moe/flower.webp",
        provider: "litterbox",
        peerNumber: 22,
        direction: "outgoing",
      },
      {
        url: "https://images.example/new.png",
        provider: "other",
        peerNumber: 22,
      },
    ]);
  });

  it("keeps a private local alias while the native nickname is refreshed", async () => {
    const { service } = setup();
    await service.ensureConversation(77, "AccountName");
    await service.setLocalAlias(77, "  My Reina  ");
    await service.setPeerName(77, "Reina");
    await service.capture(
      {
        direction: "incoming",
        peerNumber: 77,
        peerName: "New native nickname",
        content: "Hello",
        sentAt: 500,
        includeRoom: false,
      },
      false,
    );

    expect(await service.getConversation(77)).toMatchObject({
      peerName: "Reina",
      localAlias: "My Reina",
    });
  });

  it("removes one recent chat and its local messages", async () => {
    const { service, repository, settings } = setup();
    await service.capture(
      {
        direction: "incoming",
        peerNumber: 77,
        peerName: "Reina",
        content: "Remove me",
        sentAt: 500,
        includeRoom: false,
      },
      false,
    );
    await service.capture(
      {
        direction: "incoming",
        peerNumber: 88,
        peerName: "Sidney",
        content: "Keep me",
        sentAt: 600,
        includeRoom: false,
      },
      false,
    );

    await service.removeConversation(77);

    expect(await service.getConversation(77)).toBeUndefined();
    expect(await service.getMessages(77)).toEqual([]);
    expect((await service.listConversations()).map((conversation) => conversation.peerNumber)).toEqual([88]);

    const restarted = new ChatService(repository, settings);
    expect(
      await restarted.captureRecent({
        direction: "incoming",
        peerNumber: 77,
        peerName: "Reina",
        content: "Remove me",
        sentAt: 500,
        includeRoom: false,
      }),
    ).toBe(false);
    expect(await restarted.listConversations()).toHaveLength(1);

    expect(
      await restarted.captureRecent({
        direction: "incoming",
        peerNumber: 77,
        peerName: "Reina",
        content: "A genuinely new message",
        sentAt: Date.now() + 10,
        includeRoom: false,
      }),
    ).toBe(true);
    expect((await restarted.listConversations()).map((conversation) => conversation.peerNumber)).toEqual([77, 88]);
  });
});

it("mark-all persists incoming read markers, queues Cloud read cursors, and keeps later arrivals unread", async () => {
  const { service, repository, settings } = setup();
  const reads: Array<[number, number]> = [];
  service.onCloudRead = (peer, sequence) => { reads.push([peer, sequence]); };
  const incoming = { direction: "incoming" as const, peerNumber: 202, peerName: "Friend", content: "Read this", sentAt: Date.now(), includeRoom: false };
  await service.captureCloud(incoming, { id: "cloud-10", cloudId: "c10", cloudSequence: 10 }, false);
  await service.setDraft(202, "Friend", "Do not lose this draft");
  await service.markAllRead();
  expect(reads).toEqual([[202, 10]]);
  expect((await repository.getMessages(202))[0]?.read).toBe(true);
  const reloaded = new ChatService(repository, settings);
  expect(await reloaded.totalUnread()).toBe(0);
  expect((await reloaded.getConversation(202))?.draft).toBe("Do not lose this draft");
  await reloaded.captureCloud({ ...incoming, content: "Arrived later" }, { id: "cloud-11", cloudId: "c11", cloudSequence: 11 }, false);
  expect(await reloaded.totalUnread()).toBe(1);
});

it("marks old formatted previews as read without waiting on the same mutation barrier", async () => {
  const { service, repository } = setup();
  const incoming = { direction: "incoming" as const, peerNumber: 202, peerName: "Friend", content: `Legacy text${WCE_LIKO_MAT_SUFFIX}`,
    sentAt: Date.now(), includeRoom: false };
  await repository.putConversation({ ...incoming, lastMessage: incoming.content, lastMessageAt: incoming.sentAt,
    lastDirection: "incoming", unread: 1, pinned: false, draft: "Keep the draft" });
  await repository.addMessage({ ...incoming, id: "legacy", read: false });
  const markAll = service.markAllRead();
  const arrival = service.capture({ ...incoming, content: "Arrived after mark-all", sentAt: incoming.sentAt + 1 }, false);
  await Promise.all([markAll, arrival]);
  expect(await repository.getMessages(202)).toMatchObject([{ content: "Legacy text", read: true },
    { content: "Arrived after mark-all", read: false }]);
  expect(await service.getConversation(202)).toMatchObject({ unread: 1, draft: "Keep the draft" });
}, 1_000);

it("marks paged Cloud history read without restoring a pruned local record", async () => {
  const { service, repository, settings } = setup();
  const sentAt = Date.now() - (settings.getSection("linkChat").retentionDays + 1) * 86_400_000;
  await service.restoreCloud({ direction: "incoming", peerNumber: 202, peerName: "Friend", content: "Older history", sentAt,
    includeRoom: false }, { id: "cloud-old", cloudId: "c10", cloudSequence: 10 }, false, undefined, true);
  expect(await service.prune()).toBe(1);
  expect(await repository.getMessages(202)).toEqual([]);
  expect(await service.getMessages(202)).toMatchObject([{ id: "cloud-old", read: false }]);
  await service.markAllRead();
  expect(await repository.getMessages(202)).toEqual([]);
  expect(await service.getMessages(202)).toMatchObject([{ id: "cloud-old", read: true }]);
});

it("keeps the existing native name and attachment preview when repairing chat retention", async () => {
  const { service, repository } = setup();
  const sentAt = Date.now();
  await repository.addMessage({ id: "image", direction: "incoming", peerNumber: 202, peerName: "202", content: "",
    sentAt, includeRoom: false, read: false, cloudMediaIds: ["image"] });
  await repository.putConversation({ peerNumber: 202, peerName: "Known friend", lastMessage: "", lastMessageAt: 1,
    lastDirection: "incoming", unread: 0, pinned: false, draft: "" });
  await service.prune();
  expect(await service.getConversation(202)).toMatchObject({ peerName: "Known friend", lastMessage: "Image", unread: 1 });
});
