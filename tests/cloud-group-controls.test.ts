// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from "vitest";
import { CloudGroupThread } from "../src/cloud/group-thread";
import { MemoryKeyValueStorage } from '../src/core/settings';
import { GroupMessagePresentation } from '../src/cloud/group-message-presentation';
import { SocialUI } from "../src/cloud/social-ui";
import { CloudError, type CloudClient } from "../src/cloud/client";
import type { CloudGroup, CloudMessage } from "../src/cloud/types";
import { ThreadHistoryArchivePanel } from "../src/modules/link-chat/thread-history-archive-panel";
import { ThreadHistoryRestorePanel } from "../src/modules/link-chat/thread-history-restore-panel";
import { ThreadHistoryTimelinePanel } from "../src/modules/link-chat/thread-history-timeline-panel";

const disposers: Array<() => void> = [];
afterEach(() => { for (const dispose of disposers.splice(0)) dispose(); document.body.replaceChildren(); vi.useRealTimers(); vi.restoreAllMocks(); });
async function setup(pins = false, platformPreview = false, presentation?: GroupMessagePresentation, groupMessageMedia = false) {
  const group: CloudGroup = { id: "g", title: "Friends", owner: 101, conversationId: "c", revision: 1, membershipVersion: 1, keyVersion: 1, createdAt: 1, legacyId: null, members: [{ memberNumber: 101, role: "owner", status: "active" }] };
  const messages = [202, platformPreview && !presentation ? 202 : 101].map((sender, i): CloudMessage => ({ id: `m${i}`, conversationId: "c", sequence: i + 1, sender, text: i ? "My reply" : "Hello there", clientId: `id${i}`, schemaVersion: 1, encryption: "server-aes-256-gcm", membershipVersion: 1, keyVersion: 1, createdAt: 1, deletedAt: null }));
  const request = vi.fn(async (method: string, _path?: string): Promise<unknown> => method === "GET" ? { items: messages, nextCursor: null } : {});
  const client = { memberNumber: 101, connected: true, request, subscribe: () => () => {}, profile: async (memberNumber: number) => ({ memberNumber, displayName: memberNumber === 101 ? "Kiki" : "Snowy", avatarId: null, avatarFrame: "none" }) } as unknown as CloudClient;
  const errors: unknown[] = [], report = vi.fn();
  const ui = new SocialUI({ client, run: async action => { try { await action(); } catch (error) { errors.push(error); } }, image: () => document.createElement("div"), openProfile: vi.fn(), isBlocked: () => false });
  const draft = { text: "Draft", clientId: "draft-id" };
  const thread = new CloudGroupThread(ui, group, draft, { enterToSend: () => true, membershipChanged: vi.fn(), report, groupPins: pins, groupMessageMedia, readUntil: vi.fn(), platformPreview, ...(presentation?{presentation,persistLocalChanges:()=>true}:{}) });
  document.body.append(thread.element); await thread.loadOlder();
  disposers.push(() => { thread.stop(); ui.destroy(); });
  const bubbles = [...thread.element.querySelectorAll<HTMLElement>(".kl-group-message-bubble")];
  const menu = thread.element.querySelector<HTMLElement>(".kl-group-message-menu")!;
  return { thread, bubbles, menu, draft, request, report, errors, group, messages, ui };
}
const button = (root: ParentNode, label: string) => root.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!;

it("stops an open group audio player and discards a pending playback request when the message is removed", async () => {
  const { thread, request, group, messages } = await setup();
  const attached = { ...messages[0]!, id: "audio", sequence: 3, audioIds: [crypto.randomUUID()] };
  let removed = false;
  let release!: (value: unknown) => void;
  const metadata = new Promise(resolve => { release = resolve; });
  request.mockImplementation(async (_method, path) => {
    if (path === "/v1/groups/g") return group;
    if (path === "/v1/me") return metadata;
    return removed ? { items: [], removedIds: [attached.id], nextCursor: null } : { items: [attached], nextCursor: null };
  });
  await thread.updates();
  const row = thread.element.querySelector<HTMLElement>('[data-message-id="audio"]')!;
  const audio = row.querySelector("audio")!;
  const pause = vi.spyOn(audio, "pause");
  row.querySelector<HTMLButtonElement>(".kl-message-audio button")!.click();
  expect(request).toHaveBeenCalledWith("GET", "/v1/me");
  removed = true;
  await thread.updates();
  release({ memberNumber: 101 });
  expect(row.querySelector(".kl-message-audio")).toBeNull();
  await vi.waitFor(() => expect(pause).toHaveBeenCalled());
  expect(row.textContent).toContain("Message removed");
  expect(request.mock.calls.some(([, path]) => path?.includes("/playback"))).toBe(false);
});

it("labels an audio-only group message as audio in both a reply and a pinned preview", async () => {
  const { thread, group, messages, request } = await setup(true);
  const audio = { ...messages[0]!, id: "audio", sequence: 3, text: "", audioIds: [crypto.randomUUID()] };
  request.mockImplementation(async (_method, path) => path === "/v1/groups/g"
    ? { ...group, pinnedMessage: audio } : { items: [audio], nextCursor: null });
  await thread.updates();
  const row = thread.element.querySelector<HTMLElement>('[data-message-id="audio"]')!;
  button(row, "Reply to message").click();
  expect(thread.element.querySelector(".kl-composer-reply .kl-message-reply-excerpt")!.textContent).toBe("Audio");
  expect(thread.element.querySelector(".kl-group-pin-bar")!.textContent).toMatch(/: Audio$/);
});

