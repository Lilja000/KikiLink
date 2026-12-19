// @vitest-environment happy-dom

import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { KikiLinkApp } from "../src/core/kikilink";
import type { KikiLinkContext } from "../src/core/types";

const runtime = vi.hoisted(() => ({
  start: vi.fn<(context: KikiLinkContext) => void>(),
  open: vi.fn(),
  stop: vi.fn(),
  adapter: vi.fn(async () => {}),
  check: vi.fn<(member: number) => Promise<boolean>>(),
  notice: vi.fn<() => Promise<object>>(),
  appeal: vi.fn<(body: unknown) => Promise<object>>(),
  verify: vi.fn<(automatic: boolean) => Promise<void>>(),
  paused: false,
}));

vi.mock("../src/cloud/client", async importOriginal => ({
  ...await importOriginal<typeof import("../src/cloud/client")>(),
  KIKILINK_CLOUD_ORIGIN: "https://cloud.example.test",
}));
vi.mock("../src/cloud/account-client", () => ({
  accountClient: (memberNumber: number) => ({
    get connected() { return !runtime.paused; },
    retryDelay: 0,
    connect: runtime.verify,
    request: async (method: string, path: string, body: unknown, authenticated: boolean) => {
      if (path === "/v1/addon/notice" && method === "GET") return runtime.notice();
      if (path === "/v1/addon/appeal" && method === "PUT" && authenticated !== false) return runtime.appeal(body);
      if (path !== "/v1/addon/access" || method !== "POST" || authenticated !== false) throw new Error("Unexpected request");
      expect(body).toEqual({ memberNumber });
      return { memberNumber, allowed: await runtime.check(memberNumber) };
    },
    destroy() {},
  }),
}));
vi.mock("../src/bc/adapter", () => ({
  BCAdapter: class {
    start = runtime.adapter;
    stop() {}
  },
}));
vi.mock("../src/modules/link-chat/link-chat-module", () => ({
  LinkChatModule: class {
    readonly id = "link-chat";
    isEnabled() { return true; }
    start(context: KikiLinkContext) {
      runtime.start(context);
      const host = document.createElement("div");
      host.id = "kikilink-root";
      const panel = document.createElement("div");
      panel.className = "kl-panel";
      host.attachShadow({ mode: "open" }).append(panel);
      document.body.append(host);
    }
    stop() { runtime.stop(); document.getElementById("kikilink-root")?.remove(); }
    open = runtime.open;
    openChat = runtime.open;
    openActivities = runtime.open;
    openRoster = runtime.open;
    close() {}
    updateCloudNativeAccount() {}
  },
}));
vi.mock("../src/modules/link-reactions/link-reactions-module", () => ({
  LinkReactionsModule: class {
    readonly id = "link-reactions";
    isEnabled() { return false; }
  },
}));

const notice = () => document.getElementById("kikilink-access")?.shadowRoot?.querySelector("section");
const launcher = () => document.getElementById("kikilink-access")!.shadowRoot!.querySelector<HTMLButtonElement>(".kl-launcher")!;
const reason = "Spam <img onerror=alert(1)>";
const player = (MemberNumber: number) => ({ MemberNumber, Name: "Test", ExtensionSettings: {}, FriendNames: new Map() });
let app: KikiLinkApp;

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("Player", player(101));
  vi.stubGlobal("ServerIsLoggedIn", () => true);
  runtime.check.mockResolvedValue(false);
  runtime.paused = false;
  runtime.notice.mockResolvedValue({
    memberNumber: 101, serverNow: 58_000, revision: "first-ban",
    ban: { administrator: 72385, administratorName: "Kiki", issuedAt: 0, expiresAt: 60_000, reason },
  });
  app = new KikiLinkApp("test");
});
afterEach(async () => {
  await app.destroy();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
  document.body.replaceChildren();
  localStorage.clear();
});

it("blocks every entry point before account startup and restores access on server expiry", async () => {
  await app.start();
  expect(runtime.notice).not.toHaveBeenCalled();
  const api = app.publicApi();
  api.open();
  api.openActivities();
  api.openRoster();
  api.openChat(202, "Friend");
  await vi.advanceTimersByTimeAsync(0);
  expect(runtime.open).not.toHaveBeenCalled();
  expect(runtime.start).not.toHaveBeenCalled();
  expect(runtime.adapter).not.toHaveBeenCalled();
  expect(notice()?.textContent).toContain("Kiki (#72385)");
  expect(notice()?.querySelector("header .kl-emblem-image")).not.toBeNull();
  expect(notice()?.querySelector(".reason")?.textContent).toBe(reason);
  expect(notice()?.querySelector(".kl-access-content img")).toBeNull();
  expect(notice()?.textContent).toContain("1 minute");
  runtime.check.mockResolvedValue(true);
  await vi.advanceTimersByTimeAsync(1999);
  expect(runtime.start).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1);
  expect(runtime.adapter).toHaveBeenCalledOnce();
  expect(runtime.open).toHaveBeenCalledOnce();
  expect(notice()).toBeUndefined();
});

