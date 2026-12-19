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
    memberNumber: 101, serverNow: 58_000,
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
  expect(notice()?.textContent).toContain(reason);
  expect(notice()?.querySelector("img")).toBeNull();
  expect(notice()?.textContent).toContain("1 minute");
  runtime.check.mockResolvedValue(true);
  await vi.advanceTimersByTimeAsync(1999);
  expect(runtime.start).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1);
  expect(runtime.adapter).toHaveBeenCalledOnce();
  expect(runtime.open).toHaveBeenCalledOnce();
  expect(notice()).toBeUndefined();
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
  runtime.verify.mockImplementationOnce(async () => { runtime.paused = false; });
  notice()?.querySelector<HTMLButtonElement>(".retry")?.click();
  await vi.advanceTimersByTimeAsync(0);
  expect(runtime.verify).toHaveBeenLastCalledWith(false);
  expect(notice()?.textContent).toContain(reason);
  expect(runtime.adapter).not.toHaveBeenCalled();
});
