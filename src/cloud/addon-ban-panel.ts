import { element } from "../utils/dom";
import { CloudError, type CloudClient } from "./client";
import { banDuration, type AccessRecord, type AddonBan } from "./addon-ban-notice";

interface Target extends AccessRecord { displayName: string | null }
interface Page { items: { memberNumber: number; ban: AddonBan }[]; next: number | null }
const route = "/v1/admin/addon-bans";
const note = (text: string) => element("p", { className: "kl-mod-note", text });
const button = (text: string, onClick: () => void, primary = false) => element("button", {
  type: "button", className: primary ? "kl-text-button kl-text-button--primary" : "kl-text-button", text, onClick,
});

/** Each decision is bound to the reviewed member and the server's last revision. */
export class AddonBanPanel {
  readonly element = element("section", { className: "kl-mod-page kl-platform-moderation kl-addon-bans" });
  readonly #body = element("div");
  readonly #status = note("");
  #controller: AbortController | undefined;
  #busy = false;
  constructor(readonly client: CloudClient) {
    this.#status.setAttribute("role", "status");
    this.element.append(element("header", { className: "kl-mod-header" },
      element("div", {}, element("h1", { text: "Addon bans" }),
        note("Manage access to KikiLink and review ban appeals."))), this.#status, this.#body);
  }
  show(): void {
    if (this.#controller || this.client.memberNumber !== 72385) return;
    this.#controller = new AbortController();
    this.#list();
  }
  hide(): void {
    if (!this.#controller) return;
    this.#controller.abort();
    this.#controller = undefined;
    this.#busy = false;
    this.#status.textContent = "";
    this.#body.replaceChildren();
  }
  async #load<T>(path: string, render: (result: T) => void, change?: object): Promise<void> {
    const signal = this.#controller?.signal;
    if (!signal || this.#busy || !this.element.isConnected) return;
    this.#busy = this.#body.inert = true;
    this.#status.textContent = change ? "Saving…" : "Checking access…";
    try {
      const result = await this.client.request<T>(change ? "PUT" : "GET", path, change, true, signal);
      if (signal.aborted || !this.client.connected) return;
      this.#status.textContent = "";
      render(result);
    } catch (error) {
      if (signal.aborted) return;
      const code = error instanceof CloudError ? error.code : "";
      if (code === "protected_member") this.#status.textContent = "This member is protected.";
      else if (code === "addon_ban_changed") this.#status.textContent = "The ban changed. Check this member again.";
      else if (code === "addon_admin_required" || !this.client.connected) {
        this.#status.textContent = "Connect to Cloud with the administrator account.";
        this.#body.replaceChildren(button("Retry", () => this.#list()));
      } else this.#status.textContent = change ? "Change unconfirmed. Check this member again." : "Could not load bans. Try again.";
    } finally {
      if (!signal.aborted) this.#busy = this.#body.inert = false;
    }
  }
  #lookup(number: number): void {
    void this.#load<Target>(`${route}/${number}`, target => this.#detail(target));
  }
  #list(after = 0): void {
    const input = element("input", { ariaLabel: "BC member number" });
    input.inputMode = "numeric";
    input.placeholder = "BC member number";
    const lookup = () => {
      const id = input.value.trim().replace(/^#/, "");
      if (!/^[1-9]\d*$/u.test(id) || !Number.isSafeInteger(Number(id))) {
        this.#status.textContent = "Enter a valid BC member number.";
        input.focus();
        return;
      }
      this.#lookup(Number(id));
    };
    input.addEventListener("keydown", event => {
      if (event.key === "Enter") { event.preventDefault(); event.stopPropagation(); lookup(); }
    });
    const list = element("div", { className: "kl-mod-list" });
    this.#body.replaceChildren(element("div", { className: "kl-mod-toolbar" }, input,
      button("Check member", lookup, true), button("Refresh", () => this.#list())),
      element("h3", { text: "Active bans" }), list);
    void this.#load<Page>(`${route}?after=${after}`, page => {
      for (const { memberNumber, ban } of page.items) {
        const pending = ban.appeal?.declinedAt === null;
        list.append(element("article", { className: "kl-mod-row" }, element("div", { className: "kl-mod-main" },
          element("h3", { text: `#${memberNumber}` }), note(banDuration(ban)), element("p", { text: ban.reason }),
          ban.appeal && !pending ? note("Appeal declined") : null),
          button(pending ? "Review appeal" : "Review", () => this.#lookup(memberNumber), pending)));
      }
      if (!page.items.length) list.append(note("No active bans on this page."));
      if (after) list.append(button("First page", () => this.#list()));
      if (page.next !== null) list.append(button("Next page", () => this.#list(page.next!)));
    });
  }
  #detail(target: Target): void {
    const number = target.memberNumber;
    const label = target.displayName ? `${target.displayName} (#${number})` : `#${number}`;
    const heading = element("h3", { text: label });
    const back = button("All bans", () => this.#list());
    const controls = element("div", { className: "kl-mod-actions" });
    const confirm = (change: { action: "ban" | "unban" | "uphold"; durationMinutes?: number | null; reason?: string },
      title: string, reason: string, duration: string) => {
      const original = [...this.#body.children];
      const save = button(title, () => {
        if (!this.#body.contains(save)) return;
        void this.#load<Target>(`${route}/${number}`, result => {
          this.#detail(result);
          this.#status.textContent = change.action === "uphold" ? `Appeal declined for #${number}.`
            : result.ban ? `Banned #${number}.` : `Unbanned #${number}.`;
        }, { ...change, revision: target.revision });
      }, true);
      this.#body.replaceChildren(element("h3", { text: `${title} · ${label}` }),
        element("p", { className: "kl-mod-copy", text: reason }), note(duration),
        element("div", { className: "kl-mod-actions" }, button("Cancel", () => {
          this.#status.textContent = "";
          this.#body.replaceChildren(...original);
        }), save, button("Check again", () => this.#lookup(number))));
    };
    const ban = target.ban;
    if (ban) {
      controls.append(back);
      this.#body.replaceChildren(heading, note(banDuration(ban)), element("p", { className: "kl-mod-copy", text: ban.reason }));
      const appeal = ban.appeal;
      if (appeal) {
        const pending = appeal.declinedAt === null;
        this.#body.append(element("h3", { text: pending ? "Ban appeal" : "Appeal declined" }),
          note(new Date(appeal.submittedAt).toLocaleString()),
          element("p", { className: "kl-mod-copy", text: appeal.message }));
        if (pending) controls.append(button("Decline appeal…", () => confirm({ action: "uphold" },
          "Confirm decline", appeal.message, "The ban will stay in effect. The member will see your decision.")));
      }
      controls.append(button("Unban…", () => confirm({ action: "unban" },
        "Confirm unban", ban.reason, banDuration(ban)), true));
      this.#body.append(controls);
      return;
    }

    const amount = element("input", { ariaLabel: "Duration" });
    amount.type = "number";
    amount.min = "1";
    amount.value = "1";
    const unit = element("select", { ariaLabel: "Duration unit" });
    for (const [label, minutes] of [["Minutes", 1], ["Hours", 60], ["Days", 1440], ["Permanent", 0]] as const) {
      const option = element("option", { text: label });
      option.value = String(minutes);
      unit.append(option);
    }
    unit.value = "1440";
    unit.addEventListener("change", () => { amount.hidden = unit.value === "0"; });
    const reason = element("textarea", { ariaLabel: "Ban reason" });
    reason.maxLength = 500;
    reason.placeholder = "The member will see this reason.";
    controls.append(back, button("Review ban", () => {
      const minutes = Number(unit.value) === 0 ? null : amount.valueAsNumber * Number(unit.value);
      if (minutes !== null && (!Number.isSafeInteger(amount.valueAsNumber) || minutes < 1 || minutes > 5_256_000)) {
        this.#status.textContent = "Enter a whole number from one minute to 3,650 days.";
        amount.focus();
        return;
      }
      if (!reason.value.trim()) { this.#status.textContent = "Enter a reason."; reason.focus(); return; }
      this.#status.textContent = "";
      const duration = minutes === null ? "Permanent" : new Intl.NumberFormat("en", {
        style: "unit", unit: unit.value === "1" ? "minute" : unit.value === "60" ? "hour" : "day", unitDisplay: "long",
      }).format(amount.valueAsNumber);
      confirm({ action: "ban", reason: reason.value.trim(), durationMinutes: minutes }, "Confirm ban", reason.value.trim(), duration);
    }, true));
    this.#body.replaceChildren(heading, note("Duration"),
      element("div", { className: "kl-mod-toolbar" }, amount, unit),
      element("label", { className: "kl-restoration-message" }, "Reason", reason), controls);
  }
}
