import { element } from "./dom";
import feedReactions from "../../cloud/shared/feed-reactions.json";

export { feedReactions };
// The multi-choice chat protocol also accepts the original flower.
export const chatReactions = [...feedReactions, { id: "blossom", emoji: "🌸", label: "Blossom" }];

/** Preserve each surface's click and pending-state handling. */
export function reactionButton(button: HTMLButtonElement, item: typeof feedReactions[number],
  selected: boolean, count?: number): HTMLButtonElement {
  const { id, label, emoji } = item;
  button.classList.add("kl-reaction");
  button.dataset.reaction = id;
  button.title = label;
  button.setAttribute("aria-label", count ? `${label}: ${count}${selected ? " · your reaction" : ""}` : label);
  button.setAttribute("aria-pressed", String(selected));
  button.replaceChildren(element("span", { text: emoji, ariaHidden: "true" }));
  if (count) button.append(element("span", { text: String(count) }));
  return button;
}

/** Feed disclosures and chat dialogs share the same four-column picker. */
export function bindReactionGrid(grid: HTMLElement): void {
  grid.className = "kl-reaction-choices";
  grid.setAttribute("role", "group");
  grid.setAttribute("aria-label", "Choose a reaction");
  grid.addEventListener("keydown", event => {
    const buttons = [...grid.querySelectorAll<HTMLButtonElement>("button")];
    const index = buttons.indexOf(event.target as HTMLButtonElement);
    if (index < 0) return;
    let target: number;
    switch (event.key) {
      case "ArrowRight": target = index + 1; break;
      case "ArrowLeft": target = index - 1; break;
      case "ArrowDown": target = index + 4; break;
      case "ArrowUp": target = index - 4; break;
      case "Home": target = 0; break;
      case "End": target = buttons.length - 1; break;
      default: return;
    }
    event.preventDefault();
    event.stopPropagation();
    buttons[Math.max(0, Math.min(buttons.length - 1, target))]?.focus();
  });
}

export function bindReactionTrigger(trigger: HTMLElement, open: () => HTMLElement | undefined): void {
  trigger.addEventListener("keydown", event => {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    event.stopPropagation();
    if (trigger.getAttribute("aria-disabled") === "true") return;
    const menu = trigger.parentElement;
    const opening = menu instanceof HTMLDetailsElement && !menu.open;
    const choices = open();
    if (!choices) return;
    const preferred = event.key === "ArrowUp" ? "button:last-child" : 'button[aria-pressed="true"]';
    const button = choices.querySelector<HTMLButtonElement>(preferred) ?? choices.querySelector("button");
    button?.focus({ preventScroll: true });
    // A disclosure measures the available space on toggle, which can run
    // after the next animation frame. A chat dialog is already positioned.
    const reveal = () => {
      if (button?.matches(":focus") && choices.scrollHeight > choices.clientHeight) {
        choices.scrollTop = button.offsetTop - (choices.clientHeight - button.offsetHeight) / 2;
      }
    };
    if (opening) menu.addEventListener("toggle", reveal, { once: true });
    else reveal();
  });
}