it("leaves a reader near the bottom in place on idle polls and only follows visible arrivals from the tail", async () => {
  const { thread, request, group, messages } = await setup(true, true);
  const history = thread.element.querySelector<HTMLElement>(".kl-group-history")!;
  const bar = thread.element.querySelector<HTMLButtonElement>(".kl-group-pin-bar")!;
  const tailScroll = vi.spyOn(HTMLElement.prototype, "scrollIntoView");
  Object.defineProperties(history, { scrollHeight: { value: 1000 }, clientHeight: { value: 200 } });
  history.scrollTop = 700;
  let items: CloudMessage[] = [];
  request.mockImplementation(async (_method, path) => path === "/v1/groups/g"
    ? { ...group, pinnedMessage: messages[0] } : { items, nextCursor: null });
  await thread.updates();
  tailScroll.mockClear();
  const mutations: MutationRecord[] = [];
  const observer = new MutationObserver(records => mutations.push(...records));
  observer.observe(history, { subtree: true, attributes: true, childList: true });
  const pin = bar.lastChild;
  const calls = vi.spyOn(history, "querySelectorAll");
  for (let i = 0; i < 3; i++) {
    items = i === 0 ? [] : messages;
    await thread.updates();
  }
  expect(tailScroll).not.toHaveBeenCalled();
  expect([...mutations, ...observer.takeRecords()]).toHaveLength(0);
  observer.disconnect();
  expect(calls.mock.calls.filter(([selector]) => selector === ".kl-group-message" || selector === "[data-message-id]")).toHaveLength(0);
  expect(bar.lastChild).toBe(pin);
  items = [{ ...messages[0]!, id: "near", sequence: 3 }];
  await thread.updates();
  expect(tailScroll).not.toHaveBeenCalled();
  expect(history.scrollTop).toBe(700);
  expect(thread.element.querySelector<HTMLButtonElement>(".kl-group-new")!.hidden).toBe(false);
  history.scrollTop = 800;
  items = [{ ...messages[0]!, id: "tail", sequence: 4 }];
  await thread.updates();
  expect(history.scrollTop).toBe(history.scrollHeight);
  expect(thread.element.querySelector<HTMLButtonElement>(".kl-group-new")!.hidden).toBe(true);
});

it("keeps the same message anchored when the last older page hides its load button", async () => {
  const { thread, request, messages } = await setup();
  const history = thread.element.querySelector<HTMLElement>(".kl-group-history")!;
  const more = history.querySelector<HTMLButtonElement>(".kl-group-load")!;
  more.hidden = false;
  history.scrollTop = 140;
  const first = history.querySelector<HTMLElement>('[data-message-id="m0"]')!;
  vi.spyOn(first, "getBoundingClientRect").mockImplementation(() => new DOMRect(
    0, 160 + (more.hidden ? 0 : 54) + (history.querySelector('[data-message-id="older"]') ? 90 : 0) - history.scrollTop, 300, 36));
  const top = first.getBoundingClientRect().top;
  request.mockResolvedValue({ items: [{ ...messages[0]!, id: "older", sequence: 0 }], nextCursor: null });
  await thread.loadOlder();
  expect(more.hidden).toBe(true);
  expect(first.getBoundingClientRect().top).toBe(top);
});

it("scans group rows once for a batch of receipts and avoids repainting unchanged checks", async () => {
  const { thread, request, group, messages } = await setup(false, true);
  thread.options.messageReceipts = true;
  const history = thread.element.querySelector<HTMLElement>(".kl-group-history")!;
  const mine = Array.from({ length: 30 }, (_, i) => ({ ...messages[0]!, id: `own${i}`, sender: 101, sequence: i + 3 }));
  const receipts = mine.map(m => ({ messageId: m.id, state: "read" }));
  request.mockImplementation(async (method, path) => path === "/v1/groups/g" ? group
    : method === "POST" ? { items: receipts } : { items: mine, nextCursor: null });
  await thread.updates();
  const scans = vi.spyOn(history, "querySelectorAll");
  await thread.refreshReceipts();
  expect(scans.mock.calls.filter(([selector]) => selector === "[data-message-id]")).toHaveLength(1);
  const indicators = [...history.querySelectorAll<HTMLElement>(".kl-message-receipt")];
  expect(indicators).toHaveLength(mine.length);
  expect(indicators.every(node => node.dataset.state === "read")).toBe(true);
  const write = vi.spyOn(indicators[0]!, "setAttribute");
  await thread.refreshReceipts();
  expect(write).not.toHaveBeenCalled();
});

it("shows New messages only for visible arrivals and keeps a paginated catch-up available at the bottom", async () => {
  const { thread, request, group, messages, ui } = await setup();
  const history = thread.element.querySelector<HTMLElement>(".kl-group-history")!;
  const banner = thread.element.querySelector<HTMLButtonElement>(".kl-group-new")!;
  Object.defineProperties(history, { scrollHeight: { value: 1000 }, clientHeight: { value: 200 } });
  vi.spyOn(ui.options, "isBlocked").mockImplementation(n => n === 404);
  let items: CloudMessage[] = [];
  let nextCursor: number | null = null;
  request.mockImplementation(async (_method, path) => path === "/v1/groups/g" ? group : { items, nextCursor });
  await thread.updates();
  expect(banner.hidden).toBe(true);
  items = [messages[0]!, { ...messages[0]!, id: "blocked", sequence: 3, sender: 404 }];
  await thread.updates();
  expect(banner.hidden).toBe(true);
  items = [{ ...messages[0]!, id: "visible", sequence: 4 }];
  await thread.updates();
  expect(banner.hidden).toBe(false);
  items = [];
  await thread.updates();
  expect(banner.hidden).toBe(false);
  history.scrollTop = 800; history.dispatchEvent(new Event("scroll"));
  expect(banner.hidden).toBe(true);
  items = [{ ...messages[0]!, id: "next", sequence: 5 }]; nextCursor = 5;
  await thread.updates();
  history.dispatchEvent(new Event("scroll"));
  expect(banner.hidden).toBe(false);
  items = [{ ...messages[0]!, id: "last", sequence: 6 }]; nextCursor = null;
  banner.click();
  await vi.waitFor(() => expect(history.querySelector('[data-message-id="last"]')).not.toBeNull());
  expect(banner.hidden).toBe(true);
});

