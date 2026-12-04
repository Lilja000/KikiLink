// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import type { CloudClient } from '../src/cloud/client';
import { MemoryKeyValueStorage } from '../src/core/settings';
import { ROOM_HISTORY_KEY, RoomHistory, type RoomVisit } from '../src/modules/platform-shell/room-history';
import { RoomsDirectory } from '../src/modules/platform-shell/rooms-directory';

const owner = 72385, origin = 'https://cloud.example.test';
function openHistory(items: RoomVisit[], client?: CloudClient) {
  const storage = new MemoryKeyValueStorage();
  storage.setItem(ROOM_HISTORY_KEY, JSON.stringify({ owner, items }));
  const history = new RoomHistory(storage, owner, () => true);
  const directory = new RoomsDirectory({
    currentRoom: document.createElement('section'), lobbies: document.createElement('section'),
    history, ...(client && { client }), current: () => true, openLobby: vi.fn(), openSpace: vi.fn(),
    activate: vi.fn(), create: vi.fn(),
  });
  document.body.append(directory.element);
  directory.setVisible(true, 'history');
  return { history, directory, results: directory.element.querySelector<HTMLElement>('.kl-room-history-results')! };
}
afterEach(() => { document.body.replaceChildren(); vi.useRealTimers(); });

it('keeps local history rows, scroll context and focused actions during polls and new visits', () => {
  vi.useFakeTimers();
  const at = Date.now();
  const items = Array.from({ length: 50 }, (_, i) => ({ kind: 'lobby' as const, name: 'Lobby ' + i, space: 'X' as const, at: at - i }));
  const { history, directory, results } = openHistory(items);
  const rows = [...results.children];
  const button = rows[30]!.querySelector('button')!;
  button.focus();
  const mutations = new MutationObserver(() => {});
  mutations.observe(results, { childList: true, subtree: true });
  try {
    vi.advanceTimersByTime(30_000);
    expect(mutations.takeRecords()).toHaveLength(0);
    expect(document.activeElement).toBe(button);
    expect([...results.children].every((row, i) => row === rows[i])).toBe(true);
    history.observe({ name: 'New lobby', space: 'X' });
    void directory.refreshHistory();
    expect(results.firstElementChild?.textContent).toContain('New lobby');
    expect(results.children[31]).toBe(rows[30]);
    expect(document.activeElement).toBe(button);
    expect(results.children.length).toBe(50);
  } finally { mutations.disconnect(); directory.destroy(); }
});

it('never leaves a private Space visible during revalidation and completes a read longer than the poll interval', async () => {
  vi.useFakeTimers();
  let resolveRead!: (value: { name: string; canRead: boolean; communityName: null }) => void;
  const lookup = vi.fn(async () => ({ name: 'Garden', canRead: true, communityName: null }));
  const client = {
    origin, memberNumber: owner, connected: true, subscribe: () => () => {}, retainEvents: () => () => {},
    request: async (_method: string, path: string) => path === '/v1/me' ? { memberNumber: owner, features: {} } : lookup(),
  } as unknown as CloudClient;
  const { directory, results } = openHistory([{ kind: 'space', origin, id: 'garden', at: Date.now() }], client);
  try {
    await vi.advanceTimersByTimeAsync(0);
    expect(results.textContent).toContain('Garden');
    lookup.mockImplementation(() => new Promise(resolve => { resolveRead = resolve; }));
    await vi.advanceTimersByTimeAsync(30_000);
    expect(results.textContent).not.toContain('Garden');
    expect(results.querySelector('.kl-room-history-skeleton')).not.toBeNull();
    await vi.advanceTimersByTimeAsync(30_000);
    expect(lookup).toHaveBeenCalledTimes(2);
    resolveRead({ name: 'Garden', canRead: false, communityName: null });
    await vi.advanceTimersByTimeAsync(0);
    expect(results.textContent).not.toContain('Garden');
    expect(results.textContent).toContain('No visits yet');
  } finally { directory.destroy(); }
});

it('shows and filters native visits while the first Cloud read is pending', async () => {
  vi.useFakeTimers();
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  const client = {
    memberNumber: owner, origin, connected: true, subscribe: () => () => {}, retainEvents: () => () => {},
    request: async (_method: string, path: string) => {
      if (path === '/v1/me') return { memberNumber: owner, features: {} };
      await pending;
      return { name: 'Garden', canRead: true, communityName: null };
    },
  } as unknown as CloudClient;
  const at = Date.now();
  const { directory, results } = openHistory([
    { kind: 'space', origin, id: 'garden', at },
    { kind: 'lobby', space: 'X', name: 'Library', at: at - 1 },
    { kind: 'lobby', space: 'X', name: 'Market', at: at - 2 },
  ], client);
  try {
    expect(results.textContent).toContain('Library');
    expect(results.textContent).toContain('Market');
    expect(results.textContent).not.toContain('Garden');
    expect(results.getAttribute('aria-busy')).toBe('true');
    const search = directory.element.querySelector<HTMLInputElement>('[type="search"]')!;
    search.value = 'Library'; search.dispatchEvent(new Event('input'));
    expect(results.textContent).not.toContain('Market');
    const library = results.firstElementChild;
    release();
    await vi.advanceTimersByTimeAsync(0);
    expect(results.firstElementChild).toBe(library);
    expect(results.getAttribute('aria-busy')).toBe('false');
    search.value = ''; search.dispatchEvent(new Event('input'));
    expect(results.textContent).toContain('Garden');
  } finally { directory.destroy(); }
});

