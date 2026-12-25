import type { KikiLinkSettings } from "../../core/types";
import { element } from "../../utils/dom";
import orbit from "../../../design/branding/kikilink-orbit.webp";

type Layout = Pick<KikiLinkSettings["ui"], "launcherPosition" | "launcherSide">;
interface LauncherOptions {
  layout(): Layout;
  save(position: { x: number; y: number }, side: Layout["launcherSide"]): void;
  toggle(): void;
  sideChanged?(side: Layout["launcherSide"]): void;
  menu?(): void;
}

/** The access notice shares the movable launcher, but has no menu or module shortcuts. */
export class LauncherControl {
  readonly #listeners = new AbortController();
  #drag: { id: number; x: number; y: number; left: number; top: number; moved: boolean } | undefined;
  #hold: ReturnType<typeof setTimeout> | undefined;
  #ignoreClick = false;
  #suppressUntil = 0;

  constructor(private readonly button: HTMLButtonElement, private readonly options: LauncherOptions) {
    const icon = element("img", { className: "kl-launcher-emblem", src: orbit, alt: "" });
    icon.draggable = false;
    button.prepend(icon);
    button.setAttribute("aria-haspopup", "dialog");
    button.setAttribute("aria-expanded", "false");
    const { signal } = this.#listeners;
    signal.addEventListener("abort", () => icon.remove());
    button.addEventListener("click", () => {
      if (this.#ignoreClick) { this.#ignoreClick = false; return; }
      if (Date.now() >= this.#suppressUntil) options.toggle();
    }, { signal });
    button.addEventListener("pointerdown", event => this.#start(event), { signal });
    button.addEventListener("pointermove", event => this.#move(event), { signal });
    button.addEventListener("pointerup", event => this.#end(event, true), { signal });
    button.addEventListener("touchend", event => {
      // On short screens a hold can open a menu button directly under the finger.
      // Cancel the generated click here, before the browser retargets it to the menu.
      if (this.#ignoreClick && event.cancelable) event.preventDefault();
    }, { signal, passive: false });
    button.addEventListener("pointercancel", event => this.#end(event, false), { signal });
    button.addEventListener("lostpointercapture", event => this.#end(event, false), { signal });
    button.addEventListener("contextmenu", event => {
      event.preventDefault();
      clearTimeout(this.#hold);
      if (!this.#drag?.moved) options.menu?.();
    }, { signal });
    if (options.menu) button.addEventListener("keydown", event => {
      if (event.key === "ContextMenu" || (event.key === "F10" && event.shiftKey)) {
        event.preventDefault();
        options.menu?.();
      }
    }, { signal });
  }

  #start(event: PointerEvent): void {
    if (event.button !== 0 || this.#drag) return;
    this.#ignoreClick = false;
    this.#suppressUntil = 0;
    const rect = this.button.getBoundingClientRect();
    this.#drag = { id: event.pointerId, x: event.clientX, y: event.clientY, left: rect.left, top: rect.top, moved: false };
    try { this.button.setPointerCapture(event.pointerId); } catch { /* The pointer may already be gone. */ }
    if (this.options.menu && (event.pointerType === "touch" || event.pointerType === "pen")) {
      this.#hold = setTimeout(() => {
        if (!this.#drag || this.#drag.moved) return;
        this.#release();
        this.#ignoreClick = true;
        this.#suppressUntil = Date.now() + 800;
        this.options.menu?.();
      }, 520);
    }
  }

  #move(event: PointerEvent): void {
    const drag = this.#drag;
    if (!drag || drag.id !== event.pointerId) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 5) return;
    clearTimeout(this.#hold);
    drag.moved = true;
    event.preventDefault();
    this.button.dataset.dragging = "true";
    this.#place(drag.left + dx, drag.top + dy);
  }

  #release(): void {
    clearTimeout(this.#hold);
    const drag = this.#drag;
    this.#drag = undefined;
    this.button.dataset.dragging = "false";
    if (drag) {
      try { this.button.releasePointerCapture(drag.id); } catch { /* Capture already ended. */ }
    }
  }

  #end(event: PointerEvent, commit: boolean): void {
    const drag = this.#drag;
    if (!drag || drag.id !== event.pointerId) return;
    this.#release();
    if (drag.moved) this.#suppressUntil = Date.now() + 500;
    if (!commit) { this.position(); return; }
    if (!drag.moved) {
      // Browsers can drop the next synthetic click after a fast touch drag.
      // Handle a completed tap here and consume its optional follow-up click.
      if (event.pointerType === "touch") {
        this.#suppressUntil = Date.now() + 500;
        this.options.toggle();
      }
      return;
    }
    const rect = this.button.getBoundingClientRect();
    const x = fraction(rect.left, window.innerWidth - rect.width);
    const y = fraction(rect.top, window.innerHeight - rect.height);
    this.options.save({ x, y }, x < 0.5 ? "left" : "right");
  }

  #side(side: Layout["launcherSide"]): void {
    this.button.dataset.side = side;
    this.options.sideChanged?.(side);
  }

  #place(left: number, top: number): void {
    const width = this.button.offsetWidth || 58;
    const height = this.button.offsetHeight || 58;
    const x = Math.max(0, Math.min(left, window.innerWidth - width));
    const y = Math.max(0, Math.min(top, window.innerHeight - height));
    const style = this.button.style;
    style.left = Math.round(x) + "px";
    style.top = Math.round(y) + "px";
    style.right = style.bottom = "auto";
    this.#side(x + width / 2 < window.innerWidth / 2 ? "left" : "right");
  }

  position(): void {
    const { launcherPosition, launcherSide } = this.options.layout();
    if (!launcherPosition) {
      for (const edge of ["left", "right", "top", "bottom"]) this.button.style.removeProperty(edge);
      this.#side(launcherSide);
      return;
    }
    this.#place(
      launcherPosition.x * Math.max(0, window.innerWidth - (this.button.offsetWidth || 58)),
      launcherPosition.y * Math.max(0, window.innerHeight - (this.button.offsetHeight || 58)),
    );
  }

  destroy(): void {
    this.#release();
    this.#listeners.abort();
  }
}

function fraction(value: number, available: number): number {
  return available <= 0 ? 0.5 : Math.min(1, Math.max(0, value / available));
}