it("drops only removed or newly blocked arrivals from the group notification while reading older messages", async () => {
  const { thread, request, group, messages, ui } = await setup();
  const history = thread.element.querySelector<HTMLElement>(".kl-group-history")!;
  const banner = thread.element.querySelector<HTMLButtonElement>(".kl-group-new")!;
  Object.defineProperties(history, { scrollHeight: { value: 1000 }, clientHeight: { value: 200 } });
  const blocked = new Set<number>();
  vi.spyOn(ui.options, "isBlocked").mockImplementation(member => blocked.has(member));
  let items: CloudMessage[] = [3, 4].map(sequence => ({ ...messages[0]!, id: `arrival${sequence}`, sequence }));
  let removedIds: string[] = [];
  let nextCursor: number | null = null;
  request.mockImplementation(async (_method, path) => path === "/v1/groups/g" ? group : { items, removedIds, nextCursor });
  await thread.updates();
  expect(banner.hidden).toBe(false);
  items = []; removedIds = ["arrival3"];
  await thread.updates();
  expect(banner.hidden).toBe(false);
  removedIds = ["arrival4"];
  await thread.updates();
  expect(banner.hidden).toBe(true);

  items = [{ ...messages[0]!, id: "later", sequence: 5 }]; removedIds = [];
  await thread.updates();
  expect(banner.hidden).toBe(false);
  blocked.add(202);
  items = [{ ...messages[0]!, id: "blocked-newer", sequence: 6 }]; nextCursor = 6;
  await thread.updates();
  expect(banner.hidden).toBe(false);
  items = [{ ...messages[0]!, id: "blocked-last", sequence: 7 }]; nextCursor = null;
  await thread.updates();
  expect(banner.hidden).toBe(true);
});

it("drops a locally hidden original when a removal and a new visible message arrive together", async () => {
  const presentation = new GroupMessagePresentation(new MemoryKeyValueStorage(), 101, "https://group.test");
  const { thread, request, group, messages } = await setup(false, true, presentation);
  const hidden = { ...messages[1]!, id: "hidden", sequence: 3 };
  const visible = { ...messages[0]!, id: "visible", sequence: 4 };
  presentation.change(group, undefined, hidden, null, false);
  let remove = false;
  request.mockImplementation(async (_method, path) => path === "/v1/groups/g" ? group : remove
    ? { items: [visible], removedIds: [hidden.id], nextCursor: null } : { items: [hidden], nextCursor: null });
  await thread.updates();
  remove = true; await thread.updates();
  expect(thread.element.querySelector('[data-message-id="visible"]')).not.toBeNull();
  presentation.clearSession();
  const timeline = vi.spyOn(ThreadHistoryTimelinePanel.prototype, "open").mockImplementation(() => {});
  const tools = thread.element.querySelector<HTMLDetailsElement>(".kl-group-history-tools")!;
  tools.open = true; button(tools, "Show combined history").click();
  expect(timeline.mock.calls[0]![1].live()).not.toContainEqual(expect.objectContaining({ id: hidden.id }));
});

it("expires retained group edits under the device history setting and keeps session-only edits off disk",async()=>{
  const h=await setup(), storage=new MemoryKeyValueStorage(), message={...h.messages[1]!,createdAt:Date.now()-2*86400000};
  let days=30;
  const store=new GroupMessagePresentation(storage,101,'https://group.test',()=>days);
  store.change(h.group,undefined,message,'My edit',true);
  expect(store.project(h.group,undefined,message)?.text).toBe('My edit');
  days=1;expect(store.project(h.group,undefined,message)?.text).toBe('My reply');
  days=30;expect(store.project(h.group,undefined,message)?.text).toBe('My reply');
  store.change(h.group,undefined,message,'This session',false);
  expect(new GroupMessagePresentation(storage,101,'https://group.test').project(h.group,undefined,message)?.text).toBe('My reply');
  store.clearSession();expect(store.project(h.group,undefined,message)?.text).toBe('My reply');
});

it("edits and hides owned group messages locally without a Cloud write, including pinned excerpts", async () => {
  const storage=new MemoryKeyValueStorage(), presentation=new GroupMessagePresentation(storage,101,'https://group.test');
  const h=await setup(true,true,presentation), mine=h.messages[1]!;
  h.group.pinnedMessage=mine;h.request.mockClear();
  const open=(index:number)=>h.thread.element.querySelectorAll<HTMLElement>('.kl-group-message-bubble')[index]!
    .dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));
  open(0);expect(button(h.menu,'Edit message')).toBeNull();expect(button(h.menu,'Delete message…')).toBeNull();
  open(1);expect(button(h.menu,'Delete from group…')).not.toBeNull();button(h.menu,'Edit message').click();
  const dialog=()=>h.thread.element.querySelector<HTMLDialogElement>('dialog[open]')!;
  const field=dialog().querySelector('textarea')!;field.value='My revised note';field.dispatchEvent(new Event('input'));
  const submit=(text:string)=>[...dialog().querySelectorAll('button')].find(b=>b.textContent===text)!.click();
  submit('Save message');await vi.waitFor(()=>expect(h.thread.element.querySelector('[data-message-id="m1"]')?.textContent).toContain('My revised note'));
  expect(h.thread.element.querySelector('.kl-group-pin-bar')?.textContent).toContain('My revised note');
  expect(new GroupMessagePresentation(storage,101,'https://group.test').project(h.group,undefined,mine)?.text).toBe('My revised note');
  expect(presentation.project(h.group,'different-restore',mine)?.text).toBe('My reply');
  open(1);button(h.menu,'Delete message…').click();submit('Delete message');
  await vi.waitFor(()=>expect(h.thread.element.querySelector('[data-message-id="m1"]')).toBeNull());
  expect((h.thread.element.querySelector('.kl-group-pin-bar') as HTMLElement).hidden).toBe(true);
  expect(mine.text).toBe('My reply');expect(h.request.mock.calls.filter(([method])=>method!=='GET')).toEqual([]);
  expect(presentation.project(h.group,undefined,{...mine,text:null,deletedAt:2})?.text).toBeNull();
  presentation.clear();
  expect(new GroupMessagePresentation(storage,101,'https://group.test').project(h.group,undefined,mine)?.text).toBe('My reply');
});

it("opens the compact message menu from the keyboard and returns focus to its trigger", async () => {
  const { bubbles, menu, request } = await setup(false, true);
  const row = bubbles[1]!.closest<HTMLElement>(".kl-group-message")!;
  expect(row.hasAttribute("data-grouped")).toBe(true);
  expect(row.querySelector<HTMLButtonElement>(".kl-social-name")!.tabIndex).toBe(-1);
  const more = button(row, "Message options");
  bubbles[1]!.focus();
  bubbles[1]!.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
  expect(document.activeElement).toBe(more);
  more.click();
  expect(menu.hidden).toBe(false);
  expect(more.getAttribute("aria-expanded")).toBe("true");
  expect(button(menu, "Copy message")).not.toBeNull();
  menu.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
  expect(menu.hidden).toBe(true);
  expect(more.getAttribute("aria-expanded")).toBe("false");
  expect(document.activeElement).toBe(more);
  for (const opener of [more, bubbles[1]!]) {
    if (opener === more) more.click();
    else opener.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true }));
    button(menu, "Delete message").click();
    const review = row.querySelector<HTMLElement>(".kl-social-confirm")!;
    expect(document.activeElement).toBe(button(review, "Cancel"));
    button(review, "Cancel").click();
    expect(review.isConnected).toBe(false);
    expect(document.activeElement).toBe(opener);
  }
  expect(request.mock.calls.every(([method]) => method === "GET")).toBe(true);
});

