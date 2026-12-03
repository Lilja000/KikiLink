// @vitest-environment happy-dom
import { expect, it, vi } from "vitest";
import { CloudClient, CloudError } from "../src/cloud/client";
import { setupPlatformView } from "./platform-view-fixture";

vi.mock("../src/core/distribution", async importOriginal => ({
  ...await importOriginal<typeof import("../src/core/distribution")>(), KIKILINK_PLATFORM_PREVIEW: true,
}));

it("opens a mutual like from Matches and sends through Cloud while the native Beep socket is unavailable", async () => {
  const owner = 72385, peer = 202;
  const cloud = new CloudClient({ origin: "https://cloud.example.test", memberNumber: owner,
    getMemberNumber: () => owner, isBlocked: () => false, sendProof: vi.fn(), fetchImpl: vi.fn() });
  vi.spyOn(cloud, "connected", "get").mockReturnValue(true);
  vi.spyOn(cloud, "retainEvents").mockReturnValue(() => {});
  const card = (memberNumber: number, name: string) => ({
    memberNumber, name, revision: 1, available: true, background: "CosyChalet",
    hasImage: false, bio: "", tags: [], languages: [], lookSource: "none",
  });
  const request = vi.spyOn(cloud, "request").mockImplementation(async (method, path, body) => {
    const route = path.split("?")[0];
    if (route === "/v1/me") return { memberNumber: owner, features: { community: true, matchingSwipe: true } };
    if (route === "/v1/capabilities/me") return { friendRequests: true, directMessages: true };
    if (route === "/v1/matching/swipe/state") return { self: card(owner, "Kiki"), deck: [], deckCursor: null,
      mutuals: [card(peer, "Match")], mutualCursor: null, mutualCount: 1, seen: 1, remaining: 0, lastVote: null };
    if (route === "/v1/relationships/202") return { memberNumber: peer, revision: 0, state: "none",
      directMessages: true, canMessageMatch: true, canMessage: false, nativeSyncRequired: false, supported: true };
    if (route === "/v1/direct/202/messages" && method === "POST") {
      const { clientMessageId, createdAt } = body as { clientMessageId: string; createdAt: number };
      return { id: crypto.randomUUID(), sequence: 1, state: "sent", sender: owner, recipient: peer, clientMessageId, createdAt };
    }
    if (route === "/v1/relationships" || route === "/v1/direct/inbox" || route === "/v1/direct/receipts") return { items: [], cursor: 0, nextCursor: null };
    throw new CloudError("fixture_unavailable", 404);
  });
  const f = await setupPlatformView(undefined, [], undefined, cloud);
  try {
    vi.spyOn(f.adapter, "canSendBeep").mockReturnValue(false);
    f.area("explore").click();
    f.route("matching").click();
    const deck = f.root.querySelector<HTMLElement>(".kl-matches-swipe")!;
    const mutualTab = deck.querySelectorAll<HTMLButtonElement>(".tabs .tab")[1]!;
    await vi.waitFor(() => expect(deck.querySelector('[data-action="mutual"]')).not.toBeNull());
    mutualTab.click();
    const tile = () => deck.querySelector<HTMLButtonElement>('.tile[data-member="202"]');
    await vi.waitFor(() => expect(tile()).not.toBeNull());
    tile()!.click();
    const message = [...deck.querySelectorAll<HTMLButtonElement>("dialog[open] button")].find(button => button.textContent?.trim() === "Message")!;
    message.click();
    const composer = f.root.querySelector<HTMLTextAreaElement>(".kl-composer-input")!;
    await vi.waitFor(() => expect(composer.placeholder).toBe("Message Match"));
    f.view.setConnectionState("error");
    expect(composer.disabled).toBe(false);
    composer.value = "Hello from Matches";
    composer.dispatchEvent(new Event("input", { bubbles: true }));
    const send = f.root.querySelector<HTMLButtonElement>(".kl-send")!;
    expect(send.disabled).toBe(false);
    send.click();
    await vi.waitFor(() => expect(request).toHaveBeenCalledWith("POST", "/v1/direct/202/messages",
      expect.objectContaining({ text: "Hello from Matches" })));
    expect(f.adapter.sendBeep).not.toHaveBeenCalled();
    await vi.waitFor(async () => expect((await f.service.getMessages(peer))[0]?.delivery).toBe("sent"));
    expect(composer.disabled).toBe(false);
  } finally { f.view.destroy(); cloud.destroy(); vi.restoreAllMocks(); }
});
