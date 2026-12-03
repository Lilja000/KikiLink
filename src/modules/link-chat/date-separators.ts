/** Dates are a local presentation of saved timestamps, never a history migration. */
export function localDay(timestamp: number): string {
  const d = new Date(timestamp);
  return Number.isFinite(d.getTime()) ? `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}` : "";
}

const fullDate = new Intl.DateTimeFormat(undefined, { year: "numeric", month: "long", day: "numeric" });
const compactDate = new Intl.DateTimeFormat("en-GB", { month: "short", day: "numeric" });

export function syncDateSeparators(
  container: HTMLElement,
  selector = "[data-message-time]",
  display: "full" | "compact" = "full",
): void {
  const unused = new Set(container.querySelectorAll<HTMLElement>(":scope > .kl-date-separator"));
  let previous = "";
  // Bounded to the displayed page; this never traverses the stored history.
  for (const row of container.querySelectorAll<HTMLElement>(selector)) {
    const timestamp = Number(row.dataset.messageTime), day = localDay(timestamp);
    if (row.dataset.day !== day) row.dataset.day = day;
    if (!day || day === previous) continue;
    previous = day;
    let separator = row.previousElementSibling;
    let date = separator?.classList.contains("kl-date-separator") ? separator.querySelector("time") : null;
    if (!date) {
      separator = document.createElement("div");
      separator.className = "kl-date-separator";
      separator.setAttribute("role", "separator");
      date = document.createElement("time");
      separator.append(date);
      row.before(separator);
    }
    const marker = date.parentElement!;
    unused.delete(marker);
    const iso = new Date(timestamp).toISOString();
    if (date.dateTime !== iso) {
      date.dateTime = iso;
      date.title = fullDate.format(timestamp);
      marker.setAttribute("aria-label", date.title);
    }
    const label = display === "compact" ? compactDate.format(timestamp) : date.title;
    if (date.textContent !== label) date.textContent = label;
  }
  for (const separator of unused) separator.remove();
}

export const DATE_SEPARATOR_STYLES = `
.kl-date-separator { display:flex; align-items:center; gap:10px; color:var(--kl-muted, #aaa);
  margin:14px 0 8px; font-size:11px; line-height:1.4; flex:none; clear:both; }
.kl-date-separator::before, .kl-date-separator::after { content:""; flex:1; height:1px;
  background:currentColor; opacity:.18; }
.kl-date-separator time { flex:none; max-width:80%; text-align:center; }
`;