it("keeps history tools behind one disclosure, with Escape focus and existing access checks", async () => {
  const archive = vi.spyOn(ThreadHistoryArchivePanel.prototype, "open").mockImplementation(() => {});
  const restore = vi.spyOn(ThreadHistoryRestorePanel.prototype, "open").mockImplementation(() => {});
  const timeline = vi.spyOn(ThreadHistoryTimelinePanel.prototype, "open").mockImplementation(() => {});
  const { thread, ui } = await setup();
  const tools = thread.element.querySelector<HTMLDetailsElement>(".kl-group-history-tools")!;
  const summary = tools.querySelector("summary")!;
  const [save, copies, combined] = [...tools.querySelectorAll("button")];
  expect(tools.open).toBe(false);
  tools.open = true; save!.focus();
  save!.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
  expect(tools.open).toBe(false); expect(document.activeElement).toBe(summary);
  for (const action of [save, copies, combined]) { tools.open = true; action!.click(); expect(tools.open).toBe(false); }
  expect(archive).toHaveBeenCalledOnce(); expect(archive.mock.calls[0]![3]).toBe(summary);
  expect(restore).toHaveBeenCalledOnce(); expect(restore.mock.calls[0]![3]).toBe(summary);
  expect(timeline).toHaveBeenCalledOnce(); expect(timeline.mock.calls[0]![1].focus).toBe(summary);
  expect(archive.mock.calls[0]![2]()).toBe(true);
  Object.defineProperty(ui.options.client, "connected", { value: false, configurable: true });
  save!.click(); combined!.click(); copies!.click();
  expect(archive).toHaveBeenCalledOnce(); expect(timeline).toHaveBeenCalledOnce(); expect(restore).toHaveBeenCalledTimes(2);
  tools.open = true; thread.pause(); expect(tools.open).toBe(false);
  save!.click(); copies!.click(); combined!.click();
  expect(restore).toHaveBeenCalledTimes(2); expect(archive.mock.calls[0]![2]()).toBe(false);
});

it("keeps a confirmed group pin when an older refresh arrives afterwards", async () => {
  const { thread, group, messages, request, menu } = await setup(true, true);
  const old = { ...group, pinRevision: 0, pinnedMessage: null };
  request.mockImplementation(async (method, path) => {
    if (method === "PUT") return { pinRevision: 1, pinnedMessage: messages[0] };
    if (path === "/v1/groups/g") return old;
    return { items: [], nextCursor: null };
  });
  button(thread.element, "Message options").click();
  button(menu, "Pin message").click();
  await vi.waitFor(() => expect(group.pinRevision).toBe(1));
  await thread.updates();
  expect(group.pinnedMessage?.id).toBe(messages[0]!.id);
  expect(thread.element.querySelector<HTMLElement>(".kl-group-pin-row")!.hidden).toBe(false);
});

it("shares a pin, loads its original with context, retains the reply draft, and handles deletion", async () => {
  const { thread, group, messages, bubbles, menu, request, draft } = await setup(true);
  const pinned: CloudMessage = { ...messages[0]!, id: "older", sequence: 30, text: "A long original message ".repeat(60) };
  let deleted = false;
  request.mockImplementation(async (method: string, path?: string) => {
    if (method === "PUT") return { pinRevision: 1, pinnedMessage: pinned };
    if (path?.endsWith("/messages/older")) { if (deleted) throw new CloudError("unavailable", 404); return pinned; }
    if (path?.includes("cursor=31")) return { items: [pinned], nextCursor: null };
    if (path === "/v1/groups/g") return group;
    return { items: messages, nextCursor: null };
  });
  bubbles[0]!.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true }));
  button(menu, "Pin message").click();
  await vi.waitFor(() => expect(thread.element.querySelector<HTMLElement>(".kl-group-pin-row")!.hidden).toBe(false));
  const bar = thread.element.querySelector<HTMLButtonElement>(".kl-group-pin-bar")!; bar.click();
  await vi.waitFor(() => expect(thread.element.querySelector('[data-message-id="older"][data-highlight="true"]')).not.toBeNull());
  expect(draft.text).toBe("Draft");
  thread.element.querySelector(".kl-group-history")!.dispatchEvent(new Event("scroll"));
  expect(thread.options.readUntil).not.toHaveBeenCalled();
  expect(thread.element.querySelector<HTMLElement>(".kl-group-new")!.hidden).toBe(false);
  deleted = true; bar.click();
  await vi.waitFor(() => expect(thread.element.querySelector(".kl-group-pin-status")!.textContent).toContain("no longer available"));
  expect(button(thread.element, "Unpin message").hidden).toBe(false);
  thread.element.querySelector<HTMLButtonElement>(".kl-group-new")!.click();
  await vi.waitFor(() => expect(thread.element.querySelector('[data-message-id="m0"]')).not.toBeNull());
  expect(draft.text).toBe("Draft");
});

it("does not offer pin actions to ordinary members or on servers without the feature", async () => {
  const member = await setup(true); member.group.members[0]!.role = "member";
  const legacy = await setup();
  for (const current of [member, legacy]) {
    current.bubbles[0]!.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true }));
    expect(button(current.menu, "Pin message")).toBeNull();
  }
});

