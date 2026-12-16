// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import type { CloudClient } from "../src/cloud/client";
import { CloudFeedView } from "../src/cloud/feed-view";
import { FeedPollView } from "../src/cloud/feed-poll";
import { REACTIONS, SocialUI } from "../src/cloud/social-ui";
import { CLOUD_STYLES } from "../src/cloud/styles";
import type { CloudPoll, CloudPost, CloudReactions } from "../src/cloud/types";

const cleanup: Array<() => void> = [];
afterEach(async () => {
  for (const close of cleanup.splice(0)) close();
  await Promise.resolve(); document.body.replaceChildren(); localStorage.clear(); vi.restoreAllMocks();
});
const profile = { memberNumber: 202, displayName: "Friend", avatarId: null, avatarFrame: "none" as const };
const post = (reactions: CloudReactions = { counts: [], mine: null }): CloudPost => ({ id: 7, author: 202, profile, text: "A post", revision: 1, createdAt: Date.now(), updatedAt: 0, mediaIds: [], reactions, commentCount: 0 });
const poll = (myVotes: number[] = []): CloudPoll => ({ question: "Tonight?", options: [{ id: 1, text: "Games", votes: 1 }, { id: 2, text: "Movie", votes: 0 }], multiple: false, closesAt: Date.now() + 3_600_000, totalVoters: 1, myVotes, closed: false });
function setup(handler: (method: string, path: string, body: any) => Promise<unknown>, platformPreview = false, openCommunity = vi.fn<(id: string) => void>()) {
  const request = vi.fn(handler), errors: unknown[] = [];
  const client = { memberNumber: 101, connected: true, request, profile: async () => profile, subscribe: () => () => {}, isProfileBlocked: () => false } as unknown as CloudClient;
  const ui = new SocialUI({ client, image: () => document.createElement("span"), openProfile: () => {}, isBlocked: () => false,
    run: async (action, button) => { if (button) button.disabled = true; try { await action(); } catch (error) { errors.push(error); } finally { if (button) button.disabled = false; } } });
  const view = new CloudFeedView(ui, { platformPreview, openCommunity, openOwnProfile: () => {}, openGroups: () => {}, report: () => {} });
  const surface = document.createElement("div"); surface.className = "kl-cloud"; surface.append(view.element); document.body.append(surface);
  cleanup.push(() => { view.destroy(); ui.destroy(); }); return { view, ui, request, errors };
}