it('hides Space names on access changes and ignores older successful replies after disconnection', async () => {
  vi.useFakeTimers();
  let notify!: (event: string) => void;
  const state = { connected: true };
  const waits: Array<(value: { canRead: boolean; name: string; communityName: null }) => void> = [];
  const lookup = vi.fn(async () => ({ canRead: true, name: 'Garden', communityName: null }));
  const client = {
    memberNumber: owner, origin, get connected() { return state.connected; },
    subscribe: (listener: (event: string) => void) => { notify = listener; return () => {}; },
    retainEvents: () => () => {},
    request: async (_method: string, path: string) => path === '/v1/me' ? { memberNumber: owner, features: {} } : lookup(),
  } as unknown as CloudClient;
  const { directory, results } = openHistory([
    { kind: 'space', origin, id: 'garden', at: Date.now() },
    { kind: 'lobby', space: 'X', name: 'Library', at: Date.now() - 1 },
  ], client);
  try {
    await vi.advanceTimersByTimeAsync(0);
    expect(results.textContent).toContain('Garden');
    lookup.mockImplementation(() => new Promise(resolve => { waits.push(resolve); }));
    notify('spaces');
    expect(results.textContent).not.toContain('Garden');
    await vi.advanceTimersByTimeAsync(0);
    notify('relationships');
    await vi.advanceTimersByTimeAsync(0);
    expect(waits).toHaveLength(2);
    state.connected = false;
    notify('connection');
    expect(results.textContent).toContain('Library');
    waits.forEach(resolve => resolve({ canRead: true, name: 'Garden', communityName: null }));
    await vi.advanceTimersByTimeAsync(0);
    expect(results.textContent).not.toContain('Garden');
    expect(directory.element.querySelector('.kl-room-history-status')?.textContent).toContain('Connect to Cloud');
  } finally { directory.destroy(); }
});

it('holds the local rows in a mixed history while masking Space metadata and reapplying the current search', async () => {
  vi.useFakeTimers();
  let release!: (row: { canRead: boolean; name: string; communityName: string }) => void;
  const lookup = vi.fn(async () => ({ canRead: true, name: 'Private garden', communityName: 'Private community' }));
  const client = { memberNumber: owner, origin, connected: true, subscribe: () => () => {}, retainEvents: () => () => {},
    request: async (_method: string, path: string) => path === '/v1/me' ? { memberNumber: owner, features: {} } : lookup(),
  } as unknown as CloudClient;
  const at = Date.now();
  const { directory, results } = openHistory([
    { kind: 'space', origin, id: 'garden', at },
    ...Array.from({ length: 25 }, (_, i) => ({ kind: 'lobby' as const, name: 'Lobby ' + i, at: at - 1 - i, space: 'X' as const })),
  ], client);
  try {
    await vi.advanceTimersByTimeAsync(0);
    const privateRow = results.firstElementChild as HTMLElement;
    const stable = results.children[12]!;
    const button = stable.querySelector('button')!;
    button.focus();
    vi.spyOn(privateRow, 'offsetHeight', 'get').mockReturnValue(78);
    lookup.mockImplementation(() => new Promise(resolve => { release = resolve; }));
    await vi.advanceTimersByTimeAsync(30_000);
    expect(results.children[12] === stable).toBe(true);
    expect(document.activeElement === button).toBe(true);
    expect(results.querySelectorAll('.kl-room-history-skeleton')).toHaveLength(1);
    expect((results.firstElementChild as HTMLElement).style.height).toBe('78px');
    privateRow.querySelector('button')!.click();
    expect(directory.options.openSpace).not.toHaveBeenCalled();
    expect(results.innerHTML).not.toMatch(/Private garden|Private community|Open Private|data-color="sage"/);
    const input = directory.element.querySelector<HTMLInputElement>('[type="search"]')!;
    input.value = 'Private garden'; input.dispatchEvent(new Event('input'));
    expect(results.querySelector('.kl-room-history-skeleton,.kl-room-history-row,.kl-room-history-empty')).toBeNull();
    input.value = 'Lobby 11'; input.dispatchEvent(new Event('input'));
    expect(results.textContent).toContain('Lobby 11');
    expect(results.children.length).toBe(1);
    release({ canRead: false, name: 'Private garden', communityName: 'Private community' });
    await vi.advanceTimersByTimeAsync(0);
    expect(results.children.length).toBe(1);
    expect(results.textContent).toContain('Lobby 11');
    expect(results.getAttribute('aria-busy')).toBe('false');
  } finally { directory.destroy(); }
});
