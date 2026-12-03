// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from "vitest";
import { PreferencesEditor, compatibilityDetails } from "../src/cloud/preferences-editor";
import { CloudError, type CloudClient } from "../src/cloud/client";
import { CloudSyncQueue } from "../src/cloud/sync-queue";
import { MemoryKeyValueStorage } from "../src/core/settings";
import { CLOUD_STYLES } from "../src/cloud/styles";
import { LINK_CHAT_STYLES } from "../src/modules/link-chat/styles";
import type { PreferenceLevel, Preferences } from "../src/cloud/preference-model";
import catalog from "../cloud/shared/preferences-catalog.json";
import { exportPreferences } from "../src/cloud/preference-transfer";

const cleanup: Array<() => void> = [];

afterEach(() => {
  cleanup.splice(0).forEach(fn => fn());
  document.body.replaceChildren();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

function setup(platform = false, withQueue = false) {
  let data: Preferences = {
    mode: "private",
    ratings: {},
    revision: 0,
    catalogVersion: catalog.version,
  };
  const listeners = new Set<(kind: string) => void>();
  const request = vi.fn(async (method: string, path: string, input?: any) => {
    expect(path).toBe("/v1/preferences/me");
    if (method === "PATCH") {
      expect(input.revision).toBe(data.revision);
      const ratings = { ...data.ratings };
      for (const [id, value] of Object.entries(input.updates as Record<string, PreferenceLevel | null>)) {
        if (value === null) delete ratings[id];
        else ratings[id] = value;
      }
      data = {
        ...data,
        mode: input.mode ?? data.mode,
        ratings,
        revision: data.revision + 1,
      };
    }
    if (method === "PUT") {
      data = {
        ...data,
        mode: input.mode,
        ratings: structuredClone(input.ratings),
        revision: data.revision + 1,
      };
    }
    if (method === "DELETE") data = { ...data, mode: "private", ratings: {}, revision: data.revision + 1 };
    return structuredClone(data);
  });
  const client = {
    memberNumber: 101, origin: 'https://cloud.test', connected: true,
    request: (method: string, path: string, input?: any) => path === '/v1/me' ? Promise.resolve({memberNumber:101,features:{}}) : request(method,path,input),
    subscribe: (fn: (kind: string) => void) => { listeners.add(fn); return () => listeners.delete(fn); },
  } as unknown as CloudClient;
  const queue = withQueue ? new CloudSyncQueue(client, new MemoryKeyValueStorage(), { current: () => true, lock: (_, action) => action() }) : undefined;
  if (queue) cleanup.push(() => queue.destroy());
  const editor = new PreferencesEditor(client, queue, platform);
  cleanup.push(() => editor.destroy());
  document.body.append(editor.element);
  const button = (label: string) => [...editor.element.querySelectorAll("button")].find(candidate => candidate.textContent === label)!;
  return {
    editor,
    client,
    request,
    button,
    session: () => listeners.forEach(listener => listener("session")),
    set: (next: Preferences) => { data = structuredClone(next); },
    data: () => structuredClone(data),
  };
}

function firstRow(editor: PreferencesEditor): HTMLElement {
  return editor.element.querySelector<HTMLElement>(".kl-preference-row")!;
}

it("keeps inline platform rating controls focused and saves an explicit Hard Limit", async () => {
  const h = setup(true);
  h.editor.element.open = true;
  await h.editor.load();
  const row = firstRow(h.editor);
  const like = row.querySelector<HTMLButtonElement>('.kl-preference-inline [data-level="like"]')!;
  like.focus();
  like.click();
  expect(like.getAttribute("aria-pressed")).toBe("true");
  expect(document.activeElement).toBe(like);
  like.click();
  expect(like.getAttribute("aria-pressed")).toBe("false");
  expect(h.editor.dirty).toBe(false);
  const limit = row.querySelector<HTMLButtonElement>('.kl-preference-inline [data-level="hard_limit"]')!;
  limit.click();
  await h.editor.save();
  expect(h.data().ratings[row.dataset.preferenceId!]).toBe("hard_limit");
  row.querySelector<HTMLButtonElement>(".kl-preference-inline-clear")!.click();
  await h.editor.save();
  expect(h.data().ratings[row.dataset.preferenceId!]).toBeUndefined();
});

it("keeps keyboard focus when switching preference views without losing a pending rating", async () => {
  const h = setup(true);
  const host = document.createElement("div"), shadow = host.attachShadow({ mode: "open" });
  document.body.append(host); shadow.append(h.editor.element);
  await h.editor.load();
  vi.useFakeTimers();
  const row = firstRow(h.editor), id = row.dataset.preferenceId!;
  row.querySelector<HTMLButtonElement>('.kl-preference-inline [data-level="like"]')!.click();
  const search = h.editor.element.querySelector<HTMLInputElement>(".kl-preferences-search")!;
  search.value = "rope"; search.dispatchEvent(new Event("input"));

  for (const [before, after] of [["+ More preferences", "Back to quick setup"], ["Back to quick setup", "+ More preferences"]] as const) {
    const original = h.button(before); original.focus(); original.click();
    const replacement = h.button(after);
    expect(original.isConnected).toBe(false);
    expect(shadow.activeElement).toBe(replacement);
    expect(h.editor.element.querySelector(".kl-preferences-search")).toBe(search);
    expect(search.value).toBe("");
    expect(h.editor.preferences?.ratings[id]).toBe("like");
    expect(h.editor.dirty).toBe(true);
  }

  expect(h.request.mock.calls.every(call => call[0] === "GET")).toBe(true);
  await h.editor.save();
  expect(h.request.mock.calls.filter(call => call[0] === "PATCH")).toEqual([
    ["PATCH", "/v1/preferences/me", { updates: { [id]: "like" }, revision: 0 }],
  ]);
  expect(h.data().ratings).toEqual({ [id]: "like" });
  expect(h.data().mode).toBe("private");
});

it("does not steal focus when another control switches preference views programmatically", async () => {
  const h = setup(true);
  await h.editor.load();
  const other = document.createElement("button"); other.textContent = "Other control"; document.body.append(other); other.focus();
  for (const label of ["+ More preferences", "Back to quick setup"]) {
    h.button(label).click();
    expect(document.activeElement).toBe(other);
  }
  expect(h.request.mock.calls.every(call => call[0] === "GET")).toBe(true);
  expect(h.editor.dirty).toBe(false);
});

it("uses the same preference visibility draft and save status from the Privacy section", async () => {
  const h = setup(true);
  const open = vi.fn();
  const field = h.editor.profilePrivacyField(open);
  document.body.append(field);
  const select = field.querySelector("select")!;
  expect(select.disabled).toBe(true);
  h.request.mockRejectedValueOnce(new CloudError("community_unavailable", 404));
  h.editor.setProfilePrivacyActive(true);
  await vi.waitFor(() => expect(field.textContent).toContain("not enabled on this Cloud server"));
  field.querySelector("button")!.click();
  await vi.waitFor(() => expect(select.disabled).toBe(false));
  expect(select.value).toBe("private");
  select.value = "score";
  select.dispatchEvent(new Event("change"));
  await h.editor.save();
  expect(h.request).toHaveBeenCalledWith("PATCH", "/v1/preferences/me", expect.objectContaining({ mode: "score", updates: {} }));
  expect(field.querySelector('[role="status"]')?.textContent).toBe("Preferences saved.");
  h.editor.setProfilePrivacyActive(false);
  expect(h.editor.element.querySelector("select")).toBeNull();
  expect(h.editor.element.querySelector('[role="status"]')?.textContent).toBe("Preferences saved.");
  h.button("Manage preference visibility").click();
  expect(open).toHaveBeenCalledOnce();
});

it.each([false, true])("saves a return to Private made during a visibility write, including after leaving Privacy (queue: %s)", async withQueue => {
  const h = setup(true, withQueue);
  const field = h.editor.profilePrivacyField(() => {});
  document.body.append(field);
  await h.editor.load();
  h.editor.setProfilePrivacyActive(true);
  const select = field.querySelector("select")!;
  const choose = (mode: Preferences["mode"]) => { select.value = mode; select.dispatchEvent(new Event("change")); };
  choose("public");
  choose("private");
  expect(h.editor.dirty).toBe(false);
  expect(field.textContent).not.toContain("Saving");

  const send = h.request.getMockImplementation()!;
  let finish!: () => void;
  const delayed = new Promise<void>(resolve => { finish = resolve; });
  h.request.mockImplementation(async (method, path, input) => {
    if (method === "PATCH" && input.mode === "public") await delayed;
    return send(method, path, input);
  });
  choose("public");
  const saving = h.editor.save();
  await vi.waitFor(() => expect(h.request).toHaveBeenCalledWith("PATCH", "/v1/preferences/me", { mode: "public", updates: {}, revision: 0 }));
  choose("private");
  h.editor.setProfilePrivacyActive(false);
  finish();
  await saving;
  expect(h.request.mock.calls.filter(call => call[0] === "PATCH").map(call => call[2])).toEqual([
    { mode: "public", updates: {}, revision: 0 },
    { mode: "private", updates: {}, revision: 1 },
  ]);
  expect(h.editor.dirty).toBe(false);
  await h.editor.load();
  h.editor.setProfilePrivacyActive(true);
  expect(select.value).toBe("private");
});

it("identifies disabled Community and loads preferences after the server becomes available", async () => {
  const h = setup();
  h.request.mockRejectedValueOnce(new CloudError("community_unavailable", 404));
  await h.editor.load();
  expect(h.editor.element.textContent).toContain("Preferences are not enabled on this Cloud server yet");
  expect(h.editor.dirty).toBe(false);
  h.button("Retry").click();
  await vi.waitFor(() => expect(h.editor.element.textContent).toContain("Quick setup"));
  const id = catalog.items[0]!.id;
  await h.editor.setAndSave(id, "love");
  expect(h.editor.dirty).toBe(false);
  expect(h.data().ratings[id]).toBe("love");
});

it.each([".kl-preferences-summary", ".kl-preferences-summary-copy strong", ".kl-preferences-summary-copy small", ".kl-preferences-count", ".kl-preferences-summary-arrow"])(
  "opens Match preferences from a normal click on %s and reuses the loaded editor",
  async selector => {
    const h = setup();
    const click = () => h.editor.element.querySelector(selector)!.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    click();
    expect(h.editor.element.open).toBe(true);
    await vi.waitFor(() => expect(h.editor.element.textContent).toContain("Quick setup"));
    expect(firstRow(h.editor).dataset.level).toBe("not_set");
    click(); expect(h.editor.element.open).toBe(false);
    click(); expect(h.editor.element.open).toBe(true);
    expect(h.request).toHaveBeenCalledTimes(1);
  },
);

it("opens the same disclosure without Cloud and shows a connection message", () => {
  const h = setup();
  Object.defineProperty(h.client, "connected", { value: false });
  h.editor.element.querySelector<HTMLElement>("summary")!.click();
  expect(h.editor.element.open).toBe(true);
  expect(h.editor.element.textContent).toContain("Connect to KikiLink Cloud to edit preferences.");
  expect(h.request).not.toHaveBeenCalled();
});

it("shows loading, a failed response and a working retry after opening by click", async () => {
  const h = setup();
  let fail!: (error: CloudError) => void;
  h.request.mockImplementationOnce(() => new Promise((_, reject) => { fail = reject; }));
  h.editor.element.querySelector<HTMLElement>("summary")!.click();
  expect(h.editor.element.textContent).toContain("Loading preferences…");
  await vi.waitFor(() => expect(fail).toBeTypeOf('function')); fail(new CloudError("community_disabled", 404));
  await vi.waitFor(() => expect(h.editor.element.textContent).toContain("Preferences are not enabled on this Cloud server yet"));
  expect(h.editor.element.open).toBe(true);
  h.button("Retry").click();
  await vi.waitFor(() => expect(h.editor.element.textContent).toContain("Quick setup"));
  expect(h.request).toHaveBeenCalledTimes(2);
});

it.each(["comfortable", "compact", "super-compact"])(
  "keeps the preferences header and loaded content in a non-shrinking profile column at %s density",
  async density => {
    const h = setup();
    const host = document.createElement("div"); host.dataset.density = density;
    document.body.append(host);
    const root = host.attachShadow({ mode: "open" });
    const style = document.createElement("style"); style.textContent = LINK_CHAT_STYLES + CLOUD_STYLES;
    const dialog = document.createElement("dialog"); dialog.className = "kl-dialog kl-presence-dialog"; dialog.open = true;
    const body = document.createElement("div"); body.className = "kl-dialog-body kl-presence-body";
    body.append(h.editor.element); dialog.append(body); root.append(style, dialog);
    h.editor.element.querySelector<HTMLElement>("summary")!.click();
    await vi.waitFor(() => expect(firstRow(h.editor)).not.toBeNull());
    // CSS cascade only, not browser geometry. The previous min-content assertion
    // passed despite the owner's Firefox screenshot showing only the border.
    // Test the parent sizing rule as well as the header's explicit minimum.
    expect(getComputedStyle(body).display).toBe("flex");
    expect(getComputedStyle(body).flexDirection).toBe("column");
    expect(getComputedStyle(h.editor.element).flexShrink).toBe("0");
    expect(getComputedStyle(h.editor.element).flexBasis).toBe("auto");
    expect(getComputedStyle(h.editor.element).minHeight).toBe("64px");
    expect(getComputedStyle(body).overflow).toBe("auto");
    expect(getComputedStyle(h.editor.element.querySelector(".kl-preferences-body")!).getPropertyValue("container-type")).toBe("inline-size");
    expect(parseInt(getComputedStyle(h.editor.element.querySelector("summary")!).minHeight)).toBeGreaterThanOrEqual(62);
  },
);

it("keeps Not Set distinct from Neutral and makes Like/Dislike one-tap choices", async () => {
  const h = setup();
  expect(h.editor.element.open).toBe(false);
  expect(h.request).not.toHaveBeenCalled();
  await h.editor.load();
  expect(h.editor.element.querySelectorAll(".kl-preference-row")).toHaveLength(catalog.items.filter(item => item.popular).length);
  expect(h.editor.element.querySelector<HTMLSelectElement>('[aria-label="Preference privacy"]')!.value).toBe("private");
  expect(firstRow(h.editor).querySelector(".kl-preference-state")?.textContent).toBe("Not Set");

  const id = firstRow(h.editor).dataset.preferenceId!;
  firstRow(h.editor).querySelector<HTMLButtonElement>(".kl-preference-quick--like")!.click();
  expect(firstRow(h.editor).dataset.level).toBe("like");
  expect(firstRow(h.editor).querySelector(".kl-preference-state")?.textContent).toBe("Like");
  await h.editor.save();
  expect(h.request.mock.calls.at(-1)?.[2]).toMatchObject({ updates: { [id]: "like" }, revision: 0 });

  firstRow(h.editor).querySelector<HTMLButtonElement>(".kl-preference-quick--dislike")!.click();
  expect(firstRow(h.editor).dataset.level).toBe("dislike");
  await h.editor.save();
  expect(h.data().ratings[id]).toBe("dislike");

  firstRow(h.editor).querySelector<HTMLButtonElement>(".kl-preference-name")!.click();
  firstRow(h.editor).querySelector<HTMLButtonElement>('[data-level="neutral"]')!.click();
  await h.editor.save();
  expect(h.data().ratings[id]).toBe("neutral");

  firstRow(h.editor).querySelector<HTMLButtonElement>(".kl-preference-name")!.click();
  firstRow(h.editor).querySelector<HTMLButtonElement>(".kl-preference-unset")!.click();
  await h.editor.save();
  expect(h.request.mock.calls.at(-1)?.[2].updates).toEqual({ [id]: null });
  expect(h.data().ratings).toEqual({});
  expect(firstRow(h.editor).dataset.level).toBe("not_set");
});

it("opens detailed states by normal click and batches a Hard Limit save", async () => {
  const h = setup();
  await h.editor.load();
  const row = firstRow(h.editor);
  const id = row.dataset.preferenceId!;
  row.querySelector<HTMLButtonElement>(".kl-preference-state")!.click();
  expect(row.querySelectorAll(".kl-preference-selector button")).toHaveLength(7);
  row.querySelector<HTMLButtonElement>('[data-level="hard_limit"]')!.click();
  expect(row.dataset.level).toBe("hard_limit");
  expect(row.querySelector(".kl-preference-state")?.textContent).toBe("Hard Limit");
  await h.editor.save();
  expect(h.request.mock.calls.at(-1)?.[2].updates).toEqual({ [id]: "hard_limit" });
});

it("saves through the original Schema 7 numeric PUT API and hides unsupported choices", async () => {
  const h = setup();
  h.set({ mode: "private", ratings: {}, revision: 0, catalogVersion: "2026.09.19-1" });
  await h.editor.load();
  expect(h.editor.element.textContent).toContain("Cloud compatibility mode");
  expect(h.editor.element.querySelector('[data-preference-id="dynamics.dominance"]')).toBeNull();
  const row = firstRow(h.editor), id = row.dataset.preferenceId!;
  row.querySelector<HTMLButtonElement>(".kl-preference-name")!.click();
  expect(row.querySelector('[data-level="hard_limit"]')).toBeNull();
  row.querySelector<HTMLButtonElement>('[data-level="like"]')!.click();
  await h.editor.save();
  const write = h.request.mock.calls.find(call => call[0] === "PUT");
  expect(write?.[2]).toMatchObject({ revision: 0, ratings: { [id]: 1 } });
  expect(h.request.mock.calls.some(call => call[0] === "PATCH")).toBe(false);
  expect(h.editor.dirty).toBe(false);
});

it("discards a pending draft and cancels its delayed write", async () => {
  vi.useFakeTimers();
  const h = setup(); await h.editor.load();
  firstRow(h.editor).querySelector<HTMLButtonElement>(".kl-preference-quick--like")!.click();
  expect(h.editor.dirty).toBe(true);
  h.editor.discard();
  expect(h.editor.dirty).toBe(false);
  expect(firstRow(h.editor).dataset.level).toBe("not_set");
  await vi.advanceTimersByTimeAsync(1000);
  expect(h.request.mock.calls.map(call => call[0])).toEqual(["GET"]);
});

it.each(["like", "dislike"] as const)("clears a saved %s with a second tap and reloads it as Not Set", async level => {
  const h = setup(); await h.editor.load();
  const row = firstRow(h.editor), id = row.dataset.preferenceId!;
  const tap = () => row.querySelector<HTMLButtonElement>(`.kl-preference-quick--${level}`)!.click();
  tap(); await h.editor.save();
  expect(row.querySelector(`[aria-pressed="true"]`)?.classList.contains(`kl-preference-quick--${level}`)).toBe(true);
  expect(row.querySelector<HTMLButtonElement>(`.kl-preference-quick--${level}`)!.title).toContain("Not Set");
  tap();
  expect(row.dataset.level).toBe("not_set");
  expect(row.querySelector('.kl-preference-quick[aria-pressed="true"]')).toBeNull();
  expect(row.querySelector(".kl-preference-state")!.textContent).toBe("Not Set");
  await h.editor.save();
  expect(h.request.mock.calls.at(-1)?.[2].updates).toEqual({ [id]: null });
  await h.editor.load();
  expect(h.editor.preferences!.ratings).not.toHaveProperty(id);
  expect(firstRow(h.editor).dataset.level).toBe("not_set");
});

it.each(["like", "dislike"] as const)("cancels a quick %s before the save delay without making a Cloud write", async level => {
  vi.useFakeTimers();
  const h = setup(); await h.editor.load();
  const row = firstRow(h.editor);
  const tap = () => row.querySelector<HTMLButtonElement>(`.kl-preference-quick--${level}`)!.click();
  tap(); tap();
  await vi.advanceTimersByTimeAsync(1000);
  expect(h.editor.preferences!.ratings).toEqual({});
  expect(h.editor.dirty).toBe(false);
  expect(h.request.mock.calls.map(call => call[0])).toEqual(["GET"]);
  expect(h.editor.element.querySelector(".kl-preferences-status")!.textContent).toContain("Not Set.");
  expect(h.editor.element.querySelector(".kl-preferences-status")!.textContent).not.toContain("Saving");
});

it.each(["like", "dislike"] as const)("keeps a second %s tap cleared and finishes both writes before Save resolves", async level => {
  const h = setup(); await h.editor.load();
  const row = firstRow(h.editor), id = row.dataset.preferenceId!;
  const tap = () => row.querySelector<HTMLButtonElement>(`.kl-preference-quick--${level}`)!.click();
  const send = h.request.getMockImplementation()!;
  let finish!: () => Promise<void>;
  h.request.mockImplementationOnce((method, path, input) => new Promise(resolve => {
    finish = async () => resolve(await send(method, path, input));
  }));
  tap(); const saving = h.editor.save(); tap();
  expect(row.dataset.level).toBe("not_set");
  await vi.waitFor(() => expect(finish).toBeTypeOf('function')); await finish(); await saving;
  expect(h.editor.preferences!.ratings).not.toHaveProperty(id);
  expect(h.data().ratings).not.toHaveProperty(id);
  expect(h.editor.dirty).toBe(false);
  expect(h.request.mock.calls.filter(call => call[0] === "PATCH").map(call => call[2].updates)).toEqual([{ [id]: level }, { [id]: null }]);
  await h.editor.load();
  expect(firstRow(h.editor).dataset.level).toBe("not_set");
  expect(h.editor.dirty).toBe(false);
});

it("uses the same Like/Dislike toggle in detailed choices without clearing other explicit states", async () => {
  const h = setup(); await h.editor.load();
  const row = firstRow(h.editor);
  const choose = (level: PreferenceLevel) => {
    row.querySelector<HTMLButtonElement>(".kl-preference-state")!.click();
    row.querySelector<HTMLButtonElement>(`[data-level="${level}"]`)!.click();
  };
  for (const level of ["like", "dislike"] as const) {
    choose(level); expect(row.dataset.level).toBe(level);
    choose(level); expect(row.dataset.level).toBe("not_set");
  }
  for (const level of ["neutral", "love", "hate", "hard_limit"] as const) {
    choose(level); choose(level); expect(row.dataset.level).toBe(level);
  }
  choose("like"); choose("dislike"); expect(row.dataset.level).toBe("dislike");
});

it("searches aliases locally and renders full categories only when opened", async () => {
  const h = setup();
  await h.editor.load();
  const callsAfterLoad = h.request.mock.calls.length;
  h.button("+ More preferences").click();
  const categories = h.editor.element.querySelectorAll<HTMLDetailsElement>(".kl-preference-category");
  expect(categories).toHaveLength(new Set(catalog.items.map(item => item.category)).size);
  expect(h.editor.element.querySelectorAll(".kl-preference-row")).toHaveLength(0);
  categories[0]!.open = true;
  categories[0]!.dispatchEvent(new Event("toggle"));
  expect(categories[0]!.querySelectorAll(".kl-preference-row").length).toBeGreaterThan(0);

  const search = h.editor.element.querySelector<HTMLInputElement>(".kl-preferences-search")!;
  search.value = "rope";
  search.dispatchEvent(new Event("input"));
  const labels = [...h.editor.element.querySelectorAll(".kl-preference-name")].map(node => node.textContent);
  expect(labels).toContain("Rope Bondage");
  expect(labels).toContain("Shibari");
  expect(labels).toContain("Suspension");
  expect(h.request).toHaveBeenCalledTimes(callsAfterLoad);
});

it("merges a revision conflict and reapplies only the local partial update", async () => {
  const h = setup();
  await h.editor.load();
  const localId = firstRow(h.editor).dataset.preferenceId!;
  const remoteId = catalog.items.find(item => item.id !== localId)!.id;
  firstRow(h.editor).querySelector<HTMLButtonElement>(".kl-preference-quick--like")!.click();
  h.set({ mode: "friends", ratings: { [remoteId]: "dislike" }, revision: 7, catalogVersion: catalog.version });
  let reject!: (error: CloudError) => void;
  h.request.mockImplementationOnce(() => new Promise((_, fail) => { reject = fail; }));
  const saving = h.editor.save();
  await vi.waitFor(() => expect(reject).toBeTypeOf("function"));
  const select = h.editor.element.querySelector<HTMLSelectElement>('[aria-label="Preference privacy"]')!;
  for (const mode of ["public", "private"]) {
    select.value = mode;
    select.dispatchEvent(new Event("change"));
  }
  reject(new CloudError("preferences_changed_on_another_device", 409));
  await saving;
  const patchCalls = h.request.mock.calls.filter(call => call[0] === "PATCH");
  expect(patchCalls).toHaveLength(2);
  expect(patchCalls.at(-1)?.[2]).toEqual({ updates: { [localId]: "like" }, revision: 7 });
  expect(h.data().ratings).toEqual({ [remoteId]: "dislike", [localId]: "like" });
  expect(select.value).toBe("friends");
  expect(h.editor.dirty).toBe(false);
});

it("does not restore private values from a save completing after logout", async () => {
  const h = setup();
  await h.editor.load();
  const row = firstRow(h.editor);
  const id = row.dataset.preferenceId!;
  row.querySelector<HTMLButtonElement>(".kl-preference-quick--like")!.click();
  let finish!: (value: Preferences) => void;
  h.request.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
  const save = h.editor.save();
  await vi.waitFor(() => expect(finish).toBeTypeOf('function')); h.session();
  finish({ mode: "private", ratings: { [id]: "like" }, revision: 1, catalogVersion: catalog.version });
  await expect(save).rejects.toMatchObject({ code: "session_changed" });
  expect(h.editor.element.querySelectorAll(".kl-preference-row")).toHaveLength(0);
  expect(h.editor.preferences).toBeUndefined();
});

it("keeps failed edits without an unbounded automatic retry loop", async () => {
  vi.useFakeTimers();
  const h = setup(); await h.editor.load();
  h.request.mockRejectedValueOnce(new CloudError("cloud_temporarily_unavailable", 503));
  firstRow(h.editor).querySelector<HTMLButtonElement>(".kl-preference-quick--like")!.click();
  await vi.advanceTimersByTimeAsync(10_000);
  expect(h.request.mock.calls.filter(call => call[0] === "PATCH")).toHaveLength(1);
  expect(h.editor.dirty).toBe(true);
  expect(h.editor.element.textContent).toContain("Your changes are kept");
  await h.editor.save();
  expect(h.editor.dirty).toBe(false);
});

it("batches fast follow-up choices without sending an autosave for every tap", async () => {
  vi.useFakeTimers();
  const h = setup(); await h.editor.load();
  const rows = [...h.editor.element.querySelectorAll<HTMLElement>(".kl-preference-row")];
  rows[0]!.querySelector<HTMLButtonElement>(".kl-preference-quick--like")!.click();
  await vi.advanceTimersByTimeAsync(700);
  rows[1]!.querySelector<HTMLButtonElement>(".kl-preference-quick--like")!.click();
  await vi.advanceTimersByTimeAsync(800);
  rows[2]!.querySelector<HTMLButtonElement>(".kl-preference-quick--like")!.click();
  await vi.advanceTimersByTimeAsync(2_199);
  expect(h.request.mock.calls.filter(call => call[0] === "PATCH")).toHaveLength(1);
  await vi.advanceTimersByTimeAsync(1);
  expect(h.request.mock.calls.filter(call => call[0] === "PATCH")).toHaveLength(2);
  expect(Object.keys(h.data().ratings)).toHaveLength(3);
});

it("honors the rate-limit delay, keeps new edits, and retries once when it expires", async () => {
  vi.useFakeTimers();
  const h = setup(); await h.editor.load();
  h.request.mockRejectedValueOnce(new CloudError("rate_limited", 429, 45_000));
  const rows = [...h.editor.element.querySelectorAll<HTMLElement>(".kl-preference-row")];
  rows[0]!.querySelector<HTMLButtonElement>(".kl-preference-quick--like")!.click();
  await vi.advanceTimersByTimeAsync(700);
  expect(h.editor.element.textContent).toContain("Cloud save limit reached");
  rows[1]!.querySelector<HTMLButtonElement>(".kl-preference-quick--like")!.click();
  await expect(h.editor.save()).rejects.toThrow("save limit");
  await vi.advanceTimersByTimeAsync(44_999);
  expect(h.request.mock.calls.filter(call => call[0] === "PATCH")).toHaveLength(1);
  await vi.advanceTimersByTimeAsync(1);
  expect(h.request.mock.calls.filter(call => call[0] === "PATCH")).toHaveLength(2);
  expect(Object.keys(h.data().ratings)).toHaveLength(2);
  expect(h.editor.dirty).toBe(false);
});

it("stops automatic retries if Cloud keeps rejecting saves", async () => {
  vi.useFakeTimers();
  const h = setup(); await h.editor.load();
  h.request.mockRejectedValueOnce(new CloudError("rate_limited", 429, 10_000))
    .mockRejectedValueOnce(new CloudError("rate_limited", 429, 10_000));
  firstRow(h.editor).querySelector<HTMLButtonElement>(".kl-preference-quick--like")!.click();
  await vi.advanceTimersByTimeAsync(300_000);
  expect(h.request.mock.calls.filter(call => call[0] === "PATCH")).toHaveLength(2);
  expect(h.editor.dirty).toBe(true);
});

it("exports unsaved choices from the small controls at the end of the editor", async () => {
  const h = setup(); await h.editor.load();
  const footer = h.editor.element.querySelector(".kl-preferences-body")!.lastElementChild!;
  expect(footer.className).toBe("kl-preferences-transfer");
  expect([...footer.querySelectorAll("button")].map(button => button.textContent)).toEqual(["Export", "Import"]);
  const id = firstRow(h.editor).dataset.preferenceId!;
  firstRow(h.editor).querySelector<HTMLButtonElement>(".kl-preference-quick--like")!.click();
  let blob!: Blob;
  vi.spyOn(URL, "createObjectURL").mockImplementation(value => { blob = value as Blob; return "blob:preferences"; });
  vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
  const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  h.button("Export").click();
  expect(click).toHaveBeenCalledOnce();
  expect(JSON.parse(await blob.text()).ratings).toEqual({ [id]: "like" });
  expect(h.data().ratings).toEqual({});
  expect(h.editor.dirty).toBe(true);
});

it.each([false, true])("imports the full list in bounded batches and preserves visibility (explicit save: %s)", async explicitSave => {
  vi.useFakeTimers();
  const h = setup();
  h.set({ mode: "friends", ratings: { "retired.example": "love" }, revision: 1, catalogVersion: catalog.version });
  await h.editor.load();
  vi.stubGlobal("confirm", vi.fn(() => true));
  const imported = Object.fromEntries(catalog.items.map(item => [item.id, "hard_limit" as const]));
  const file = new File([exportPreferences(imported)], "preferences.json", { type: "application/json" });
  const input = h.editor.element.querySelector<HTMLInputElement>('input[type="file"]')!;
  const choose = vi.spyOn(input, "click").mockImplementation(() => {});
  h.button("Import").click(); expect(choose).toHaveBeenCalledOnce();
  Object.defineProperty(input, "files", { value: [file] });
  input.dispatchEvent(new Event("change"));
  await vi.advanceTimersByTimeAsync(0);
  if (explicitSave) await h.editor.save();
  else await vi.advanceTimersByTimeAsync(10_000);
  expect(h.data().ratings).toEqual({ "retired.example": "love", ...imported });
  expect(h.data().mode).toBe("friends");
  expect(h.editor.dirty).toBe(false);
  const writes = h.request.mock.calls.filter(call => call[0] === "PATCH");
  expect(writes).toHaveLength(2);
  expect(writes.every(call => Object.keys(call[2].updates).length <= 200)).toBe(true);
});

it("ignores an import that finishes after the account session has changed", async () => {
  const h = setup(); await h.editor.load();
  let finish!: (text: string) => void;
  const file = new File([], "preferences.json");
  vi.spyOn(file, "text").mockImplementation(() => new Promise(resolve => { finish = resolve; }));
  const input = h.editor.element.querySelector<HTMLInputElement>('input[type="file"]')!;
  Object.defineProperty(input, "files", { value: [file] });
  input.dispatchEvent(new Event("change"));
  h.session();
  finish(exportPreferences({ "restraint.zip-ties": "love" }));
  await Promise.resolve(); await Promise.resolve();
  expect(h.editor.preferences).toBeUndefined();
  expect(h.request.mock.calls.filter(call => call[0] !== "GET")).toHaveLength(0);
});

it("keeps a preference draft across expired authentication but clears it on explicit logout", async () => {
  const h = setup(); await h.editor.load();
  firstRow(h.editor).querySelector<HTMLButtonElement>(".kl-preference-quick--like")!.click();
  Object.defineProperty(h.client, "connected", { value: false, configurable: true });
  Object.defineProperty(h.client, "connectionState", { value: "unavailable", configurable: true });
  h.session();
  expect(h.editor.dirty).toBe(true);
  expect(Object.values(h.editor.preferences!.ratings)).toEqual(["like"]);
  Object.defineProperty(h.client, "connected", { value: true, configurable: true }); h.session();
  await h.editor.save(); expect(h.editor.dirty).toBe(false);
  Object.defineProperty(h.client, "connected", { value: false, configurable: true });
  Object.defineProperty(h.client, "connectionState", { value: "idle", configurable: true }); h.session();
  expect(h.editor.preferences).toBeUndefined();
});

it("explains score-only privacy, separates hard-limit conflicts, and supports inline quick edit", async () => {
  const hidden = compatibilityDetails({ status: "available", count: 5, score: 82 });
  expect(hidden.textContent).toContain("Compatibility-only privacy");
  expect(hidden.textContent).toContain("Not Set is excluded");

  const setMine = vi.fn(async () => {});
  const shared = compatibilityDetails({
    status: "available",
    count: 5,
    score: 82,
    hardLimitConflictCount: 1,
    shared: [
      { id: catalog.items[0]!.id, yours: "love", theirs: "love" },
      { id: catalog.items[1]!.id, yours: "love", theirs: "hard_limit" },
      { id: catalog.items[2]!.id, yours: "neutral", theirs: "like" },
      { id: catalog.items[3]!.id, yours: "hate", theirs: "love" },
    ],
  }, { setMine });
  expect(shared.textContent).toContain("Hard Limit Conflict");
  expect(shared.querySelector('[data-section="hard_limit"]')).not.toBeNull();
  expect(shared.querySelector('[data-section="strong"]')).not.toBeNull();
  expect(shared.querySelector('[data-section="minor"]')).not.toBeNull();
  expect(shared.querySelector('[data-section="conflict"]')).not.toBeNull();
  shared.querySelectorAll<HTMLButtonElement>(".kl-compatibility-edit")[0]!.click();
  shared.querySelector<HTMLButtonElement>('.kl-compatibility-quick-editor [data-level="dislike"]')!.click();
  await vi.waitFor(() => expect(setMine).toHaveBeenCalledWith(catalog.items[1]!.id, "dislike"));
});

it("shows category scores first and keeps quick editing in the platform's shared ratings disclosure", async () => {
  const hidden = compatibilityDetails({ status: "available", count: 5, score: 82 }, { platform: true });
  expect(hidden.querySelector("details")).toBeNull();
  const setMine = vi.fn(async () => {});
  const details = compatibilityDetails({ status: "available", count: 5, score: 82, hardLimitConflictCount: 1,
    shared: catalog.items.slice(0, 5).map((item, i) => ({ id: item.id, yours: "like", theirs: i ? "love" : "hard_limit" })),
  }, { platform: true, setMine });
  document.body.append(details);
  expect(details.querySelector(":scope > .kl-compatibility-categories")).not.toBeNull();
  expect(details.querySelector(":scope > .kl-hard-limit-notice")).not.toBeNull();
  const ratings = details.querySelector("details")!;
  expect(ratings.open).toBe(false);
  ratings.open = true;
  ratings.querySelector<HTMLButtonElement>(".kl-compatibility-edit")!.click();
  ratings.querySelector<HTMLButtonElement>('.kl-compatibility-quick-editor [data-level="like"]')!.click();
  await vi.waitFor(() => expect(document.body.textContent).toContain("4 preferences compared"));
  expect(setMine).toHaveBeenCalledWith(catalog.items[0]!.id, undefined);
  expect(document.body.querySelector("details")?.open).toBe(true);
  expect(document.body.querySelector(".kl-hard-limit-notice")).toBeNull();
});

it("keeps quick controls and detailed selectors mobile-safe", () => {
  expect(CLOUD_STYLES).toMatch(/@container \(max-width:480px\)[\s\S]*?\.kl-preference-list--quick\s*\{[^}]*grid-template-columns:\s*minmax\(0,1fr\)/u);
  expect(CLOUD_STYLES).toMatch(/@container \(max-width:480px\)[\s\S]*?\.kl-preference-selector\s*\{[^}]*grid-template-columns:\s*repeat\(2,minmax\(0,1fr\)\)/u);
  expect(CLOUD_STYLES).toMatch(/\.kl-preference-quick,\.kl-preference-state\s*\{[^}]*min-height:\s*38px/u);
  expect(CLOUD_STYLES).toMatch(/\.kl-preference-quick\s*\{[^}]*width:\s*38px/u);
  expect(CLOUD_STYLES).not.toContain("long-press");
});

it.each(["like", "dislike"] as const)("clears %s in Compatibility quick edit and removes it from the compared count", async level => {
  const setMine = vi.fn(async () => {}), id = catalog.items[0]!.id;
  const details = compatibilityDetails({ status: "available", count: 5, score: 100,
    shared: catalog.items.slice(0, 5).map(item => ({ id: item.id, yours: level, theirs: level })),
  }, { setMine });
  document.body.append(details);
  details.querySelector<HTMLButtonElement>(".kl-compatibility-edit")!.click();
  details.querySelector<HTMLButtonElement>(`.kl-compatibility-quick-editor [data-level="${level}"]`)!.click();
  await vi.waitFor(() => expect(document.body.textContent).toContain("4 preferences compared"));
  expect(setMine).toHaveBeenCalledWith(id, undefined);
  expect(document.body.textContent).toContain("Not enough shared preferences");
  expect(document.body.textContent).not.toContain("100% compatibility");
});
