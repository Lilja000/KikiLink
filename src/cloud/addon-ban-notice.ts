import { DEFAULT_SETTINGS, SETTINGS_KEY, sanitizeLauncherPosition, sanitizeSettings } from "../core/settings";
import { SettingsPersistence } from "../core/settings-persistence";
import { AccountKeyValueStorage } from "../storage/account-data-storage";
import { element } from "../utils/dom";
import { kikiIcon } from "../modules/link-chat/icons";
import { LauncherControl } from "../modules/link-chat/launcher-control";
import { applyWindowTheme, kikiEmblem } from "../modules/link-chat/window-theme";
import { CloudError } from "./client";
import { DIALOG_FRAME_STYLES, WINDOW_BASE_STYLES, WINDOW_BUTTON_STYLES } from "../modules/link-chat/styles";
import { ACTION_SIZE_STYLES } from "../modules/platform-shell/interaction-styles";
import { DIALOG_CLOSE_CONTROL_STYLES } from "../modules/platform-shell/dialog-close-control-styles";

export interface AddonBan {
  administrator: number;
  administratorName: string;
  issuedAt: number;
  expiresAt: number | null;
  reason: string;
  appeal?: { message: string; submittedAt: number; declinedAt: number | null };
}
export interface AccessRecord {
  memberNumber: number;
  serverNow: number;
  revision: string | null;
  ban: AddonBan | null;
}

function durationLabel(ban: AddonBan, russian: boolean): string {
  if (ban.expiresAt === null) return russian ? "Навсегда" : "Permanent";
  const minutes = (ban.expiresAt - ban.issuedAt) / 60000;
  const locale = russian ? "ru" : "en";
  const [amount, unit] = minutes % 1440 === 0 ? [minutes / 1440, "day"] :
    minutes % 60 === 0 ? [minutes / 60, "hour"] : [minutes, "minute"];
  return new Intl.NumberFormat(locale, { style: "unit", unit, unitDisplay: "long" }).format(amount);
}

function localEnd(expiresAt: number, russian: boolean): string {
  return new Date(expiresAt).toLocaleString(russian ? "ru" : "en", { dateStyle: "medium", timeStyle: "medium" });
}

export function banDuration(ban: AddonBan, russian = false): string {
  const duration = durationLabel(ban, russian);
  if (ban.expiresAt === null) return duration;
  return `${duration} · ${russian ? "до" : "until"} ${localEnd(ban.expiresAt, russian)}`;
}

