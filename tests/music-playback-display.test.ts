// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from "vitest";
import { MemoryKeyValueStorage, SettingsStore } from "../src/core/settings";
import { setupPlatformView } from "./platform-view-fixture";

vi.mock("../src/core/distribution", async importOriginal => ({
  ...await importOriginal<typeof import("../src/core/distribution")>(),
  KIKILINK_PLATFORM_PREVIEW: true,
}));

afterEach(() => { document.body.replaceChildren(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

async function openMusic() {
  const storage = new MemoryKeyValueStorage();
  new SettingsStore(storage).update(draft => {
    draft.linkMusic.playlists = [
      { id: "main", name: "Night drive", tracks: [
        { id: "first", source: "url", locator: "https://example.com/one.mp3", title: "First song", addedAt: 1 },
        { id: "last", source: "url", locator: "https://example.com/two.mp3", title: "Last song", addedAt: 2 },
      ] },
      { id: "other", name: "Acoustic", tracks: [] },
    ];
  });
  const f = await setupPlatformView(undefined, [], undefined, undefined, storage);
  f.route("music").click();
  const lastTrack = await vi.waitFor(() => {
    const button = f.root.querySelector<HTMLButtonElement>('[data-track-id="last"] .kl-music-track-play');
    expect(button).toBeTruthy();
    return button!;
  });
  lastTrack.click();
  await vi.waitFor(() => expect(f.root.querySelector('.kl-music-now-card strong')?.textContent).toBe('Last song'));
  return f;
}

it("keeps the playing playlist in the system player when browsing another playlist", async () => {
  const session = { setActionHandler: vi.fn(), setPositionState: vi.fn(), metadata: null as MediaMetadataInit | null };
  const previous = Object.getOwnPropertyDescriptor(navigator, "mediaSession");
  Object.defineProperty(navigator, "mediaSession", { configurable: true, value: session });
  vi.stubGlobal("MediaMetadata", class { constructor(value: MediaMetadataInit) { Object.assign(this, value); } });
  const f = await openMusic();
  try {
    expect(session.metadata?.album).toBe("Night drive");
    const select = f.root.querySelector<HTMLSelectElement>(".kl-playlist-select")!;
    select.value = "other";
    select.dispatchEvent(new Event("change"));
    await vi.waitFor(() => expect(f.root.querySelector('[data-track-id="last"]')).toBeNull());
    expect(session.metadata).toMatchObject({ title: "Last song", album: "Night drive" });
  } finally {
    f.view.destroy();
    if (previous) Object.defineProperty(navigator, "mediaSession", previous);
    else Reflect.deleteProperty(navigator, "mediaSession");
  }
});

it("only announces the track that can actually play after the current one", async () => {
  const f = await openMusic();
  try {
    const next = f.root.querySelector<HTMLElement>(".kl-music-up-next")!;
    expect(next.hidden).toBe(true);
    const repeat = f.root.querySelector<HTMLButtonElement>('[aria-label="Repeat: off"]')!;
    repeat.click();
    await vi.waitFor(() => { expect(next.hidden).toBe(false); expect(next.querySelector("strong")?.textContent).toBe("First song"); });
    repeat.click();
    f.root.querySelector<HTMLButtonElement>('[aria-label="Shuffle"]')!.click();
    await vi.waitFor(() => expect(next.querySelector("strong")?.textContent).toBe("Last song"));
    const sleep = f.root.querySelector<HTMLSelectElement>(".kl-music-sleep")!;
    sleep.value = "end"; sleep.dispatchEvent(new Event("change"));
    expect(next.hidden).toBe(true);
    sleep.value = "off"; sleep.dispatchEvent(new Event("change"));
    expect(next.hidden).toBe(false);
  } finally { f.view.destroy(); }
});