it("reveals one message's quick actions on tap, quotes a reply and copies the full original message", async () => {
  const { thread, bubbles, draft, errors } = await setup();
  const write = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
  expect(thread.element.querySelector(".kl-social-menu")).toBeNull();
  expect(thread.element.querySelector("[data-actions]")).toBeNull();
  bubbles[0]!.click(); expect(bubbles[0]!.closest<HTMLElement>(".kl-group-message")?.dataset.actions).toBe("true");
  bubbles[1]!.click(); expect(bubbles[0]!.closest<HTMLElement>(".kl-group-message")?.dataset.actions).toBeUndefined();
  expect(bubbles[1]!.closest<HTMLElement>(".kl-group-message")?.dataset.actions).toBe("true");
  button(bubbles[0]!.parentElement!, "Reply to message").click();
  expect(draft.text).toBe("> Reply to Snowy: Hello there\nDraft");
  button(bubbles[1]!.parentElement!, "Reply to message").click();
  expect(draft.text).toBe("> Reply to Kiki: My reply\nDraft");
  button(bubbles[0]!.parentElement!, "Copy message").click();
  await vi.waitFor(() => expect(write).toHaveBeenCalledWith("Hello there")); expect(errors).toEqual([]);
});

it("opens safety actions by context menu and keyboard, preserving ownership permissions and focus", async () => {
  const { bubbles, menu, report } = await setup();
  bubbles[0]!.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true }));
  expect(menu.hidden).toBe(false); expect(button(menu, "Delete message")).not.toBeNull();
  expect(button(menu, "Block in Cloud")).not.toBeNull(); button(menu, "Report").click();
  expect(report).toHaveBeenCalledWith(bubbles[0]!.closest(".kl-group-message"), "m0"); expect(menu.hidden).toBe(true);
  bubbles[1]!.dispatchEvent(new KeyboardEvent("keydown", { key: "F10", shiftKey: true, bubbles: true }));
  expect(menu.hidden).toBe(false); expect(button(menu, "Report")).toBeNull();
  menu.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  expect(menu.hidden).toBe(true); expect(document.activeElement).toBe(bubbles[1]);
});

it("cancels long press on scrolling, movement and pause, and suppresses the click after a completed hold", async () => {
  const { thread, bubbles, menu } = await setup(); vi.useFakeTimers();
  const down = () => bubbles[0]!.dispatchEvent(new PointerEvent("pointerdown", { pointerType: "touch", button: 0, clientX: 10, clientY: 10, bubbles: true }));
  down(); bubbles[0]!.dispatchEvent(new PointerEvent("pointermove", { pointerType: "touch", clientX: 10, clientY: 35, bubbles: true }));
  await vi.advanceTimersByTimeAsync(600); expect(menu.hidden).toBe(true);
  down(); thread.element.querySelector(".kl-group-history")!.dispatchEvent(new Event("scroll"));
  await vi.advanceTimersByTimeAsync(600); expect(menu.hidden).toBe(true);
  down(); thread.pause(); await vi.advanceTimersByTimeAsync(600); expect(menu.hidden).toBe(true);
  thread.resume(); down(); await vi.advanceTimersByTimeAsync(550); expect(menu.hidden).toBe(false);
  bubbles[0]!.click(); expect(menu.hidden).toBe(false); expect(bubbles[0]!.closest<HTMLElement>(".kl-group-message")?.dataset.actions).toBeUndefined();
  thread.stop(); expect(thread.element.querySelector(".kl-group-message-menu")).toBeNull();
});

it("sends the shared quote format, cancels cleanly and retains an excerpt when the original is removed", async () => {
  const { thread, bubbles, draft, request, group, messages } = await setup();
  const composer = thread.element.querySelector<HTMLTextAreaElement>("textarea")!;
  button(bubbles[0]!.parentElement!, "Reply to message").click();
  expect(composer.value).toBe("Draft"); expect(thread.element.querySelector(".kl-composer-reply .kl-message-reply-author")!.textContent).toBe("Snowy");
  button(thread.element, "Cancel reply").click(); expect(draft.text).toBe("Draft");
  expect(thread.element.querySelector<HTMLElement>(".kl-composer-reply")!.hidden).toBe(true);
  button(bubbles[0]!.parentElement!, "Reply to message").click();
  composer.value = "Answer " + "long ".repeat(300); composer.dispatchEvent(new Event("input"));
  const text = draft.text;
  request.mockImplementation(async (method: string, path?: string) => {
    if (method === "POST") return { ...messages[1]!, id: "sent", sequence: 3, text };
    if (path === "/v1/groups/g") return group;
    return { items: [], removedIds: ["m0"], nextCursor: null };
  });
  await thread.send();
  expect(request).toHaveBeenCalledWith("POST", "/v1/conversations/c/messages", expect.objectContaining({ text }));
  expect(text.startsWith("> Reply to Snowy: Hello there\nAnswer")).toBe(true);
  const sent = thread.element.querySelector<HTMLElement>('[data-message-id="sent"]')!;
  expect(sent.querySelector(".kl-message-reply-author")!.textContent).toBe("Snowy");
  expect(sent.querySelector(".kl-message-reply-excerpt")!.textContent).toBe("Hello there");
  await vi.waitFor(() => expect(bubbles[0]!.textContent).toBe("Message removed"));
  expect(bubbles[0]!.parentElement!.querySelector(".kl-message-side-actions")).toBeNull();
  expect(thread.element.textContent).not.toMatch(/unverified quote/i); expect(draft.text).toBe("");
  expect(thread.element.querySelector<HTMLElement>(".kl-composer-reply")!.hidden).toBe(true);
});

it("retains a reply after a failed send and clears the same paused/resumed draft after success", async () => {
  const { thread, bubbles, draft, request, group, messages } = await setup();
  button(bubbles[0]!.parentElement!, "Reply to message").click(); const saved = draft.text;
  request.mockRejectedValueOnce(new Error("Offline")); await expect(thread.send()).rejects.toThrow("Offline");
  expect(draft.text).toBe(saved); expect(thread.element.querySelector<HTMLElement>(".kl-composer-reply")!.hidden).toBe(false);
  let resolve!: (message: unknown) => void;
  request.mockImplementation(async (method: string, path?: string) => method === "POST" ? new Promise(done => { resolve = done; }) : path === "/v1/groups/g" ? group : { items: [], nextCursor: null });
  const pending = thread.send(); thread.pause(); thread.resume();
  resolve({ ...messages[1]!, id: "sent", sequence: 3, text: saved }); await pending;
  expect(draft.text).toBe(""); expect(thread.element.querySelector<HTMLTextAreaElement>("textarea")!.value).toBe("");
  expect(thread.element.querySelector<HTMLElement>(".kl-composer-reply")!.hidden).toBe(true);
});

