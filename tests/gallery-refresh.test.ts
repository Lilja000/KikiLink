// @vitest-environment happy-dom
import { expect, it, vi } from "vitest";
import { GalleryBrowser } from "../src/modules/platform-shell/gallery-browser";

it("only reports an empty device gallery after a successful read", () => {
  const grid = document.createElement("div"), count = document.createElement("span");
  const refresh = vi.fn();
  const gallery = new GalleryBrowser(grid, count, { add: vi.fn(), card: vi.fn(), refresh, remove: vi.fn(), changed: vi.fn() });
  try {
    gallery.loading(false);
    gallery.showDeviceImages();
    expect(grid.querySelector(".kl-gallery-empty")).toBeNull();
    expect(count.textContent).toBe("");
    gallery.setItems([], false, "Could not read device images.");
    expect(grid.querySelector(".kl-gallery-empty")).toBeNull();
    expect(count.textContent).toBe("");
    gallery.status.querySelector("button")!.click();
    expect(refresh).toHaveBeenCalledOnce();
    const source = gallery.toolbar.querySelector<HTMLSelectElement>('[aria-label="Image source"]')!;
    source.value = "direct";
    source.dispatchEvent(new Event("change"));
    expect(grid.textContent).toContain("No matching images");
    grid.querySelector("button")!.click();
    expect(grid.querySelector(".kl-gallery-empty")).toBeNull();
    gallery.setItems([], false);
    expect(grid.textContent).toContain("Your Gallery is empty");
    expect(count.textContent).toBe("0 of 0 images");
    gallery.clear();
    expect(count.textContent).toBe("");
  } finally { gallery.destroy(); }
});

it("keeps the empty gallery and its focused action mounted across background reads", () => {
  const grid = document.createElement("div");
  const gallery = new GalleryBrowser(grid, document.createElement("span"), {
    add: vi.fn(), card: vi.fn(), refresh: vi.fn(), remove: vi.fn(), changed: vi.fn(),
  });
  document.body.append(grid, gallery.status);
  try {
    gallery.loading(false);
    expect(gallery.status.textContent).toBe("Loading images…");
    gallery.setItems([], false);
    const add = grid.querySelector("button")!;
    add.focus();
    gallery.loading(false);
    expect(gallery.status.hidden).toBe(true);
    gallery.setItems([], false);
    expect(document.activeElement).toBe(add);
    gallery.loading(true);
    expect(gallery.status.textContent).toBe("Refreshing images…");
    gallery.failed("Could not read images");
    expect(gallery.status.querySelector("button")?.textContent).toBe("Retry");
    gallery.clear();
    gallery.loading(false);
    expect(gallery.status.textContent).toBe("Loading images…");
  } finally {
    gallery.destroy();
    grid.remove();
    gallery.status.remove();
  }
});