const POSITION_KEY = "kikilink:access-launcher:v1";
const styles = `
:host { all: initial; }
${WINDOW_BASE_STYLES}
${WINDOW_BUTTON_STYLES}
${ACTION_SIZE_STYLES}
${DIALOG_FRAME_STYLES}
${DIALOG_CLOSE_CONTROL_STYLES}
.kl-launcher { z-index: 2147483600; }
.kl-launcher:focus-visible, .kl-text-button:focus-visible, textarea:focus-visible {
  outline: 2px solid var(--kl-accent); outline-offset: 2px;
}
.kl-dialog {
  position: fixed; z-index: 2147483601; top: 50%; left: 50%; transform: translate(-50%, -50%);
  display: grid; overflow-wrap: anywhere; outline: none;
}
.kl-brand-emblem {
  flex: none; width: 36px; height: 36px; border-radius: 9px;
  border: 1px solid var(--kl-border-strong);
}
.kl-dialog-title, p, dl, dd { margin: 0; }
.kl-dialog-subtitle { font-size: var(--kl-type-body); letter-spacing: normal; }
.kl-access-content {
  position: relative; min-height: 0; overflow-y: auto; overscroll-behavior: contain;
  scrollbar-width: thin; scrollbar-color: var(--kl-border-strong) transparent;
}
.kl-dialog-body { gap: 14px; line-height: 1.5; overflow: visible; }
.kl-reason {
  display: grid; gap: 5px; padding: 12px 14px; border: 1px solid var(--kl-border);
  border-radius: 10px; background: var(--kl-surface);
}
.kl-reason dt { font-weight: 650; color: var(--kl-muted); font-size: var(--kl-type-body); }
.kl-reason dd { white-space: pre-wrap; }
.kl-access-footer {
  display: flex; align-items: center; flex-wrap: wrap; gap: 14px;
  padding: 14px 18px; border-top: 1px solid var(--kl-border); background: var(--kl-input-bg);
}
.kl-access-time { display: flex; flex-wrap: wrap; gap: 12px 18px; }
.kl-access-footer .kl-text-button { margin-left: auto; }
.kl-access-footer [data-icon="chevron-down"] { transform: rotate(180deg); }
.kl-access-time > div { min-width: 0; display: grid; gap: 4px; }
.kl-access-time dt { display: flex; align-items: center; gap: 6px; color: var(--kl-muted); font-size: var(--kl-type-body); }
.kl-access-time .kl-icon { width: 15px; height: 15px; color: var(--kl-gold); }
.kl-access-time dd { font-weight: 600; font-variant-numeric: tabular-nums; }
.kl-text-button {
  display: inline-flex; align-items: center; justify-content: center; gap: 7px;
  min-height: var(--kl-action-height); border-radius: var(--kl-action-radius); text-decoration: none;
}
.kl-text-button .kl-icon { flex: none; width: var(--kl-action-icon-size); height: var(--kl-action-icon-size); }
.retry { justify-self: end; }
.kl-appeal { border-top: 1px solid var(--kl-border); gap: 12px; }
.kl-appeal textarea {
  width: 100%; padding: 10px 12px; resize: vertical; min-height: 90px;
  background: var(--kl-input-bg); color: var(--kl-text); border: 1px solid var(--kl-border-strong);
  border-radius: var(--kl-action-radius); line-height: 1.5;
}
.kl-appeal-actions { display: flex; flex-wrap: wrap; gap: 9px; justify-content: space-between; align-items: center; }
.kl-appeal-actions span { color: var(--kl-muted); font-size: var(--kl-type-body); }
.kl-appeal [role="status"]:empty { display: none; }
.kl-appeal [role="status"] { color: var(--kl-danger); }
.kl-appeal summary { cursor: pointer; font-weight: 650; }
.kl-appeal details p { margin-top: 8px; white-space: pre-wrap; }
:host([data-reduced-motion="true"]) button { transition: none; }
@media (max-width: 470px) {
  .kl-access-footer .kl-text-button, .kl-appeal-actions .kl-text-button { flex: 1 1 auto; }
}
@media (max-width: 440px), (max-height: 400px) {
  .kl-dialog-header, .kl-dialog-body, .kl-access-footer { padding: 12px 14px; }
  .kl-dialog { width: calc(100vw - 24px); max-width: 460px; max-height: calc(100dvh - 24px); }
}
`;

/** Intentionally independent of the disabled chat, settings UI and BC hooks. */
export class AddonNotice {
  readonly host = element("div");
  readonly #body = element("div", { className: "kl-access-content" });
  readonly #ru = navigator.language.toLowerCase().startsWith("ru");
  readonly #subtitle = element("div", { className: "kl-dialog-subtitle" });
  readonly #launcher = element("button", { className: "kl-launcher", type: "button", ariaLabel: "KikiLink" });
  readonly #panel: HTMLElement;
  #rendered: { revision: string; appeal: AddonBan["appeal"] } | undefined;
  #control: LauncherControl | undefined;
  readonly #resize = () => this.#control?.position();