it.each(["mouse", "touch", "pen"])("moves a restricted launcher by %s without opening the notice or starting modules", async pointerType => {
  await app.start();
  const icon = launcher();
  vi.spyOn(icon, "getBoundingClientRect").mockImplementation(() =>
    new DOMRect(parseFloat(icon.style.left) || 0, parseFloat(icon.style.top) || 0, 58, 58));
  const pointer = (type: string, clientX = 10, clientY = 10) =>
    icon.dispatchEvent(new PointerEvent(type, { pointerType, pointerId: 1, button: 0, clientX, clientY }));
  pointer("pointerdown");
  await vi.advanceTimersByTimeAsync(600);
  pointer("pointermove", 120, 150);
  pointer("pointerup", 120, 150);
  icon.click();
  expect(icon.style.left).toBe("110px");
  expect(icon.style.top).toBe("140px");
  expect(notice()?.hidden).toBe(true);
  expect(runtime.notice).not.toHaveBeenCalled();
  pointer("pointerdown");
  pointer("pointermove", 180, 90);
  pointer("pointercancel");
  expect(icon.style.left).toBe("110px");
  expect(icon.style.top).toBe("140px");
  pointer("pointerdown");
  pointer("pointerup");
  if (pointerType === "touch") expect(notice()?.hidden).toBe(false);
  icon.click();
  await vi.advanceTimersByTimeAsync(0);
  expect(notice()?.hidden).toBe(false);
  expect(notice()?.textContent).toContain(reason);
  expect(runtime.adapter).not.toHaveBeenCalled();
  expect(runtime.start).not.toHaveBeenCalled();
  expect(runtime.open).not.toHaveBeenCalled();
});

it("remembers a restricted launcher's position only on the matching account", async () => {
  await app.start();
  const icon = launcher();
  vi.spyOn(icon, "getBoundingClientRect").mockReturnValue(new DOMRect(115, 145, 58, 58));
  icon.dispatchEvent(new PointerEvent("pointerdown", { pointerId: 1, button: 0 }));
  icon.dispatchEvent(new PointerEvent("pointermove", { pointerId: 1, clientX: 60 }));
  icon.dispatchEvent(new PointerEvent("pointerup", { pointerId: 1 }));
  async function switchTo(member: number) {
    vi.stubGlobal("Player", player(member));
    window.dispatchEvent(new Event("focus"));
    await vi.advanceTimersByTimeAsync(0);
  }
  await switchTo(202);
  expect(launcher()).not.toBe(icon);
  expect(launcher().style.left).toBe("");
  await switchTo(101);
  expect(launcher().style.left).toBe("115px");
  expect(launcher().style.top).toBe("145px");
  expect(runtime.start).not.toHaveBeenCalled();
});

