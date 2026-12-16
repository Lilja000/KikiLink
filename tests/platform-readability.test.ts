// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { withTextScale } from "../src/modules/link-chat/styles";
import { setupPlatformView } from "./platform-view-fixture";

vi.mock("../src/core/distribution", async importOriginal => ({
  ...await importOriginal<typeof import("../src/core/distribution")>(),
  KIKILINK_PLATFORM_PREVIEW: true,
}));

afterEach(() => {
  document.body.replaceChildren();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("KikiLink text size and window controls", () => {
  it("scales fixed labels and shorthand fonts once without changing spacing or token sizes", () => {
    const styles = ".label{font-size:11px;width:11px}.row { font: 550 12px/18px system-ui; }" +
      ".title { font-size:var(--kl-type-lg); } .icon { font-size:0; }";
    const scaled = withTextScale(styles);
    expect(scaled).toContain("font-size:calc(11px + var(--kl-type-offset));width:11px");
    expect(scaled).toContain("font: 550 calc(12px + var(--kl-type-offset))/18px system-ui");
    expect(scaled).toContain(".title { font-size:var(--kl-type-lg); } .icon { font-size:0; }");
    expect(withTextScale(scaled)).toBe(scaled);
  });

  it("maximizes in place and restores the saved desktop position after resizing or reopening", async () => {
    vi.stubGlobal("innerWidth", 1440);
    vi.stubGlobal("innerHeight", 900);
    const { view, root, settings, area } = await setupPlatformView();
    try {
      const position = { x: 0.25, y: 0.75 };
      settings.update(draft => { draft.ui.panelPosition = position; });
      area("settings").click();
      window.dispatchEvent(new Event("resize"));
      const panel = root.querySelector<HTMLElement>(".kl-panel")!;
      const control = panel.querySelector<HTMLButtonElement>('[aria-label="Maximize window"]')!;
      const close = panel.querySelector('[aria-label="Close KikiLink"]')!;
      expect(control.nextElementSibling).toBe(close);
      expect(control.className).toBe(close.className);
      const { left, top } = panel.style;
      expect(left).toMatch(/px$/);
      control.focus();
      control.click();
      expect(root.activeElement).toBe(control);
      expect(panel.dataset.workspace).toBe("settings");
      expect(panel.dataset.maximized).toBe("true");
      expect(control.getAttribute("aria-label")).toBe("Restore window");
      view.close();
      await view.open();
      window.dispatchEvent(new Event("resize"));
      expect(panel.style.left).toBe("");
      expect(panel.style.top).toBe("");
      control.click();
      expect(control.title).toBe("Maximize window");
      expect(panel.style.left).toBe(left);
      expect(panel.style.top).toBe(top);
      expect(settings.getSection("ui").panelPosition).toEqual(position);
    } finally {
      view.destroy();
    }
  });

  it("does not mark a tablet conversation as visible behind the large-text chat list", async () => {
    const { view, root, settings } = await setupPlatformView();
    try {
      const panel = root.querySelector<HTMLElement>(".kl-panel")!;
      vi.spyOn(panel, "clientWidth", "get").mockReturnValue(800);
      vi.spyOn(panel, "clientHeight", "get").mockReturnValue(900);
      for (const scale of ["large", "extra-large", "normal"] as const) {
        settings.update(draft => { draft.ui.textScale = scale; });
        expect(root.host.getAttribute("data-text-scale")).toBe(scale);
        await view.openChat(202, "Peer");
        expect(view.isActiveConversation(202)).toBe(true);
        root.querySelector<HTMLButtonElement>(".kl-back")!.click();
        expect(view.isActiveConversation(202)).toBe(scale === "normal");
      }
    } finally {
      view.destroy();
    }
  });
});
