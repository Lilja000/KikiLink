// @vitest-environment happy-dom
import { expect, it, vi } from "vitest";
import { CloudClient } from "../src/cloud/client";
import { AlbumsPanel, type Album } from "../src/modules/platform-shell/albums-panel";
import { MediaViewer, type MediaViewerItem } from "../src/modules/platform-shell/media-viewer";

it("cancels a preview removed from the page and releases a late image", async () => {
  const viewer = new MediaViewer();
  const wrapper = document.createElement("section");
  wrapper.append(viewer.element);
  document.body.append(wrapper);

  const release = vi.fn();
  type Lease = Awaited<ReturnType<MediaViewerItem["load"]>>;
  let resolveImage!: (lease: Lease) => void;
  const pending = new Promise<Lease>(resolve => { resolveImage = resolve; });
  const load = vi.fn((_signal: AbortSignal) => pending);
  try {
    viewer.show(() => [{ id: "photo", title: "Photo", detail: "", load }], "photo");
    const [signal] = load.mock.calls[0]!;
    expect(viewer.element.open).toBe(true);
    wrapper.remove();

    await vi.waitFor(() => expect(signal.aborted).toBe(true));
    expect(viewer.element.open).toBe(false);
    resolveImage({ url: "blob:late", release });
    await vi.waitFor(() => expect(release).toHaveBeenCalledOnce());
    expect(viewer.element.querySelector("img")).toBeNull();
  } finally {
    viewer.destroy();
    wrapper.remove();
  }
});

it("releases a loaded image when its containing view is hidden", async () => {
  const viewer = new MediaViewer();
  const wrapper = document.createElement("section");
  wrapper.append(viewer.element);
  document.body.append(wrapper);
  const release = vi.fn();
  const load = async () => ({ url: "blob:current", release });
  try {
    viewer.show(() => [{ id: "photo", title: "Photo", detail: "", load }], "photo");
    await vi.waitFor(() => expect(viewer.element.querySelector("img")).not.toBeNull());
    wrapper.hidden = true;

    await vi.waitFor(() => expect(release).toHaveBeenCalledOnce());
    expect(viewer.element.open).toBe(false);
    expect(viewer.element.querySelector("img")).toBeNull();
  } finally {
    viewer.destroy();
    wrapper.remove();
  }
});

it("keeps a selected album preview open when another thumbnail fails and stops reviewing it after close", async () => {
  const memberNumber = 100;
  const cloud = new CloudClient({
    origin: "https://cloud.example.test", memberNumber, getMemberNumber: () => memberNumber,
    isBlocked: () => false, sendProof: vi.fn(), fetchImpl: vi.fn(),
  });
  vi.spyOn(cloud, "connected", "get").mockReturnValue(true);
  vi.spyOn(cloud, "retainEvents").mockReturnValue(() => {});
  const album: Album = {
    id: "album", contextType: "space", contextId: "space", title: "Album", description: "",
    refs: [{ id: "photo", caption: "First", spoiler: false }, { id: "broken", caption: "Second", spoiler: false }],
    revision: 1, canManage: false, visibility: "everyone",
  };
  const request = vi.spyOn(cloud, "request").mockImplementation(async (_method, path) => {
    if (path === "/v1/me") return { memberNumber, features: { albums: true } };
    if (path === "/v1/albums/album") return album;
    return { ...album, items: [album], limit: 8 };
  });
  const image = new Blob(["image"], { type: "image/webp" });
  let resolveSelected!: (blob: Blob) => void;
  let rejectThumbnail!: (reason: Error) => void;
  const selected = new Promise<Blob>(resolve => { resolveSelected = resolve; });
  const thumbnail = new Promise<Blob>((_resolve, reject) => { rejectThumbnail = reject; });
  const pendingSelected = vi.fn(() => selected);
  let delaySelected = false;
  vi.spyOn(cloud, "media").mockImplementation(async id => {
    if (id === "broken") return thumbnail;
    return delaySelected ? pendingSelected() : image;
  });

  const panel = new AlbumsPanel(cloud, { current: () => true, policy: () => "always" });
  document.body.append(panel.element);
  try {
    panel.open("space", "space");
    await panel.openItem(album.id);
    const photoButton = () => panel.element.querySelector<HTMLButtonElement>('.kl-al-view-dialog [aria-label="View image"]');
    await vi.waitFor(() => expect(photoButton()).not.toBeNull());
    delaySelected = true;
    photoButton()!.click();
    const viewer = panel.element.querySelector<HTMLDialogElement>(".kl-media-viewer")!;
    await vi.waitFor(() => expect(pendingSelected).toHaveBeenCalledOnce());

    rejectThumbnail(new Error("Thumbnail unavailable"));
    await vi.waitFor(() => expect(panel.element.textContent).toContain("Retry image"));
    expect(viewer.open).toBe(true);

    viewer.querySelector<HTMLButtonElement>('[aria-label="Close image viewer"]')!.click();
    const requestCount = request.mock.calls.length;
    resolveSelected(image);
    await new Promise(resolve => setTimeout(resolve, 0));
    expect(request).toHaveBeenCalledTimes(requestCount);
    expect(viewer.open).toBe(false);
  } finally {
    panel.destroy();
    panel.element.remove();
    cloud.destroy();
  }
});