function deferred<T>() {
  let resolve!: (value: T) => void, reject!: (error: Error) => void;
  const promise = new Promise<T>((done, fail) => { resolve = done; reject = fail; });
  return { promise, resolve, reject };
}
function typeDraft(thread: CloudGroupThread, text: string): HTMLTextAreaElement {
  const input = thread.element.querySelector<HTMLTextAreaElement>("textarea")!;
  input.value = text; input.dispatchEvent(new Event("input")); return input;
}

it.each(["Draft", "Draft with more text", "An edited beginning"])("detaches a slow submission immediately and preserves the next draft: %s", async next => {
  const { thread, draft, request, group, messages } = await setup();
  const post = deferred<CloudMessage>();
  request.mockImplementation(async (method: string, path?: string) => method === "POST" ? post.promise : path === "/v1/groups/g" ? group : { items: [], nextCursor: null });
  const pending = thread.send();
  const input = thread.element.querySelector<HTMLTextAreaElement>("textarea")!;
  expect(input.value).toBe(""); expect(draft.text).toBe("");
  expect(thread.element.querySelector(".kl-composer-count")!.textContent).toBe("0 / 4000");
  expect(document.activeElement).toBe(input);
  expect(draft.clientId).not.toBe("draft-id");
  const nextClientId = draft.clientId;
  typeDraft(thread, next); input.setSelectionRange(1, 3);
  input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
  await thread.send();
  expect(request.mock.calls.filter(([method]) => method === "POST")).toHaveLength(1);
  const elsewhere = document.createElement("button"); document.body.append(elsewhere); elsewhere.focus();
  post.resolve({ ...messages[1]!, id: "sent", sequence: 3, text: "Draft" }); await pending;
  expect(input.value).toBe(next); expect(draft.text).toBe(next);
  expect(input.selectionStart).toBe(1); expect(input.selectionEnd).toBe(3);
  expect(document.activeElement).toBe(elsewhere);
  request.mockImplementation(async (method: string, path?: string) => method === "POST" ? { ...messages[1]!, id: "next", sequence: 4, text: next } : path === "/v1/groups/g" ? group : { items: [], nextCursor: null });
  await thread.send();
  expect(request).toHaveBeenCalledWith("POST", "/v1/conversations/c/messages", expect.objectContaining({ text: next, clientId: nextClientId }));
});

it("restores an untouched failed submission and retries with its original id", async () => {
  const { thread, draft, request, group, messages } = await setup();
  request.mockRejectedValueOnce(new Error("Response lost"));
  await expect(thread.send()).rejects.toThrow("Response lost");
  expect(draft).toEqual({ text: "Draft", clientId: "draft-id" });
  expect(button(thread.element, "Retry")).not.toBeNull();
  request.mockImplementation(async (method: string, path?: string) => method === "POST" ? { ...messages[1]!, id: "sent", sequence: 3, text: "Draft" } : path === "/v1/groups/g" ? group : { items: [], nextCursor: null });
  button(thread.element, "Retry").click();
  await vi.waitFor(() => expect(thread.element.querySelector('[data-message-id="sent"]')).not.toBeNull());
  const posts = request.mock.calls.filter(([method]) => method === "POST");
  expect(posts).toHaveLength(2);
  for (const call of posts) expect(call).toEqual(["POST", "/v1/conversations/c/messages", expect.objectContaining({ text: "Draft", clientId: "draft-id" })]);
  expect(draft.text).toBe(""); expect(button(thread.element, "Retry")).toBeNull();
});

it("keeps a failed message separate from a newer draft and retries it without consuming that draft", async () => {
  const { thread, draft, request, group, messages } = await setup();
  const post = deferred<CloudMessage>();
  request.mockImplementation(async (method: string, path?: string) => method === "POST" ? post.promise : path === "/v1/groups/g" ? group : { items: [], nextCursor: null });
  const pending = thread.send(); const failed = expect(pending).rejects.toThrow("Offline");
  const nextId = draft.clientId, input = typeDraft(thread, "Next message");
  post.reject(new Error("Offline")); await failed;
  expect(input.value).toBe("Next message"); expect(draft).toEqual({ text: "Next message", clientId: nextId });
  expect(thread.element.textContent).toContain("Message not confirmed: Draft");
  const retry = deferred<CloudMessage>();
  request.mockImplementation(async (method: string, path?: string) => method === "POST" ? retry.promise : path === "/v1/groups/g" ? group : { items: [], nextCursor: null });
  button(thread.element, "Retry").click();
  expect(input.value).toBe("Next message");
  expect(request).toHaveBeenLastCalledWith("POST", "/v1/conversations/c/messages", expect.objectContaining({ text: "Draft", clientId: "draft-id" }));
  typeDraft(thread, "Next message updated");
  retry.resolve({ ...messages[1]!, id: "sent", sequence: 3, text: "Draft" });
  await vi.waitFor(() => expect(button(thread.element, "Retry")).toBeNull());
  expect(draft.text).toBe("Next message updated"); expect(draft.clientId).toBe(nextId);
  request.mockImplementation(async (method: string, path?: string) => method === "POST" ? { ...messages[1]!, id: "next", sequence: 4, text: draft.text } : path === "/v1/groups/g" ? group : { items: [], nextCursor: null });
  await thread.send();
  expect(request).toHaveBeenCalledWith("POST", "/v1/conversations/c/messages", expect.objectContaining({ text: "Next message updated", clientId: nextId }));
  expect(nextId).not.toBe("draft-id");
});

it("does not restore a failed submission over a draft that was typed and deliberately cleared", async () => {
  const { thread, draft, request } = await setup();
  const post = deferred<CloudMessage>(); request.mockImplementation(async () => post.promise);
  const pending = thread.send(), failed = expect(pending).rejects.toThrow("Offline");
  typeDraft(thread, "Changed my mind"); typeDraft(thread, "");
  post.reject(new Error("Offline")); await failed;
  expect(draft.text).toBe(""); expect(draft.clientId).not.toBe("draft-id");
  expect(button(thread.element, "Retry")).not.toBeNull();
});

