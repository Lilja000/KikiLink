import { element } from "../utils/dom";
import { kikiIcon } from "../modules/link-chat/icons";
import orbit from "../../design/branding/kikilink-orbit.webp";

export interface AddonBan {
  administrator: number;
  administratorName: string;
  issuedAt: number;
  expiresAt: number | null;
  reason: string;
}
export interface AccessRecord {
  memberNumber: number;
  serverNow: number;
  revision: string | null;
  ban: AddonBan | null;
}

export function banDuration(ban: AddonBan, russian = false): string {
  if (ban.expiresAt === null) return russian ? "Навсегда" : "Permanent";
  const minutes = (ban.expiresAt - ban.issuedAt) / 60000;
  const locale = russian ? "ru" : "en";
  const [amount, unit] = minutes % 1440 === 0 ? [minutes / 1440, "day"] :
    minutes % 60 === 0 ? [minutes / 60, "hour"] : [minutes, "minute"];
  const duration = new Intl.NumberFormat(locale, { style: "unit", unit, unitDisplay: "long" }).format(amount);
  const end = new Date(ban.expiresAt).toLocaleString(locale, { dateStyle: "medium", timeStyle: "medium" });
  return `${duration} · ${russian ? "до" : "until"} ${end}`;
}

const styles = `
:host { all:initial; color-scheme:dark; font:16px/1.5 system-ui,sans-serif; color:#f5eee3; }
* { box-sizing:border-box; }
[hidden] { display:none !important; }
button { font:inherit; font-weight:600; color:inherit; background:#1b1b1e; padding:6px 14px; cursor:pointer;
  border:1px solid #ffffff26; border-radius:8px; min-height:36px; }
button:hover { background:#29292c; }
button:focus-visible { outline:2px solid #e6bb76; outline-offset:2px; }
.launcher { position:fixed; right:max(20px,env(safe-area-inset-right)); bottom:max(20px,env(safe-area-inset-bottom));
  width:58px; height:58px; padding:0; border:none; background:transparent; border-radius:50%; z-index:2147483600; }
.launcher img { display:block; width:100%; height:100%; }
section { position:fixed; z-index:2147483601; top:50%; left:50%; transform:translate(-50%,-50%);
  width:min(440px,calc(100vw - 24px)); max-height:calc(100dvh - 24px); overflow:auto;
  padding:clamp(16px,4vw,24px); border:1px solid #ffffff24; border-radius:16px; background:#111113;
  box-shadow:0 12px 52px #0008; overflow-wrap:anywhere; }
header { display:flex; gap:10px; align-items:center; font-weight:650; font-size:19px; }
header svg { display:block; width:21px; height:21px; color:#f16a7b; fill:none; stroke:currentColor;
  stroke-width:1.75; stroke-linecap:round; stroke-linejoin:round; }
header button { display:grid; place-items:center; margin-left:auto; padding:0; width:36px; }
header button svg { width:18px; height:18px; color:inherit; }
p { margin:16px 0 0; }
.reason { padding:12px 14px; white-space:pre-wrap; background:#1c1c1f; border-left:3px solid #df5365; border-radius:6px; }
.duration { color:#edca8d; text-wrap:balance; }
.retry { margin-top:16px; }
`;

/** Intentionally independent of the disabled chat, settings and BC hooks. */
export class AddonNotice {
  readonly host = element("div");
  readonly #body = element("div");
  readonly #ru = navigator.language.toLowerCase().startsWith("ru");
  readonly #launcher = element("button", { className: "launcher", type: "button", ariaLabel: "KikiLink" },
    element("img", { src: orbit, alt: "" }));
  readonly #panel: HTMLElement;
  constructor(open: () => void, private readonly retry: () => void) {
    this.host.id = "kikilink-access";
    this.#launcher.addEventListener("click", open);
    const close = element("button", { type: "button", ariaLabel: this.#ru ? "Закрыть" : "Close",
      onClick: () => this.close() }, kikiIcon("close"));
    this.#panel = element("section", { ariaLabel: "KikiLink" },
      element("header", {}, kikiIcon("shield"), "KikiLink", close), this.#body);
    this.#panel.setAttribute("role", "dialog");
    this.#body.setAttribute("role", "status");
    this.#panel.hidden = true;
    this.#panel.addEventListener("keydown", event => {
      event.stopPropagation();
      if (event.key === "Escape") this.close();
    });
    this.host.attachShadow({ mode: "open" }).append(element("style", { text: styles }), this.#launcher, this.#panel);
  }

  get visible(): boolean { return !this.#panel.hidden; }
  mount(): void { if (!this.host.isConnected) document.body.append(this.host); }
  open(): void {
    this.mount();
    this.#panel.hidden = false;
    this.#panel.querySelector("button")?.focus({ preventScroll: true });
  }
  close(): void { this.#panel.hidden = true; }
  reset(): void {
    this.close();
    this.#body.replaceChildren();
    this.host.remove();
  }
  status(state: "checking" | "unavailable" | "verify"): void {
    const text = {
      checking: this.#ru ? "Проверяем доступ…" : "Checking access…",
      unavailable: this.#ru ? "Не удалось проверить доступ к KikiLink." : "Could not check KikiLink access.",
      verify: this.#ru ? "Доступ ограничен. Подтвердите аккаунт в Cloud, чтобы увидеть причину и срок бана." :
        "Access restricted. Verify your Cloud account to see the reason and duration.",
    }[state];
    this.#body.replaceChildren(element("p", { text }));
    if (state !== "checking") this.#body.append(element("button", { type: "button", className: "retry",
      text: this.#ru ? "Проверить доступ" : "Check access", onClick: this.retry }));
  }
  showBan(ban: AddonBan): void {
    const admin = `${ban.administratorName} (#${ban.administrator})`;
    this.#body.replaceChildren(
      element("p", { text: this.#ru ? `Вы забанены администратором ${admin} по причине:` :
        `You were banned by administrator ${admin} for the following reason:` }),
      element("p", { text: ban.reason, className: "reason" }),
      element("p", { className: "duration", text: (this.#ru ? "Срок бана — " : "Duration — ") + banDuration(ban, this.#ru) }),
    );
  }
}
