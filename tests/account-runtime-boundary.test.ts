// @vitest-environment happy-dom

import { afterEach, describe, expect, it, vi } from "vitest";
import { KikiLinkApp } from "../src/core/kikilink";
import type { KikiLinkContext } from "../src/core/types";

const harness = vi.hoisted(() => ({
  startAdapter: vi.fn(async () => {}),
  startModule: vi.fn<(member: number | undefined) => void | Promise<void>>(),
  stopModule: vi.fn(),
}));

vi.mock("../src/bc/adapter", () => ({
  BCAdapter: class {
    start = harness.startAdapter;
    stop() {}
  },
}));

vi.mock("../src/modules/link-chat/link-chat-module", () => ({
  LinkChatModule: class {
    readonly id = "link-chat";
    #host: HTMLElement | undefined;
    isEnabled() { return true; }
    start(context: KikiLinkContext) {
      this.#host = document.createElement("div");
      this.#host.id = "kikilink-root";
      this.#host.dataset.member = String(context.memberNumber);
      document.body.append(this.#host);
      return harness.startModule(context.memberNumber);
    }
    stop() {
      harness.stopModule();
      this.#host?.remove();
    }
    updateCloudNativeAccount() {}
  },
}));

vi.mock("../src/modules/link-reactions/link-reactions-module", () => ({
  LinkReactionsModule: class {
    readonly id = "link-reactions";
    isEnabled() { return false; }
  },
}));

let app: KikiLinkApp | undefined;
let releaseModule: (() => void) | undefined;

afterEach(async () => {
  releaseModule?.();
  releaseModule = undefined;
  await app?.destroy();
  app = undefined;
  vi.resetAllMocks();
  vi.unstubAllGlobals();
  document.body.replaceChildren();
  localStorage.clear();
});

function player(memberNumber: number): BCPlayer {
  return { MemberNumber: memberNumber, Name: `Player ${memberNumber}`, ExtensionSettings: {}, FriendNames: new Map() };
}

describe("BC account boundary", () => {
  it("blocks stale addon input during logout while allowing native login controls", async () => {
    let loggedIn = true;
    vi.stubGlobal("Player", player(101));
    vi.stubGlobal("ServerIsLoggedIn", () => loggedIn);
    app = new KikiLinkApp("2.0.12");
    await app.start();
    const host = document.querySelector<HTMLElement>("#kikilink-root")!;
    const native = document.createElement("button");
    const nativeHandler = vi.fn();
    native.addEventListener("pointerdown", nativeHandler);
    document.body.append(native);

    loggedIn = false;
    expect(host.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, cancelable: true }))).toBe(false);
    expect(host.hidden).toBe(true);
    expect(native.dispatchEvent(new Event("pointerdown", { bubbles: true, cancelable: true }))).toBe(true);
    expect(nativeHandler).toHaveBeenCalledOnce();
  });

  it("cleans up an account that changes during module startup before starting its adapter", async () => {
    vi.stubGlobal("Player", player(101));
    vi.stubGlobal("ServerIsLoggedIn", () => true);
    harness.startModule.mockImplementationOnce(() => new Promise<void>(resolve => { releaseModule = resolve; }));
    app = new KikiLinkApp("2.0.12");
    const ready = app.start();
    await vi.waitFor(() => expect(harness.startModule).toHaveBeenCalledWith(101));

    vi.stubGlobal("Player", player(202));
    releaseModule?.();
    await ready;

    expect(harness.stopModule).toHaveBeenCalledOnce();
    expect(harness.startModule.mock.calls).toEqual([[101], [202]]);
    expect(harness.startAdapter).toHaveBeenCalledOnce();
    expect(document.querySelector<HTMLElement>("#kikilink-root")?.dataset.member).toBe("202");
  });

  it("hides account data when the browser revokes the native player object", async () => {
    const session = Proxy.revocable(player(101), {});
    vi.stubGlobal("Player", session.proxy);
    vi.stubGlobal("ServerIsLoggedIn", () => true);
    app = new KikiLinkApp("2.0.12");
    await app.start();
    const host = document.querySelector<HTMLElement>("#kikilink-root")!;

    session.revoke();
    document.dispatchEvent(new Event("visibilitychange"));

    expect(host.hidden).toBe(true);
  });
});