it("allocates a distinct id when an unconfirmed restored message is edited", async () => {
  const { thread, draft, request, group, messages } = await setup();
  request.mockRejectedValueOnce(new Error("Response lost")); await expect(thread.send()).rejects.toThrow("Response lost");
  typeDraft(thread, "Draft edited"); const editedId = draft.clientId;
  expect(editedId).not.toBe("draft-id");
  request.mockImplementation(async (method: string, path?: string) => method === "POST" ? { ...messages[1]!, id: "edited", sequence: 3, text: "Draft edited" } : path === "/v1/groups/g" ? group : { items: [], nextCursor: null });
  await thread.send();
  expect(request).toHaveBeenCalledWith("POST", "/v1/conversations/c/messages", expect.objectContaining({ text: "Draft edited", clientId: editedId }));
  expect(button(thread.element, "Retry")).not.toBeNull();
  button(thread.element, "Retry").click();
  await vi.waitFor(() => expect(button(thread.element, "Retry")).toBeNull());
  expect(request).toHaveBeenCalledWith("POST", "/v1/conversations/c/messages", expect.objectContaining({ text: "Draft", clientId: "draft-id" }));
});

it("retains pending ownership and an original retry through thread recreation", async () => {
  const { thread, draft, request, group, messages, ui } = await setup();
  const post = deferred<CloudMessage>();
  request.mockImplementation(async (method: string, path?: string) => method === "POST" ? post.promise : path === "/v1/groups/g" ? group : { items: [], nextCursor: null });
  const pending = thread.send(), failed = expect(pending).rejects.toThrow("Offline");
  thread.stop(); thread.element.remove();
  const replacement = new CloudGroupThread(ui, group, draft, thread.options);
  document.body.append(replacement.element); disposers.push(() => replacement.stop());
  expect(replacement.element.querySelector<HTMLTextAreaElement>("textarea")!.value).toBe("");
  typeDraft(replacement, "New message"); await replacement.send();
  expect(request.mock.calls.filter(([method]) => method === "POST")).toHaveLength(1);
  post.reject(new Error("Offline")); await failed;
  expect(draft.text).toBe("New message"); expect(button(replacement.element, "Retry")).not.toBeNull();
  replacement.pause(); replacement.resume();
  request.mockImplementation(async (method: string, path?: string) => method === "POST" ? { ...messages[1]!, id: "sent", sequence: 3, text: "Draft" } : path === "/v1/groups/g" ? group : { items: [], nextCursor: null });
  button(replacement.element, "Retry").click();
  await vi.waitFor(() => expect(button(replacement.element, "Retry")).toBeNull());
  expect(draft.text).toBe("New message");
  expect(request).toHaveBeenCalledWith("POST", "/v1/conversations/c/messages", expect.objectContaining({ text: "Draft", clientId: "draft-id" }));
});

it("restores an untouched failed submission in a replacement thread", async () => {
  const { thread, draft, request, group, ui } = await setup();
  const post = deferred<CloudMessage>(); request.mockImplementation(async () => post.promise);
  const pending = thread.send(), failed = expect(pending).rejects.toThrow("Offline");
  thread.stop(); thread.element.remove();
  const replacement = new CloudGroupThread(ui, group, draft, thread.options);
  document.body.append(replacement.element); disposers.push(() => replacement.stop());
  post.reject(new Error("Offline")); await failed;
  expect(draft).toEqual({ text: "Draft", clientId: "draft-id" });
  expect(replacement.element.querySelector<HTMLTextAreaElement>("textarea")!.value).toBe("Draft");
  expect(button(replacement.element, "Send").disabled).toBe(false);
});

it("does not restore or offer a retry after an accepted message's history refresh fails", async () => {
  const { thread, draft, request, messages, errors } = await setup();
  request.mockImplementation(async (method: string) => {
    if (method === "POST") return { ...messages[1]!, id: "sent", sequence: 3, text: "Draft" };
    throw new Error("History unavailable");
  });
  await expect(thread.send()).resolves.toBeUndefined();
  await vi.waitFor(() => expect(errors).toContainEqual(expect.objectContaining({ code: "sent_group_history_unavailable" })));
  expect(draft.text).toBe(""); expect(button(thread.element, "Retry")).toBeNull();
  expect(thread.element.querySelector('[data-message-id="sent"]')).not.toBeNull();
  await thread.send(); expect(request.mock.calls.filter(([method]) => method === "POST")).toHaveLength(1);
});

it("shows a confirmed group send at the tail before history responds and preserves later scrolling", async () => {
  const { thread, group, messages, request } = await setup();
  const list = thread.element.querySelector<HTMLElement>(".kl-group-history")!;
  Object.defineProperties(list, { scrollHeight: { value: 1000 }, clientHeight: { value: 200 } });
  list.scrollTop = 800;
  const refresh = deferred<typeof group>();
  request.mockImplementation(async (method, path) => method === "POST"
    ? { ...messages[1]!, id: "sent", sequence: 4 } : path === "/v1/groups/g" ? refresh.promise
    : { items: [{ ...messages[0]!, id: "gap", sequence: 3 }], nextCursor: null });
  let confirmed = false;
  const sending = thread.send().then(() => { confirmed = true; });
  try {
    await vi.waitFor(() => expect(list.querySelector('[data-message-id="sent"]')).not.toBeNull());
    expect(confirmed).toBe(true);
    expect(list.scrollTop).toBe(list.scrollHeight);
    list.scrollTop = 350;
  } finally { refresh.resolve(group); await sending; }
  await vi.waitFor(() => expect(list.querySelector('[data-message-id="gap"]')).not.toBeNull());
  expect(list.scrollTop).toBe(350);
});

it("keeps the reading position when the sender scrolls away while the write is pending", async () => {
  const { thread, group, messages, request } = await setup();
  const list = thread.element.querySelector<HTMLElement>(".kl-group-history")!;
  Object.defineProperties(list, { scrollHeight: { value: 1000 }, clientHeight: { value: 200 } });
  list.scrollTop = 800;
  const write = deferred<CloudMessage>();
  request.mockImplementation(async (method, path) => method === "POST" ? write.promise
    : path === "/v1/groups/g" ? group : { items: [], nextCursor: null });
  const pending = thread.send();
  list.scrollTop = 400;
  write.resolve({ ...messages[1]!, id: "sent", sequence: 3 });
  await pending;
  expect(list.scrollTop).toBe(400);
});