describe("Feed interaction polish", () => {
  it("batches visible views, skips scrolling and keeps the counter through stale syncs", async () => {
    vi.useFakeTimers();
    let notify!: IntersectionObserverCallback;
    const observe = vi.fn();
    vi.stubGlobal("IntersectionObserver", class {
      observe = vi.fn();
      constructor(callback: IntersectionObserverCallback, options: IntersectionObserverInit) {
        if (options.threshold === 0.25) {
          notify = callback;
          this.observe = observe;
        }
      }
      unobserve = vi.fn();
      disconnect = vi.fn();
    });
    try {
      const items = [1, 2, 3, 4, 5].map(id => ({
        ...post(), id, author: id === 4 ? 101 : 202, viewCount: 6, viewed: id === 5,
      }));
      const { view, request } = setup(async (method, path) => {
        if (method === "PUT" && path === "/v1/feed/views") return { items: [{ id: 1, viewCount: 7 }, { id: 2, viewCount: 7 }] };
        return { items: structuredClone(items), nextCursor: null };
      }, true);
      await view.render();
      expect(view.element.querySelectorAll(".kl-feed-views")).toHaveLength(5);
      const observer = observe.mock.instances[0] as unknown as IntersectionObserver;
      const cards = observe.mock.calls.map(([card]) => card as HTMLElement);
      expect(cards.map(card => card.dataset.postId).sort()).toEqual(["1", "2", "3"]);
      for (const card of cards) vi.spyOn(card, "getClientRects").mockReturnValue([new DOMRect()] as unknown as DOMRectList);
      const visible = (target: HTMLElement, ratio: number) => ({
        target, isIntersecting: ratio > 0, intersectionRatio: ratio,
        boundingClientRect: new DOMRect(), intersectionRect: new DOMRect(), rootBounds: null, time: performance.now(),
      });
      notify(cards.map(card => visible(card, 0.6)), observer);
      await vi.advanceTimersByTimeAsync(500);
      notify([visible(cards.find(card => card.dataset.postId === "3")!, 0)], observer);
      expect(request.mock.calls.some(([method]) => method === "PUT")).toBe(false);
      await vi.advanceTimersByTimeAsync(1000);
      const writes = request.mock.calls.filter(([method]) => method === "PUT");
      expect(writes).toHaveLength(1);
      expect(writes[0]?.[1]).toBe("/v1/feed/views");
      expect(writes[0]?.[2].ids.sort()).toEqual([1, 2]);
      const count = view.element.querySelector('[data-post-id="1"] .kl-feed-views')!;
      expect(count.textContent).toBe("7");
      await view.sync();
      expect(count.isConnected).toBe(true);
      expect(count.textContent).toBe("7");
    } finally {
      vi.unstubAllGlobals();
      vi.useRealTimers();
    }
  });

  it("keeps an in-flight confirmation until the action settles and allows a retry after failure", async () => {
    const { ui } = setup(async () => ({}));
    const card = document.createElement("article");
    let reject!: (cause: Error) => void;
    const pending = new Promise<void>((_, fail) => { reject = fail; });
    const action = vi.fn<() => Promise<void>>().mockReturnValueOnce(pending).mockResolvedValue(undefined);
    const trigger = ui.button("Delete comment", () => { ui.confirm(card, "Delete this comment?", action); });
    document.body.append(card);
    card.append(trigger);
    trigger.click();
    const review = card.querySelector<HTMLElement>(".kl-social-confirm")!;
    const [cancel, confirm] = review.querySelectorAll("button");
    confirm!.focus();
    confirm!.click();
    expect(document.activeElement).toBe(review);
    expect(cancel!.disabled && confirm!.disabled).toBe(true);
    review.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    await Promise.resolve();
    trigger.click();
    cancel!.click();
    confirm!.click();
    expect(card.querySelector(".kl-social-confirm")).toBe(review);
    expect(action).toHaveBeenCalledTimes(1);
    reject(new Error("Temporary failure"));
    await vi.waitFor(() => expect(confirm!.disabled).toBe(false));
    expect(cancel!.disabled).toBe(false);
    expect(document.activeElement).toBe(cancel);
    confirm!.click();
    await vi.waitFor(() => expect(review.isConnected).toBe(false));
    expect(action).toHaveBeenCalledTimes(2);
    expect(document.activeElement).toBe(trigger);
  });

  it("dismisses a comment deletion review and returns to that comment's options", async () => {
    const comment = { ...post(), id: 3, postId: 7, author: 101, profile: { ...profile, memberNumber: 101 } };
    const { view, request } = setup(async (_method, path) => ({
      items: path.includes("/comments") ? [comment] : [post()], nextCursor: null,
    }), true);
    await view.render({});
    view.element.querySelector<HTMLButtonElement>('button[aria-label^="Comments"]')!.click();
    const row = await vi.waitFor(() => {
      const node = view.element.querySelector<HTMLElement>('[data-comment-id="3"]');
      expect(node).not.toBeNull();
      return node!;
    });
    const dialog = row.closest("dialog")!;
    const menu = row.querySelector("details")!;
    const summary = menu.querySelector("summary")!;
    const remove = menu.querySelector<HTMLButtonElement>('button[aria-label="Delete"]')!;
    for (const viaEscape of [true, false]) {
      menu.open = true;
      remove.focus();
      remove.click();
      const review = row.querySelector<HTMLElement>(".kl-social-confirm")!;
      const cancel = review.querySelector<HTMLButtonElement>('button[aria-label="Cancel"]')!;
      expect(document.activeElement).toBe(cancel);
      if (viaEscape) {
        const escape = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
        cancel.dispatchEvent(escape);
        expect(escape.defaultPrevented).toBe(true);
      } else cancel.click();
      expect(review.isConnected).toBe(false);
      expect(dialog.open).toBe(true);
      expect(document.activeElement).toBe(summary);
      await Promise.resolve();
    }
    expect(request.mock.calls.every(([method]) => method === "GET")).toBe(true);
  });

  it("keeps desktop post actions inside the Feed scrollport as the reader scrolls", async () => {
    const { view } = setup(async () => ({ items: [post()], nextCursor: null }), true);
    await view.render({});
    const scroller = view.element.closest<HTMLElement>(".kl-cloud")!;
    const menu = view.element.querySelector<HTMLDetailsElement>(".kl-feed-post-header > details")!;
    const trigger = menu.querySelector("summary")!;
    const items = menu.querySelector<HTMLElement>(".kl-social-menu-items")!;
    items.style.setProperty("--kl-fit-feed-menu", "1");
    vi.spyOn(scroller, "getBoundingClientRect").mockReturnValue(new DOMRect(80, 100, 800, 460));
    const rect = vi.spyOn(trigger, "getBoundingClientRect").mockReturnValue(new DOMRect(810, 490, 32, 32));
    Object.defineProperty(items, "scrollHeight", { value: 320, configurable: true });
    menu.open = true;
    menu.dispatchEvent(new Event("toggle"));
    expect(menu.hasAttribute("data-open-above")).toBe(true);
    expect(items.style.getPropertyValue("--kl-feed-menu-height")).toBe("376px");
    rect.mockReturnValue(new DOMRect(810, 160, 32, 32));
    scroller.dispatchEvent(new Event("scroll"));
    expect(menu.hasAttribute("data-open-above")).toBe(false);
    expect(items.style.getPropertyValue("--kl-feed-menu-height")).toBe("354px");
    rect.mockReturnValue(new DOMRect(810, 600, 32, 32));
    scroller.dispatchEvent(new Event("scroll"));
    expect(menu.open).toBe(false);
  });

  it("marks an attached photo using a corner icon without replacing the preview and posts its spoiler flag", async () => {
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:photo"); vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    const { view, request } = setup(async (method, path) => path === "/v1/me" ? { memberNumber: 101 } : path === "/v1/media/feed" ? { id: "55555555-5555-4555-8555-555555555555" } : method === "POST" ? post() : { items: [], nextCursor: null });
    await view.render({ feedSpoilers: true });
    const style = document.createElement("style"); style.textContent = CLOUD_STYLES; document.body.append(style);
    const files = view.element.querySelector<HTMLInputElement>('input[type="file"]')!;
    Object.defineProperty(files, "files", { value: [new File(["pixels"], "photo.png", { type: "image/png" })] }); files.dispatchEvent(new Event("change"));
    const attachment = view.element.querySelector<HTMLElement>(".kl-feed-attachment")!, image = attachment.querySelector("img");
    const spoiler = attachment.querySelector<HTMLButtonElement>(".kl-feed-attachment-spoiler")!;
    expect(spoiler.classList.contains("kl-social-icon-button")).toBe(true);
    expect(spoiler.querySelector("svg")).not.toBeNull(); expect(spoiler.getAttribute("aria-pressed")).toBe("false");
    expect(parseFloat(getComputedStyle(spoiler).width)).toBe(44); expect(parseFloat(getComputedStyle(spoiler).minHeight)).toBe(44);
    expect(getComputedStyle(attachment.querySelector(".kl-feed-attachment-image")!).overflow).toBe("hidden");
    spoiler.click();
    expect(spoiler.getAttribute("aria-pressed")).toBe("true"); expect(spoiler.getAttribute("aria-label")).toBe("Remove spoiler from photo.png");
    expect(attachment.dataset.spoiler).toBe("true"); expect(attachment.querySelector("img")).toBe(image);
    view.element.querySelector<HTMLButtonElement>('[aria-label="Post"]')!.click();
    await vi.waitFor(() => expect(request.mock.calls.find(([method, path]) => method === "POST" && path === "/v1/feed")?.[2]).toMatchObject({ mediaIds: ["55555555-5555-4555-8555-555555555555"], spoilerMediaIds: ["55555555-5555-4555-8555-555555555555"] }));
  });

  it("keeps twenty choices in the picker while only active reaction counts occupy the post row", async () => {
    const state: CloudReactions = { counts: [{ reaction: "like", count: 3 }, { reaction: "wow", count: 1 }], mine: "like" };
    const { view } = setup(async () => ({ items: [post(state)], nextCursor: null }));
    await view.render({ reactions: REACTIONS.map(([id]) => id) });
    const root = view.element.querySelector(".kl-feed-post > footer > .kl-reactions")!;
    expect(root.querySelectorAll(":scope > .kl-reaction")).toHaveLength(2);
    expect(root.querySelectorAll(".kl-reaction-choices > button")).toHaveLength(20);
    expect(root.querySelector("details")!.open).toBe(false);
  });

  it("keeps the reaction grid visible near the top, right and bottom of Feed", async () => {
    const { view } = setup(async () => ({ items: [post()], nextCursor: null }), true);
    await view.render({ reactions: REACTIONS.map(([id]) => id) });
    const scroller = view.element.closest<HTMLElement>(".kl-cloud")!;
    const picker = view.element.querySelector<HTMLDetailsElement>(".kl-reaction-picker")!;
    const grid = picker.querySelector<HTMLElement>(".kl-reaction-choices")!;
    vi.spyOn(scroller, "getBoundingClientRect").mockReturnValue(new DOMRect(10, 100, 360, 540));
    const trigger = vi.spyOn(picker.querySelector("summary")!, "getBoundingClientRect")
      .mockReturnValue(new DOMRect(300, 160, 36, 30));
    Object.defineProperties(grid, { scrollHeight: { value: 254 }, offsetWidth: { value: 206 } });
    picker.open = true;
    picker.dispatchEvent(new Event("toggle"));
    expect(picker.hasAttribute("data-open-above")).toBe(false);
    expect(grid.style.getPropertyValue("--kl-menu-left")).toBe("-144px");
    expect(grid.style.getPropertyValue("--kl-surface-height")).toBe("436px");
    trigger.mockReturnValue(new DOMRect(50, 570, 36, 30));
    scroller.dispatchEvent(new Event("scroll"));
    expect(picker.hasAttribute("data-open-above")).toBe(true);
    expect(grid.style.getPropertyValue("--kl-menu-left")).toBe("0px");
    expect(grid.style.getPropertyValue("--kl-surface-height")).toBe("456px");
  });

  it("supports arrow navigation, Escape, one-tap touch selection and outside dismissal through the existing menu", async () => {
    const { view, request } = setup(async (method, _path, body) => method === "PUT" ? { mine: body.reaction, counts: [{ reaction: body.reaction, count: 1 }] } : { items: [post()], nextCursor: null });
    await view.render({ reactions: REACTIONS.map(([id]) => id) });
    let picker = view.element.querySelector<HTMLDetailsElement>(".kl-reaction-picker")!, summary = picker.querySelector("summary")!;
    summary.focus(); summary.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
    const choices = [...picker.querySelectorAll<HTMLButtonElement>("button")];
    expect(picker.open).toBe(true); expect(document.activeElement).toBe(choices[0]);
    choices[0]!.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true })); expect(document.activeElement).toBe(choices[4]);
    choices[4]!.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); expect(picker.open).toBe(false); expect(document.activeElement).toBe(summary);
    picker.open = true;
    choices[0]!.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, composed: true, pointerType: "touch" }));
    summary.blur(); await Promise.resolve(); expect(picker.open).toBe(true);
    choices[0]!.click(); await vi.waitFor(() => expect(request.mock.calls.filter(([method]) => method === "PUT")).toHaveLength(1));
    await vi.waitFor(() => expect(view.element.querySelector('.kl-reactions > [data-reaction="heart"]')).not.toBeNull());
    picker = view.element.querySelector<HTMLDetailsElement>(".kl-reaction-picker")!;
    expect(picker.open).toBe(false); picker.open = true;
    document.body.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })); expect(picker.open).toBe(false);
  });

  it("retains keyboard focus after a reaction completes and does not steal it from a new draft", async () => {
    let finish!: (value: CloudReactions) => void;
    const { view } = setup(async method => method === "PUT" ? new Promise(resolve => { finish = resolve; }) : { items: [post()], nextCursor: null });
    await view.render({ reactions: ["heart"] });
    const choice = view.element.querySelector<HTMLButtonElement>('.kl-reaction-choices [data-reaction="heart"]')!;
    choice.closest("details")!.open = true; choice.focus(); choice.click();
    await vi.waitFor(() => expect(finish).toBeTypeOf("function"));
    finish({ mine: "heart", counts: [{ reaction: "heart", count: 1 }] });
    await vi.waitFor(() => expect(document.activeElement).toBe(view.element.querySelector('.kl-reactions > [data-reaction="heart"]')));
    const previousFinish=finish,current = document.activeElement as HTMLButtonElement; current.click();
    const draft = view.element.querySelector<HTMLTextAreaElement>('[aria-label="Share a post"]')!; draft.focus();
    await vi.waitFor(()=>expect(finish).not.toBe(previousFinish));
    finish({ mine: null, counts: [] }); await vi.waitFor(()=>expect(view.element.querySelector('.kl-reactions[aria-busy="true"]')).toBeNull()); expect(document.activeElement).toBe(draft);
  });

  it("opens the exact attributed community and keeps ordinary posts without a community link", async () => {
    const open = vi.fn<(id: string) => void>();
    const associated = { ...post(), community: { id: "cafe", name: "The Café" } };
    const { view } = setup(async (_method, path) => path === "/v1/me" ? {}
      : { items: [associated, { ...post(), id: 8 }], nextCursor: null }, true, open);
    await view.render({ feedFollowing: true });
    const community = view.element.querySelector<HTMLButtonElement>('[data-post-id="7"] .kl-feed-community')!;
    expect(community.textContent).toBe("The Café");
    community.click();
    expect(open).toHaveBeenCalledWith("cafe");
    expect(view.element.querySelector('[data-post-id="8"] .kl-feed-community')).toBeNull();
    expect([...view.element.querySelectorAll("button")].some(button => button.textContent === "Following")).toBe(true);
  });

  it("keeps archived community content, comments and poll results readable while pausing public writes", async () => {
    const archived = { ...post(), author: 101, poll: poll(), community: {id: "cafe", name: "The Café", archived: true} };
    const { view } = setup(async (_method, path) => path === "/v1/me" ? {} : {items: [archived], nextCursor:null}, true);
    await view.render({ feedPollClose:true, feedBookmarks:true });
    const card = view.element.querySelector<HTMLElement>('[data-post-id="7"]')!;
    expect(card.dataset.communityArchived).toBe("true");
    expect(card.querySelector(".kl-feed-archive-note")?.textContent).toBe("Archived · changes paused");
    expect(card.querySelector<HTMLElement>(".kl-reactions")?.inert).toBe(true);
    expect(card.querySelector<HTMLElement>(".kl-feed-write")?.inert).toBe(true);
    expect(card.querySelector<HTMLButtonElement>(".kl-post-comments-button")?.disabled).toBe(false);
    expect(card.querySelector(".kl-feed-poll-result")).not.toBeNull();
    expect(card.querySelector('[aria-label="Vote"]')).toBeNull();
  });

  it("lets the author cancel or confirm poll closure from the mounted Feed and restores keyboard focus", async () => {
    const original = { ...post(), author: 101, poll: poll() };
    const closed = { ...original, poll: { ...original.poll, closesAt: Date.now(), closed: true } };
    const { view, request } = setup(async (method, path) => {
      if (path === "/v1/me") return { memberNumber: 101, features: {} };
      if (method === "PUT" && path === "/v1/feed/7/poll/close") return closed;
      return { items: [original], nextCursor: null };
    }, true);
    await view.render({ feedPollClose: true, feedFollowing: true });
    const control = (scope: ParentNode, label: string) => [...scope.querySelectorAll("button")].find(b => b.textContent === label)!;
    const close = control(view.element, "Close poll…");
    close.click();
    const dialog = document.querySelector<HTMLDialogElement>("dialog[open]")!;
    const cancel = control(dialog, "Keep open");
    expect(document.activeElement).toBe(cancel);
    cancel.click();
    expect(request.mock.calls.filter(([method]) => method === "PUT")).toHaveLength(0);
    close.click(); control(dialog, "Close poll").click();
    await vi.waitFor(() => expect(view.element.querySelector(".kl-feed-poll-closed")?.textContent).toBe("Voting closed"));
    expect(document.activeElement).toBe(view.element.querySelector(".kl-feed-poll h3"));
    expect(request.mock.calls.filter(([method]) => method === "PUT")).toEqual([["PUT", "/v1/feed/7/poll/close", {}]]);
  });

  it("shows Vote and Update vote as text-only actions", async () => {
    const { ui } = setup(async () => ({}));
    const view = new FeedPollView(ui, poll(), async () => {}); document.body.append(view.element); cleanup.push(() => view.destroy());
    const vote = view.element.querySelector<HTMLButtonElement>('[aria-label="Vote"]')!;
    expect(vote.textContent).toBe("Vote"); expect(vote.querySelector("svg")).toBeNull();
    view.update(poll([1])); view.element.querySelector<HTMLButtonElement>('[aria-label="Change vote"]')!.click();
    const update = view.element.querySelector<HTMLButtonElement>('[aria-label="Update vote"]')!;
    expect(update.textContent).toBe("Update vote"); expect(update.querySelector("svg")).toBeNull();
  });
});