it("keeps the form through checks and confirms one private appeal only after a matching Cloud receipt", async () => {
  await app.start();
  launcher().click();
  await vi.advanceTimersByTimeAsync(0);
  const toggle = notice()!.querySelector<HTMLButtonElement>('[aria-controls="kl-ban-appeal"]')!;
  expect(toggle.textContent).toBe("Appeal ban");
  toggle.click();
  const draft = notice()!.querySelector("textarea")!;
  const send = notice()!.querySelector<HTMLButtonElement>(".kl-appeal-actions button")!;
  expect(send.disabled).toBe(true);
  expect(draft.maxLength).toBe(1000);
  const message = "<img onerror=alert(1)> Please review.";
  draft.value = " " + message;
  draft.dispatchEvent(new Event("input"));
  toggle.click();
  toggle.click();
  await vi.advanceTimersByTimeAsync(2000);
  expect(runtime.notice).toHaveBeenCalledTimes(2);
  expect(notice()?.querySelector("textarea")).toBe(draft);
  expect(runtime.appeal).not.toHaveBeenCalled();
  runtime.appeal.mockRejectedValueOnce(new Error("offline"));
  send.click();
  send.click();
  await vi.advanceTimersByTimeAsync(0);
  expect(runtime.appeal).toHaveBeenCalledOnce();
  expect(runtime.appeal).toHaveBeenCalledWith({ revision: "first-ban", message });
  expect(notice()?.textContent).toContain("Could not confirm");
  expect(draft.value.trim()).toBe(message);
  const appeal = { submittedAt: 59_000, declinedAt: null, message };
  const ban = { administrator: 72385, administratorName: "Kiki", issuedAt: 0, expiresAt: 60_000, reason, appeal };
  const receipt = { memberNumber: 101, serverNow: 59_000, revision: "first-ban", ban };
  runtime.appeal.mockResolvedValueOnce({ ...receipt, memberNumber: 202 }).mockResolvedValueOnce(receipt);
  send.click();
  await vi.advanceTimersByTimeAsync(0);
  expect(notice()?.textContent).toContain("Could not confirm");
  send.click();
  await vi.advanceTimersByTimeAsync(0);
  expect(notice()?.textContent).toContain("Appeal pending review");
  expect(notice()?.querySelector("textarea")).toBeNull();
  expect(notice()?.querySelector("details p")?.textContent).toBe(message);
  expect(notice()?.querySelector("details img")).toBeNull();
  await vi.advanceTimersByTimeAsync(2000);
  expect(notice()?.textContent).toContain("Appeal pending review");
  runtime.notice.mockResolvedValueOnce({ ...receipt, ban: { ...ban, appeal: { ...appeal, declinedAt: 59_500 } } });
  await vi.advanceTimersByTimeAsync(2000);
  expect(notice()?.textContent).toContain("Appeal declined");
  runtime.notice.mockResolvedValueOnce({ ...receipt, revision: "new-ban",
    ban: { administrator: 72385, administratorName: "Kiki", issuedAt: 61_000, expiresAt: null, reason } });
  await vi.advanceTimersByTimeAsync(1000);
  expect(notice()?.textContent).toContain("Permanent");
  expect(notice()?.querySelector("time")).toBeNull();
  expect(notice()?.querySelector("details")).toBeNull();
  expect(notice()?.querySelector('[aria-controls="kl-ban-appeal"]')?.textContent).toBe("Appeal ban");
  expect(runtime.start).not.toHaveBeenCalled();
});

it("stops a running account on a ban event, ignoring an older pending admission", async () => {
  runtime.check.mockResolvedValueOnce(true);
  await app.start();
  const { onAddonAccess } = runtime.start.mock.calls[0]![0];
  let admit!: (allowed: boolean) => void;
  runtime.check.mockReturnValueOnce(new Promise(resolve => { admit = resolve; }));
  await vi.advanceTimersByTimeAsync(60_000);
  expect(runtime.check).toHaveBeenCalledTimes(2);
  onAddonAccess!(false);
  admit(true);
  await vi.advanceTimersByTimeAsync(0);
  expect(runtime.stop).toHaveBeenCalledOnce();
  expect(notice()?.hidden).toBe(false);
  expect(notice()?.textContent).toContain(reason);
  runtime.check.mockRejectedValueOnce(new Error("network"));
  await vi.advanceTimersByTimeAsync(2000);
  expect(runtime.start).toHaveBeenCalledOnce();
  expect(notice()?.textContent).toContain(reason);
  runtime.check.mockResolvedValue(true);
  vi.stubGlobal("Player", player(202));
  window.dispatchEvent(new Event("focus"));
  await vi.advanceTimersByTimeAsync(0);
  onAddonAccess!(false);
  expect(notice()).toBeUndefined();
  expect(runtime.start.mock.calls.map(([context]) => context.memberNumber)).toEqual([101, 202]);
});

it("uses authenticated heartbeats for live access, with a fallback after the stream stops", async () => {
  runtime.check.mockResolvedValueOnce(true);
  await app.start();
  const { onAddonAccess } = runtime.start.mock.calls[0]![0];
  for (let i = 0; i < 6; i++) {
    await vi.advanceTimersByTimeAsync(25_000);
    onAddonAccess!(true);
  }
  expect(runtime.check).toHaveBeenCalledOnce();
  await vi.advanceTimersByTimeAsync(60_000);
  expect(runtime.stop).toHaveBeenCalledOnce();
  expect(notice()?.textContent).toContain(reason);
});

it("keeps local features locked during startup failure and respects a paused private session", async () => {
  runtime.check.mockRejectedValueOnce(new Error("network"));
  runtime.paused = true;
  await app.start();
  expect(runtime.start).not.toHaveBeenCalled();
  app.publicApi().open();
  await vi.advanceTimersByTimeAsync(0);
  expect(runtime.verify).toHaveBeenCalledWith(true);
  expect(runtime.notice).not.toHaveBeenCalled();
  expect(notice()?.querySelector('[aria-controls="kl-ban-appeal"]')).toBeNull();
  runtime.verify.mockImplementationOnce(async () => { runtime.paused = false; });
  notice()?.querySelector<HTMLButtonElement>(".retry")?.click();
  await vi.advanceTimersByTimeAsync(0);
  expect(runtime.verify).toHaveBeenLastCalledWith(false);
  expect(notice()?.textContent).toContain(reason);
  expect(runtime.adapter).not.toHaveBeenCalled();
});
