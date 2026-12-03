// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from "vitest";
import { countBadge, updateBadge } from "../src/modules/link-chat/badge";
import { PlatformShell } from "../src/modules/platform-shell/shell";
import type { PlatformNavigationState } from "../src/modules/platform-shell/navigation";

afterEach(() => { document.body.replaceChildren(); vi.restoreAllMocks(); });

it("leaves a manually scrolled section strip and unchanged status alone on background updates", async () => {
  const shell = new PlatformShell(() => {});
  document.body.append(shell.primary, shell.secondary);
  const state: PlatformNavigationState = { route: "home", hasCloud: true, hiddenTabs: [], activitiesEnabled: true };
  const strip = shell.secondary.querySelector<HTMLElement>(".kl-platform-links")!;
  const width = vi.fn(() => 400);
  Object.defineProperties(strip, { scrollWidth: { get: width }, clientWidth: { value: 152 } });
  shell.sync(state);
  shell.setConnection("Cloud connected", true);
  shell.setAddonUsers(3744);
  await Promise.resolve();
  strip.scrollLeft = 89;
  width.mockClear();
  const observer = new MutationObserver(() => {});
  observer.observe(shell.secondary, { attributes: true, childList: true, subtree: true, characterData: true });
  try {
    for (let i = 0; i < 5; i++) {
      shell.sync({ ...state, hiddenTabs: [] });
      shell.setConnection("Cloud connected", true);
      shell.setAddonUsers(3744);
    }
    const mutations = observer.takeRecords().length;
    await Promise.resolve();
    expect({ scrollLeft: strip.scrollLeft, layoutReads: width.mock.calls.length, mutations })
      .toEqual({ scrollLeft: 89, layoutReads: 0, mutations: 0 });
    const news = strip.querySelector<HTMLButtonElement>('[data-route="news"]')!;
    Object.defineProperties(news, { offsetLeft: { value: 320 }, offsetWidth: { value: 72 } });
    shell.sync({ ...state, route: "news" });
    expect(news.getAttribute("aria-current")).toBe("page");
    expect(strip.scrollLeft).toBe(248);
    shell.setConnection("Cloud offline", false);
    shell.setAddonUsers(3745);
    expect(shell.secondary.querySelector(".kl-platform-connection")?.textContent).toBe("Cloud offline");
    expect(shell.secondary.querySelector(".kl-platform-user-count")?.textContent).toContain("3,745");
  } finally { observer.disconnect(); shell.destroy(); }
});

it("updates route visibility when a settings array changes in place or contextual navigation attaches", () => {
  const shell = new PlatformShell(() => {});
  const hiddenTabs: Array<"activities"> = [];
  const state: PlatformNavigationState = { route: "activities", hiddenTabs, hasCloud: true, activitiesEnabled: true };
  try {
    shell.sync(state);
    const activities = shell.secondary.querySelector<HTMLButtonElement>('[data-route="activities"]')!;
    expect(activities.hidden).toBe(false);
    hiddenTabs.push("activities");
    shell.sync(state);
    expect(activities.hidden).toBe(true);
    shell.sync({ ...state, route: "settings" });
    expect(shell.secondary.hidden).toBe(true);
    const settingsNavigation = document.createElement("nav");
    shell.attachSettings(settingsNavigation);
    expect(shell.secondary.hidden).toBe(false);
    expect(settingsNavigation.hidden).toBe(false);
    expect(shell.secondary.querySelector<HTMLElement>(".kl-platform-links")!.hidden).toBe(true);
  } finally { shell.destroy(); }
});


it("keeps the displayed badge node for unchanged counts, including the 99+ range", () => {
  const badge = countBadge();
  updateBadge(badge, 120);
  const text = badge.firstChild;
  const observer = new MutationObserver(() => {});
  observer.observe(badge, { attributes: true, childList: true });
  try {
    updateBadge(badge, 122);
    expect(observer.takeRecords()).toHaveLength(0);
    expect(badge.firstChild).toBe(text);
    updateBadge(badge, 2);
    expect(badge.textContent).toBe("2");
    updateBadge(badge, 0);
    expect(badge.hidden).toBe(true);
    expect(badge.textContent).toBe("0");
  } finally { observer.disconnect(); }
});
