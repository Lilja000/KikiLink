import type { KikiLinkSettings } from "../../core/types";
import { element } from "../../utils/dom";
import KIKILINK_EMBLEM_DATA_URL from "../../../design/branding/kikilink-emblem.webp";

export function kikiEmblem(className: string): HTMLSpanElement {
  const image = element("img", { className: "kl-emblem-image" }) as HTMLImageElement;
  image.src = KIKILINK_EMBLEM_DATA_URL;
  image.alt = "";
  image.decoding = "async";
  image.draggable = false;
  return element("span", { className: `kl-emblem ${className}` }, image);
}

export function applyWindowTheme(host: HTMLElement, ui: KikiLinkSettings["ui"]): void {
  host.style.setProperty("--kl-launcher-size", `${ui.launcherSize}px`);
  host.style.setProperty("--kl-accent", ui.accent);
  host.style.setProperty("--kl-accent-strong", ui.accent);
  host.style.setProperty("--kl-accent-foreground", readableForeground(ui.accent));
  host.dataset.theme = ui.theme;
  host.dataset.density = ui.density;
  host.dataset.textScale = ui.textScale;
  host.dataset.homeLayout = ui.homeLayout;
  host.dataset.reducedMotion = String(ui.reducedMotion);

  // A Workshop palette only applies to the dark theme.
  const surfaces = ["--kl-bg", "--kl-panel-bg", "--kl-input-bg", "--kl-composer-bg", "--kl-surface"];
  for (const name of [...surfaces, "--kl-surface-2", "--kl-panel-art"]) host.style.removeProperty(name);
  if (ui.workshopPalette && ui.theme === "dark") {
    for (const name of surfaces) host.style.setProperty(name, ui.workshopPalette.primary);
    host.style.setProperty("--kl-surface-2", ui.workshopPalette.secondary);
    host.style.setProperty("--kl-panel-art", "none");
  }
}

function readableForeground(background: string): "#000000" | "#ffffff" {
  const channels = [1, 3, 5].map((index) => Number.parseInt(background.slice(index, index + 2), 16));
  const luminance = relativeLuminance(channels);
  return luminance > 0.179 ? "#000000" : "#ffffff";
}

function relativeLuminance(channels: number[]): number {
  const [red = 0, green = 0, blue = 0] = channels.map((value) => {
    const channel = value / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return red * 0.2126 + green * 0.7152 + blue * 0.0722;
}