  constructor(
    private readonly member: number,
    private readonly toggle: () => void,
    private readonly retry: () => void,
    private readonly submitAppeal: (revision: string, message: string) => Promise<AddonBan>,
  ) {
    this.host.id = "kikilink-access";
    const close = element("button", { className: "kl-icon-button", type: "button",
      ariaLabel: this.#ru ? "Закрыть" : "Close", onClick: () => this.close() }, kikiIcon("close"));
    this.#panel = element("section", { className: "kl-dialog", ariaLabel: "KikiLink", tabIndex: -1 },
      element("header", { className: "kl-dialog-header" }, kikiEmblem("kl-brand-emblem"),
        element("div", { className: "kl-dialog-heading" },
          element("h2", { className: "kl-dialog-title", text: "KikiLink" }), this.#subtitle), close), this.#body);
    this.#panel.id = "kikilink-access-dialog";
    this.#launcher.setAttribute("aria-controls", this.#panel.id);
    this.#panel.setAttribute("role", "dialog");
    this.#panel.hidden = true;
    this.#panel.addEventListener("keydown", event => {
      event.stopPropagation();
      if (event.key === "Escape") this.close();
    });
    this.host.attachShadow({ mode: "open" }).append(element("style", { text: styles }), this.#launcher, this.#panel);
  }

  get visible(): boolean { return !this.#panel.hidden; }

  mount(): void {
    if (!this.host.isConnected) document.body.append(this.host);
    if (this.#control) return;
    // Load only local appearance preferences. Dragging must not write normal settings or sync to BC.
    let storage: AccountKeyValueStorage | undefined;
    let ui = DEFAULT_SETTINGS.ui;
    let launcherPosition = ui.launcherPosition;
    try {
      storage = new AccountKeyValueStorage(this.member);
      const saved = new SettingsPersistence(storage, SETTINGS_KEY, DEFAULT_SETTINGS.schemaVersion).load();
      if (saved && typeof saved === "object" && "ui" in saved) ui = sanitizeSettings({ ui: saved.ui }).ui;
      launcherPosition = ui.launcherPosition;
      const raw = storage.getItem(POSITION_KEY);
      if (raw) launcherPosition = sanitizeLauncherPosition(JSON.parse(raw)) ?? launcherPosition;
    } catch { /* The in-memory position still works when storage is unavailable. */ }
    applyWindowTheme(this.host, ui);
    this.#control = new LauncherControl(this.#launcher, {
      layout: () => ({ launcherPosition, launcherSide: ui.launcherSide }),
      save: position => {
        launcherPosition = position;
        try { storage?.setItem(POSITION_KEY, JSON.stringify(position)); } catch { /* Session only. */ }
      },
      toggle: () => this.visible ? this.close() : this.toggle(),
    });
    this.#control.position();
    window.addEventListener("resize", this.#resize);
  }

  open(): void {
    this.mount();
    this.#panel.hidden = false;
    this.#launcher.setAttribute("aria-expanded", "true");
    this.#panel.focus({ preventScroll: true });
  }
  close(): void {
    if (this.#panel.matches(":focus-within")) this.#launcher.focus({ preventScroll: true });
    this.#panel.hidden = true;
    this.#launcher.setAttribute("aria-expanded", "false");
  }
  reset(): void {
    window.removeEventListener("resize", this.#resize);
    this.#control?.destroy();
    this.#control = undefined;
    this.close();
    this.#rendered = undefined;
    this.#body.replaceChildren();
    this.host.remove();
  }
  status(state: "checking" | "unavailable" | "verify"): void {
    this.#rendered = undefined;
    this.#subtitle.textContent = state === "checking" ? "" : this.#ru ? "Проверка доступа" : "Access check";
    const text = {
      checking: this.#ru ? "Проверяем доступ…" : "Checking access…",
      unavailable: this.#ru ? "Не удалось проверить доступ к KikiLink." : "Could not check KikiLink access.",
      verify: this.#ru ? "Доступ ограничен. Подтвердите аккаунт в Cloud, чтобы увидеть причину и срок бана." :
        "Access restricted. Verify your Cloud account to see the reason and duration.",
    }[state];
    const body = element("div", { className: "kl-dialog-body" }, element("p", { text }));
    body.setAttribute("role", "status");
    if (state !== "checking") body.append(element("button", { type: "button", className: "kl-text-button kl-text-button--primary retry",
      text: this.#ru ? "Проверить доступ" : "Check access", onClick: this.retry }));
    this.#body.replaceChildren(body);
  }
  showBan(ban: AddonBan, revision: string | null): void {
    // Keep an open draft and never let a late notice roll back a confirmed submission or decision.
    if (revision && this.#rendered?.revision === revision) {
      const previous = this.#rendered.appeal;
      if (!ban.appeal || (previous && (previous.declinedAt !== null || ban.appeal.declinedAt === null))) return;
    }
    this.#rendered = revision ? { revision, appeal: ban.appeal } : undefined;
    const ru = this.#ru;
    this.#subtitle.textContent = ru ? "Доступ ограничен" : "Access restricted";
    const admin = element("strong", { text: `${ban.administratorName} (#${ban.administrator})` });
    const reason = element("dd", { className: "reason", text: ban.reason });
    reason.dir = "auto";
    const details = element("div", { className: "kl-dialog-body" },
      element("p", {}, ru ? "Вы забанены администратором " : "You were banned by administrator ", admin, "."),
      element("dl", { className: "kl-reason" }, element("dt", { text: ru ? "Причина" : "Reason" }), reason));
    const duration = element("dl", { className: "kl-access-time" },
      element("div", {}, element("dt", {}, kikiIcon("clock"), ru ? "Срок бана" : "Duration"),
        element("dd", { text: durationLabel(ban, ru) })));
    if (ban.expiresAt !== null) {
      const end = element("time", { text: localEnd(ban.expiresAt, ru) });
      end.dateTime = new Date(ban.expiresAt).toISOString();
      duration.append(element("div", {}, element("dt", {}, kikiIcon("calendar"), ru ? "До" : "Ends"),
        element("dd", {}, end)));
    }
    const footer = element("div", { className: "kl-access-footer" }, duration);
    this.#body.replaceChildren(details, footer);
    this.#body.scrollTop = 0;
    if (!revision) return;
    const appeal = element("div", { className: "kl-dialog-body kl-appeal" });
    this.#body.append(appeal);
    if (ban.appeal) {
      const pending = ban.appeal.declinedAt === null;
      const state = ru ? (pending ? "Обращение на рассмотрении" : "Обращение отклонено")
        : (pending ? "Appeal pending review" : "Appeal declined");
      const message = element("p", { text: ban.appeal.message });
      message.dir = "auto";
      appeal.append(element("details", {}, element("summary", { text: state }), message));
      this.#body.scrollTop = this.#body.scrollHeight;
      return;
    }
    appeal.id = "kl-ban-appeal";
    appeal.hidden = true;
    const label = ru ? "Обжаловать бан" : "Appeal ban";
    const toggle = element("button", { className: "kl-text-button kl-text-button--primary", type: "button" },
      kikiIcon("mail"), label);
    toggle.setAttribute("aria-controls", appeal.id);
    toggle.setAttribute("aria-expanded", "false");
    toggle.addEventListener("click", () => {
      if (!appeal.hasChildNodes()) this.#buildAppeal(appeal, revision);
      appeal.hidden = !appeal.hidden;
      toggle.setAttribute("aria-expanded", String(!appeal.hidden));
      toggle.classList.toggle("kl-text-button--primary", appeal.hidden);
      if (appeal.hidden) toggle.replaceChildren(kikiIcon("mail"), label);
      else {
        toggle.replaceChildren(kikiIcon("chevron-down"), ru ? "Свернуть" : "Hide appeal");
        this.#body.scrollTop = appeal.offsetTop;
      }
    });
    footer.append(toggle);
  }

  #buildAppeal(appeal: HTMLElement, revision: string): void {
    const ru = this.#ru;
    const draft = element("textarea", { ariaLabel: ru ? "Текст обращения" : "Appeal message" });
    draft.maxLength = 1000;
    draft.rows = 4;
    draft.placeholder = ru ? "Почему стоит пересмотреть бан?" : "Why should this ban be reviewed?";
    const count = element("span", { text: "0 / 1000" });
    const status = element("p");
    status.setAttribute("role", "status");
    const send = element("button", { type: "button", className: "kl-text-button kl-text-button--primary",
      text: ru ? "Отправить" : "Submit appeal" });
    send.disabled = true;
    draft.addEventListener("input", () => {
      count.textContent = `${draft.value.length} / ${draft.maxLength}`;
      status.textContent = "";
      send.disabled = !draft.value.trim();
    });
    send.addEventListener("click", async () => {
      const message = draft.value.trim();
      if (!message || send.disabled || !this.#body.contains(send)) return;
      send.disabled = draft.readOnly = true;
      status.textContent = "";
      const label = send.textContent;
      send.textContent = ru ? "Отправка…" : "Sending…";
      try {
        const updated = await this.submitAppeal(revision, message);
        if (this.#body.contains(send)) this.showBan(updated, revision);
      } catch (error) {
        if (!this.#body.contains(send)) return;
        send.disabled = draft.readOnly = false;
        send.textContent = label;
        status.textContent = appealError(error, ru);
        if (!appeal.hidden) this.#body.scrollTop = this.#body.scrollHeight;
      }
    });
    appeal.append(element("p", { text: ru
      ? "Обращение увидит только администратор KikiLink. На каждый бан можно подать одно обращение."
      : "Only the KikiLink administrator can review your appeal. You can submit one appeal per ban." }),
      draft, element("div", { className: "kl-appeal-actions" }, count, send), status);
  }
}

function appealError(error: unknown, ru: boolean): string {
  if (error instanceof CloudError) {
    if (error.status === 400) return ru ? "Проверьте текст обращения." : "Check the text of your appeal.";
    if (error.status === 409) return ru ? "Статус бана изменился. Обновляем информацию…" : "Ban status changed. Refreshing…";
    if (error.status === 429) return ru ? "Слишком много попыток. Попробуйте через минуту." : "Too many attempts. Try again in a minute.";
    if (error.status === 403 || error.status === 404) return ru
      ? "Обжалование пока недоступно в Cloud. Попробуйте позже." : "Appeals are temporarily unavailable in Cloud. Try again later.";
  }
  return ru ? "Не удалось подтвердить отправку. Попробуйте ещё раз." : "Could not confirm submission. Please try again.";
}
