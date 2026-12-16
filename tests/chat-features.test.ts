// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from "vitest";
import { CloudClient } from "../src/cloud/client";
import { MessageReactions } from "../src/cloud/message-reactions";

afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
});

it("updates chat controls on the same session and ignores an older account response", async () => {
  const account = (enabled: boolean) => Response.json({
    memberNumber: 101, features: {
      directMessageMedia: enabled, groupMessageMedia: enabled, messageReactions: enabled, chatReactionChoices: enabled,
    },
  });
  let release!: (response: Response) => void;
  const delayed = new Promise<Response>(resolve => { release = resolve; });
  const responses = [account(false), delayed, account(true), account(true)];
  const client = new CloudClient({
    origin: "https://cloud.example.test", memberNumber: 101, getMemberNumber: () => 101,
    isBlocked: () => false, sendProof: () => {},
    fetchImpl: async url => {
      switch (new URL(String(url)).pathname) {
        case "/v1/auth/challenges": return Response.json({ challengeId: crypto.randomUUID(), proof: "a".repeat(43),
          exchange: "b".repeat(43), verifierMember: 909, expiresAt: Date.now() + 60_000 });
        case "/v1/auth/exchange": return Response.json({ memberNumber: 101, token: "t".repeat(43), expiresAt: Date.now() + 3_600_000 });
        case "/v1/me": return responses.shift()!;
        default: throw new Error("Unexpected request");
      }
    },
  });
  try {
    await client.connect();
    const changed = vi.fn();
    client.subscribe(changed);
    const read = () => client.request("GET", "/v1/me");
    await read();
    expect(client.chatFeatures?.directMessageMedia).toBe(false);
    const previous = read();
    await read();
    release(account(false));
    await previous;
    await read();
    expect(client.chatFeatures).toEqual({
      directMessageMedia: true, groupMessageMedia: true, messageReactions: true, chatReactionChoices: true,
    });
    expect(changed.mock.calls.filter(([kind]) => kind === "chat-features")).toHaveLength(1);
  } finally { client.destroy(); }
});

it.each(["direct", "group"] as const)("opens %s reactions before counts arrive and toggles the current message", async kind => {
  vi.useFakeTimers();
  const host = document.createElement("article");
  document.body.append(host);
  const id = crypto.randomUUID();
  const state = { available: true, messageId: id, counts: [], mine: null, mineReactions: [], revision: 0 };
  const request = vi.fn(async (method: string, _path: string, _body: unknown) =>
    method === "POST" ? { items: [state] } : { ...state, revision: 1, mineReactions: ["heart"], counts: [{ reaction: "heart", count: 1 }] });
  const client = { connected: true, subscribe: () => () => {}, request } as unknown as CloudClient;
  const base = kind === "direct" ? "/v1/direct" : "/v1/conversations/" + crypto.randomUUID();
  const reactions = new MessageReactions(client, document.body, {
    base, kind, platformChat: true, enabled: () => true, choices: () => true,
  });
  try {
    reactions.attach(id, host);
    expect(reactions.canOpen(host)).toBe(true);
    expect(reactions.messageIdFor(host)).toBe(id);
    await reactions.openFor(host);
    const choice = document.querySelector<HTMLButtonElement>('.kl-message-reaction-choice[aria-label="Love"]');
    expect(choice).toBeTruthy();
    choice!.click();
    await vi.advanceTimersByTimeAsync(1);
    expect(request).toHaveBeenLastCalledWith("PUT", base + "/messages/" + id + "/reaction",
      { reaction: "heart", selected: true, revision: 0 });
    expect(host.querySelector(".kl-message-reaction")?.getAttribute("aria-pressed")).toBe("true");
    host.remove();
    expect(reactions.canOpen(host)).toBe(false);
  } finally { reactions.destroy(); }
});
