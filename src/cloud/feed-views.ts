import { kikiIcon } from "../modules/link-chat/icons";
import { element } from "./dom";
import type { CloudPost } from "./types";

export function showViewCount(footer: HTMLElement, count: number | undefined): void {
  if (count === undefined || !Number.isSafeInteger(count) || count < 0) return;
  let counter = footer.querySelector<HTMLElement>(".kl-feed-views");
  if (!counter) {
    counter = element("span", { className: "kl-feed-views", role: "img" }, kikiIcon("eye"), element("span"));
    footer.append(counter);
  }
  if (counter.lastElementChild?.textContent === String(count)) return;
  counter.lastElementChild!.textContent = String(count);
  counter.title = count === 1 ? "1 view" : `${count} views`;
  counter.setAttribute("aria-label", counter.title);
}

const dwellMs = 1000;
const batchWindowMs = 250;

/** One observer and one timer per open Feed. A fetch or quick scroll is not a view. */
export class FeedViews {
  #observer: IntersectionObserver | undefined;
  #visible = new Map<HTMLElement, number>();
  #timer: ReturnType<typeof setTimeout> | undefined;
  #sending = false;

  constructor(
    private readonly active: () => boolean,
    private readonly send: (ids: number[]) => Promise<void>,
  ) {}

  watch(card: HTMLElement, post: CloudPost, member: number): void {
    // Older Clouds omit these fields and don't accept view batches.
    if (post.viewed !== false || post.viewCount === undefined || post.author === member || post.hidden ||
        typeof IntersectionObserver === "undefined") return;
    this.#observer ??= new IntersectionObserver((entries, observer) => {
      if (observer !== this.#observer) return;
      for (const entry of entries) {
        const node = entry.target as HTMLElement;
        if (entry.isIntersecting && entry.intersectionRatio >= 0.25 && node.isConnected) {
          this.#visible.set(node, performance.now());
        } else {
          this.#visible.delete(node);
          // A cached Feed is detached as a unit and can be reopened later.
          if (!node.closest(".kl-feed-layout")) observer.unobserve(node);
        }
      }
      this.#schedule();
    }, { threshold: 0.25 });
    this.#observer.observe(card);
  }

  visibilityChanged(): void {
    clearTimeout(this.#timer);
    this.#timer = undefined;
    for (const node of this.#visible.keys()) this.#visible.set(node, performance.now());
    this.#schedule();
  }

  stop(): void {
    this.#observer?.disconnect();
    this.#observer = undefined;
    this.#visible.clear();
    clearTimeout(this.#timer);
    this.#timer = undefined;
  }

  #schedule(): void {
    if (this.#sending || this.#timer !== undefined || !this.#visible.size || document.hidden || !this.active()) return;
    const first = Math.min(...this.#visible.values());
    this.#timer = setTimeout(() => {
      this.#timer = undefined;
      void this.#flush();
    }, Math.ceil(first + dwellMs + batchWindowMs - performance.now()));
  }

  async #flush(): Promise<void> {
    if (document.hidden || !this.active()) return;
    const ids: number[] = [];
    const cutoff = performance.now() - dwellMs;
    for (const [node, since] of this.#visible) {
      if (since > cutoff) continue;
      this.#visible.delete(node);
      if (!node.isConnected || node.closest("[hidden]") || !node.getClientRects().length) continue;
      const root = node.getRootNode() as Document | ShadowRoot;
      const modal = root.querySelector("dialog[open]");
      if (modal && !node.contains(modal)) {
        const observer = this.#observer;
        modal.addEventListener("close", () => {
          if (observer && observer === this.#observer && node.isConnected) {
            observer.unobserve(node);
            observer.observe(node);
          }
        }, { once: true });
        continue;
      }
      this.#observer?.unobserve(node);
      ids.push(Number(node.dataset.postId));
      if (ids.length === 20) break;
    }
    if (ids.length) {
      this.#sending = true;
      try { await this.send(ids); }
      finally { this.#sending = false; }
    }
    this.#schedule();
  }
}