it("stops offering retries without changing an untouched restored draft's id", async () => {
  const { thread, draft, request, group, messages } = await setup();
  request.mockRejectedValueOnce(new Error("Response lost")); await expect(thread.send()).rejects.toThrow("Response lost");
  button(thread.element, "Stop retrying").click();
  expect(button(thread.element, "Retry")).toBeNull(); expect(draft).toEqual({ text: "Draft", clientId: "draft-id" });
  request.mockImplementation(async (method: string, path?: string) => method === "POST" ? { ...messages[1]!, id: "sent", sequence: 3, text: "Draft" } : path === "/v1/groups/g" ? group : { items: [], nextCursor: null });
  await thread.send();
  expect(request).toHaveBeenCalledWith("POST", "/v1/conversations/c/messages", expect.objectContaining({ text: "Draft", clientId: "draft-id" }));
});

it("uses a new id after editing a restored draft whose retry was dismissed", async () => {
  const { thread, draft, request } = await setup();
  request.mockRejectedValueOnce(new Error("Response lost")); await expect(thread.send()).rejects.toThrow("Response lost");
  button(thread.element, "Stop retrying").click(); typeDraft(thread, "Edited after dismissal");
  expect(draft.clientId).not.toBe("draft-id"); expect(button(thread.element, "Retry")).toBeNull();
});

it("keeps multiple unconfirmed messages behind one bounded recovery row and preserves the active draft", async () => {
  const { thread, draft, request } = await setup();
  request.mockRejectedValue(new Error("Offline"));
  await expect(thread.send()).rejects.toThrow("Offline");
  typeDraft(thread, "Second message"); await expect(thread.send()).rejects.toThrow("Offline");
  typeDraft(thread, "Newest draft"); const nextId = draft.clientId;
  expect(thread.element.querySelectorAll('button[aria-label="Retry"]')).toHaveLength(1);
  expect(thread.element.textContent).toContain("2 messages not confirmed: Draft");
  button(thread.element, "Stop retrying").click();
  expect(thread.element.textContent).toContain("Message not confirmed: Second message");
  expect(draft).toEqual({ text: "Newest draft", clientId: nextId });
  button(thread.element, "Stop retrying").click();
  expect(button(thread.element, "Retry")).toBeNull(); expect(draft).toEqual({ text: "Newest draft", clientId: nextId });
});

it("does not strand or restore accepted sends when the draft preview observer throws", async () => {
  const { thread, draft, request, group, messages } = await setup();
  const observerError = new Error("Inbox rendering failed");
  thread.options.draftChanged = () => { throw observerError; };
  const logged = vi.spyOn(console, "error").mockImplementation(() => {});
  request.mockImplementation(async (method: string, path?: string) => method === "POST" ? { ...messages[1]!, id: "sent", sequence: 3, text: "Draft" } : path === "/v1/groups/g" ? group : { items: [], nextCursor: null });
  const pending = thread.send();
  expect(draft.text).toBe(""); expect(thread.element.querySelector<HTMLTextAreaElement>("textarea")!.value).toBe("");
  await pending;
  expect(thread.element.querySelector('[data-message-id="sent"]')).not.toBeNull();
  expect(button(thread.element, "Retry")).toBeNull();
  typeDraft(thread, "Next message"); expect(button(thread.element, "Send").disabled).toBe(false);
  await thread.send(); expect(request.mock.calls.filter(([method]) => method === "POST")).toHaveLength(2);
  expect(logged).toHaveBeenCalledWith("[KikiLink:cloud-group] Draft observer failed", observerError);
});

it("retains a failed submission and releases pending ownership when its draft observer throws", async () => {
  const { thread, draft, request, group, messages } = await setup();
  thread.options.draftChanged = () => { throw new Error("Inbox rendering failed"); };
  vi.spyOn(console, "error").mockImplementation(() => {});
  request.mockRejectedValueOnce(new Error("Network unavailable"));
  await expect(thread.send()).rejects.toThrow("Network unavailable");
  expect(draft).toEqual({ text: "Draft", clientId: "draft-id" });
  expect(button(thread.element, "Send").disabled).toBe(false);
  expect(button(thread.element, "Retry").disabled).toBe(false);
  request.mockImplementation(async (method: string, path?: string) => method === "POST" ? { ...messages[1]!, id: "sent", sequence: 3, text: "Draft" } : path === "/v1/groups/g" ? group : { items: [], nextCursor: null });
  await thread.send(); expect(draft.text).toBe(""); expect(button(thread.element, "Retry")).toBeNull();
  const posts = request.mock.calls.filter(([method]) => method === "POST");
  expect(posts).toHaveLength(2);
  for (const call of posts) expect(call).toEqual(["POST", "/v1/conversations/c/messages", expect.objectContaining({ text: "Draft", clientId: "draft-id" })]);
});

it("pastes a group image into the draft and waits for Send before posting it", async () => {
  const { ui, request, thread, messages } = await setup(false, true, undefined, true);
  const id = crypto.randomUUID();
  const upload = vi.fn(async () => ({ id }));
  Object.assign(ui.options.client, { upload });
  request.mockImplementation(async (method, path) => {
    if (path === "/v1/me") return { memberNumber: 101 };
    if (method === "POST") return { ...messages[0], id: "m2", sequence: 3, text: "Draft", mediaIds: [id] };
    return { items: [], nextCursor: null };
  });
  const input = thread.element.querySelector<HTMLTextAreaElement>(".kl-group-input")!;
  const paste = (files: File[]) => {
    const event = new Event("paste", { bubbles: true, cancelable: true });
    Object.defineProperty(event, "clipboardData", { value: { files } });
    input.dispatchEvent(event);
    return event.defaultPrevented;
  };
  expect(paste([])).toBe(false);
  expect(paste([new File(["image"], "pasted.png", { type: "image/png" })])).toBe(true);
  await vi.waitFor(() => expect(thread.element.querySelector(".kl-group-attachment")).not.toBeNull());
  expect(input.value).toBe("Draft");
  expect(request.mock.calls.some(([method]) => method === "POST")).toBe(false);
  await thread.send();
  expect(request).toHaveBeenCalledWith("POST", "/v1/conversations/c/messages", expect.objectContaining({ text: "Draft", mediaIds: [id] }));
  expect(upload).toHaveBeenCalledOnce();
});
