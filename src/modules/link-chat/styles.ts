import { workshopStyles } from '../platform-shell/workshop-styles';
import { workshopEditorStyles } from '../platform-shell/workshop-editor-styles';
import { APPEARANCE_STYLES } from "./appearance-renderer";
import { COMMUNITY_STYLES } from "./community-styles";
import { MESSAGE_INTERACTION_STYLES } from "./message-interaction-styles";
import { DATE_SEPARATOR_STYLES } from "./date-separators";
import { TEXT_FORMAT_STYLES } from "./text-format";
import { MENTION_PICKER_STYLES } from '../../cloud/mention-picker';

// Normalize fixed type in the bundled styles once at mount. Only match the size
// in font declarations, leaving line heights, icon geometry and type tokens alone.
export function withTextScale(css: string): string {
  return css.replace(
    /([;{]\s*(?:font-size\s*:\s*|font\s*:\s*(?:\d{3}\s+)?))([89]|1\d|2[0-4])px\b/gu,
    "$1calc($2px + var(--kl-type-offset))",
  );
}

// The access notice uses these same styles in its own lightweight ShadowRoot.
export const WINDOW_BASE_STYLES = `
:host {
  --kl-accent: #d71932;
  --kl-accent-strong: #f13749;
  --kl-accent-foreground: #fff8ee;
  --kl-type-offset: 0px;
  --kl-type-xxs: calc(9px + var(--kl-type-offset));
  --kl-type-xs: calc(10px + var(--kl-type-offset));
  --kl-type-sm: calc(11px + var(--kl-type-offset));
  --kl-type-body: calc(12px + var(--kl-type-offset));
  --kl-type-md: calc(14px + var(--kl-type-offset));
  --kl-type-lg: calc(17px + var(--kl-type-offset));
  --kl-type-xl: calc(20px + var(--kl-type-offset));
  --kl-gold: #d6a24b;
  --kl-bg: #070708;
  --kl-panel-bg: rgba(8, 8, 9, 0.985);
  --kl-surface: #111113;
  --kl-sheet-background: linear-gradient(var(--kl-surface), var(--kl-surface)), var(--kl-bg);
  --kl-surface-2: #19191c;
  --kl-surface-hover: #252427;
  --kl-input-bg: #101012;
  --kl-border: rgba(214, 162, 75, 0.18);
  --kl-border-strong: rgba(214, 162, 75, 0.42);
  --kl-text: #f5eee3;
  --kl-muted: #a89e91;
  --kl-meta: rgba(245, 238, 227, 0.58);
  --kl-danger: #ff8da0;
  --kl-sidebar-bg: rgba(255, 255, 255, 0.012);
  --kl-composer-bg: rgba(8, 8, 9, 0.94);
  --kl-topbar-bg: linear-gradient(180deg, rgba(214, 162, 75, 0.055), transparent);
  --kl-avatar-bg: linear-gradient(145deg, #302b28, #151416);
  --kl-panel-art:
    radial-gradient(circle at 78% 8%, rgba(215, 25, 50, 0.10), transparent 34%),
    radial-gradient(circle at 22% 120%, rgba(214, 162, 75, 0.055), transparent 40%);
  --kl-shadow: 0 26px 80px rgba(0, 0, 0, 0.68);
  color: var(--kl-text);
  color-scheme: dark;
  font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  font-size: var(--kl-type-md);
  line-height: 1.4;
}

:host([data-text-scale="large"]) {
  --kl-type-offset: 3px;
}

:host([data-text-scale="extra-large"]) {
  --kl-type-offset: 6px;
}

:host([data-theme="light"]) {
  --kl-accent-strong: #c9152e;
  --kl-gold: #ad7624;
  --kl-bg: #e9dcc2;
  --kl-panel-bg: rgba(244, 235, 214, 0.985);
  --kl-surface: rgba(250, 244, 229, 0.88);
  --kl-surface-2: #e8d9ba;
  --kl-surface-hover: #ddc79d;
  --kl-input-bg: rgba(255, 250, 238, 0.92);
  --kl-border: rgba(79, 49, 24, 0.18);
  --kl-border-strong: rgba(173, 118, 36, 0.48);
  --kl-text: #211611;
  --kl-muted: #756354;
  --kl-meta: rgba(51, 35, 26, 0.58);
  --kl-danger: #a8172c;
  --kl-sidebar-bg: rgba(103, 69, 35, 0.035);
  --kl-composer-bg: rgba(238, 225, 198, 0.92);
  --kl-topbar-bg: linear-gradient(180deg, rgba(255, 252, 242, 0.62), rgba(211, 188, 147, 0.12));
  --kl-avatar-bg: linear-gradient(145deg, #ead9b6, #cfb98f);
  --kl-panel-art:
    repeating-linear-gradient(7deg, rgba(93, 62, 31, 0.020) 0 1px, transparent 1px 7px),
    repeating-linear-gradient(97deg, rgba(255, 255, 255, 0.10) 0 1px, transparent 1px 11px),
    radial-gradient(circle at 80% 4%, rgba(153, 27, 35, 0.07), transparent 28%),
    radial-gradient(circle at 12% 100%, rgba(81, 52, 29, 0.07), transparent 36%);
  --kl-shadow: 0 26px 72px rgba(50, 31, 17, 0.34);
  color-scheme: light;
}

@media (prefers-color-scheme: light) {
  :host([data-theme="system"]) {
    --kl-accent-strong: #c9152e;
    --kl-gold: #ad7624;
    --kl-bg: #e9dcc2;
    --kl-panel-bg: rgba(244, 235, 214, 0.985);
    --kl-surface: rgba(250, 244, 229, 0.88);
    --kl-surface-2: #e8d9ba;
    --kl-surface-hover: #ddc79d;
    --kl-input-bg: rgba(255, 250, 238, 0.92);
    --kl-border: rgba(79, 49, 24, 0.18);
    --kl-border-strong: rgba(173, 118, 36, 0.48);
    --kl-text: #211611;
    --kl-muted: #756354;
    --kl-meta: rgba(51, 35, 26, 0.58);
    --kl-danger: #a8172c;
    --kl-sidebar-bg: rgba(103, 69, 35, 0.035);
    --kl-composer-bg: rgba(238, 225, 198, 0.92);
    --kl-topbar-bg: linear-gradient(180deg, rgba(255, 252, 242, 0.62), rgba(211, 188, 147, 0.12));
    --kl-avatar-bg: linear-gradient(145deg, #ead9b6, #cfb98f);
    --kl-panel-art:
      repeating-linear-gradient(7deg, rgba(93, 62, 31, 0.020) 0 1px, transparent 1px 7px),
      repeating-linear-gradient(97deg, rgba(255, 255, 255, 0.10) 0 1px, transparent 1px 11px),
      radial-gradient(circle at 80% 4%, rgba(153, 27, 35, 0.07), transparent 28%),
      radial-gradient(circle at 12% 100%, rgba(81, 52, 29, 0.07), transparent 36%);
    --kl-shadow: 0 26px 72px rgba(50, 31, 17, 0.34);
    color-scheme: light;
  }
}

:host([data-text-scale$="large"]) { --kl-meta: var(--kl-muted); }
* { box-sizing: border-box; }
[hidden] { display: none !important; }

.kl-icon {
  width: 20px;
  height: 20px;
  flex: 0 0 auto;
  display: block;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.75;
  stroke-linecap: round;
  stroke-linejoin: round;
  vector-effect: non-scaling-stroke;
}
.kl-icon[data-filled="true"] .kl-icon-fill { fill: currentColor; }
.kl-icon-button .kl-icon { width: 18px; height: 18px; }

button,
input,
textarea,
select {
  font: inherit;
}

button { color: inherit; }

.kl-emblem {
  position: relative;
  display: block;
  overflow: hidden;
  background: #020203;
}

.kl-emblem-image {
  position: absolute;
  top: 0;
  left: 50%;
  width: 156%;
  height: auto;
  max-width: none;
  transform: translateX(-50%);
  pointer-events: none;
  user-select: none;
}

.kl-launcher {
  position: fixed;
  /* BC's room search header and filter menu both use z-index 10. */
  z-index: 11;
  bottom: max(20px, env(safe-area-inset-bottom));
  width: var(--kl-launcher-size, 58px);
  height: var(--kl-launcher-size, 58px);
  padding: 0;
  appearance: none;
  border: 0;
  border-radius: 50%;
  background: transparent;
  box-shadow: none;
  -webkit-tap-highlight-color: transparent;
  cursor: pointer;
  touch-action: none;
  user-select: none;
  transition: transform 160ms ease;
}

.kl-launcher[data-side="right"] { right: max(20px, env(safe-area-inset-right)); }
.kl-launcher[data-side="left"] { left: max(20px, env(safe-area-inset-left)); }
.kl-launcher:active { transform: scale(0.97); }
.kl-launcher[data-dragging="true"] { cursor: grabbing; transform: none; transition: none; }

.kl-launcher-emblem {
  display: block;
  width: 100%;
  height: 100%;
  pointer-events: none;
}`;

export const WINDOW_BUTTON_STYLES = `
.kl-icon-button,
.kl-text-button {
  border: 1px solid var(--kl-border);
  background: var(--kl-surface-2);
  cursor: pointer;
  transition: border-color 140ms ease, background 140ms ease, transform 140ms ease;
}

.kl-icon-button {
  width: 40px;
  height: 40px;
  display: grid;
  place-items: center;
  flex: 0 0 auto;
  border-radius: 11px;
  font-size: 17px;
}

.kl-text-button {
  min-height: 40px;
  padding: 7px 12px;
  border-radius: 11px;
  font-weight: 750;
}

.kl-icon-button:hover,
.kl-text-button:hover {
  border-color: var(--kl-border-strong);
  background: var(--kl-surface-hover);
}
.kl-icon-button:active,
.kl-text-button:active { transform: scale(0.96); }
.kl-icon-button:disabled,
.kl-text-button:disabled { opacity: 0.48; cursor: wait; transform: none; }
.kl-text-button--danger { color: var(--kl-danger); }
.kl-text-button--primary {
  border-color: color-mix(in srgb, var(--kl-accent), var(--kl-gold) 24%);
  background: var(--kl-accent);
  color: var(--kl-accent-foreground);
  box-shadow: inset 0 1px rgba(255, 255, 255, 0.13);
}
.kl-text-button--primary:hover { background: color-mix(in srgb, var(--kl-accent), var(--kl-accent-foreground) 10%); }`;

export const DIALOG_FRAME_STYLES = `
.kl-dialog {
  width: min(460px, calc(100vw - 32px));
  max-height: min(760px, calc(100vh - 32px));
  max-height: min(760px, calc(100dvh - 32px));
  padding: 0;
  overflow: hidden;
  grid-template-columns: minmax(0, 1fr);
  grid-template-rows: auto minmax(0, 1fr) auto;
  border: 1px solid var(--kl-border);
  border-radius: 20px;
  background: var(--kl-panel-art), var(--kl-panel-bg);
  color: var(--kl-text);
  box-shadow: var(--kl-shadow);
}
.kl-dialog[open] { display: grid; }
.kl-dialog::backdrop { background: rgba(0, 0, 0, 0.68); }
.kl-dialog-header { display: flex; align-items: center; gap: 10px; padding: 16px 18px; border-bottom: 1px solid var(--kl-border); background: var(--kl-topbar-bg); }
.kl-dialog-heading { min-width: 0; margin-right: auto; }
.kl-dialog-title { margin-right: auto; font-family: Georgia, "Times New Roman", serif; font-size: var(--kl-type-lg); font-weight: 700; }
.kl-dialog-subtitle { margin-top: 2px; color: var(--kl-muted); font-size: var(--kl-type-xs); letter-spacing: 0.035em; }
.kl-dialog-body { min-width: 0; min-height: 0; display: grid; grid-template-columns: minmax(0, 1fr); gap: 18px; padding: 18px; overflow: auto; }`;

export const LINK_CHAT_STYLES = `
${MENTION_PICKER_STYLES}
${TEXT_FORMAT_STYLES}
${MESSAGE_INTERACTION_STYLES}
${DATE_SEPARATOR_STYLES}
.kl-conversation-muted { display:inline-flex; color:var(--kl-muted); flex:none; }
.kl-conversation-muted svg { width:12px; height:12px; }
${WINDOW_BASE_STYLES}

.kl-launcher[data-muted="true"]::after {
  content: "\u2161";
  position: absolute;
  bottom: -3px;
  left: -3px;
  width: 18px;
  height: 18px;
  display: grid;
  place-items: center;
  border: 2px solid var(--kl-surface);
  border-radius: 50%;
  background: var(--kl-surface-2);
  color: var(--kl-muted);
  font: 700 11px/1 sans-serif;
}
.kl-launcher-menu {
  position: fixed;
  inset: auto;
  margin: 0;
  width: min(268px, calc(100vw - 16px));
  max-height: calc(100dvh - 16px);
  overflow: auto;
  padding: 16px;
  border: 1px solid var(--kl-border-strong);
  border-radius: 18px;
  background: var(--kl-surface);
  color: var(--kl-text);
  box-shadow: 0 18px 54px #0008;
  font-size: var(--kl-type-sm);
}
.kl-launcher-menu::backdrop { background: #0002; }
.kl-launcher-menu-heading { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 10px; }
.kl-launcher-read-all { display: flex; align-items: center; justify-content: center; gap: 8px; width: 100%; min-height: 40px; border: 1px solid var(--kl-border); border-radius: 10px; background: var(--kl-surface-2); color: var(--kl-text); cursor: pointer; }
.kl-launcher-read-all svg { width: 16px; height: 16px; }
.kl-launcher-menu-section { display: block; border-top: 1px solid var(--kl-border); padding-top: 12px; margin-top: 12px; }
.kl-launcher-mute-status { margin: 4px 0 10px; color: var(--kl-muted); }
.kl-launcher-mute-options { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin-bottom: 6px; }
.kl-launcher-size { display: grid; grid-template-columns: 1fr auto; gap: 10px; }
.kl-launcher-size input { grid-column: 1 / -1; width: 100%; accent-color: var(--kl-accent); }
.kl-launcher-size output { color: var(--kl-muted); }
.kl-launcher-menu-feedback { margin: 10px 0 0; color: var(--kl-muted); }
.kl-launcher-menu-feedback:empty { display: none; }
.kl-launcher-mute-options[hidden], .kl-launcher-unmute[hidden] { display: none; }
.kl-launcher-mute-options > :last-child { grid-column: 1 / -1; }
.kl-launcher-unmute { width: 100%; }
.kl-launcher-menu button:focus-visible, .kl-launcher-menu input:focus-visible { outline: 2px solid var(--kl-accent); outline-offset: 3px; }
.kl-addon-badge { position: absolute; z-index: 11; top: -2px; right: -2px; width: 13px; height: 13px; display: block; border: 0; background: transparent; box-shadow: none; pointer-events: none; }
.kl-addon-badge > img { width: 100%; height: 100%; display: block; object-fit: contain; }
.kl-group-conversation-avatar-item .kl-addon-badge { width: 9px; height: 9px; top: 0; right: 0; }
.kl-group-avatar-stack-item .kl-addon-badge { width: 9px; height: 9px; top: -1px; right: -1px; }
.kl-addon-profile-avatar .kl-addon-badge { width: 20px; height: 20px; top: -3px; right: -3px; }

/* Small counters must not inherit the taller line box of a navigation button. */
.kl-badge, .kl-roster-count, .kl-unread, .kl-group-sidebar-count, .kl-group-sidebar-unread, .kl-group-list-unread {
  line-height: 1;
  font-variant-numeric: tabular-nums;
}

.kl-badge {
  position: absolute;
  z-index: 2;
  top: -7px;
  right: -7px;
  min-width: 23px;
  height: 23px;
  padding: 0 6px;
  display: grid;
  place-items: center;
  border: 2px solid var(--kl-bg);
  border-radius: 999px;
  background: #f3e5cb;
  color: #9f1028;
  font-size: 11px;
  font-weight: 900;
}

.kl-panel {
  position: fixed;
  z-index: 2147482999;
  right: max(20px, env(safe-area-inset-right));
  bottom: max(90px, calc(env(safe-area-inset-bottom) + 78px));
  width: var(--kl-desktop-panel-width, min(1040px, calc(100vw - 40px)));
  height: var(--kl-desktop-panel-height, min(680px, calc(100vh - 130px)));
  min-height: 0;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  grid-template-rows: 64px minmax(0, 1fr);
  overflow: hidden;
  border: 1px solid var(--kl-border);
  border-radius: 24px;
  background: var(--kl-panel-art), var(--kl-panel-bg);
  box-shadow: var(--kl-shadow);
  contain: layout paint style;
  container: kl-panel / inline-size;
  isolation: isolate;
  transform-origin: bottom right;
  animation: kl-enter 160ms ease-out;
}

.kl-panel::after {
  content: "";
  position: absolute;
  inset: 0;
  border-radius: inherit;
  box-shadow: inset 0 1px rgba(255, 255, 255, 0.045);
  pointer-events: none;
}

.kl-panel[data-side="left"] {
  left: max(20px, env(safe-area-inset-left));
  right: auto;
  transform-origin: bottom left;
}

@keyframes kl-enter {
  from { opacity: 0; transform: translateY(10px) scale(0.985); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}

.kl-topbar {
  position: relative;
  z-index: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 0 16px 0 18px;
  border-bottom: 1px solid var(--kl-border);
  background: var(--kl-topbar-bg);
  cursor: grab;
  touch-action: none;
  user-select: none;
}

.kl-topbar::after {
  content: "";
  position: absolute;
  left: 18px;
  bottom: -1px;
  width: 70px;
  height: 1px;
  background: linear-gradient(90deg, var(--kl-accent), var(--kl-gold), transparent);
}

.kl-brand {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  margin-right: 0;
  cursor: grab;
}
.kl-topbar-drag-space { min-width: 12px; align-self: stretch; flex: 1 1 72px; cursor: grab; }
.kl-panel[data-dragging="true"] .kl-topbar,
.kl-panel[data-dragging="true"] .kl-brand,
.kl-panel[data-dragging="true"] .kl-topbar-drag-space { cursor: grabbing; }
.kl-topbar button,
.kl-topbar a { user-select: auto; }

.kl-brand-emblem {
  width: 38px;
  height: 38px;
  flex: 0 0 auto;
  border: 1px solid var(--kl-border-strong);
  border-radius: 12px;
  box-shadow: 0 5px 16px rgba(0, 0, 0, 0.24);
}

.kl-brand-copy { min-width: 0; }
.kl-brand-title {
  overflow: hidden;
  font-family: Georgia, "Times New Roman", serif;
  font-size: 16px;
  font-weight: 700;
  letter-spacing: 0.075em;
  text-overflow: ellipsis;
  text-transform: uppercase;
  white-space: nowrap;
}
.kl-brand-subtitle { display: flex; align-items: center; gap: 8px; color: var(--kl-muted); font-size: var(--kl-type-sm); letter-spacing: 0.02em; }
.kl-topbar-context {
  margin-right: 2px;
  color: var(--kl-gold);
  font-size: var(--kl-type-xs);
  font-weight: 900;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}
.kl-news-trigger {
  min-height: 36px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex: 0 0 auto;
  padding: 5px 9px;
  color: var(--kl-muted);
  font-size: var(--kl-type-sm);
  font-weight: 800;
}
.kl-news-trigger:hover { color: var(--kl-text); }
.kl-news-trigger[aria-current="page"] {
  border-color: color-mix(in srgb, var(--kl-gold), transparent 42%);
  background: color-mix(in srgb, var(--kl-gold), transparent 88%);
  color: var(--kl-gold);
}
.kl-news-trigger-icon { width: 17px; height: 17px; }
.kl-topbar-settings { display: none; }
.kl-finder-trigger {
  min-height: 40px;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  flex: 0 0 auto;
  padding: 6px 8px 6px 10px;
  color: var(--kl-muted);
  font-size: var(--kl-type-sm);
}
.kl-finder-trigger:hover { color: var(--kl-text); }
.kl-finder-trigger-icon { width: 18px; height: 18px; color: var(--kl-gold); }
.kl-finder-trigger-label { font-weight: 800; }
.kl-finder-shortcut,
.kl-finder-keys kbd {
  padding: 2px 5px;
  border: 1px solid var(--kl-border);
  border-bottom-color: var(--kl-border-strong);
  border-radius: 5px;
  background: var(--kl-input-bg);
  color: var(--kl-meta);
  font-family: inherit;
  font-size: var(--kl-type-xxs);
  font-weight: 780;
  line-height: 1.35;
  white-space: nowrap;
}
.kl-topbar-settings[aria-current="page"] {
  border-color: color-mix(in srgb, var(--kl-accent), var(--kl-gold) 24%);
  background: color-mix(in srgb, var(--kl-accent), transparent 84%);
}
.kl-connection { display: inline-flex; align-items: center; gap: 4px; white-space: nowrap; }
.kl-connection-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--kl-gold); box-shadow: 0 0 0 3px color-mix(in srgb, var(--kl-gold), transparent 84%); }
.kl-connection[data-state="ready"] .kl-connection-dot { background: #68d391; box-shadow: 0 0 0 3px rgba(104, 211, 145, 0.16); }
.kl-connection[data-state="error"] .kl-connection-dot { background: var(--kl-danger); box-shadow: 0 0 0 3px color-mix(in srgb, var(--kl-danger), transparent 84%); }

${WINDOW_BUTTON_STYLES}
.kl-roster-button { position: relative; }
.kl-roster-count {
  position: absolute;
  top: 4px;
  right: 7px;
  min-width: 19px;
  height: 19px;
  display: grid;
  place-items: center;
  padding: 0 5px;
  border: 2px solid var(--kl-bg);
  border-radius: 999px;
  background: var(--kl-gold);
  color: #1b1005;
  font-size: 9px;
  font-weight: 900;
}


.kl-shell {
  min-width: 0;
  min-height: 0;
  display: grid;
  grid-template-columns: 88px minmax(0, 1fr);
}

.kl-feature-nav {
  position: relative;
  z-index: 2;
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 7px;
  padding: 14px 9px;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
  border-right: 1px solid var(--kl-border);
  background:
    linear-gradient(180deg, color-mix(in srgb, var(--kl-accent), transparent 94%), transparent 45%),
    var(--kl-sidebar-bg);
}

.kl-nav-item {
  position: relative;
  width: 100%;
  min-height: 62px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: 7px 4px;
  border: 1px solid transparent;
  border-radius: 15px;
  background: transparent;
  color: var(--kl-muted);
  cursor: pointer;
  transition: color 140ms ease, border-color 140ms ease, background 140ms ease, transform 140ms ease;
}

.kl-nav-item:hover {
  border-color: var(--kl-border);
  background: var(--kl-surface-2);
  color: var(--kl-text);
}
.kl-nav-item:active { transform: scale(0.97); }
.kl-nav-item[data-active="true"] {
  border-color: color-mix(in srgb, var(--kl-accent), var(--kl-gold) 22%);
  background:
    linear-gradient(145deg, color-mix(in srgb, var(--kl-accent), transparent 82%), transparent),
    var(--kl-surface-2);
  color: var(--kl-text);
  box-shadow: inset 3px 0 var(--kl-accent);
}
.kl-nav-item[data-available="false"] .kl-nav-icon { opacity: 0.48; }
.kl-nav-icon { width: 20px; height: 20px; }
.kl-nav-label {
  max-width: 100%;
  overflow: hidden;
  font-size: var(--kl-type-xs);
  font-weight: 820;
  letter-spacing: 0.035em;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.kl-nav-item[data-target="settings"] { margin-top: auto; }

.kl-workspace {
  position: relative;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  contain: layout paint;
}
.kl-workspace > .kl-layout,
.kl-workspace > .kl-home,
.kl-workspace > .kl-feature-page,
.kl-workspace > .kl-settings-page { height: 100%; }

.kl-feature-page,
.kl-settings-page {
  min-width: 0;
  min-height: 0;
  background: transparent;
}

.kl-feature-page {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr) auto;
}

.kl-feature-page-header {
  display: flex;
  align-items: center;
  gap: 18px;
  padding: 19px 24px 17px;
  border-bottom: 1px solid var(--kl-border);
  background: color-mix(in srgb, var(--kl-surface), transparent 42%);
}
.kl-feature-page-heading { min-width: 0; margin-right: auto; }
.kl-feature-page-eyebrow {
  color: var(--kl-gold);
  font-size: var(--kl-type-xxs);
  font-weight: 900;
  letter-spacing: 0.16em;
}
.kl-feature-page-title {
  margin: 2px 0 0;
  font-family: Georgia, "Times New Roman", serif;
  font-size: var(--kl-type-xl);
  line-height: 1.15;
}
.kl-feature-page-subtitle {
  margin: 3px 0 0;
  color: var(--kl-muted);
  font-size: var(--kl-type-sm);
}
.kl-feature-page-footer {
  min-height: 64px;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 9px;
  padding: 11px 20px;
  border-top: 1px solid var(--kl-border);
  background: var(--kl-composer-bg);
}
.kl-feature-page-footnote { margin-right: auto; color: var(--kl-muted); font-size: var(--kl-type-xs); }

.kl-news-page { grid-template-rows: auto minmax(0, 1fr); }
.kl-news-changelog-link {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--kl-gold);
  text-decoration: none;
}
.kl-news-feed {
  min-height: 0;
  display: grid;
  align-content: start;
  gap: 0;
  padding: 20px clamp(16px, 3vw, 34px) 34px;
  overflow-y: auto;
  overscroll-behavior: contain;
}
.kl-news-release {
  min-width: 0;
  display: grid;
  grid-template-columns: 24px minmax(0, 1fr);
}
.kl-news-release-rail { position: relative; display: flex; justify-content: center; }
.kl-news-release-rail::after {
  content: "";
  position: absolute;
  top: 17px;
  bottom: -1px;
  width: 1px;
  background: linear-gradient(var(--kl-border-strong), var(--kl-border));
}
.kl-news-release:last-child .kl-news-release-rail::after { display: none; }
.kl-news-release-dot {
  position: relative;
  z-index: 1;
  width: 10px;
  height: 10px;
  margin-top: 14px;
  border: 2px solid var(--kl-panel-bg);
  border-radius: 50%;
  background: var(--kl-muted);
  box-shadow: 0 0 0 1px var(--kl-border-strong);
}
.kl-news-release[data-current="true"] .kl-news-release-dot {
  background: var(--kl-gold);
  box-shadow: 0 0 0 4px color-mix(in srgb, var(--kl-gold), transparent 84%);
}
.kl-news-release-card {
  min-width: 0;
  display: grid;
  gap: 8px;
  margin: 0 0 14px 8px;
  padding: 16px 18px;
  border: 1px solid var(--kl-border);
  border-radius: 16px;
  background: color-mix(in srgb, var(--kl-surface), transparent 10%);
}
.kl-news-release[data-current="true"] .kl-news-release-card {
  border-color: color-mix(in srgb, var(--kl-gold), transparent 50%);
  background:
    radial-gradient(circle at 100% 0%, color-mix(in srgb, var(--kl-gold), transparent 88%), transparent 35%),
    var(--kl-surface);
}
.kl-news-release-meta { display: flex; align-items: center; gap: 7px; }
.kl-news-version { color: var(--kl-gold); font-size: var(--kl-type-xs); font-weight: 900; letter-spacing: 0.08em; }
.kl-news-current { padding: 2px 6px; border-radius: 999px; background: color-mix(in srgb, var(--kl-gold), transparent 82%); color: var(--kl-gold); font-size: var(--kl-type-xxs); font-weight: 900; text-transform: uppercase; }
.kl-news-date { margin-left: auto; color: var(--kl-meta); font-size: var(--kl-type-xxs); font-variant-numeric: tabular-nums; }
.kl-news-release-card h2 { margin: 0; font-family: Georgia, "Times New Roman", serif; font-size: var(--kl-type-lg); }
.kl-news-summary { margin: 0; color: var(--kl-muted); font-size: var(--kl-type-sm); }
.kl-news-highlights { display: grid; gap: 6px; margin: 2px 0 0; padding: 0; list-style: none; }
.kl-news-highlights li { display: grid; grid-template-columns: 7px minmax(0, 1fr); gap: 8px; color: var(--kl-text); font-size: var(--kl-type-sm); }
.kl-news-highlights li::before { content: ""; width: 5px; height: 5px; margin-top: 6px; border-radius: 50%; background: var(--kl-accent); box-shadow: 0 0 0 3px color-mix(in srgb, var(--kl-accent), transparent 86%); }

.kl-settings-page {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr) auto;
}
.kl-settings-layout {
  min-width: 0;
  min-height: 0;
  display: grid;
  grid-template-columns: 190px minmax(0, 1fr);
}
.kl-settings-tabs {
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding: 15px 11px;
  overflow-y: auto;
  border-right: 1px solid var(--kl-border);
  background: var(--kl-sidebar-bg);
}
.kl-settings-tab {
  width: 100%;
  min-height: 46px;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 11px;
  border: 1px solid transparent;
  border-radius: 12px;
  background: transparent;
  color: var(--kl-muted);
  text-align: left;
  cursor: pointer;
}
.kl-settings-tab:hover { border-color: var(--kl-border); background: var(--kl-surface-2); color: var(--kl-text); }
.kl-settings-tab[data-active="true"] {
  border-color: color-mix(in srgb, var(--kl-accent), var(--kl-gold) 22%);
  background: color-mix(in srgb, var(--kl-accent), transparent 87%);
  color: var(--kl-text);
  box-shadow: inset 3px 0 var(--kl-accent);
}
.kl-settings-tab-icon {
  width: 25px;
  height: 18px;
  padding-inline: 3px;
  color: var(--kl-gold);
}
.kl-settings-panels { min-width: 0; min-height: 0; overflow: hidden; }
.kl-settings-panel {
  height: 100%;
  overflow-y: auto;
  padding: 24px clamp(22px, 4vw, 42px) 34px;
  scrollbar-color: var(--kl-border-strong) transparent;
  scrollbar-width: thin;
}
.kl-settings-panel-title {
  margin: 0;
  font-family: Georgia, "Times New Roman", serif;
  font-size: var(--kl-type-xl);
}
.kl-settings-panel-description {
  max-width: 680px;
  margin: 5px 0 22px;
  color: var(--kl-muted);
  font-size: var(--kl-type-body);
}
.kl-settings-panel-body { display: grid; gap: 18px; }
.kl-settings-actions {
  min-height: 64px;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 9px;
  padding: 11px 20px;
  border-top: 1px solid var(--kl-border);
  background: var(--kl-composer-bg);
}
.kl-settings-local-note { margin-right: auto; color: var(--kl-muted); font-size: var(--kl-type-xs); }
.kl-setting-action-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
}
.kl-inline-actions { display: flex; flex: 0 0 auto; align-items: center; gap: 7px; flex-wrap: wrap; justify-content: flex-end; }
.kl-data-tools {
  position: relative;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 18px;
  padding: 14px 15px 14px 17px;
  overflow: hidden;
  border: 1px solid var(--kl-border);
  border-radius: 14px;
  background: color-mix(in srgb, var(--kl-surface-2), transparent 18%);
}
.kl-data-tools::before {
  content: "";
  position: absolute;
  inset: 10px auto 10px 0;
  width: 2px;
  border-radius: 999px;
  background: linear-gradient(var(--kl-accent), var(--kl-gold));
}
.kl-data-tools-copy { min-width: 0; margin-right: auto; }
.kl-data-tools-title { font-weight: 780; }
.kl-data-tools-count { display: block; margin-top: 5px; color: var(--kl-meta); font-size: var(--kl-type-xs); }
.kl-data-tools-actions { display: flex; align-items: center; gap: 7px; flex: 0 0 auto; }
.kl-data-tools-actions .kl-text-button { min-width: 76px; }

.kl-home {
  container: kl-home / inline-size;
  position: relative;
  min-width: 0;
  min-height: 0;
  overflow-y: auto;
  padding: clamp(20px, 3vw, 34px);
  background: transparent;
  scrollbar-color: var(--kl-border-strong) transparent;
  scrollbar-width: thin;
}

.kl-home-hero {
  position: relative;
  min-height: 214px;
  display: grid;
  grid-template-columns: minmax(230px, 0.82fr) minmax(330px, 1.18fr);
  align-items: center;
  gap: clamp(20px, 3vw, 34px);
  margin-bottom: 22px;
  padding: 25px 28px;
  overflow: hidden;
  border: 1px solid var(--kl-border);
  border-radius: 24px;
  background:
    linear-gradient(125deg, color-mix(in srgb, var(--kl-accent), transparent 88%), transparent 46%),
    color-mix(in srgb, var(--kl-surface), transparent 8%);
  box-shadow: inset 0 1px rgba(255, 255, 255, 0.035);
}
.kl-home-hero::before {
  content: "";
  position: absolute;
  left: 28px;
  bottom: 0;
  width: 180px;
  height: 1px;
  background: linear-gradient(90deg, var(--kl-accent), var(--kl-gold), transparent);
}
.kl-home-hero-copy { position: relative; z-index: 2; min-width: 0; }
.kl-home-title {
  margin: 6px 0 4px;
  font-family: Georgia, "Times New Roman", serif;
  font-size: clamp(25px, 3.2vw, 38px);
  font-weight: 650;
  letter-spacing: -0.025em;
}
.kl-home-statuses { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 18px; }
.kl-home-status {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-height: 30px;
  padding: 5px 10px;
  border: 1px solid var(--kl-border);
  border-radius: 999px;
  background: color-mix(in srgb, var(--kl-surface-2), transparent 18%);
  font-size: var(--kl-type-xs);
}
.kl-home-status-label { color: var(--kl-muted); }
.kl-home-status-value { font-weight: 780; }
.kl-home-status-value[data-state="ready"] { color: #68d391; }
.kl-home-status-value[data-state="error"] { color: var(--kl-danger); }
.kl-home-mark {
  position: absolute;
  left: 23%;
  bottom: -28px;
  width: 128px;
  height: 128px;
  opacity: 0.13;
  pointer-events: none;
  transform: rotate(-8deg);
}
.kl-home-emblem {
  position: absolute;
  inset: 14px;
  z-index: 1;
  border: 1px solid var(--kl-border-strong);
  border-radius: 38px;
  box-shadow: 0 18px 44px rgba(0, 0, 0, 0.28);
  transform: rotate(3deg);
}
.kl-home-orbit {
  position: absolute;
  inset: 0;
  border: 1px solid color-mix(in srgb, var(--kl-gold), transparent 52%);
  border-radius: 50%;
  transform: rotate(-18deg) scaleY(0.62);
}
.kl-home-orbit::after {
  content: "";
  position: absolute;
  top: 44%;
  right: -4px;
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: var(--kl-accent);
  box-shadow: 0 0 14px color-mix(in srgb, var(--kl-accent), transparent 28%);
}

.kl-home-next {
  position: relative;
  z-index: 2;
  min-width: 0;
  align-self: stretch;
  display: grid;
  grid-template-columns: 48px minmax(0, 1fr);
  grid-template-rows: minmax(0, 1fr) auto;
  gap: 13px 15px;
  padding: 20px;
  border: 1px solid color-mix(in srgb, var(--kl-accent), var(--kl-gold) 26%);
  border-radius: 19px;
  background:
    linear-gradient(145deg, color-mix(in srgb, var(--kl-accent), transparent 80%), transparent 68%),
    color-mix(in srgb, var(--kl-surface-2), transparent 5%);
  box-shadow: 0 16px 35px rgba(0, 0, 0, 0.12);
}
.kl-home-next-icon {
  width: 48px;
  height: 48px;
  display: grid;
  place-items: center;
  border: 1px solid color-mix(in srgb, var(--kl-gold), transparent 36%);
  border-radius: 15px;
  background: color-mix(in srgb, var(--kl-surface), transparent 7%);
  color: var(--kl-gold);
  font-size: 22px;
  font-weight: 850;
}
.kl-home-next-copy { min-width: 0; }
.kl-home-next-title {
  margin: 4px 0 3px;
  font-family: Georgia, "Times New Roman", serif;
  font-size: clamp(20px, 2.3vw, 27px);
  line-height: 1.12;
}
.kl-home-next-description {
  max-width: 480px;
  margin: 0;
  color: var(--kl-muted);
  font-size: var(--kl-type-sm);
}
.kl-home-next-footer {
  grid-column: 1 / -1;
  display: flex;
  align-items: center;
  gap: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--kl-border);
}
.kl-home-next-meta {
  min-width: 0;
  flex: 1;
  overflow: hidden;
  color: var(--kl-meta);
  font-size: var(--kl-type-xs);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.kl-home-next-button { flex: 0 0 auto; }
.kl-home-update {
  min-width: 0;
  display: grid;
  grid-template-columns: 38px minmax(0, 1fr) auto;
  align-items: center;
  gap: 11px;
  margin: -9px 2px 18px;
  padding: 11px 12px;
  border: 1px solid color-mix(in srgb, var(--kl-gold), var(--kl-border) 55%);
  border-radius: 14px;
  background: color-mix(in srgb, var(--kl-gold), transparent 93%);
}
.kl-home-update[hidden] { display: none; }
.kl-home-update-icon {
  width: 38px;
  height: 38px;
  padding: 9px;
  border-radius: 12px;
  background: color-mix(in srgb, var(--kl-gold), transparent 86%);
  color: var(--kl-gold);
}
.kl-home-update-copy { min-width: 0; display: grid; gap: 2px; }
.kl-home-update-title { overflow-wrap: anywhere; }
.kl-home-update-copy > span { color: var(--kl-muted); font-size: var(--kl-type-xs); }
.kl-home-update-button { flex: 0 0 auto; text-decoration: none; }

.kl-home-section-heading {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 18px;
  margin: 0 2px 10px;
}
.kl-home-section-heading h2 {
  margin: 0;
  font-family: Georgia, "Times New Roman", serif;
  font-size: var(--kl-type-xl);
}
.kl-home-section-heading p {
  margin: 0;
  color: var(--kl-muted);
  font-size: var(--kl-type-xs);
  text-align: right;
}

.kl-feature-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}
.kl-feature-card {
  position: relative;
  min-width: 0;
  min-height: 150px;
  display: grid;
  grid-template-columns: 48px minmax(0, 1fr);
  grid-template-rows: minmax(0, 1fr) auto;
  gap: 11px 14px;
  padding: 18px;
  overflow: hidden;
  border: 1px solid var(--kl-border);
  border-radius: 19px;
  background: var(--kl-surface);
  color: inherit;
  text-align: left;
  cursor: pointer;
  transition: transform 150ms ease, border-color 150ms ease, background 150ms ease;
}
.kl-feature-card::before {
  content: "";
  position: absolute;
  inset: 0;
  background: radial-gradient(circle at 100% 0%, color-mix(in srgb, var(--kl-accent), transparent 91%), transparent 38%);
  pointer-events: none;
}
.kl-feature-card:hover {
  border-color: var(--kl-border-strong);
  background: var(--kl-surface-hover);
  transform: translateY(-2px);
}
.kl-feature-card:active { transform: translateY(0) scale(0.99); }
.kl-feature-card--primary {
  border-color: color-mix(in srgb, var(--kl-accent), var(--kl-gold) 24%);
  background:
    linear-gradient(145deg, color-mix(in srgb, var(--kl-accent), transparent 82%), transparent 64%),
    var(--kl-surface);
}
.kl-feature-card[data-available="false"] { border-style: dashed; }
.kl-feature-card-icon {
  position: relative;
  z-index: 1;
  width: 48px;
  height: 48px;
  display: grid;
  place-items: center;
  border: 1px solid var(--kl-border-strong);
  border-radius: 15px;
  background: var(--kl-surface-2);
  color: var(--kl-gold);
  padding: 12px;
}
.kl-feature-card-copy {
  position: relative;
  z-index: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}
.kl-feature-card-title {
  margin-top: 3px;
  font-family: Georgia, "Times New Roman", serif;
  font-size: 19px;
  font-weight: 700;
}
.kl-feature-card-description { margin-top: 5px; color: var(--kl-muted); font-size: var(--kl-type-sm); }
.kl-feature-card-footer {
  position: relative;
  z-index: 1;
  grid-column: 1 / -1;
  display: flex;
  align-items: center;
  gap: 10px;
  padding-top: 10px;
  border-top: 1px solid var(--kl-border);
}
.kl-feature-card-metric {
  min-width: 0;
  overflow: hidden;
  color: var(--kl-meta);
  font-size: var(--kl-type-xs);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.kl-feature-card-action {
  flex: 0 0 auto;
  margin-left: auto;
  color: var(--kl-gold);
  font-size: var(--kl-type-xs);
  font-weight: 820;
  white-space: nowrap;
}
.kl-feature-card-action::after { content: " \u2192"; }

:host([data-home-layout="compact"]) .kl-home-hero {
  min-height: 0;
  grid-template-columns: minmax(0, 1fr);
  margin-bottom: 12px;
  padding-block: 18px;
}
:host([data-home-layout="compact"]) .kl-home-mark,
:host([data-home-layout="compact"]) .kl-home-next,
:host([data-home-layout="compact"]) .kl-feature-card-description { display: none; }
:host([data-home-layout="compact"]) .kl-feature-card {
  min-height: 112px;
  grid-template-rows: minmax(0, 1fr) auto;
}

:host([data-density="compact"]) .kl-feature-nav { gap: 4px; padding-block: 9px; }
:host([data-density="compact"]) .kl-nav-item { min-height: 52px; }
:host([data-density="compact"]) .kl-home { padding: 18px; }
:host([data-density="compact"]) .kl-home-hero { min-height: 176px; margin-bottom: 14px; padding: 19px 22px; }
:host([data-density="compact"]) .kl-home-next { padding: 15px; }
:host([data-density="compact"]) .kl-feature-card { min-height: 126px; padding: 14px; }
:host([data-density="compact"]) .kl-conversation { padding-block: 7px; }
:host([data-density="compact"]) .kl-settings-panel { padding-top: 18px; }
:host([data-density="compact"]) .kl-settings-panel-body { gap: 13px; }

:host([data-density="super-compact"]) .kl-panel {
  --kl-desktop-panel-width: min(920px, calc(100vw - 40px));
  --kl-desktop-panel-height: min(600px, calc(100vh - 130px));
  min-height: 0;
  border-radius: 20px;
  background: var(--kl-panel-art), var(--kl-panel-bg);
}
:host([data-density="super-compact"]) .kl-panel:not([data-platform-preview="true"]) { grid-template-rows: 52px minmax(0, 1fr); }
:host([data-density="super-compact"]) .kl-topbar { gap: 7px; padding-inline: 12px; }
:host([data-density="super-compact"]) .kl-brand { gap: 7px; }
:host([data-density="super-compact"]) .kl-brand-emblem { width: 32px; height: 32px; border-radius: 10px; }
:host([data-density="super-compact"]) .kl-brand-subtitle,
:host([data-density="super-compact"]) .kl-feature-page-eyebrow,
:host([data-density="super-compact"]) .kl-feature-page-subtitle,
:host([data-density="super-compact"]) .kl-settings-panel-description,
:host([data-density="super-compact"]) .kl-home-mark,
:host([data-density="super-compact"]) .kl-feature-card-description { display: none; }
:host([data-density="super-compact"]) .kl-finder-trigger { min-height: 34px; padding-block: 4px; }
:host([data-density="super-compact"]) .kl-icon-button { width: 34px; height: 34px; border-radius: 9px; }
:host([data-density="super-compact"]) .kl-text-button { min-height: 34px; padding: 5px 10px; border-radius: 9px; }
:host([data-density="super-compact"]) .kl-shell { grid-template-columns: 72px minmax(0, 1fr); }
:host([data-density="super-compact"]) .kl-feature-nav { gap: 3px; padding: 7px 6px; }
:host([data-density="super-compact"]) .kl-nav-item { min-height: 46px; gap: 2px; padding: 4px 2px; border-radius: 11px; }
:host([data-density="super-compact"]) .kl-nav-icon { font-size: 18px; }
:host([data-density="super-compact"]) .kl-feature-page,
:host([data-density="super-compact"]) .kl-settings-page,
:host([data-density="super-compact"]) .kl-main { background: transparent; }
:host([data-density="super-compact"]) .kl-feature-page-header { gap: 10px; padding: 10px 16px; }
:host([data-density="super-compact"]) .kl-feature-page-title { margin-top: 0; font-size: var(--kl-type-lg); }
:host([data-density="super-compact"]) .kl-feature-page-footer { min-height: 50px; padding: 7px 12px; }
:host([data-density="super-compact"]) .kl-home { padding: 11px; background: transparent; }
:host([data-density="super-compact"]) .kl-home-hero {
  min-height: 130px;
  gap: 14px;
  margin-bottom: 10px;
  padding: 13px 16px;
  border-radius: 16px;
  background: color-mix(in srgb, var(--kl-surface), transparent 5%);
}
:host([data-density="super-compact"]) .kl-home-title { margin-block: 2px; font-size: clamp(22px, 2.7vw, 30px); }
:host([data-density="super-compact"]) .kl-home-statuses { gap: 5px; margin-top: 9px; }
:host([data-density="super-compact"]) .kl-home-status { min-height: 25px; padding: 3px 8px; }
:host([data-density="super-compact"]) .kl-home-next {
  grid-template-columns: 38px minmax(0, 1fr);
  gap: 8px 10px;
  padding: 11px;
  border-radius: 14px;
  box-shadow: none;
}
:host([data-density="super-compact"]) .kl-home-next-icon { width: 38px; height: 38px; border-radius: 11px; font-size: 18px; }
:host([data-density="super-compact"]) .kl-home-next-title { margin-top: 1px; font-size: var(--kl-type-lg); }
:host([data-density="super-compact"]) .kl-home-next-description { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
:host([data-density="super-compact"]) .kl-home-next-footer { gap: 8px; padding-top: 7px; }
:host([data-density="super-compact"]) .kl-home-section-heading { margin-bottom: 6px; }
:host([data-density="super-compact"]) .kl-home-section-heading h2 { font-size: var(--kl-type-lg); }
:host([data-density="super-compact"]) .kl-feature-grid { gap: 7px; }
:host([data-density="super-compact"]) .kl-feature-card {
  min-height: 84px;
  grid-template-columns: 36px minmax(0, 1fr);
  gap: 6px 9px;
  padding: 9px 10px;
  border-radius: 13px;
}
:host([data-density="super-compact"]) .kl-feature-card-icon { width: 36px; height: 36px; padding: 7px; border-radius: 10px; font-size: 17px; }
:host([data-density="super-compact"]) .kl-feature-card-title { margin-top: 0; font-size: var(--kl-type-md); }
:host([data-density="super-compact"]) .kl-feature-card-footer { gap: 7px; padding-top: 5px; }
:host([data-density="super-compact"]) .kl-layout { grid-template-columns: 270px minmax(0, 1fr); }
:host([data-density="super-compact"]) .kl-search-wrap { padding: 8px; }
:host([data-density="super-compact"]) .kl-sidebar-heading { padding: 2px 8px 7px 10px; }
:host([data-density="super-compact"]) .kl-search { height: 36px; border-radius: 9px; }
:host([data-density="super-compact"]) .kl-sidebar-heading-actions { --kl-chat-tool-size: 32px; }
:host([data-density="super-compact"]) .kl-conversations { padding-inline: 5px; }
:host([data-density="super-compact"]) .kl-conversation {
  grid-template-columns: 36px minmax(0, 1fr) auto;
  gap: 8px;
  padding: 5px 7px;
  border-radius: 10px;
}
:host([data-density="super-compact"]) .kl-conversation .kl-avatar { width: 36px; height: 36px; border-radius: 10px; }
:host([data-density="super-compact"]) .kl-group-conversation.kl-conversation { grid-template-columns: 36px minmax(0, 1fr) auto; }
:host([data-density="super-compact"]) .kl-group-conversation-avatar { width: 36px; height: 36px; border-radius: 10px; }
:host([data-density="super-compact"]) .kl-group-conversation-avatar-inner { border-radius: 6px; }
:host([data-density="super-compact"]) .kl-group-conversation-mark { right: -2px; bottom: -2px; width: 17px; height: 17px; border-width: 2px; }
:host([data-density="super-compact"]) .kl-group-conversation-mark .kl-icon { width: 9px; height: 9px; }
:host([data-density="super-compact"]) .kl-conversation-side { gap: 2px; }
:host([data-density="super-compact"]) .kl-chat { grid-template-rows: 50px minmax(0, 1fr) auto; }
:host([data-density="super-compact"]) .kl-chat-header { gap: 8px; padding-inline: 10px; }
:host([data-density="super-compact"]) .kl-chat-header .kl-avatar { width: 36px; height: 36px; border-radius: 10px; }
:host([data-density="super-compact"]) .kl-messages { padding: 10px 12px; }
:host([data-density="super-compact"]) .kl-message-row { margin-block: 4px; }
:host([data-density="super-compact"]) .kl-message-bubble { padding: 7px 9px 6px; border-radius: 12px 12px 12px 4px; box-shadow: none; }
:host([data-density="super-compact"]) .kl-message-row[data-direction="outgoing"] .kl-message-bubble { border-radius: 12px 12px 4px 12px; }
:host([data-density="super-compact"]) .kl-message-row[data-group="start"],
:host([data-density="super-compact"]) .kl-message-row[data-group="middle"] { margin-bottom: 2px; }
:host([data-density="super-compact"]) .kl-message-row[data-group="middle"],
:host([data-density="super-compact"]) .kl-message-row[data-group="end"] { margin-top: 2px; }
:host([data-density="super-compact"]) .kl-message-row[data-direction="incoming"][data-group="start"] .kl-message-bubble { border-radius: 12px 12px 12px 8px; }
:host([data-density="super-compact"]) .kl-message-row[data-direction="incoming"][data-group="middle"] .kl-message-bubble { border-radius: 8px 12px 12px 8px; }
:host([data-density="super-compact"]) .kl-message-row[data-direction="incoming"][data-group="end"] .kl-message-bubble { border-radius: 8px 12px 12px 4px; }
:host([data-density="super-compact"]) .kl-message-row[data-direction="outgoing"][data-group="start"] .kl-message-bubble { border-radius: 12px 12px 8px 12px; }
:host([data-density="super-compact"]) .kl-message-row[data-direction="outgoing"][data-group="middle"] .kl-message-bubble { border-radius: 12px 8px 8px 12px; }
:host([data-density="super-compact"]) .kl-message-row[data-direction="outgoing"][data-group="end"] .kl-message-bubble { border-radius: 12px 8px 4px 12px; }
:host([data-density="super-compact"]) .kl-message-meta { margin-top: 3px; }
:host([data-density="super-compact"]) .kl-composer { padding: 7px 9px 8px; }
:host([data-density="super-compact"]) .kl-quick-actions { gap: 5px; margin-bottom: 5px; padding-bottom: 2px; }
:host([data-density="super-compact"]) .kl-action-chip { min-height: 30px; padding: 3px 8px; }
:host([data-density="super-compact"]) .kl-composer-row { gap: 7px; }
:host([data-density="super-compact"]) .kl-composer-input { min-height: 38px; padding: 8px 10px; border-radius: 10px; }
:host([data-density="super-compact"]) .kl-send { height: 38px; min-width: 64px; }
:host([data-density="super-compact"]) .kl-composer-options { margin-top: 4px; }
:host([data-density="super-compact"]) .kl-settings-layout { grid-template-columns: 160px minmax(0, 1fr); }
:host([data-density="super-compact"]) .kl-settings-tabs { gap: 3px; padding: 8px 7px; }
:host([data-density="super-compact"]) .kl-settings-tab { min-height: 38px; gap: 7px; padding: 5px 8px; border-radius: 9px; }
:host([data-density="super-compact"]) .kl-settings-panel { padding: 13px 20px 20px; }
:host([data-density="super-compact"]) .kl-settings-panel-body { gap: 10px; }
:host([data-density="super-compact"]) .kl-settings-actions { min-height: 50px; padding: 7px 12px; }
:host([data-density="super-compact"]) .kl-setting-section { gap: 9px; }
:host([data-density="super-compact"]) .kl-setting-row,
:host([data-density="super-compact"]) .kl-setting-action-row { gap: 13px; }
:host([data-density="super-compact"]) .kl-select,
:host([data-density="super-compact"]) .kl-number-input,
:host([data-density="super-compact"]) .kl-color-input { height: 36px; }
:host([data-density="super-compact"]) .kl-color-swatch { width: 27px; height: 27px; }
:host([data-density="super-compact"]) .kl-switch { height: 36px; }
:host([data-density="super-compact"]) .kl-switch-track { inset-block: 5px; }
:host([data-density="super-compact"]) .kl-action-label,
:host([data-density="super-compact"]) .kl-action-template { height: 35px; }
:host([data-density="super-compact"]) .kl-data-tools { gap: 12px; padding: 10px 11px 10px 14px; border-radius: 11px; }
:host([data-density="super-compact"]) .kl-roster-body { gap: 9px; padding: 10px; }
:host([data-density="super-compact"]) .kl-roster-list-pane { gap: 6px; }
:host([data-density="super-compact"]) .kl-roster-scope { min-height: 34px; }
:host([data-density="super-compact"]) .kl-roster-entry { grid-template-columns: 35px minmax(0, 1fr); gap: 7px; padding: 5px; border-radius: 9px; }
:host([data-density="super-compact"]) .kl-roster-entry .kl-avatar { width: 35px; height: 35px; border-radius: 9px; }
:host([data-density="super-compact"]) .kl-roster-detail { padding: 10px; border-radius: 12px; }
:host([data-density="super-compact"]) .kl-roster-quick-actions,
:host([data-density="super-compact"]) .kl-roster-stats { margin-top: 9px; }
:host([data-density="super-compact"]) .kl-roster-notebook { gap: 7px; margin-top: 9px; padding-top: 9px; }
:host([data-density="super-compact"]) .kl-roster-note { min-height: 86px; }

.kl-layout {
  position: relative;
  z-index: 0;
  min-height: 0;
  display: grid;
  grid-template-columns: 310px minmax(0, 1fr);
}

.kl-sidebar {
  min-width: 0;
  min-height: 0;
  display: grid;
  grid-template-areas:
    "search"
    "heading"
    "chats";
  grid-template-rows: auto auto minmax(0, 1fr);
  border-right: 1px solid var(--kl-border);
  background: var(--kl-sidebar-bg);
}

.kl-search-wrap { grid-area: search; padding: 14px; }
.kl-chat-filters { display: flex; gap: 5px; margin-top: 10px; }
.kl-chat-filter { flex: 1; min-width: 0; min-height: 30px; padding: 4px 8px; border: 1px solid transparent; border-radius: 8px; background: transparent; color: var(--kl-muted); font: inherit; font-size: var(--kl-type-sm); cursor: pointer; }
.kl-chat-filter:hover { background: var(--kl-surface-hover); color: var(--kl-text); }
.kl-chat-filter[aria-pressed="true"] { background: var(--kl-surface-2); border-color: var(--kl-border); color: var(--kl-text); }
.kl-chat-filter:focus-visible { outline: 2px solid var(--kl-accent); outline-offset: 2px; }
.kl-group-contact-item[data-available="false"] { opacity: .64; }
.kl-sidebar > .kl-sidebar-heading { grid-area: heading; }
.kl-sidebar > .kl-conversations { grid-area: chats; }
.kl-chat-inbox { grid-area: chats; min-width: 0; min-height: 0; overflow: auto; }
.kl-chat-inbox > .kl-conversations { height: auto; overflow: visible; }
.kl-sidebar-heading-actions > [hidden] { display: none !important; }
.kl-sidebar-heading {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 2px 13px 10px 16px;
  color: var(--kl-gold);
  font-size: var(--kl-type-xs);
  font-weight: 850;
  letter-spacing: 0.13em;
  text-transform: uppercase;
}
.kl-sidebar-heading-actions { display: flex; flex: 0 0 auto; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 6px; max-width: 100%; margin-left: auto; }
.kl-sidebar-new-chat {
  width: var(--kl-chat-tool-size, 36px);
  height: var(--kl-chat-tool-size, 36px);
  flex: 0 0 auto;
  display: grid;
  place-items: center;
  padding: 0;
  border: 1px solid var(--kl-border);
  border-radius: 8px;
  background: var(--kl-surface-2);
  color: var(--kl-text);
  font-size: 16px;
  line-height: 1;
  cursor: pointer;
}
.kl-sidebar-new-chat:hover {
  border-color: var(--kl-border-strong);
  background: var(--kl-surface-hover);
}
.kl-sidebar-gallery {
  width: auto;
  white-space: nowrap;
  grid-auto-flow: column;
  gap: 6px;
  padding-inline: 9px;
  color: var(--kl-gold);
  font-size: var(--kl-type-xs);
  font-weight: 820;
}
.kl-sidebar-gallery .kl-icon { width: 16px; height: 16px; }
.kl-sidebar-new-group .kl-icon { width: 17px; height: 17px; }
.kl-toolbar-group-button {
  --kl-group-tool: #829bb7;
  border-color: color-mix(in srgb, var(--kl-group-tool), var(--kl-border) 72%);
  background:
    linear-gradient(145deg, color-mix(in srgb, var(--kl-group-tool), transparent 90%), transparent),
    var(--kl-surface-2);
  color: color-mix(in srgb, var(--kl-group-tool) 58%, var(--kl-text));
}
.kl-toolbar-group-button:hover {
  border-color: color-mix(in srgb, var(--kl-group-tool), var(--kl-border-strong) 48%);
  background:
    linear-gradient(145deg, color-mix(in srgb, var(--kl-group-tool), transparent 84%), transparent),
    var(--kl-surface-hover);
  color: var(--kl-text);
}
.kl-toolbar-group-button .kl-icon { width: 17px; height: 17px; }
.kl-search,
.kl-composer-input,
.kl-number-input,
.kl-select,
.kl-action-label,
.kl-action-template,
.kl-reaction-input,
.kl-reaction-name,
.kl-reaction-template,
.kl-roster-note,
.kl-roster-tags,
.kl-profile-bio-input {
  border: 1px solid var(--kl-border);
  outline: none;
  background: var(--kl-input-bg);
  color: var(--kl-text);
  transition: border-color 140ms ease, box-shadow 140ms ease;
}

.kl-search,
.kl-composer-input { width: 100%; }

.kl-search {
  height: 44px;
  padding: 0 13px;
  border-radius: 12px;
}

.kl-search:focus,
.kl-composer-input:focus,
.kl-number-input:focus,
.kl-select:focus,
.kl-action-label:focus,
.kl-action-template:focus,
.kl-reaction-input:focus,
.kl-reaction-name:focus,
.kl-reaction-template:focus,
.kl-roster-note:focus,
.kl-roster-tags:focus,
.kl-profile-bio-input:focus {
  border-color: color-mix(in srgb, var(--kl-accent), var(--kl-gold) 30%);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--kl-accent), transparent 78%);
}

.kl-conversations {
  min-height: 0;
  overflow: auto;
  padding: 0 8px 12px;
  scrollbar-color: var(--kl-border-strong) transparent;
  scrollbar-width: thin;
  overscroll-behavior: contain;
  contain: layout paint;
}

.kl-conversation {
  width: 100%;
  display: grid;
  grid-template-columns: 44px minmax(0, 1fr) auto;
  gap: 11px;
  align-items: center;
  padding: 10px;
  border: 1px solid transparent;
  border-radius: 15px;
  background: transparent;
  color: inherit;
  text-align: left;
  cursor: pointer;
}

.kl-conversation:hover { background: color-mix(in srgb, var(--kl-surface-hover), transparent 34%); }
.kl-conversation[data-active="true"] {
  border-color: color-mix(in srgb, var(--kl-accent), transparent 56%);
  background: color-mix(in srgb, var(--kl-accent), transparent 88%);
}
.kl-group-conversation.kl-conversation { grid-template-columns: 48px minmax(0, 1fr) auto; }

.kl-group-conversation-avatar {
  --kl-group-outline: var(--kl-gold);
  position: relative;
  z-index: 0;
  width: 48px;
  height: 48px;
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  grid-template-rows: repeat(2, 1fr);
  gap: 2px;
  padding: 3px;
  border: 2px solid var(--kl-group-outline);
  border-radius: 16px;
  background: color-mix(in srgb, var(--kl-surface-2), transparent 8%);
  overflow: visible;
  isolation: isolate;
}
.kl-group-conversation-avatar-inner {
  min-width: 0;
  min-height: 0;
  display: grid;
  grid-area: 1 / 1 / -1 / -1;
  grid-template-columns: repeat(2, 1fr);
  grid-template-rows: repeat(2, 1fr);
  gap: 2px;
  border-radius: 11px;
  overflow: hidden;
}
.kl-group-conversation-avatar-inner[data-custom-avatar] {
  grid-template-columns: minmax(0, 1fr);
  grid-template-rows: minmax(0, 1fr);
  place-items: center;
  color: var(--kl-text);
  font-size: 12px;
  font-weight: 850;
  text-transform: uppercase;
}
.kl-group-conversation-avatar-inner > img { width: 100%; height: 100%; display: block; object-fit: cover; }
.kl-group-conversation-avatar-item {
  position: relative;
  min-width: 0;
  min-height: 0;
  display: grid;
  place-items: center;
  border-radius: 6px;
  background: var(--kl-avatar-bg);
  overflow: hidden;
  font-size: 8px;
  font-weight: 850;
  text-transform: uppercase;
}
.kl-group-conversation-avatar[data-avatar-count="1"] .kl-group-conversation-avatar-item {
  grid-area: 1 / 1 / 3 / 3;
  font-size: 11px;
}
.kl-group-conversation-avatar[data-avatar-count="2"] .kl-group-conversation-avatar-item {
  grid-row: 1 / -1;
  font-size: 10px;
}
.kl-group-conversation-avatar-item:nth-child(3) { grid-column: 1 / -1; }
.kl-group-conversation-avatar-item img { width: 100%; height: 100%; object-fit: cover; }
.kl-group-conversation-mark {
  position: absolute;
  z-index: 6;
  right: -3px;
  bottom: -3px;
  width: 20px;
  height: 20px;
  display: grid;
  place-items: center;
  border: 3px solid var(--kl-sidebar-bg);
  border-radius: 999px;
  background: var(--kl-gold);
  color: #17100a;
  box-shadow: 0 2px 6px rgba(0, 0, 0, .34);
  pointer-events: none;
}
.kl-group-conversation-mark .kl-icon { width: 11px; height: 11px; stroke-width: 2.2; }
.kl-conversation-kind {
  flex: 0 0 auto;
  padding: 1px 4px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--kl-gold), transparent 82%);
  color: var(--kl-gold);
  font-size: 8px;
  font-weight: 900;
  letter-spacing: .06em;
}
.kl-conversation-preview[data-draft="true"] {
  color: color-mix(in srgb, var(--kl-accent), var(--kl-gold) 28%);
  font-style: italic;
}

.kl-avatar {
  position: relative;
  width: 44px;
  height: 44px;
  display: grid;
  place-items: center;
  border: 1px solid var(--kl-border);
  border-radius: 15px;
  background: var(--kl-avatar-bg);
  overflow: visible;
  isolation: isolate;
  font-weight: 850;
  text-transform: uppercase;
}
.kl-avatar > img { position: absolute; inset: 0; width: 100%; height: 100%; min-width: 0; min-height: 0; display: block; object-fit: cover; object-position: center; border-radius: inherit; }
.kl-avatar-button {
  min-width: 0;
  display: grid;
  place-items: center;
  padding: 0;
  border: 0;
  border-radius: 15px;
  background: transparent;
  color: inherit;
  cursor: pointer;
}
.kl-avatar-button:hover .kl-avatar { border-color: var(--kl-border-strong); filter: brightness(1.08); }
.kl-avatar-button:focus-visible { outline: 2px solid var(--kl-gold); outline-offset: 2px; }
.kl-avatar:not(.kl-addon-profile-avatar)[data-avatar-frame="blossom"] {
  border-color: #e97c94;
  box-shadow: inset 0 0 0 2px rgba(255, 211, 220, 0.72), 0 0 0 1px rgba(183, 23, 57, 0.25);
}
.kl-avatar:not(.kl-addon-profile-avatar)[data-avatar-frame="rose"] {
  border-color: #ff5a68;
  box-shadow: inset 0 0 0 2px rgba(112, 7, 24, 0.78), 0 0 0 1px rgba(255, 51, 76, 0.34);
}
.kl-avatar:not(.kl-addon-profile-avatar)[data-avatar-frame="starlight"] {
  border-color: #b8a8ff;
  box-shadow: inset 0 0 0 2px rgba(119, 105, 222, 0.68), 0 0 0 1px rgba(208, 194, 255, 0.30);
}
.kl-avatar:not(.kl-addon-profile-avatar)[data-avatar-frame="laurel"] {
  border-color: #d8b65d;
  box-shadow: inset 0 0 0 2px rgba(37, 105, 65, 0.78), 0 0 0 1px rgba(221, 188, 100, 0.34);
}
.kl-avatar:not(.kl-addon-profile-avatar)[data-avatar-frame="thorn"] {
  border-color: #51d6a0;
  box-shadow: inset 0 0 0 2px rgba(5, 35, 26, 0.88), 0 0 0 1px rgba(45, 201, 143, 0.34);
}
.kl-avatar:not(.kl-addon-profile-avatar)[data-avatar-frame="moon"] {
  border-color: #b9c7ff;
  box-shadow: inset 0 0 0 2px rgba(62, 68, 142, 0.76), 0 0 8px rgba(133, 154, 255, 0.24);
}
.kl-avatar:not(.kl-addon-profile-avatar)[data-avatar-frame="ribbon"] {
  border-color: #62e0c2;
  box-shadow: inset 0 0 0 2px rgba(7, 63, 54, 0.78), 0 0 0 1px rgba(78, 224, 194, 0.34);
}
.kl-avatar:not(.kl-addon-profile-avatar)[data-avatar-frame="laurel"]::after,
.kl-avatar:not(.kl-addon-profile-avatar)[data-avatar-frame="thorn"]::after,
.kl-avatar:not(.kl-addon-profile-avatar)[data-avatar-frame="moon"]::after,
.kl-avatar:not(.kl-addon-profile-avatar)[data-avatar-frame="ribbon"]::after {
  content: "";
  position: absolute;
  z-index: 2;
  inset: 0;
  border-radius: inherit;
  pointer-events: none;
}
.kl-avatar:not(.kl-addon-profile-avatar)[data-avatar-frame="laurel"]::after {
  background:
    radial-gradient(ellipse at 10% 22%, #e5c66f 0 2px, transparent 3px),
    radial-gradient(ellipse at 15% 72%, #76a467 0 2px, transparent 3px),
    radial-gradient(ellipse at 87% 18%, #a8c279 0 2px, transparent 3px);
}
.kl-avatar:not(.kl-addon-profile-avatar)[data-avatar-frame="thorn"]::after {
  background:
    conic-gradient(from 18deg at 9% 18%, transparent 0 38%, #62e6ad 40% 55%, transparent 57%),
    conic-gradient(from 210deg at 87% 18%, transparent 0 40%, #126b4d 42% 57%, transparent 59%),
    conic-gradient(from 110deg at 14% 82%, transparent 0 42%, #2dbb82 44% 58%, transparent 60%);
}
.kl-avatar:not(.kl-addon-profile-avatar)[data-avatar-frame="moon"]::after {
  background:
    radial-gradient(circle at 16% 17%, transparent 0 4px, #eef1ff 5px 7px, transparent 8px),
    radial-gradient(circle at 84% 20%, #dff7ff 0 1px, transparent 2px),
    radial-gradient(circle at 18% 76%, #b9c7ff 0 1px, transparent 2px);
}
.kl-avatar:not(.kl-addon-profile-avatar)[data-avatar-frame="ribbon"]::after {
  background:
    linear-gradient(135deg, rgba(102, 232, 202, 0.90) 0 7%, transparent 7% 100%),
    radial-gradient(ellipse at 88% 18%, #9ff5e2 0 3px, transparent 4px),
    radial-gradient(ellipse at 13% 75%, #2fb796 0 2px, transparent 3px);
}

.kl-conversation-main { min-width: 0; }
.kl-conversation-name-row { display: flex; align-items: center; gap: 6px; min-width: 0; }
.kl-conversation-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 750; }
.kl-pin { width: 13px; height: 13px; color: var(--kl-gold); }
.kl-conversation-preview { overflow: hidden; color: var(--kl-muted); font-size: var(--kl-type-body); text-overflow: ellipsis; white-space: nowrap; }
.kl-conversation-side { align-self: stretch; display: flex; flex-direction: column; align-items: flex-end; justify-content: center; gap: 5px; }
.kl-time { inline-size:8ch; min-width:8ch; color: var(--kl-muted); font-size: var(--kl-type-xs); font-variant-numeric:tabular-nums; text-align:end; white-space: nowrap; }
.kl-unread {
  min-width: 19px;
  height: 19px;
  display: grid;
  place-items: center;
  padding: 0 5px;
  border-radius: 999px;
  background: var(--kl-accent);
  color: var(--kl-accent-foreground);
  font-size: var(--kl-type-xs);
  font-weight: 850;
}

.kl-main {
  min-width: 0;
  min-height: 0;
  display: grid;
  background: transparent;
}

.kl-empty {
  place-self: center;
  width: min(340px, 80%);
  text-align: center;
}

.kl-empty-mark {
  width: 76px;
  height: 76px;
  display: grid;
  place-items: center;
  margin: 0 auto 16px;
  border: 1px solid var(--kl-border-strong);
  border-radius: 50%;
  background:
    radial-gradient(circle at center, color-mix(in srgb, var(--kl-accent), transparent 18%) 0 32%, transparent 33%),
    var(--kl-surface);
  color: var(--kl-gold);
  font-size: 30px;
  font-weight: 900;
}

.kl-empty-title { margin: 0 0 7px; font-family: Georgia, "Times New Roman", serif; font-size: var(--kl-type-xl); font-weight: 700; }
.kl-empty-copy { margin: 0 0 18px; color: var(--kl-muted); }

.kl-chat {
  min-width: 0;
  min-height: 0;
  display: grid;
  grid-template-rows: 62px minmax(0, 1fr) auto;
}

.kl-chat-header {
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 0 16px;
  border-bottom: 1px solid var(--kl-border);
}

.kl-back { display: none; }
.kl-chat-person { min-width: 0; margin-right: auto; }
.kl-chat-name { overflow: hidden; font-size: var(--kl-type-md); font-weight: 850; text-overflow: ellipsis; white-space: nowrap; }
.kl-chat-number { color: var(--kl-muted); font-size: var(--kl-type-sm); }
.kl-chat-room {
  min-width: 0;
  max-width: min(220px, 31vw);
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--kl-gold);
  font-size: var(--kl-type-sm);
}
.kl-chat-room::before { content: "\xB7"; color: var(--kl-meta); }
.kl-chat-room-icon { width: 14px; height: 14px; flex: 0 0 auto; }
.kl-chat-room-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

.kl-messages {
  min-height: 0;
  overflow-y: auto;
  padding: 18px;
  scrollbar-color: var(--kl-border-strong) transparent;
  scrollbar-width: thin;
  scroll-behavior: auto;
  overscroll-behavior: contain;
  overflow-anchor: none;
  scrollbar-gutter: stable;
  contain: paint;
  touch-action: pan-y;
  -webkit-overflow-scrolling: touch;
}

.kl-message-row {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 8px 0;
}
.kl-message-row[data-group="start"],
.kl-message-row[data-group="middle"] { margin-bottom: 2px; }
.kl-message-row[data-group="middle"],
.kl-message-row[data-group="end"] { margin-top: 2px; }
.kl-message-row[data-direction="outgoing"] { flex-direction: row-reverse; }
.kl-message-bubble {
  position: relative;
  max-width: min(72%, 540px);
  padding: 10px 13px 8px;
  border: 1px solid color-mix(in srgb, var(--kl-border), var(--kl-accent) 9%);
  border-radius: 17px 17px 17px 5px;
  background: color-mix(in srgb, var(--kl-surface-2), var(--kl-surface) 18%);
  overflow: hidden;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}
.kl-message-bubble[data-media="true"] { width: min(88%, 720px); max-width: 720px; }
.kl-message-bubble::before {
  content: "";
  position: absolute;
  top: 0;
  right: 13px;
  left: 13px;
  height: 1px;
  border-radius: 999px;
  background: linear-gradient(90deg, transparent, var(--kl-accent), transparent);
  opacity: 0.24;
  pointer-events: none;
}
.kl-message-row[data-direction="outgoing"] .kl-message-bubble {
  border-color: color-mix(in srgb, var(--kl-accent), var(--kl-gold) 28%);
  border-radius: 17px 17px 5px 17px;
  background: color-mix(in srgb, var(--kl-accent), #070708 16%);
  color: var(--kl-accent-foreground);
}
.kl-message-row[data-direction="outgoing"] .kl-message-bubble::before {
  background: linear-gradient(90deg, transparent, var(--kl-gold), transparent);
  opacity: 0.2;
}
.kl-message-row[data-direction="incoming"][data-group="start"] .kl-message-bubble { border-radius: 17px 17px 17px 9px; }
.kl-message-row[data-direction="incoming"][data-group="middle"] .kl-message-bubble { border-radius: 9px 17px 17px 9px; }
.kl-message-row[data-direction="incoming"][data-group="end"] .kl-message-bubble { border-radius: 9px 17px 17px 5px; }
.kl-message-row[data-direction="outgoing"][data-group="start"] .kl-message-bubble { border-radius: 17px 17px 9px 17px; }
.kl-message-row[data-direction="outgoing"][data-group="middle"] .kl-message-bubble { border-radius: 17px 9px 9px 17px; }
.kl-message-row[data-direction="outgoing"][data-group="end"] .kl-message-bubble { border-radius: 17px 9px 5px 17px; }
.kl-message-row:hover .kl-message-bubble { border-color: color-mix(in srgb, var(--kl-border-strong), var(--kl-accent) 18%); }
.kl-message-meta { display: flex; align-items:center; justify-content: flex-end; gap: 7px; margin-top: 6px; color: var(--kl-meta); font-size: var(--kl-type-xxs); font-weight: 650; letter-spacing: 0.015em; }
.kl-message-row[data-direction="outgoing"] .kl-message-meta { color: color-mix(in srgb, var(--kl-accent-foreground), transparent 32%); }
/* Move the complete stamp toward the trailing edge without changing its
   reserved footprint for pending/sent/read or either clock format. */
.kl-message-stamp { display:inline-grid; grid-template-columns:8ch 20px; align-items:baseline; column-gap:2px; flex:none; min-width:calc(8ch + 22px); white-space:nowrap; transform:translateX(4px); }
.kl-message-time { display:inline-block; inline-size:8ch; min-width:8ch; text-align:end; white-space:nowrap; font-variant-numeric:tabular-nums; }
/* Bring the clock closer to the strokes inside the SVG's leading whitespace.
   Keep both reserved columns and the checks stationary in either clock format. */
.kl-message-stamp > .kl-message-time { transform:translateX(3px); }
/* Share the text baseline, and size the ink to the digits rather than their
   line box. Keep the existing slot so receipt updates cannot move the stamp. */
.kl-message-receipt { display:inline-block; inline-size:20px; min-width:20px; block-size:12px; color:inherit; line-height:inherit; }
.kl-message-receipt svg { display:inline-block; inline-size:20px; block-size:0.72em; block-size:1cap; vertical-align:baseline; overflow:visible; }
.kl-message-receipt path { fill:none; stroke:currentColor; stroke-width:1; stroke-linecap:butt; stroke-linejoin:miter; vector-effect:non-scaling-stroke; }
.kl-message-receipt .kl-message-receipt-read-right { visibility:hidden; }
.kl-message-receipt[data-state="pending"] { visibility:hidden; }
.kl-message-receipt[data-state="sent"] .kl-message-receipt-left { visibility:hidden; }
.kl-message-receipt[data-state="read"] .kl-message-receipt-right { visibility:hidden; }
.kl-message-receipt[data-state="read"] .kl-message-receipt-left,
.kl-message-receipt[data-state="read"] .kl-message-receipt-read-right,
.kl-message-receipt[data-state="sent"] .kl-message-receipt-right { visibility:visible; }
.kl-message-room { max-width: 180px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.kl-load-older { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; text-align: center; padding: 3px 0 11px; overflow-anchor: none; }
.kl-load-older [role="status"] { font-size: 12px; line-height: 1.4; }
.kl-load-older .kl-text-button { min-height: 34px; }
.kl-message-navigation { position: sticky; top: 0; z-index: 2; flex: none; display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 10px; border-radius: 8px; background: var(--kl-panel-bg); color: var(--kl-muted); font-size: 12px; }
.kl-message-navigation [role="status"] { flex: 1 1 160px; }
.kl-message-navigation button { min-height: 34px; }
.kl-message-row[data-highlight="true"] .kl-message-bubble { outline: 2px solid var(--kl-gold); outline-offset: 3px; }

.kl-composer {
  padding: 12px 14px 14px;
  border-top: 1px solid var(--kl-border);
  background: var(--kl-composer-bg);
}

.kl-typing-indicator {
  min-height: 20px;
  display: flex;
  align-items: center;
  gap: 6px;
  margin: -4px 2px 6px;
  color: var(--kl-muted);
  font-size: var(--kl-type-sm);
}
.kl-typing-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.kl-typing-dots { display: inline-flex; align-items: center; gap: 3px; }
.kl-typing-dots i {
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: var(--kl-gold);
  animation: kl-typing-dot 1.15s ease-in-out infinite;
}
.kl-typing-dots i:nth-child(2) { animation-delay: 120ms; }
.kl-typing-dots i:nth-child(3) { animation-delay: 240ms; }
@keyframes kl-typing-dot {
  0%, 60%, 100% { opacity: 0.35; transform: translateY(0); }
  30% { opacity: 1; transform: translateY(-2px); }
}

.kl-quick-actions {
  display: flex;
  gap: 7px;
  margin: 0 0 9px;
  overflow-x: auto;
  padding: 1px 1px 4px;
  scrollbar-width: thin;
  scrollbar-color: var(--kl-border-strong) transparent;
}
.kl-action-chip {
  min-height: 36px;
  flex: 0 0 auto;
  padding: 4px 10px;
  border: 1px solid var(--kl-border);
  border-radius: 999px;
  background: color-mix(in srgb, var(--kl-surface-2), transparent 8%);
  color: var(--kl-text);
  font-size: var(--kl-type-sm);
  font-weight: 750;
  cursor: pointer;
}
.kl-action-chip:hover { border-color: var(--kl-border-strong); background: var(--kl-surface-hover); }

.kl-composer-row { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 10px; align-items: end; }
.kl-composer-input {
  min-height: 44px;
  max-height: 120px;
  padding: 11px 13px;
  resize: none;
  border-radius: 14px;
}
.kl-send { min-width: 82px; height: 44px; display: inline-flex; align-items: center; justify-content: center; gap: 7px; }
.kl-send .kl-icon { width: 16px; height: 16px; }
.kl-composer-options { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-top: 8px; color: var(--kl-muted); font-size: var(--kl-type-sm); }
.kl-check { min-height: 32px; display: inline-flex; align-items: center; gap: 7px; cursor: pointer; }
.kl-check input { accent-color: var(--kl-accent); }
.kl-counter[data-over="true"] { color: var(--kl-danger); font-weight: 750; }

${DIALOG_FRAME_STYLES}
/* Profile fields keep their natural height when the keyboard reduces the
   dialog. The body scrolls; individual fields and disclosures must not shrink. */
.kl-presence-body { min-width: 0; display: flex; flex-direction: column; }
.kl-presence-body > * { min-width: 0; flex: 0 0 auto; }
.kl-setting-section { display: grid; gap: 14px; }
.kl-setting-section + .kl-setting-section { padding-top: 17px; border-top: 1px solid var(--kl-border); }
.kl-setting-section-title { color: var(--kl-gold); font-size: var(--kl-type-xs); font-weight: 850; letter-spacing: 0.14em; text-transform: uppercase; }
.kl-setting-row { display: flex; align-items: center; justify-content: space-between; gap: 20px; }
.kl-setting-copy { min-width: 0; }
.kl-setting-name { font-weight: 750; }
.kl-setting-help { margin-top: 2px; color: var(--kl-muted); font-size: var(--kl-type-sm); }
.kl-image-upload-settings-options {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 10px;
  padding: 12px;
  border: 1px solid var(--kl-border);
  border-radius: 13px;
  background: color-mix(in srgb, var(--kl-surface-2), transparent 24%);
}
.kl-image-upload-setting-field { min-width: 0; display: grid; gap: 5px; color: var(--kl-muted); font-size: var(--kl-type-xs); font-weight: 750; }
.kl-image-upload-setting-input { width: 100%; min-width: 0; }
.kl-image-upload-privacy { display: flex; align-items: flex-start; gap: 8px; margin: 1px 0 0; color: var(--kl-muted); font-size: var(--kl-type-xs); }
.kl-image-upload-privacy .kl-icon { width: 16px; height: 16px; flex: 0 0 auto; margin-top: 1px; color: var(--kl-gold); }
.kl-inline-link { color: var(--kl-gold); text-underline-offset: 2px; }
.kl-number-input { width: 90px; height: 44px; padding: 0 10px; border-radius: 11px; }
.kl-select { width: 156px; height: 44px; padding: 0 10px; border-radius: 11px; }
.kl-color-control { display: flex; align-items: center; gap: 8px; }
.kl-color-presets { display: flex; align-items: center; gap: 5px; }
.kl-color-swatch {
  width: 32px;
  height: 32px;
  padding: 0;
  border: 2px solid var(--kl-surface);
  border-radius: 50%;
  outline: 1px solid var(--kl-border);
  background: var(--kl-swatch);
  cursor: pointer;
}
.kl-color-swatch:hover { outline-color: var(--kl-border-strong); transform: scale(1.08); }
.kl-color-swatch[data-selected="true"] {
  outline: 2px solid var(--kl-text);
  outline-offset: 2px;
}
.kl-color-input {
  width: 46px;
  height: 44px;
  padding: 3px;
  border: 1px solid var(--kl-border);
  border-radius: 10px;
  background: var(--kl-input-bg);
  cursor: pointer;
}
.kl-switch { width: 48px; height: 44px; position: relative; flex: 0 0 auto; }
.kl-switch input { position: absolute; opacity: 0; pointer-events: none; }
.kl-switch-track { position: absolute; inset: 9px 0; border: 1px solid var(--kl-border); border-radius: 999px; background: var(--kl-surface-hover); cursor: pointer; transition: background 140ms ease; }
.kl-switch-track::after { content: ""; position: absolute; top: 2px; left: 2px; width: 20px; height: 20px; border-radius: 50%; background: #fff8eb; box-shadow: 0 1px 4px rgba(0, 0, 0, 0.24); transition: transform 140ms ease; }
.kl-switch input:checked + .kl-switch-track { background: var(--kl-accent); }
.kl-switch input:checked + .kl-switch-track::after { background: var(--kl-accent-foreground); transform: translateX(22px); }
.kl-dialog-actions { position: relative; z-index: 1; display: flex; flex: 0 0 auto; justify-content: flex-end; gap: 9px; padding: 12px 18px 18px; border-top: 1px solid var(--kl-border); background: var(--kl-panel-bg); }
.kl-unsaved-dialog { width: min(440px, calc(100vw - 32px)); }
.kl-unsaved-dialog .kl-dialog-body { overflow: visible; }
.kl-unsaved-copy { margin: 0; color: var(--kl-muted); font-size: var(--kl-type-sm); line-height: 1.55; }
.kl-unsaved-dialog .kl-dialog-actions { flex-wrap: wrap; }

.kl-action-editor { display: grid; gap: 8px; }
.kl-action-editor-row { display: grid; grid-template-columns: 100px minmax(0, 1fr) 40px; gap: 7px; align-items: center; }
.kl-action-label,
.kl-action-template { width: 100%; height: 40px; min-width: 0; padding: 0 9px; border-radius: 10px; }
.kl-remove-action { width: 40px; height: 40px; color: var(--kl-danger); }
.kl-add-action { justify-self: start; }
.kl-settings-disclosure { overflow: clip; border: 1px solid var(--kl-border); border-radius: 13px; background: color-mix(in srgb, var(--kl-surface-2), transparent 30%); }
.kl-settings-disclosure > summary { min-height: 48px; display: flex; align-items: center; gap: 10px; padding: 9px 12px; color: var(--kl-text); font-weight: 780; cursor: pointer; list-style: none; }
.kl-settings-disclosure > summary::-webkit-details-marker { display: none; }
.kl-settings-disclosure > summary::before { content: ""; width: 8px; height: 8px; flex: 0 0 auto; border-right: 2px solid var(--kl-muted); border-bottom: 2px solid var(--kl-muted); transform: rotate(-45deg); transition: transform 140ms ease; }
.kl-settings-disclosure[open] > summary::before { transform: rotate(45deg); }
.kl-settings-disclosure > summary:hover { background: var(--kl-surface-hover); }
.kl-settings-disclosure > summary:focus-visible { outline: 2px solid color-mix(in srgb, var(--kl-accent), var(--kl-gold) 24%); outline-offset: -2px; }
.kl-disclosure-meta { margin-left: auto; color: var(--kl-meta); font-size: var(--kl-type-xs); font-weight: 650; }
.kl-settings-disclosure > summary .kl-data-tools-count { display: inline; margin: 0 0 0 auto; }
.kl-sound-choices { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; padding: 0 12px 12px; border-top: 1px solid var(--kl-border); }
.kl-sound-choice { min-width: 0; display: grid; gap: 6px; padding-top: 11px; }
.kl-sound-choice-controls { min-width: 0; display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 6px; }
.kl-sound-choice .kl-select { width: 100%; min-width: 0; }
.kl-sound-preview { min-width: 58px; padding-inline: 10px; }
.kl-volume-control { min-width: 210px; display: grid; grid-template-columns: minmax(120px, 1fr) 48px; align-items: center; gap: 10px; }
.kl-volume-input { width: 100%; accent-color: var(--kl-accent); cursor: pointer; }
.kl-volume-value { color: var(--kl-gold); font-variant-numeric: tabular-nums; font-weight: 800; text-align: right; }
.kl-custom-sounds-body { display: grid; gap: 10px; padding: 12px; border-top: 1px solid var(--kl-border); }
.kl-custom-sound-list { display: grid; gap: 7px; }
.kl-custom-sound { display: grid; grid-template-columns: minmax(0, 1fr) auto auto; align-items: center; gap: 8px; padding: 9px; border: 1px solid var(--kl-border); border-radius: 12px; background: var(--kl-surface-1); }
.kl-custom-sound-copy { min-width: 0; display: grid; gap: 2px; }
.kl-custom-sound-copy strong { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.kl-custom-sound-copy span,
.kl-custom-sound-empty { color: var(--kl-muted); font-size: var(--kl-type-xs); }
.kl-reaction-advanced-content { display: grid; gap: 16px; padding: 12px; border-top: 1px solid var(--kl-border); }
.kl-reaction-safety { display: flex; align-items: flex-start; gap: 9px; padding: 11px 12px; border: 1px solid color-mix(in srgb, var(--kl-gold), transparent 68%); border-radius: 12px; background: color-mix(in srgb, var(--kl-gold), transparent 92%); color: var(--kl-muted); font-size: var(--kl-type-sm); line-height: 1.45; }
.kl-reaction-safety-icon { width: 18px; height: 18px; flex: 0 0 auto; margin-top: 1px; color: var(--kl-gold); }
.kl-reaction-rules-heading { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; }
.kl-reaction-rules-heading .kl-data-tools-count { margin-top: 0; }
.kl-reaction-rules-editor { display: grid; gap: 10px; }
.kl-reaction-rule { display: grid; gap: 10px; padding: 11px; border: 1px solid var(--kl-border); border-radius: 13px; background: color-mix(in srgb, var(--kl-surface-2), transparent 24%); }
.kl-reaction-rule-header { min-width: 0; display: grid; grid-template-columns: auto minmax(120px, 1fr) auto; gap: 8px; align-items: center; }
.kl-reaction-rule-enabled { min-height: 40px; display: inline-flex; align-items: center; gap: 6px; padding: 0 9px; border: 1px solid var(--kl-border); border-radius: 10px; background: var(--kl-input-bg); color: var(--kl-muted); font-size: var(--kl-type-sm); font-weight: 750; cursor: pointer; }
.kl-reaction-rule-enabled:has(input:checked) { border-color: color-mix(in srgb, var(--kl-accent), transparent 45%); background: color-mix(in srgb, var(--kl-accent), transparent 88%); color: var(--kl-text); }
.kl-reaction-rule-enabled input { accent-color: var(--kl-accent); }
.kl-reaction-name,
.kl-reaction-input { width: 100%; min-width: 0; height: 40px; padding: 0 9px; border-radius: 10px; }
.kl-reaction-rule-order { display: flex; gap: 4px; }
.kl-reaction-move { width: 36px; height: 40px; font-size: 17px; font-weight: 850; }
.kl-reaction-move--up .kl-icon { transform: rotate(90deg); }
.kl-reaction-move--down .kl-icon { transform: rotate(-90deg); }
.kl-reaction-rule-grid { min-width: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
.kl-reaction-field { min-width: 0; display: grid; align-content: start; gap: 4px; }
.kl-reaction-field-label { color: var(--kl-meta); font-size: var(--kl-type-xs); font-weight: 720; }
.kl-reaction-field .kl-select,
.kl-reaction-field .kl-number-input { width: 100%; height: 40px; }
.kl-reaction-field[data-disabled] { opacity: 0.48; }
.kl-reaction-template-field { grid-column: 1 / -1; }
.kl-reaction-template { width: 100%; min-height: 58px; resize: vertical; padding: 8px 9px; border-radius: 10px; line-height: 1.35; }
.kl-reaction-rule-note { color: var(--kl-meta); font-size: var(--kl-type-xs); line-height: 1.4; }
.kl-reaction-rule-note[data-public="true"] { color: color-mix(in srgb, var(--kl-gold), var(--kl-text) 25%); }

.kl-new-chat-dialog {
  width: min(480px, calc(100vw - 32px));
  max-height: min(760px, calc(100dvh - 16px));
}
:host([data-short-viewport="true"]) :is(.kl-new-chat-dialog,.kl-presence-dialog) {
  max-height: min(760px, var(--kl-visible-dialog-height));
  top: var(--kl-visible-dialog-top);
  bottom: auto;
  margin-block: 0;
}
.kl-new-chat-body {
  display: flex;
  flex-direction: column;
  gap: 12px;
  overflow: auto;
  overscroll-behavior: contain;
}
.kl-new-chat-body > :not(.kl-contact-results) { flex-shrink: 0; }
.kl-new-chat-query { flex: 0 0 auto; }
.kl-contact-toolbar { min-width: 0; display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.kl-contact-controls { min-width: 0; display: flex; align-items: center; gap: 6px; }
.kl-contact-controls .kl-select { width: auto; min-width: 112px; height: 36px; padding-inline: 8px 28px; font-size: var(--kl-type-xs); }
.kl-contact-heading { color: var(--kl-gold); font-size: var(--kl-type-xs); font-weight: 850; letter-spacing: 0.14em; text-transform: uppercase; }
.kl-contact-results {
  min-height: 120px;
  max-height: none;
  flex: 1 1 180px;
  overflow-y: auto;
  overscroll-behavior: contain;
  scroll-padding-block: 8px;
}
.kl-contact {
  width: 100%;
  display: grid;
  grid-template-columns: 42px minmax(0, 1fr);
  gap: 11px;
  align-items: center;
  padding: 9px;
  border: 1px solid transparent;
  border-radius: 13px;
  background: transparent;
  color: inherit;
  text-align: left;
  cursor: pointer;
}
.kl-contact[data-picker="true"] { grid-template-columns: 42px minmax(0, 1fr) 40px; }
.kl-contact[data-selected="true"] {
  border-color: color-mix(in srgb, var(--kl-gold), transparent 36%);
  background: color-mix(in srgb, var(--kl-gold), transparent 90%);
}
.kl-contact-toggle {
  width: 40px;
  height: 40px;
  display: grid;
  place-items: center;
  justify-self: end;
  border: 1px solid var(--kl-border-strong);
  border-radius: 11px;
  background: var(--kl-input-bg);
  color: var(--kl-muted);
}
.kl-contact-toggle .kl-icon { width: 18px; height: 18px; }
.kl-contact[data-selected="true"] .kl-contact-toggle {
  border-color: var(--kl-gold);
  background: color-mix(in srgb, var(--kl-gold), transparent 86%);
  color: var(--kl-gold);
}
.kl-contact:hover { border-color: var(--kl-border); background: var(--kl-surface-hover); }
.kl-contact .kl-avatar { width: 42px; height: 42px; border-radius: 13px; }
.kl-contact-copy { min-width: 0; }
.kl-contact-name { overflow: hidden; font-weight: 750; text-overflow: ellipsis; white-space: nowrap; }
.kl-contact-meta { display: flex; align-items: center; gap: 7px; }
.kl-contact-number,
.kl-contact-empty { color: var(--kl-muted); font-size: var(--kl-type-sm); }
.kl-contact-native-state { color: var(--kl-meta); font-size: var(--kl-type-xs); }
.kl-contact-native-state::before { content: "\xB7"; margin-right: 7px; }
.kl-contact[data-presence-state="online"] .kl-contact-native-state { color: #68d391; }
.kl-contact[data-presence-state="idle"] .kl-contact-native-state { color: #e6ad45; }
.kl-contact[data-presence-state="dnd"] .kl-contact-native-state { color: #e55365; }
.kl-contact[data-native-state="room"] { border-color: color-mix(in srgb, var(--kl-accent), transparent 78%); }
.kl-contact-empty { padding: 18px 8px; text-align: center; }

.kl-sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}
.kl-finder-dialog { width: min(680px, calc(100vw - 32px)); }
.kl-finder-body {
  position: relative;
  min-height: 360px;
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  gap: 12px;
  padding: 16px;
}
.kl-finder-input-wrap { position: relative; }
.kl-finder-search-icon {
  position: absolute;
  z-index: 1;
  top: 50%;
  left: 15px;
  color: var(--kl-gold);
  width: 21px;
  height: 21px;
  pointer-events: none;
  transform: translateY(-50%);
}
.kl-finder-query {
  width: 100%;
  height: 52px;
  padding: 0 42px;
  border: 1px solid var(--kl-border-strong);
  border-radius: 15px;
  background: var(--kl-input-bg);
  color: var(--kl-text);
  font-size: var(--kl-type-body);
  outline: none;
}
.kl-finder-query:focus {
  border-color: color-mix(in srgb, var(--kl-accent), var(--kl-gold) 30%);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--kl-accent), transparent 78%);
}
.kl-finder-results {
  min-height: 260px;
  max-height: min(480px, calc(100vh - 240px));
  display: grid;
  align-content: start;
  gap: 4px;
  overflow-y: auto;
  scrollbar-color: var(--kl-border-strong) transparent;
  scrollbar-width: thin;
}
.kl-finder-result {
  width: 100%;
  min-width: 0;
  min-height: 64px;
  display: grid;
  grid-template-columns: 42px minmax(0, 1fr) auto;
  gap: 11px;
  align-items: center;
  padding: 9px 10px;
  border: 1px solid transparent;
  border-radius: 14px;
  background: transparent;
  color: inherit;
  text-align: left;
  cursor: pointer;
}
.kl-finder-result:hover,
.kl-finder-result[data-selected="true"] {
  border-color: color-mix(in srgb, var(--kl-accent), var(--kl-gold) 25%);
  background: color-mix(in srgb, var(--kl-accent), transparent 87%);
}
.kl-finder-result-icon {
  width: 42px;
  height: 42px;
  display: grid;
  place-items: center;
  border: 1px solid var(--kl-border);
  border-radius: 13px;
  background: var(--kl-surface-2);
  color: var(--kl-gold);
}
.kl-finder-result-symbol { width: 20px; height: 20px; }
.kl-finder-result-copy {
  min-width: 0;
  display: grid;
  gap: 2px;
}
.kl-finder-result-title {
  overflow: hidden;
  font-weight: 820;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.kl-finder-result-detail {
  overflow: hidden;
  color: var(--kl-muted);
  font-size: var(--kl-type-xs);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.kl-finder-result-category {
  padding: 3px 7px;
  border: 1px solid var(--kl-border);
  border-radius: 999px;
  color: var(--kl-meta);
  font-size: var(--kl-type-xxs);
  font-weight: 850;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  white-space: nowrap;
}
.kl-finder-loading,
.kl-finder-empty {
  min-height: 220px;
  display: grid;
  align-content: center;
  justify-items: center;
  gap: 5px;
  padding: 24px;
  color: var(--kl-muted);
  font-size: var(--kl-type-sm);
  text-align: center;
}
.kl-finder-empty-title { color: var(--kl-text); font-size: var(--kl-type-body); font-weight: 820; }
.kl-finder-footer {
  min-height: 50px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 10px 16px;
  border-top: 1px solid var(--kl-border);
  background: var(--kl-topbar-bg);
  color: var(--kl-muted);
  font-size: var(--kl-type-xs);
}
.kl-finder-keys { display: inline-flex; align-items: center; gap: 5px; white-space: nowrap; }

.kl-roster-body {
  min-width: 0;
  min-height: 0;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 14px;
  padding: 18px;
  overflow: hidden;
}
.kl-players-toolbar { margin-left: auto; justify-content: flex-end; }
.kl-players-toolbar .kl-text-button { min-height: 40px; display: inline-flex; align-items: center; gap: 6px; }
.kl-players-toolbar .kl-icon { width: 16px; height: 16px; }
.kl-players-requests[aria-pressed="true"] { border-color: var(--kl-gold); color: var(--kl-gold); background: color-mix(in srgb, var(--kl-gold), transparent 89%); }
.kl-friend-navigation { min-width: 0; }
.kl-request-segments { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); padding: 3px; border: 1px solid var(--kl-border); border-radius: 11px; background: var(--kl-input-bg); }
.kl-request-segments .kl-directory-filter { width: 100%; border-color: transparent; background: transparent; }
.kl-roster-list-pane {
  min-width: 0;
  min-height: 0;
  display: grid;
  grid-template-rows: auto auto minmax(0, 1fr);
  gap: 9px;
}
.kl-roster-scopes {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 5px;
  padding: 4px;
  border: 1px solid var(--kl-border);
  border-radius: 12px;
  background: var(--kl-input-bg);
}
.kl-roster-scope {
  min-height: 40px;
  padding: 4px 7px;
  border: 1px solid transparent;
  border-radius: 8px;
  background: transparent;
  color: var(--kl-muted);
  font-size: var(--kl-type-xs);
  font-weight: 800;
  cursor: pointer;
}
.kl-roster-scope:hover { color: var(--kl-text); background: var(--kl-surface-hover); }
.kl-roster-scope[data-active="true"] {
  border-color: var(--kl-border-strong);
  background: var(--kl-surface-2);
  color: var(--kl-text);
}
.kl-roster-list {
  min-height: 0;
  overflow-y: auto;
  padding: 4px;
  border: 1px solid var(--kl-border);
  border-radius: 14px;
  background: color-mix(in srgb, var(--kl-input-bg), transparent 18%);
  scrollbar-color: var(--kl-border-strong) transparent;
  scrollbar-width: thin;
  overscroll-behavior: contain;
  contain: layout paint;
}
.kl-roster-empty,
.kl-roster-detail-empty {
  display: grid;
  min-height: 160px;
  place-items: center;
  padding: 18px;
  color: var(--kl-muted);
  font-size: var(--kl-type-body);
  text-align: center;
}
.kl-roster-entry {
  width: 100%;
  display: grid;
  grid-template-columns: 42px minmax(0, 1fr);
  gap: 10px;
  align-items: center;
  padding: 8px;
  border: 1px solid transparent;
  border-radius: 13px;
  background: transparent;
  color: inherit;
  text-align: left;
  cursor: default;
}
.kl-roster-entry:hover { background: var(--kl-surface-hover); }
.kl-roster-entry:focus-within { background: color-mix(in srgb, var(--kl-surface-hover), transparent 18%); }
.kl-roster-entry[data-selected="true"] {
  border-color: color-mix(in srgb, var(--kl-accent), var(--kl-gold) 28%);
  background: color-mix(in srgb, var(--kl-accent), transparent 87%);
}
.kl-roster-entry .kl-avatar { width: 42px; height: 42px; border-radius: 13px; }
.kl-roster-entry-select {
  min-width: 0;
  align-self: stretch;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 10px;
  align-items: center;
  padding: 0;
  border: 0;
  outline: 0;
  background: transparent;
  color: inherit;
  text-align: left;
  cursor: pointer;
}
.kl-roster-entry-select:focus-visible { border-radius: 8px; box-shadow: 0 0 0 2px var(--kl-gold); }
.kl-roster-entry-copy { min-width: 0; }
.kl-roster-entry-name-row { display: flex; flex-wrap: wrap; align-items: center; gap: 5px 6px; min-width: 0; }
.kl-roster-entry-name { overflow: hidden; font-weight: 800; text-overflow: ellipsis; white-space: nowrap; }
.kl-roster-entry-badges,
.kl-roster-detail-badges { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; }
.kl-roster-entry-badges { flex: 0 1 auto; }
.kl-roster-detail-badges { margin-top: 4px; }
.kl-roster-badge {
  padding: 1px 4px;
  border-radius: 999px;
  font-size: var(--kl-type-xxs);
  font-weight: 900;
  letter-spacing: 0.08em;
}
.kl-roster-live { background: rgba(104, 211, 145, 0.14); color: #68d391; }
.kl-roster-friend { background: color-mix(in srgb, var(--kl-gold), transparent 84%); color: var(--kl-gold); }
.kl-roster-relationship--owner { background: color-mix(in srgb, #c795ff, transparent 82%); color: #d7b4ff; }
.kl-roster-relationship--lover { background: color-mix(in srgb, #ff78ae, transparent 82%); color: #ff9fc4; }
.kl-roster-relationship--whitelist { background: color-mix(in srgb, #69b8ff, transparent 83%); color: #8bc9ff; }
.kl-roster-relationship--blacklist,
.kl-roster-relationship--ghosted { background: color-mix(in srgb, var(--kl-danger), transparent 84%); color: #ff8d98; }
.kl-roster-relationship--ghosted { opacity: 0.82; }
.kl-roster-favorite { width: 13px; height: 13px; color: var(--kl-gold); }
.kl-roster-entry-preview {
  overflow: hidden;
  color: var(--kl-muted);
  font-size: var(--kl-type-xs);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.kl-roster-entry-time { color: var(--kl-muted); font-size: var(--kl-type-xxs); }
.kl-roster-detail {
  min-width: 0;
  min-height: 0;
  overflow-y: auto;
  padding: 15px;
  border: 1px solid var(--kl-border);
  border-radius: 16px;
  background: color-mix(in srgb, var(--kl-surface), transparent 12%);
  scrollbar-color: var(--kl-border-strong) transparent;
  scrollbar-width: thin;
}
.kl-roster-identity { display: grid; grid-template-columns: 54px minmax(0, 1fr) auto; gap: 12px; align-items: center; }
.kl-roster-avatar { width: 54px; height: 54px; border-radius: 17px; font-size: 17px; }
.kl-roster-identity-copy { min-width: 0; }
.kl-roster-name { overflow: hidden; font-family: Georgia, "Times New Roman", serif; font-size: 19px; font-weight: 750; text-overflow: ellipsis; white-space: nowrap; }
.kl-roster-number { color: var(--kl-muted); font-size: var(--kl-type-sm); }
.kl-roster-star { color: var(--kl-gold); font-size: 20px; }
.kl-roster-quick-actions { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 7px; margin-top: 15px; }
.kl-roster-quick-actions .kl-text-button { min-width: 0; padding-inline: 7px; font-size: var(--kl-type-sm); }
.kl-roster-stats { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 7px; margin-top: 15px; }
.kl-roster-stat { min-width: 0; padding: 9px 10px; border: 1px solid var(--kl-border); border-radius: 11px; background: var(--kl-surface-2); }
.kl-roster-stat-label { color: var(--kl-muted); font-size: var(--kl-type-xxs); font-weight: 850; letter-spacing: 0.08em; text-transform: uppercase; }
.kl-roster-stat-value { margin-top: 3px; overflow: hidden; font-size: var(--kl-type-sm); font-weight: 750; text-overflow: ellipsis; white-space: nowrap; }
.kl-roster-notebook { display: grid; gap: 10px; margin-top: 15px; padding-top: 15px; border-top: 1px solid var(--kl-border); }
.kl-roster-field-label { display: grid; gap: 5px; color: var(--kl-gold); font-size: var(--kl-type-xxs); font-weight: 850; letter-spacing: 0.09em; text-transform: uppercase; }
.kl-roster-note,
.kl-roster-tags { width: 100%; min-width: 0; padding: 9px 11px; border-radius: 11px; text-transform: none; }
.kl-roster-tags { height: 38px; }
.kl-roster-note { min-height: 120px; max-height: 230px; resize: vertical; line-height: 1.45; }
.kl-roster-note-actions { display: flex; align-items: center; justify-content: flex-end; gap: 10px; }
.kl-roster-note-actions .kl-setting-help { margin-right: auto; }
.kl-roster-privacy { align-self: center; margin-right: auto; color: var(--kl-muted); font-size: var(--kl-type-xs); }

/* Custom Activities: simple library first, focused body-slot editor second. */
.kl-custom-activity-header .kl-text-button { flex: 0 0 auto; }
.kl-custom-activities-body {
  min-width: 0;
  min-height: 0;
  padding: 18px 22px 24px;
  overflow-y: auto;
  scrollbar-color: var(--kl-border-strong) transparent;
  scrollbar-width: thin;
}
.kl-custom-activity-empty {
  min-height: 330px;
  display: grid;
  align-content: center;
  justify-items: center;
  gap: 10px;
  padding: 34px;
  border: 1px dashed var(--kl-border-strong);
  border-radius: 20px;
  background:
    radial-gradient(circle at 50% 28%, color-mix(in srgb, var(--kl-accent), transparent 88%), transparent 38%),
    color-mix(in srgb, var(--kl-surface), transparent 22%);
  text-align: center;
}
.kl-custom-activity-empty h2 { margin: 0; font-family: Georgia, "Times New Roman", serif; font-size: 22px; }
.kl-custom-activity-empty p { max-width: 430px; margin: 0 0 7px; color: var(--kl-muted); font-size: var(--kl-type-body); }
.kl-custom-empty-blossom {
  width: 72px;
  height: 72px;
  opacity: 0.88;
  filter: drop-shadow(0 10px 24px color-mix(in srgb, var(--kl-accent), transparent 62%));
}
.kl-custom-activity-intro {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 11px;
  color: var(--kl-muted);
  font-size: var(--kl-type-xs);
}
.kl-custom-activity-list { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 260px), 1fr)); gap: 10px; }
.kl-custom-activity-card {
  min-width: 0;
  min-height: 100px;
  display: grid;
  grid-template-columns: 72px minmax(0, 1fr) auto;
  gap: 12px;
  align-items: center;
  padding: 10px 12px 10px 10px;
  border: 1px solid var(--kl-border);
  border-radius: 16px;
  background: linear-gradient(145deg, color-mix(in srgb, var(--kl-surface-2), transparent 4%), var(--kl-surface));
  color: var(--kl-text);
  text-align: left;
  cursor: pointer;
  transition: border-color 140ms ease, transform 140ms ease, background 140ms ease;
}
.kl-custom-activity-card:hover {
  border-color: var(--kl-border-strong);
  background: var(--kl-surface-hover);
  transform: translateY(-1px);
}
.kl-custom-activity-card-icon {
  position: relative;
  width: 72px;
  height: 72px;
  overflow: hidden;
  border: 1px solid var(--kl-border);
  border-radius: 14px;
  background: var(--kl-input-bg);
}
.kl-custom-activity-vanilla-icon { width: 100%; height: 100%; display: block; object-fit: cover; }
.kl-custom-activity-blossom {
  position: absolute;
  top: 2px;
  left: 2px;
  width: 19px;
  height: 19px;
  filter: drop-shadow(0 2px 4px rgba(0, 0, 0, 0.75));
}
.kl-custom-activity-card-copy { min-width: 0; }
.kl-custom-activity-card { grid-template-columns: 62px minmax(0, 1fr); cursor: default; }
.kl-custom-activity-card-icon { grid-row: 1 / 3; width: 62px; height: 62px; }
.kl-custom-activity-card-actions { grid-column: 2; display: flex; flex-wrap: nowrap; align-items: center; gap: 6px; }
.kl-custom-activity-card-actions .kl-text-button { min-height: 32px; padding: 4px 10px; }
@media (pointer: coarse) { .kl-custom-activity-card-actions .kl-text-button { min-height: 44px; } }

.kl-custom-activity-card-name { overflow: hidden; font-size: var(--kl-type-md); font-weight: 850; text-overflow: ellipsis; white-space: nowrap; }
.kl-custom-activity-card-meta { margin-top: 2px; color: var(--kl-gold); font-size: var(--kl-type-xs); }
.kl-custom-activity-card-template { margin-top: 6px; overflow: hidden; color: var(--kl-muted); font-size: var(--kl-type-sm); text-overflow: ellipsis; white-space: nowrap; }
.kl-custom-activity-edit-label { color: var(--kl-meta); font-size: var(--kl-type-xs); font-weight: 800; }

.kl-custom-activity-editor {
  min-width: 0;
  min-height: 0;
  display: grid;
  grid-template-rows: minmax(0, 1fr) auto;
  grid-row: 2 / -1;
}
.kl-custom-editor-body {
  min-width: 0;
  min-height: 0;
  display: grid;
  grid-template-columns: minmax(230px, 0.72fr) minmax(390px, 1.28fr);
  gap: 16px;
  padding: 16px 20px;
  overflow: hidden;
}
.kl-custom-character-pane,
.kl-custom-activity-form {
  min-width: 0;
  min-height: 0;
  border: 1px solid var(--kl-border);
  border-radius: 17px;
  background: color-mix(in srgb, var(--kl-surface), transparent 12%);
}
.kl-custom-character-pane {
  display: grid;
  grid-template-rows: auto auto auto minmax(190px, 1fr) auto;
  align-content: start;
  gap: 7px;
  padding: 14px;
  overflow-y: auto;
  scrollbar-color: var(--kl-border-strong) transparent;
  scrollbar-width: thin;
}
.kl-custom-character-stage {
  position: relative;
  min-height: 0;
  display: grid;
  place-items: start center;
  overflow-x: hidden;
  overflow-y: auto;
  overscroll-behavior-y: contain;
  border: 1px solid var(--kl-border);
  border-radius: 14px;
  background:
    radial-gradient(ellipse at 50% 42%, color-mix(in srgb, var(--kl-gold), transparent 93%), transparent 62%),
    var(--kl-input-bg);
  scrollbar-color: var(--kl-border-strong) transparent;
  scrollbar-width: thin;
  touch-action: pan-y;
  -webkit-overflow-scrolling: touch;
}
.kl-custom-character-canvas {
  width: min(100%, 250px);
  height: auto;
  max-width: 100%;
  display: block;
  cursor: crosshair;
  touch-action: pan-y;
}
.kl-custom-character-stage:focus-visible { outline: 2px solid var(--kl-accent); outline-offset: -2px; }
.kl-custom-character-fallback {
  position: absolute;
  inset: auto 16px 16px;
  padding: 8px;
  border-radius: 9px;
  background: rgba(0, 0, 0, 0.62);
  color: #eee5d9;
  font-size: var(--kl-type-xs);
  text-align: center;
  pointer-events: none;
}
.kl-custom-slot-select[hidden] { display: none; }
.kl-custom-slot-picker {
  min-width: 0;
  overflow: hidden;
  border: 1px solid var(--kl-border);
  border-radius: 11px;
  background: var(--kl-surface-2);
}
.kl-custom-slot-picker > summary {
  min-height: 38px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 7px 10px;
  color: var(--kl-text);
  cursor: pointer;
  list-style: none;
}
.kl-custom-slot-picker > summary::-webkit-details-marker { display: none; }
.kl-custom-slot-picker > summary:hover { background: var(--kl-surface-hover); }
.kl-custom-slot-picker[open] > summary { border-bottom: 1px solid var(--kl-border); }
.kl-custom-slot-current {
  min-width: 0;
  overflow: hidden;
  font-size: var(--kl-type-sm);
  font-weight: 850;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.kl-custom-slot-action {
  flex: 0 0 auto;
  color: var(--kl-gold);
  font-size: var(--kl-type-xxs);
  font-weight: 850;
  text-transform: uppercase;
}
.kl-custom-slot-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 5px;
  max-height: 154px;
  padding: 6px;
  overflow-y: auto;
  scrollbar-color: var(--kl-border-strong) transparent;
  scrollbar-width: thin;
}
.kl-custom-slot-choice {
  min-width: 0;
  min-height: 31px;
  padding: 4px 6px;
  overflow: hidden;
  border: 1px solid var(--kl-border);
  border-radius: 9px;
  background: var(--kl-surface-2);
  color: var(--kl-muted);
  font-size: var(--kl-type-xxs);
  font-weight: 800;
  text-overflow: ellipsis;
  white-space: nowrap;
  cursor: pointer;
}
.kl-custom-slot-choice:hover { border-color: var(--kl-border-strong); color: var(--kl-text); }
.kl-custom-slot-choice[data-selected="true"] {
  border-color: var(--kl-accent);
  background: color-mix(in srgb, var(--kl-accent), transparent 84%);
  color: var(--kl-text);
  box-shadow: inset 0 -2px var(--kl-accent);
}
.kl-custom-slot-choice:focus-visible { outline: 2px solid var(--kl-accent); outline-offset: 1px; }
.kl-custom-slot-note { color: var(--kl-meta); font-size: var(--kl-type-xxs); text-align: center; }
.kl-custom-activity-form {
  display: grid;
  align-content: start;
  gap: 15px;
  padding: 16px;
  overflow-y: auto;
  scrollbar-color: var(--kl-border-strong) transparent;
  scrollbar-width: thin;
}
.kl-custom-field { min-width: 0; display: grid; gap: 6px; }
.kl-custom-field-label { color: var(--kl-text); font-size: var(--kl-type-sm); font-weight: 850; }
.kl-custom-field-help { color: var(--kl-muted); font-size: var(--kl-type-xs); }
.kl-custom-activity-name,
.kl-custom-image-search { width: 100%; }
.kl-custom-activity-template {
  width: 100%;
  min-height: 86px;
  padding: 10px 12px;
  border: 1px solid var(--kl-border);
  border-radius: 12px;
  background: var(--kl-input-bg);
  color: var(--kl-text);
  resize: vertical;
  line-height: 1.45;
}
.kl-custom-activity-template:focus { border-color: var(--kl-accent); outline: 0; box-shadow: 0 0 0 3px color-mix(in srgb, var(--kl-accent), transparent 80%); }
.kl-custom-token-row { display: flex; flex-wrap: wrap; gap: 6px; }
.kl-custom-token {
  min-height: 28px;
  padding: 4px 9px;
  border: 1px solid var(--kl-border);
  border-radius: 999px;
  background: var(--kl-surface-2);
  color: var(--kl-gold);
  font-size: var(--kl-type-xs);
  font-weight: 800;
  cursor: pointer;
}
.kl-custom-token:hover { border-color: var(--kl-border-strong); background: var(--kl-surface-hover); }
.kl-custom-preview-wrap { display: grid; gap: 6px; }
.kl-custom-activity-live-preview {
  min-height: 46px;
  padding: 11px 13px;
  border: 1px solid color-mix(in srgb, var(--kl-accent), var(--kl-border) 60%);
  border-radius: 12px;
  background: color-mix(in srgb, var(--kl-accent), transparent 91%);
  overflow-wrap: anywhere;
  color: var(--kl-text);
  font-style: italic;
}
.kl-custom-image-gallery {
  max-height: 210px;
  display: grid;
  grid-template-columns: repeat(4, minmax(74px, 1fr));
  gap: 7px;
  padding: 5px;
  overflow-y: auto;
  border: 1px solid var(--kl-border);
  border-radius: 13px;
  background: var(--kl-input-bg);
  scrollbar-color: var(--kl-border-strong) transparent;
  scrollbar-width: thin;
}
.kl-custom-image-choice {
  min-width: 0;
  padding: 5px;
  display: grid;
  gap: 4px;
  border: 1px solid transparent;
  border-radius: 10px;
  background: transparent;
  color: var(--kl-muted);
  font-size: var(--kl-type-xxs);
  cursor: pointer;
}
.kl-custom-image-choice[hidden] { display: none; }
.kl-custom-image-choice:hover { background: var(--kl-surface-hover); color: var(--kl-text); }
.kl-custom-image-choice[data-selected="true"] {
  border-color: var(--kl-accent);
  background: color-mix(in srgb, var(--kl-accent), transparent 86%);
  color: var(--kl-text);
}
.kl-custom-image-choice img { width: 100%; aspect-ratio: 1; display: block; border-radius: 7px; object-fit: cover; }
.kl-custom-image-choice span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.kl-custom-arousal-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 8px 14px;
  align-items: center;
  padding: 12px;
  border: 1px solid var(--kl-border);
  border-radius: 13px;
  background: var(--kl-surface-2);
}
.kl-custom-arousal-copy { min-width: 0; display: grid; gap: 3px; }
.kl-custom-arousal-options { grid-column: 1 / -1; display: grid; grid-template-columns: minmax(0, 1fr) 42px; gap: 10px; align-items: center; }
.kl-custom-arousal-range { width: 100%; accent-color: var(--kl-accent); }
.kl-custom-arousal-value { color: var(--kl-gold); font-size: var(--kl-type-sm); font-weight: 850; text-align: right; }
.kl-activity-triggers { min-width: 0; border: 1px solid color-mix(in srgb, var(--kl-accent), var(--kl-border) 55%); border-radius: 14px; padding: 0 12px; background: color-mix(in srgb, var(--kl-accent), transparent 96%); }
.kl-activity-triggers > summary { padding: 14px 0; color: var(--kl-gold); font-weight: 800; cursor: pointer; }
.kl-sequence-editor, .kl-sequence-steps, .kl-sequence-expression-rows, .kl-sequence-expression-settings, .kl-sequence-options { min-width: 0; display: grid; gap: 10px; }
.kl-sequence-editor { padding-bottom: 8px; }
.kl-sequence-editor p { margin: 0; line-height: 1.5; }
.kl-sequence-editor :is(select, input) { min-width: 0; max-width: 100%; }
.kl-sequence-editor select { width: 100%; text-overflow: ellipsis; }
.kl-sequence-timeline { min-width: 0; display: flex; flex-wrap: wrap; gap: 6px; }
.kl-sequence-timeline span { padding: 4px 9px; border: 1px solid var(--kl-border); border-radius: 99px; color: var(--kl-gold); font-size: var(--kl-type-xs); }
.kl-sequence-timeline span + span::before { content: "\u2192 "; color: var(--kl-muted); }
.kl-sequence-step { min-width: 0; padding: 12px; border: 1px solid var(--kl-border); border-radius: 13px; background: var(--kl-input-bg); }
.kl-sequence-step > summary { font-weight: 850; cursor: pointer; }
.kl-sequence-step[open] > summary { margin-bottom: 12px; }
.kl-sequence-timing { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
.kl-sequence-slider { min-width: 0; display: grid; grid-template-columns: minmax(0, 1fr) 45px; align-items: center; gap: 8px; }
.kl-sequence-slider input { min-width: 0; width: 100%; margin: 0; min-height: 32px; }
.kl-sequence-restore { min-width: 0; display: flex; align-items: center; justify-content: space-between; gap: 14px; padding: 14px; border: 1px solid var(--kl-border-strong); border-radius: 12px; background: var(--kl-surface-2); cursor: pointer; }
.kl-sequence-restore-copy { min-width: 0; display: grid; gap: 4px; }
.kl-sequence-restore small { color: var(--kl-muted); font-size: var(--kl-type-xs); line-height: 1.5; }
.kl-sequence-clothing .kl-activity-choice { display: grid; grid-template-columns: minmax(0, 1fr); grid-template-rows: 1.4em 1.4em; gap: 3px; align-content: center; text-align: left; overflow: hidden; }
.kl-sequence-clothing .kl-activity-choice > strong,
.kl-sequence-clothing .kl-activity-choice > small { display: block; min-width: 0; max-width: 100%; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; line-height: 1.4; }
.kl-clothing-selection-detail { margin: 0; color: var(--kl-muted); font-size: var(--kl-type-xs); overflow-wrap: anywhere; }

.kl-sequence-clothing small { color: var(--kl-muted); font-size: var(--kl-type-xs); overflow-wrap: anywhere; }
.kl-sequence-section { min-width: 0; margin-top: 10px; border-top: 1px solid var(--kl-border); }
.kl-sequence-section > summary { padding: 11px 0; color: var(--kl-muted); font-size: var(--kl-type-sm); font-weight: 750; cursor: pointer; }
.kl-activity-choice-grid { min-width: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 108px), 1fr)); gap: 7px; }
.kl-sequence-pose-category { min-width: 0; display: grid; gap: 7px; }
.kl-activity-choice { box-sizing: border-box; min-width: 0; min-height: 36px; padding: 8px 9px; border: 1px solid var(--kl-border); border-radius: 9px; background: var(--kl-surface-2); color: var(--kl-muted); font: inherit; font-size: var(--kl-type-sm); line-height: 1.4; overflow-wrap: anywhere; cursor: pointer; }
.kl-activity-choice:hover { border-color: var(--kl-border-strong); color: var(--kl-text); }
.kl-activity-choice[aria-pressed="true"] { border-color: var(--kl-accent); background: color-mix(in srgb, var(--kl-accent), transparent 84%); color: var(--kl-text); box-shadow: inset 0 -2px var(--kl-accent); }
.kl-activity-choice:focus-visible { outline: 2px solid var(--kl-accent); outline-offset: 1px; }
.kl-activity-choice:disabled { opacity: .5; cursor: default; }
.kl-sequence-expression-setting { min-width: 0; }
.kl-sequence-expression-setting .kl-sequence-section { border: 0; margin-top: 0; }
:host([data-density="compact"]) .kl-activity-choice, :host([data-density="super-compact"]) .kl-activity-choice { padding: 6px 8px; }
:host([data-density="super-compact"]) .kl-sequence-step { padding: 9px; }
.kl-sequence-toolbar { display: flex; flex-wrap: wrap; align-items: center; gap: 7px; margin-top: 10px; }
.kl-sequence-toolbar .kl-text-button { min-width: 0; white-space: normal; }
.kl-sequence-check { min-width: 0; display: flex; align-items: center; gap: 9px; padding: 7px 0; font-size: var(--kl-type-sm); cursor: pointer; }
.kl-sequence-check input { flex: 0 0 auto; width: 18px; height: 18px; accent-color: var(--kl-accent); }
.kl-sequence-check span { min-width: 0; overflow-wrap: anywhere; }
.kl-sequence-clothing { max-height: 240px; overflow-y: auto; overscroll-behavior: contain; padding-right: 5px; }
.kl-sequence-refresh { justify-self: start; color: var(--kl-muted); }
.kl-sequence-stop { justify-self: end; margin-bottom: 10px; }
@media (pointer: coarse) {
  .kl-activity-choice { min-height: 44px; }
  .kl-sequence-editor .kl-text-button, .kl-sequence-editor select, .kl-sequence-check { min-height: 44px; }
}
.kl-custom-target-mode { width: 100%; }
.kl-custom-activity-footer { min-height: 62px; }
.kl-custom-editor-spacer { margin-right: auto; }

@media (max-width: 720px) {
  .kl-launcher[aria-expanded="true"] { visibility: hidden; pointer-events: none; }
  .kl-custom-activity-list { grid-template-columns: minmax(0, 1fr); }
  .kl-custom-activity-intro span:last-child { display: none; }
  .kl-custom-editor-body {
    display: block;
    overflow-y: auto;
    overscroll-behavior-y: contain;
    -webkit-overflow-scrolling: touch;
  }
  .kl-custom-character-pane {
    grid-template-rows: auto auto auto 380px auto;
    margin-bottom: 12px;
    overflow: visible;
  }
  .kl-custom-character-stage {
    place-items: center;
    overflow-y: hidden;
    touch-action: manipulation;
  }
  .kl-custom-character-canvas {
    width: auto;
    height: min(100%, 390px);
    touch-action: manipulation;
  }
  .kl-custom-slot-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 6px;
    max-height: 206px;
  }
  .kl-custom-slot-choice { min-height: 44px; padding-inline: 8px; font-size: var(--kl-type-xs); }
  .kl-custom-activity-form { overflow: visible; }
  .kl-custom-image-gallery {
    max-height: none;
    display: flex;
    gap: 8px;
    overflow-x: auto;
    overflow-y: hidden;
    overscroll-behavior-x: contain;
    scroll-snap-type: x proximity;
  }
  .kl-custom-image-choice { flex: 0 0 88px; scroll-snap-align: start; }
  .kl-custom-activity-footer { gap: 6px; }
  .kl-custom-activity-footer .kl-text-button {
    min-width: 0;
    flex: 1 1 0;
    padding-inline: 8px;
  }
  .kl-custom-editor-spacer { display: none; }
}

@media (max-width: 420px) {
  .kl-custom-activity-header { align-items: flex-start; }
  .kl-custom-activity-header .kl-feature-page-subtitle { display: none; }
  .kl-custom-activities-body { padding: 12px; }
  .kl-custom-activity-card { grid-template-columns: 62px minmax(0, 1fr); }
  .kl-custom-activity-card-icon { width: 62px; height: 62px; }
  .kl-custom-activity-edit-label { display: none; }
  .kl-custom-editor-body { padding: 10px; }
  .kl-custom-character-pane { grid-template-rows: auto auto auto 360px auto; padding: 12px; }
}

.kl-toast {
  position: absolute;
  z-index: 3;
  right: 16px;
  bottom: 16px;
  max-width: 320px;
  min-height: 48px;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 8px 8px 13px;
  border: 1px solid var(--kl-border-strong);
  border-radius: 12px;
  background: var(--kl-surface-hover);
  box-shadow: 0 10px 32px rgba(0, 0, 0, 0.28);
  font-size: var(--kl-type-body);
  animation: kl-enter 140ms ease-out;
}
.kl-toast[data-kind="error"] { border-color: color-mix(in srgb, var(--kl-danger), transparent 44%); color: var(--kl-danger); }
.kl-toast.kl-toast--floating {
  position: fixed;
  z-index: 2147483001;
  bottom: max(90px, calc(env(safe-area-inset-bottom) + 78px));
}
.kl-toast--floating[data-side="right"] { right: max(20px, env(safe-area-inset-right)); }
.kl-toast--floating[data-side="left"] { right: auto; left: max(20px, env(safe-area-inset-left)); }
.kl-toast-message { min-width: 0; overflow-wrap: anywhere; }
.kl-toast-dismiss {
  width: 34px;
  height: 34px;
  display: grid;
  place-items: center;
  flex: 0 0 auto;
  padding: 0;
  border: 0;
  border-radius: 9px;
  background: transparent;
  color: inherit;
  cursor: pointer;
}
.kl-toast-dismiss:hover { background: color-mix(in srgb, var(--kl-surface-2), transparent 8%); }

button:focus-visible,
input:focus-visible,
textarea:focus-visible,
select:focus-visible {
  outline: 2px solid color-mix(in srgb, var(--kl-accent), var(--kl-gold) 28%);
  outline-offset: 2px;
}
.kl-switch input:focus-visible + .kl-switch-track {
  outline: 2px solid color-mix(in srgb, var(--kl-accent), var(--kl-gold) 28%);
  outline-offset: 2px;
}

@media (max-width: 720px) {
  .kl-panel,
  .kl-panel[data-side="left"] {
    inset:
      max(8px, env(safe-area-inset-top))
      max(8px, env(safe-area-inset-right))
      max(8px, env(safe-area-inset-bottom))
      max(8px, env(safe-area-inset-left));
    width: auto;
    height: auto;
    min-height: 0;
    border-radius: 20px;
  }
  .kl-topbar { cursor: default; touch-action: auto; }
  .kl-brand,
  .kl-topbar-drag-space { cursor: default; }

  .kl-shell {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: minmax(0, 1fr) auto;
  }
  .kl-workspace { grid-row: 1; }
  .kl-feature-nav {
    grid-row: 2;
    min-height: 64px;
    display: grid;
    grid-template-columns: repeat(6, minmax(0, 1fr));
    gap: 4px;
    padding: 5px 7px;
    padding-bottom: calc(5px + env(safe-area-inset-bottom));
    border-top: 1px solid var(--kl-border);
    border-right: 0;
    background: var(--kl-composer-bg);
  }
  :host([data-density="compact"]) .kl-feature-nav { padding-top: 5px; padding-bottom: calc(5px + env(safe-area-inset-bottom)); }
  .kl-nav-item {
    min-width: 0;
    min-height: 51px;
    gap: 2px;
    padding: 4px 2px;
    border-radius: 12px;
  }
  .kl-nav-item[data-target="settings"] { display: none; }
  .kl-nav-item[data-active="true"] { box-shadow: inset 0 -3px var(--kl-accent); }
  .kl-nav-icon { font-size: 18px; }
  .kl-nav-label { font-size: var(--kl-type-xs); }
  .kl-roster-count { top: 1px; right: calc(50% - 25px); }
  .kl-home { padding: 18px; }
  .kl-home-hero {
    min-height: 0;
    grid-template-columns: minmax(0, 1fr);
    gap: 16px;
    padding: 21px;
    border-radius: 19px;
  }
  .kl-home-mark { left: auto; right: 24px; bottom: auto; top: 18px; width: 110px; height: 110px; }
  .kl-home-emblem { inset: 11px; border-radius: 28px; }
  .kl-home-title { font-size: clamp(23px, 7vw, 31px); }
  .kl-home-update { grid-template-columns: 36px minmax(0, 1fr); margin-top: 0; }
  .kl-home-update-button { grid-column: 1 / -1; width: 100%; }
  .kl-home-section-heading { align-items: flex-start; flex-direction: column; gap: 2px; }
  .kl-home-section-heading p { text-align: left; }
  .kl-feature-card { min-height: 142px; padding: 15px; }
  .kl-layout { grid-template-columns: minmax(0, 1fr); }
  .kl-sidebar { width: auto; border-right: 0; }
  .kl-panel[data-mobile-view="list"] .kl-main { display: none; }
  .kl-panel[data-mobile-view="chat"] .kl-sidebar { display: none; }
  .kl-panel[data-mobile-view="chat"] .kl-main { display: grid; }
  .kl-back { display: grid; }
  .kl-icon-button { width: 44px; height: 44px; }
  .kl-text-button { min-height: 44px; }
  .kl-sidebar-heading-actions { --kl-chat-tool-size: 44px; }
  :host([data-density="super-compact"]) .kl-sidebar-heading-actions { --kl-chat-tool-size: 44px; }
  .kl-sidebar-gallery { width: auto; }
  .kl-action-chip { min-height: 40px; }
  .kl-search-wrap { padding: 12px; }
  .kl-conversation { grid-template-columns: 44px minmax(0, 1fr) auto; gap: 10px; padding: 10px; }
  .kl-brand-subtitle { display: none; }
  .kl-topbar { padding-left: 12px; }
  .kl-news-trigger { width: 44px; min-height: 44px; justify-content: center; padding: 0; }
  .kl-news-trigger-label { display: none; }
  .kl-topbar-context { display: none; }
  .kl-finder-trigger { width: 44px; min-height: 44px; justify-content: center; padding: 0; }
  .kl-finder-trigger-label,
  .kl-finder-shortcut { display: none; }
  .kl-topbar-settings { display: grid; }
  .kl-topbar .kl-icon-button { width: 44px; height: 44px; }
  .kl-chat-header { padding: 0 12px; }
  .kl-messages { padding: 14px 12px; }
  .kl-message-bubble { max-width: 88%; }
  .kl-composer { padding: 10px 10px calc(10px + env(safe-area-inset-bottom)); }
  .kl-composer-row { grid-template-columns: minmax(0, 1fr) 48px; }
  .kl-send { min-width: 48px; width: 48px; }
  .kl-send-label { display: none; }
  .kl-setting-row { gap: 14px; }
  .kl-setting-help { max-width: 230px; }
  .kl-image-upload-settings-options { grid-template-columns: minmax(0, 1fr); }
  .kl-image-upload-privacy { grid-column: 1; }
  .kl-action-editor-row { grid-template-columns: 82px minmax(0, 1fr) 40px; }
  .kl-reaction-rule-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .kl-reaction-template-field { grid-column: 1 / -1; }
  .kl-sound-choices { grid-template-columns: minmax(0, 1fr); }
  .kl-feature-page-header { padding: 14px 16px 13px; }
  .kl-feature-page-footer { min-height: 60px; padding: 8px 12px; }
  .kl-room-grid { grid-template-columns: minmax(0, 1fr); padding: 12px; }
  .kl-gallery-grid { grid-template-columns: minmax(0, 1fr); padding: 12px; }
  .kl-news-feed { padding: 14px 12px 24px; }
  .kl-gallery-header-actions { width: 100%; }
  .kl-gallery-header-actions .kl-text-button { flex: 1 1 auto; }
  .kl-room-player { grid-template-columns: 40px minmax(0, 1fr); }
  .kl-room-player-actions { grid-column: 1 / -1; justify-content: flex-start; }
  .kl-roster-body {
    min-height: 0;
    grid-template-columns: minmax(0, 1fr);
    padding: 12px;
    overflow-y: auto;
  }

  .kl-roster-privacy { display: none; }
  .kl-settings-layout {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: auto minmax(0, 1fr);
  }
  .kl-settings-tabs {
    flex-direction: row;
    gap: 5px;
    padding: 7px 9px;
    overflow-x: auto;
    overflow-y: hidden;
    border-right: 0;
    border-bottom: 1px solid var(--kl-border);
    scrollbar-width: thin;
  }
  .kl-settings-tab {
    width: auto;
    min-height: 44px;
    flex: 0 0 auto;
    padding-inline: 11px;
  }
  .kl-settings-tab[data-active="true"] { box-shadow: inset 0 -3px var(--kl-accent); }
  .kl-settings-panel { padding: 18px 18px 28px; }
  .kl-about-facts { grid-template-columns: minmax(0, 1fr); }
  .kl-about-watermark { right: -20%; width: 90%; }
  .kl-settings-actions { min-height: 60px; padding: 8px 12px; }
  .kl-toast { right: 12px; bottom: 76px; max-width: calc(100% - 24px); }
  .kl-finder-dialog {
    width: calc(100vw - 16px);
    max-height: calc(100vh - 16px);
    border-radius: 17px;
  }
  .kl-finder-body { min-height: 300px; padding: 12px; }
  .kl-finder-results { min-height: 210px; max-height: calc(100vh - 230px); }
  .kl-finder-footer { padding-inline: 12px; }
}

@media (max-width: 420px) {
  .kl-brand-title { font-size: 14px; }
  .kl-brand-emblem { width: 34px; height: 34px; }
  .kl-topbar { gap: 5px; padding-inline: 8px; }
  .kl-topbar-context { display: none; }
  .kl-contact-toolbar { align-items: stretch; flex-direction: column; }
  .kl-contact-controls { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .kl-contact-controls .kl-select { width: 100%; min-width: 0; }
  .kl-gallery-storage-options { grid-template-columns: minmax(0, 1fr); }
  .kl-gallery-storage-choice { min-height: 64px; }
  .kl-gallery-retention-field { grid-column: 1; }
  .kl-news-release { grid-template-columns: 18px minmax(0, 1fr); }
  .kl-news-release-card { margin-left: 5px; padding: 13px; }
  .kl-icon-button { width: 44px; height: 44px; }
  .kl-home { padding: 12px; }
  .kl-home-hero { min-height: 0; grid-template-columns: minmax(0, 1fr); margin-bottom: 10px; padding: 18px; }
  .kl-home-mark { display: none; }
  .kl-home-next { grid-template-columns: 42px minmax(0, 1fr); gap: 11px; padding: 14px; }
  .kl-home-next-icon { width: 42px; height: 42px; border-radius: 13px; font-size: 19px; }
  .kl-home-next-footer { align-items: stretch; flex-direction: column; }
  .kl-home-next-button { width: 100%; }
  .kl-home-statuses { margin-top: 13px; }
  .kl-home-status { max-width: 100%; }
  .kl-home-status-value { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .kl-feature-grid { grid-template-columns: minmax(0, 1fr); gap: 8px; }
  .kl-feature-card { min-height: 126px; grid-template-columns: 42px minmax(0, 1fr); padding: 13px; }
  .kl-feature-card-icon { width: 42px; height: 42px; padding: 10px; border-radius: 13px; font-size: 19px; }
  .kl-feature-card-title { font-size: var(--kl-type-lg); }
  .kl-color-control { align-items: flex-end; flex-direction: column; }
  .kl-conversation-side { max-width: 44px; }
  .kl-setting-row { align-items: flex-start; }
  .kl-setting-action-row { align-items: flex-start; flex-direction: column; }
  .kl-inline-actions { width: 100%; justify-content: flex-start; }
  .kl-select { width: 136px; }
  .kl-action-editor-row { grid-template-columns: 72px minmax(0, 1fr) 40px; }
  .kl-reaction-rule-header { grid-template-columns: auto minmax(0, 1fr); }
  .kl-reaction-rule-order { grid-column: 1 / -1; justify-content: flex-end; }
  .kl-reaction-rule-grid { grid-template-columns: minmax(0, 1fr); }
  .kl-reaction-template-field { grid-column: auto; }
  .kl-sound-choice-controls { grid-template-columns: minmax(0, 1fr) 64px; }
  .kl-settings-local-note { display: none; }
  .kl-settings-panel { padding-inline: 12px; }
  .kl-settings-panel-description { margin-bottom: 16px; }
  .kl-settings-panel-body { gap: 14px; }
  .kl-data-tools { align-items: stretch; flex-direction: column; gap: 10px; }
  .kl-data-tools-actions { width: 100%; }
  .kl-data-tools-actions .kl-text-button { min-width: 0; flex: 1; }
  .kl-feature-page-subtitle { max-width: 260px; }
  .kl-roster-quick-actions { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .kl-roster-stats { grid-template-columns: minmax(0, 1fr); }
  .kl-roster-stat-value { white-space: normal; }
  .kl-finder-dialog .kl-dialog-header { padding-inline: 14px; }
  .kl-finder-query { height: 48px; padding-inline: 40px 12px; }
  .kl-finder-result { grid-template-columns: 38px minmax(0, 1fr) auto; gap: 9px; padding: 8px; }
  .kl-finder-result-icon { width: 38px; height: 38px; border-radius: 12px; }
  .kl-finder-result-category { max-width: 82px; overflow: hidden; text-overflow: ellipsis; }
  .kl-finder-footer > span:first-child { display: none; }
  .kl-finder-footer { justify-content: center; }
}

@media (max-width: 720px) {
  :host([data-density="super-compact"]) .kl-panel,
  :host([data-density="super-compact"]) .kl-panel[data-side="left"] {
    inset:
      max(8px, env(safe-area-inset-top))
      max(8px, env(safe-area-inset-right))
      max(8px, env(safe-area-inset-bottom))
      max(8px, env(safe-area-inset-left));
    width: auto;
    height: auto;
    min-height: 0;
  }
  :host([data-density="super-compact"]) .kl-shell {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: minmax(0, 1fr) auto;
  }
  :host([data-density="super-compact"]) .kl-feature-nav { min-height: 60px; padding-top: 5px; padding-bottom: calc(5px + env(safe-area-inset-bottom)); }
  :host([data-density="super-compact"]) .kl-layout { grid-template-columns: minmax(0, 1fr); }
  :host([data-density="super-compact"]) .kl-settings-layout {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: auto minmax(0, 1fr);
  }
  :host([data-density="super-compact"]) .kl-home { padding: 9px; }
  :host([data-density="super-compact"]) .kl-home-hero { min-height: 0; gap: 10px; margin-bottom: 7px; padding: 12px; border-radius: 14px; }
  :host([data-density="super-compact"]) .kl-home-next { padding: 9px; }
  :host([data-density="super-compact"]) .kl-home-next-description { display: none; }
  :host([data-density="super-compact"]) .kl-feature-grid { gap: 6px; }
  :host([data-density="super-compact"]) .kl-feature-card { min-height: 76px; padding: 9px; border-radius: 12px; }
  :host([data-density="super-compact"]) .kl-feature-page-header { padding: 9px 12px; }
  :host([data-density="super-compact"]) .kl-settings-panel { padding: 12px 12px 20px; }
  :host([data-density="super-compact"]) .kl-settings-panel-body { gap: 10px; }
  :host([data-density="super-compact"]) .kl-settings-tab { min-height: 44px; }
  :host([data-density="super-compact"]) .kl-roster-body { padding: 9px; }
  :host([data-density="super-compact"]) .kl-icon-button { width: 44px; height: 44px; }
  :host([data-density="super-compact"]) .kl-text-button { min-height: 44px; }
  :host([data-density="super-compact"]) .kl-search,
  :host([data-density="super-compact"]) .kl-select,
  :host([data-density="super-compact"]) .kl-number-input,
  :host([data-density="super-compact"]) .kl-color-input { height: 44px; }
}

@media (max-width: 420px) {
  :host([data-density="super-compact"]) .kl-topbar { gap: 5px; padding-inline: 8px; }
}

/* Compact desktop windows still use the side rail. Size the content to the
   actual panel instead of waiting for the phone navigation breakpoint. */
@container kl-panel (max-width: 820px) {
  .kl-topbar-context,
  .kl-local-clock,
  .kl-finder-shortcut { display: none; }
}
@container kl-home (max-width: 700px) {
  .kl-home-hero { grid-template-columns: minmax(0, 1fr); }
}
/* Focused has no suggestion card to fill the Guided hero's minimum height.
   Keep this independent of the density-specific padding above. */
:host([data-home-layout="compact"]) .kl-home .kl-home-hero { min-height: 0; }

/* KikiLink presence, media, and contextual chat tools */
.kl-presence-dot {
  width: 9px;
  height: 9px;
  flex: 0 0 auto;
  display: inline-block;
  border: 2px solid var(--kl-panel-bg);
  border-radius: 999px;
  background: #6e6a66;
  box-shadow: 0 0 0 1px color-mix(in srgb, currentColor, transparent 62%);
}
.kl-presence-dot[data-status="online"], [data-avatar-presence="online"]::before { background:#39c884;color:#39c884; }
.kl-presence-dot[data-status="idle"], [data-avatar-presence="idle"]::before { background:#e6ad45;color:#e6ad45; }
.kl-presence-dot[data-status="dnd"], [data-avatar-presence="dnd"]::before { background:#e55365;color:#e55365; }
.kl-presence-dot[data-status="offline"], [data-avatar-presence="offline"]::before { background:#77716c;color:#77716c; }
.kl-presence-dot[data-status="unknown"], [data-avatar-presence="unknown"]::before,
.kl-cm-member-avatar > .kl-cm-presence--unavailable {
  /* The ring is part of the glyph, not the container shadow. Larger profile
     badges override that shadow; an opaque centre also masks the frame below. */
  background: radial-gradient(circle, var(--kl-panel-bg) 0 27%, #8b8580 30% 62%, var(--kl-panel-bg) 65%);
  color: #8b8580;
}
.kl-avatar-wrap { position: relative; width: fit-content; flex: 0 0 auto; }
.kl-avatar-wrap > .kl-presence-dot {
  position: absolute;
  z-index: 10;
  right: -2px;
  bottom: -2px;
  width: 13px;
  height: 13px;
  border-width: 3px;
}
.kl-presence-trigger {
  min-width: 0;
  min-height: 34px;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 5px 10px;
  border: 1px solid var(--kl-border);
  border-radius: 999px;
  background: color-mix(in srgb, var(--kl-surface-2), transparent 18%);
  color: var(--kl-muted);
  font-size: var(--kl-type-sm);
  font-weight: 760;
  cursor: pointer;
}
.kl-presence-trigger:hover { border-color: var(--kl-border-strong); color: var(--kl-text); }
.kl-home-presence {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 0;
  border: 0;
  background: transparent;
  color: inherit;
  cursor: pointer;
}
.kl-presence-options { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
.kl-presence-option {
  min-width: 0;
  min-height: 72px;
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  gap: 10px;
  align-items: center;
  padding: 11px;
  border: 1px solid var(--kl-border);
  border-radius: 14px;
  background: var(--kl-surface);
  color: var(--kl-text);
  text-align: left;
  cursor: pointer;
}
.kl-presence-option:hover { border-color: var(--kl-border-strong); background: var(--kl-surface-2); }
.kl-presence-option[data-active="true"] {
  border-color: color-mix(in srgb, var(--kl-accent), var(--kl-gold) 24%);
  background: color-mix(in srgb, var(--kl-accent), transparent 90%);
}
.kl-presence-option > .kl-presence-dot { width: 13px; height: 13px; border: 0; }
.kl-presence-option-copy { min-width: 0; display: grid; gap: 2px; }
.kl-presence-option-title { font-weight: 820; }
.kl-presence-option-help { color: var(--kl-muted); font-size: var(--kl-type-xs); }
.kl-presence-option-check { opacity: 0; color: var(--kl-gold); font-weight: 900; }
.kl-presence-option[data-active="true"] .kl-presence-option-check { opacity: 1; }
.kl-presence-field { display: grid; gap: 7px; }
.kl-presence-field-label { font-size: var(--kl-type-sm); font-weight: 800; }
.kl-presence-message { width: 100%; }
.kl-profile-bio-input {
  width: 100%;
  min-height: 74px;
  max-height: 140px;
  padding: 10px 12px;
  border-radius: 12px;
  resize: vertical;
  line-height: 1.45;
}
.kl-profile-avatar-field { display: grid; grid-template-columns: 64px minmax(0, 1fr); gap: 12px; align-items: center; }
.kl-profile-avatar-preview { width: 64px; height: 64px; border-radius: 20px; font-size: 20px; }
.kl-presence-avatar-url { width: 100%; }
.kl-afk-reply-options { display: grid; gap: 6px; padding: 12px; border: 1px solid var(--kl-border); border-radius: 13px; background: var(--kl-surface-2); }
.kl-afk-reply-options[data-disabled="true"] { opacity: 0.56; }
.kl-afk-reply-message { min-height: 72px; }
.kl-presence-caveat {
  display: flex;
  gap: 9px;
  padding: 10px 11px;
  border: 1px solid var(--kl-border);
  border-radius: 12px;
  background: color-mix(in srgb, var(--kl-gold), transparent 94%);
  color: var(--kl-muted);
  font-size: var(--kl-type-xs);
}
.kl-chat-subline { min-width: 0; display: flex; align-items: center; gap: 9px; }
.kl-chat-presence,
.kl-roster-detail-presence {
  min-width: 0;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: var(--kl-muted);
  font-size: var(--kl-type-sm);
}
.kl-chat-presence::before { content: "\xB7"; color: var(--kl-meta); }
.kl-presence-note { min-width: 0; overflow: hidden; color: var(--kl-muted); text-overflow: ellipsis; white-space: nowrap; }
.kl-roster-detail-presence { margin-top: 3px; }
.kl-roster-presence-label {
  padding: 1px 4px;
  background: color-mix(in srgb, #77716c, transparent 84%);
  color: var(--kl-muted);
}
.kl-roster-presence-label[data-status="online"] { background: color-mix(in srgb, #39c884, transparent 84%); color: #58d99a; }
.kl-roster-presence-label[data-status="idle"] { background: color-mix(in srgb, #e6ad45, transparent 84%); color: #efbf67; }
.kl-roster-presence-label[data-status="dnd"] { background: color-mix(in srgb, #e55365, transparent 84%); color: #ff8795; }
.kl-roster-presence-label[data-status="offline"] { opacity: 0.72; }
.kl-profile-more { font-size: 11px; letter-spacing: -1px; }
.kl-profile-menu-target {
  cursor: pointer;
  -webkit-touch-callout: none;
}
.kl-profile-menu-target.kl-avatar {
  transition: border-color 140ms ease, box-shadow 140ms ease, filter 140ms ease, transform 140ms ease;
}
.kl-profile-menu-target.kl-avatar:hover {
  border-color: color-mix(in srgb, var(--kl-accent), var(--kl-gold) 34%);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--kl-accent), transparent 82%);
  filter: brightness(1.06);
  transform: translateY(-1px);
}
.kl-profile-menu-target:not(button):focus-visible {
  outline: 2px solid var(--kl-gold);
  outline-offset: 3px;
}
.kl-profile-menu-layer::backdrop { background: transparent; }
.kl-profile-menu {
  position: fixed;
  z-index: 2147483100;
  width: min(300px, calc(100vw - 16px));
  max-height: min(560px, calc(100vh - 16px));
  overflow: auto;
  padding: 7px;
  border: 1px solid var(--kl-border-strong);
  border-radius: 17px;
  background: var(--kl-panel-art), var(--kl-panel-bg);
  color: var(--kl-text);
  box-shadow: 0 20px 58px rgba(0, 0, 0, 0.58);
}
.kl-profile-menu-header {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 11px;
  align-items: center;
  padding: 9px 9px 11px;
  border-bottom: 1px solid var(--kl-border);
}
.kl-profile-menu-header .kl-avatar { width: 40px; height: 40px; border-radius: 13px; }
.kl-profile-menu-identity { min-width: 0; display: grid; gap: 2px; }
.kl-profile-menu-identity > strong { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.kl-profile-menu-identity > span { display: flex; align-items: center; gap: 5px; color: var(--kl-muted); font-size: var(--kl-type-xs); }
.kl-profile-native-name { overflow: hidden; color: var(--kl-muted); font-size: var(--kl-type-xxs); text-overflow: ellipsis; white-space: nowrap; }
.kl-profile-menu-group { display: grid; gap: 2px; padding: 6px 0; }
.kl-profile-menu-group + .kl-profile-menu-group { border-top: 1px solid var(--kl-border); }
.kl-profile-menu-action {
  width: 100%;
  display: grid;
  grid-template-columns: 30px minmax(0, 1fr);
  gap: 8px;
  align-items: center;
  padding: 7px 8px;
  border: 0;
  border-radius: 10px;
  background: transparent;
  color: var(--kl-text);
  text-align: left;
  cursor: pointer;
}
.kl-profile-menu-action:hover { background: var(--kl-surface-2); }
.kl-profile-menu-action:disabled { opacity: 0.42; cursor: not-allowed; }
.kl-profile-menu-icon { display: grid; place-items: center; color: var(--kl-gold); }
.kl-profile-action-icon { width: 17px; height: 17px; }
.kl-profile-menu-group--danger .kl-profile-menu-action,
.kl-profile-menu-group--danger .kl-profile-menu-icon { color: var(--kl-danger); }
.kl-profile-menu-copy { min-width: 0; display: grid; gap: 1px; }
.kl-profile-menu-label { font-size: var(--kl-type-body); font-weight: 780; }
.kl-profile-menu-help { overflow: hidden; color: var(--kl-muted); font-size: var(--kl-type-xxs); text-overflow: ellipsis; white-space: nowrap; }
.kl-mute-sheet { display: grid; gap: 10px; }
.kl-mute-sheet > p { margin: 0; color: var(--kl-muted); font-size: var(--kl-type-sm); line-height: 1.5; }
.kl-mute-choice-list { display: grid; gap: 7px; }
.kl-mute-choice {
  min-width: 0; min-height: 44px; display: grid; grid-template-columns: 22px minmax(0, 1fr); align-items: center;
  gap: 9px; padding: 8px 10px; text-align: left;
}
.kl-mute-choice > .kl-icon { width: 18px; height: 18px; color: var(--kl-gold); }
.kl-mute-choice > span { min-width: 0; display: grid; gap: 2px; }
.kl-mute-choice strong { font-size: var(--kl-type-body); }
.kl-mute-sheet > .kl-cloud-status:empty { display: none; }
.kl-profile-style-fields {
  min-width: 0;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}
.kl-profile-style-fields .kl-select { width: 100%; min-width: 0; }
.kl-profile-customization-grid { min-width: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 292px), 1fr)); gap: 10px; }
.kl-profile-customization-card { min-width: 0; container-type: inline-size; display: grid; align-content: start; gap: 10px; padding: 12px; border: 1px solid var(--kl-border); border-radius: 14px; background: color-mix(in srgb, var(--kl-surface-2), transparent 10%); }
.kl-profile-customization-heading { display: grid; gap: 2px; }
.kl-profile-customization-heading strong { font-size: var(--kl-type-body); }
.kl-profile-customization-heading small { color: var(--kl-muted); font-size: var(--kl-type-xs); }
.kl-profile-customization-card > .kl-select { width: 100%; min-width: 0; }
.kl-profile-customization-card .kl-profile-gradient-field { padding: 0; border: 0; border-radius: 0; background: transparent; }
.kl-profile-appearance-preview { box-shadow: none !important; }
.kl-profile-banner-field,
.kl-profile-outline-field,
.kl-profile-gradient-field {
  min-width: 0;
  display: grid;
  gap: 9px;
  padding: 12px;
  border: 1px solid var(--kl-border);
  border-radius: 14px;
  background: color-mix(in srgb, var(--kl-surface-2), transparent 10%);
}
.kl-profile-gradient-controls {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 9px;
}
.kl-profile-gradient-angle-field { grid-column: 1 / -1; grid-template-columns: minmax(0, 1fr) 92px !important; }
.kl-profile-gradient-angle-field .kl-select { width: 92px; min-width: 0; }
.kl-profile-gradient-controls > label {
  min-width: 0;
  display: grid;
  grid-template-columns: 48px minmax(0, 1fr);
  align-items: center;
  gap: 8px;
  color: var(--kl-muted);
  font-size: var(--kl-type-xs);
}
.kl-profile-gradient-controls > label > span { min-width: 0; overflow-wrap: anywhere; }
.kl-profile-gradient-color {
  width: 48px;
  height: 40px;
  padding: 3px;
  border: 1px solid var(--kl-border-strong);
  border-radius: 11px;
  background: var(--kl-input-bg);
  cursor: pointer;
}
.kl-profile-banner-preview {
  position: relative;
  min-width: 0;
  width: 100%;
  aspect-ratio: 3 / 1;
  display: grid;
  place-items: center;
  overflow: hidden;
  border: 1px solid var(--kl-border-strong);
  border-radius: 12px;
  background:
    radial-gradient(circle at 78% 12%, color-mix(in srgb, var(--kl-accent), transparent 62%), transparent 25%),
    linear-gradient(125deg, var(--kl-surface-hover), var(--kl-surface));
  color: var(--kl-muted);
  text-align: center;
}
.kl-profile-banner-preview::after {
  content: "";
  position: absolute;
  z-index: 2;
  inset: 0;
  display: none;
  background: none;
  pointer-events: none;
}
.kl-profile-banner-preview img {
  position: absolute;
  z-index: 1;
  inset: 0;
  width: 100%;
  height: 100%;
  display: block;
  object-fit: cover;
  object-position: center;
}
.kl-profile-banner-preview[data-banner-state="loading"]::before,
.kl-addon-profile-banner[data-banner-state="loading"]::before {
  content: "";
  position: absolute;
  z-index: 1;
  inset: 0;
  background: linear-gradient(105deg, transparent 25%, rgba(255, 255, 255, 0.18) 42%, transparent 60%);
  background-size: 240% 100%;
  animation: kl-image-loading 1.25s linear infinite;
  pointer-events: none;
}
.kl-profile-banner-preview[data-banner-state="error"] {
  border-color: color-mix(in srgb, var(--kl-danger), transparent 34%);
  background:
    linear-gradient(135deg, color-mix(in srgb, var(--kl-danger), transparent 91%), transparent),
    var(--kl-surface-2);
}
.kl-profile-banner-actions {
  min-width: 0;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 7px;
}
.kl-profile-banner-actions > :first-child { flex: 1 1 180px; min-width: 0; }
.kl-profile-banner-status {
  min-height: 18px;
  margin: 0;
  color: var(--kl-muted);
  font-size: var(--kl-type-xs);
  overflow-wrap: anywhere;
}
.kl-profile-banner-status[data-tone="success"] { color: var(--kl-success); }
.kl-profile-banner-status[data-tone="warning"] { color: var(--kl-gold); }
.kl-profile-banner-status[data-tone="error"] { color: var(--kl-danger); }
.kl-profile-outline-controls {
  min-width: 0;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 9px;
}
.kl-profile-outline-controls input[type="color"] {
  width: 48px;
  height: 40px;
  flex: 0 0 auto;
  padding: 3px;
  border: 1px solid var(--kl-border-strong);
  border-radius: 11px;
  background: var(--kl-input-bg);
  cursor: pointer;
}
.kl-profile-outline-controls input[type="text"] { flex: 1 1 128px; min-width: 0; }
.kl-profile-outline-controls .kl-text-button { flex: 0 0 auto; }
.kl-addon-profile-dialog {
  width: min(640px, calc(100vw - 32px));
  max-height: min(820px, calc(100vh - 32px));
  grid-template-rows: auto minmax(0, 1fr);
}
.kl-addon-profile-dialog-header { position: relative; z-index: 2; }
.kl-addon-profile-body {
  min-height: 0;
  overflow: auto;
  padding: 16px;
  overscroll-behavior: contain;
  scrollbar-color: var(--kl-border-strong) transparent;
  scrollbar-width: thin;
}
.kl-addon-profile-loading {
  min-height: 260px;
  display: grid;
  place-items: center;
  padding: 24px;
  color: var(--kl-muted);
  font-weight: 750;
  text-align: center;
}
.kl-addon-profile-unavailable {
  max-width: 480px;
  margin: 0 auto;
  line-height: 1.55;
  text-wrap: balance;
}
.kl-addon-profile-card {
  --kl-profile-bg: var(--kl-surface);
  --kl-profile-panel: var(--kl-surface-2);
  --kl-profile-panel-strong: var(--kl-surface-hover);
  --kl-profile-text: var(--kl-text);
  --kl-profile-muted: var(--kl-muted);
  --kl-profile-border: var(--kl-border);
  --kl-profile-border-strong: var(--kl-border-strong);
  --kl-profile-outline: var(--kl-profile-border-strong);
  --kl-profile-highlight: var(--kl-gold);
  --kl-profile-status-ring: var(--kl-profile-bg);
  --kl-profile-banner-height: clamp(112px, calc((100vw - 64px) / 3), 200px);
  --kl-profile-banner:
    radial-gradient(circle at 78% 14%, color-mix(in srgb, var(--kl-accent), white 14%) 0 5%, transparent 21%),
    linear-gradient(120deg, color-mix(in srgb, var(--kl-accent), #18070b 34%), color-mix(in srgb, var(--kl-gold), #251706 54%));
  position: relative;
  overflow: hidden;
  border: 1px solid var(--kl-profile-outline, var(--kl-profile-border-strong));
  border-radius: 24px;
  background: var(--kl-profile-surface, var(--kl-profile-bg));
  color: var(--kl-profile-text);
  box-shadow: 0 18px 48px rgba(0, 0, 0, 0.30);
  isolation: isolate;
}
.kl-addon-profile-card[data-profile-outline]:not([data-profile-outline=""]),
.kl-addon-profile-card[data-custom-outline="true"] {
  border-color: var(--kl-profile-outline, var(--kl-profile-border-strong));
  box-shadow:
    0 18px 48px rgba(0, 0, 0, 0.30),
    0 0 0 2px color-mix(in srgb, var(--kl-profile-outline, var(--kl-profile-border-strong)), transparent 34%),
    0 0 24px color-mix(in srgb, var(--kl-profile-outline, var(--kl-profile-border-strong)), transparent 74%);
}
:is(.kl-addon-profile-card,.kl-profile-appearance-preview)[data-profile-style="garden"] {
  --kl-profile-bg: #10231b;
  --kl-profile-panel: #183127;
  --kl-profile-panel-strong: #214435;
  --kl-profile-text: #f3f5e8;
  --kl-profile-muted: #b8cab9;
  --kl-profile-border: rgba(190, 218, 172, 0.20);
  --kl-profile-border-strong: rgba(217, 177, 105, 0.46);
  --kl-profile-highlight: #e2b86b;
  --kl-profile-banner:
    radial-gradient(circle at 14% 115%, rgba(244, 193, 108, 0.42) 0 9%, transparent 28%),
    radial-gradient(circle at 88% -8%, rgba(227, 113, 131, 0.46) 0 12%, transparent 34%),
    linear-gradient(125deg, #29513a 0%, #173b2c 46%, #612a36 100%);
}
:is(.kl-addon-profile-card,.kl-profile-appearance-preview)[data-profile-style="midnight"] {
  --kl-profile-bg: #10101d;
  --kl-profile-panel: #191a2d;
  --kl-profile-panel-strong: #242542;
  --kl-profile-text: #f5f2ff;
  --kl-profile-muted: #bdb8d3;
  --kl-profile-border: rgba(193, 185, 243, 0.18);
  --kl-profile-border-strong: rgba(181, 166, 255, 0.42);
  --kl-profile-highlight: #d7b7ff;
  --kl-profile-banner:
    radial-gradient(circle at 16% 24%, rgba(255, 225, 149, 0.75) 0 1px, transparent 2px),
    radial-gradient(circle at 71% 34%, rgba(224, 214, 255, 0.72) 0 1px, transparent 2px),
    radial-gradient(circle at 88% 14%, rgba(190, 171, 255, 0.40) 0 7%, transparent 25%),
    linear-gradient(128deg, #24204b, #11162d 58%, #322045);
}
.kl-addon-profile-hero {
  position: relative;
  min-width: 0;
  display: grid;
  grid-template-columns: 108px minmax(0, 1fr);
  gap: 18px;
  align-items: start;
  padding: calc(var(--kl-profile-banner-height) - 46px) 22px 22px;
}
.kl-addon-profile-banner {
  position: absolute;
  z-index: 0;
  inset: 0 0 auto;
  height: var(--kl-profile-banner-height);
  overflow: hidden;
  background: var(--kl-profile-banner);
  border-bottom: 1px solid var(--kl-profile-border);
}
.kl-addon-profile-banner > img,
.kl-addon-profile-banner-image {
  position: absolute;
  z-index: 1;
  inset: 0;
  width: 100%;
  height: 100%;
  display: block;
  object-fit: cover;
  object-position: center;
}
.kl-addon-profile-banner::after {
  content: "";
  position: absolute;
  z-index: 2;
  inset: 0;
  opacity: 0.42;
  background:
    linear-gradient(to bottom, transparent 45%, color-mix(in srgb, var(--kl-profile-bg), transparent 68%) 100%),
    linear-gradient(115deg, transparent 0 52%, rgba(255, 255, 255, 0.13) 52% 53%, transparent 53% 100%),
    repeating-linear-gradient(90deg, transparent 0 34px, rgba(255, 255, 255, 0.035) 34px 35px);
  pointer-events: none;
}
.kl-addon-profile-avatar-shell {
  position: relative;
  z-index: 3;
  width: 108px;
  height: 108px;
  display: grid;
  place-items: center;
  padding: 6px;
  border: 1px solid var(--kl-profile-border-strong);
  border-radius: 34px;
  background: var(--kl-profile-bg);
  box-shadow: 0 10px 24px rgba(0, 0, 0, 0.30);
}
.kl-addon-profile-avatar {
  width: 94px;
  height: 94px;
  border: 2px solid var(--kl-profile-status-ring);
  border-radius: 28px;
  background: var(--kl-avatar-bg);
  color: var(--kl-profile-text);
  font-size: 24px;
}
.kl-addon-profile-avatar-shell > .kl-presence-dot {
  position: absolute;
  z-index: 10;
  right: -1px;
  bottom: -1px;
  width: 20px;
  height: 20px;
  border: 4px solid var(--kl-profile-status-ring);
  box-shadow:
    0 0 0 1px color-mix(in srgb, var(--kl-profile-text), transparent 72%),
    0 2px 7px rgba(0, 0, 0, 0.38);
}
.kl-addon-profile-avatar-shell[data-frame="blossom"] {
  border-color: rgba(255, 205, 215, 0.72);
  background:
    repeating-conic-gradient(from 8deg, #f8c8d2 0 8deg, #c91f42 8deg 14deg, transparent 14deg 24deg),
    var(--kl-profile-bg);
  box-shadow: 0 10px 24px rgba(0, 0, 0, 0.30), 0 0 0 3px rgba(215, 25, 50, 0.14);
}
.kl-addon-profile-avatar-shell[data-frame="rose"] {
  border-color: rgba(255, 105, 116, 0.82);
  background:
    conic-gradient(from 35deg, #570817, #ff4358, #8f0c25, #ff7a82, #570817),
    var(--kl-profile-bg);
  box-shadow: 0 10px 24px rgba(0, 0, 0, 0.30), 0 0 0 3px rgba(255, 54, 79, 0.16);
}
.kl-addon-profile-avatar-shell[data-frame="starlight"] {
  border-color: rgba(214, 203, 255, 0.76);
  background:
    conic-gradient(from 18deg, #6655dd, #d3a8ff, #765ee8, #eadcff, #6655dd),
    var(--kl-profile-bg);
  box-shadow: 0 10px 24px rgba(0, 0, 0, 0.30), 0 0 18px rgba(150, 128, 255, 0.30);
}
.kl-addon-profile-avatar-shell[data-frame="laurel"] {
  border-color: rgba(229, 199, 111, 0.78);
  background:
    conic-gradient(from 12deg, #274f36, #d7b75d, #3e744c, #ead17e, #274f36),
    var(--kl-profile-bg);
  box-shadow: 0 10px 24px rgba(0, 0, 0, 0.30), 0 0 0 3px rgba(96, 142, 80, 0.15);
}
.kl-addon-profile-avatar-shell[data-frame="thorn"] {
  border-color: rgba(87, 226, 168, 0.82);
  background:
    repeating-conic-gradient(from 8deg, #031c14 0 11deg, #2fc18a 11deg 16deg, #010c08 16deg 25deg),
    var(--kl-profile-bg);
  box-shadow: 0 10px 24px rgba(0, 0, 0, 0.34), 0 0 0 3px rgba(45, 202, 143, 0.17);
}
.kl-addon-profile-avatar-shell[data-frame="moon"] {
  border-color: rgba(200, 209, 255, 0.82);
  background:
    conic-gradient(from 30deg, #293063, #9facf2, #303b83, #e8f5ff, #293063),
    var(--kl-profile-bg);
  box-shadow: 0 10px 24px rgba(0, 0, 0, 0.30), 0 0 21px rgba(122, 143, 255, 0.34);
}
.kl-addon-profile-avatar-shell[data-frame="ribbon"] {
  border-color: rgba(105, 235, 205, 0.84);
  background:
    conic-gradient(from 45deg, #075446, #64e2c4, #1c9a7d, #063b32, #a3f4e2, #075446),
    var(--kl-profile-bg);
  box-shadow: 0 10px 24px rgba(0, 0, 0, 0.30), 0 0 0 3px rgba(52, 206, 169, 0.16);
}
.kl-addon-profile-avatar-shell[data-frame="blossom"]::after,
.kl-addon-profile-avatar-shell[data-frame="rose"]::after,
.kl-addon-profile-avatar-shell[data-frame="starlight"]::after,
.kl-addon-profile-avatar-shell[data-frame="laurel"]::after,
.kl-addon-profile-avatar-shell[data-frame="thorn"]::after,
.kl-addon-profile-avatar-shell[data-frame="moon"]::after,
.kl-addon-profile-avatar-shell[data-frame="ribbon"]::after {
  position: absolute;
  z-index: 4;
  pointer-events: none;
}
.kl-addon-profile-avatar-shell[data-frame="blossom"]::after {
  content: "";
  inset: -8px;
  background:
    radial-gradient(circle at 9% 10%, #ffd7df 0 4px, transparent 5px),
    radial-gradient(circle at 91% 22%, #f2a8b8 0 4px, transparent 5px),
    radial-gradient(circle at 62% 94%, #c91f42 0 4px, transparent 5px),
    radial-gradient(circle at 16% 78%, #f5bdc9 0 3px, transparent 4px);
}
.kl-addon-profile-avatar-shell[data-frame="rose"]::after {
  content: "";
  inset: -7px;
  background:
    radial-gradient(ellipse at 92% 52%, #ff7380 0 5px, transparent 6px),
    radial-gradient(ellipse at 12% 24%, #b92848 0 5px, transparent 6px),
    radial-gradient(ellipse at 77% 4%, #ffc2c8 0 3px, transparent 4px);
}
.kl-addon-profile-avatar-shell[data-frame="starlight"]::after {
  content: "";
  inset: -8px;
  background:
    radial-gradient(circle at 91% 9%, #f4eaff 0 3px, transparent 4px),
    radial-gradient(circle at 10% 34%, #d7c8ff 0 3px, transparent 4px),
    radial-gradient(circle at 58% 94%, #9fc5ff 0 3px, transparent 4px),
    radial-gradient(circle at 24% 89%, #fff 0 2px, transparent 3px);
}
.kl-addon-profile-avatar-shell[data-frame="laurel"]::after {
  content: "";
  inset: -8px;
  background:
    radial-gradient(ellipse at 7% 19%, #83ad70 0 3px, transparent 4px),
    radial-gradient(ellipse at 10% 47%, #d7b75d 0 4px, transparent 5px),
    radial-gradient(ellipse at 18% 82%, #6b9b63 0 4px, transparent 5px),
    radial-gradient(ellipse at 91% 27%, #e7cb7b 0 4px, transparent 5px),
    radial-gradient(ellipse at 82% 4%, #7da269 0 3px, transparent 4px);
}
.kl-addon-profile-avatar-shell[data-frame="thorn"]::after {
  content: "";
  inset: -8px;
  background:
    conic-gradient(from 14deg at 7% 16%, transparent 0 40%, #65e9b0 42% 55%, transparent 57%),
    conic-gradient(from 194deg at 93% 24%, transparent 0 40%, #0d6246 42% 57%, transparent 59%),
    conic-gradient(from 92deg at 12% 78%, transparent 0 40%, #27ae79 42% 57%, transparent 59%),
    conic-gradient(from 272deg at 63% 96%, transparent 0 40%, #45cf96 42% 57%, transparent 59%);
}
.kl-addon-profile-avatar-shell[data-frame="moon"]::after {
  content: "";
  inset: -8px;
  background:
    radial-gradient(circle at 8% 18%, transparent 0 7px, #edf0ff 8px 11px, transparent 12px),
    radial-gradient(circle at 89% 20%, #dcf4ff 0 3px, transparent 4px),
    radial-gradient(circle at 14% 66%, #b9c7ff 0 2px, transparent 3px),
    radial-gradient(circle at 61% 96%, #fff 0 2px, transparent 3px);
}
.kl-addon-profile-avatar-shell[data-frame="ribbon"]::after {
  content: "";
  inset: -8px;
  background:
    linear-gradient(135deg, #69e4c7 0 7%, transparent 7% 100%),
    radial-gradient(ellipse at 92% 22%, #a4f5e2 0 5px, transparent 6px),
    radial-gradient(ellipse at 12% 71%, #2fb594 0 4px, transparent 5px),
    radial-gradient(ellipse at 60% 96%, #6bdbc0 0 3px, transparent 4px);
}
.kl-addon-profile-identity {
  position: relative;
  z-index: 1;
  min-width: 0;
  display: grid;
  align-content: start;
  gap: 5px;
  padding-right: 12px;
  /* The hero itself starts 46px above the banner edge; 56px keeps copy 10px below it. */
  padding-top: 56px;
}
.kl-addon-profile-identity h2 {
  width: 100%;
  min-width: 0;
  max-width: 100%;
  margin: 0;
  display: -webkit-box;
  overflow: hidden;
  overflow-wrap: anywhere;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  font-family: Georgia, "Times New Roman", serif;
  font-size: clamp(22px, 4vw, 28px);
  line-height: 1.08;
  word-break: break-word;
}
.kl-addon-profile-native-name,
.kl-addon-profile-member { margin: 0; color: var(--kl-profile-muted); font-size: var(--kl-type-xs); }
.kl-addon-profile-cache-note { color: var(--kl-profile-muted); font-size: var(--kl-type-xxs); line-height: 1.35; }
.kl-addon-profile-badges { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 3px; }
.kl-addon-profile-badge {
  display: inline-flex;
  align-items: center;
  min-height: 21px;
  padding: 2px 7px;
  border: 1px solid color-mix(in srgb, var(--kl-profile-highlight), transparent 50%);
  border-radius: 999px;
  background: color-mix(in srgb, var(--kl-profile-highlight), transparent 86%);
  color: var(--kl-profile-highlight);
  font-size: var(--kl-type-xxs);
  font-weight: 850;
  letter-spacing: 0.06em;
}
.kl-addon-profile-badge--owner { border-color: color-mix(in srgb, #a855f7, transparent 55%); background: color-mix(in srgb, #a855f7, transparent 84%); color: color-mix(in srgb, #a855f7 68%, var(--kl-profile-text)); }
.kl-addon-profile-badge--saved { border-color: var(--kl-profile-border-strong); background: color-mix(in srgb, var(--kl-profile-muted), transparent 88%); color: var(--kl-profile-muted); }
.kl-addon-profile-badge--sub { border-color: color-mix(in srgb, #299de0, transparent 55%); background: color-mix(in srgb, #299de0, transparent 84%); color: color-mix(in srgb, #299de0 68%, var(--kl-profile-text)); }
.kl-addon-profile-badge--lover { border-color: color-mix(in srgb, #e44386, transparent 54%); background: color-mix(in srgb, #e44386, transparent 84%); color: color-mix(in srgb, #e44386 68%, var(--kl-profile-text)); }
.kl-addon-profile-badge--whitelist { border-color: color-mix(in srgb, #258bd0, transparent 55%); background: color-mix(in srgb, #258bd0, transparent 84%); color: color-mix(in srgb, #258bd0 68%, var(--kl-profile-text)); }
.kl-addon-profile-badge--blacklist,
.kl-addon-profile-badge--ghosted { border-color: color-mix(in srgb, #d53b4d, transparent 54%); background: color-mix(in srgb, #d53b4d, transparent 84%); color: color-mix(in srgb, #d53b4d 68%, var(--kl-profile-text)); }
.kl-addon-profile-status {
  min-width: 0;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px 7px;
  margin-top: 4px;
  color: var(--kl-profile-muted);
  font-size: var(--kl-type-sm);
}
.kl-addon-profile-status > .kl-presence-dot { border-color: var(--kl-profile-status-ring); }
.kl-addon-profile-status > strong { color: var(--kl-profile-text); }
.kl-addon-profile-custom-status { min-width: 0; overflow-wrap: anywhere; }
.kl-addon-profile-show-avatar,
.kl-addon-profile-show-banner { width: fit-content; min-height: 32px; margin-top: 4px; padding: 4px 9px; }
.kl-addon-profile-avatar-note,
.kl-addon-profile-banner-note { display: block; margin-top: 4px; color: var(--kl-profile-muted); font-size: var(--kl-type-xxs); }
.kl-addon-profile-bio {
  display: grid;
  gap: 5px;
  margin: 0 22px 16px;
  padding: 11px 13px;
  border: 1px solid var(--kl-profile-border);
  border-radius: 13px;
  background: var(--kl-profile-panel);
}
.kl-addon-profile-bio-label {
  color: var(--kl-profile-muted);
  font-size: var(--kl-type-xxs);
  font-weight: 850;
  letter-spacing: 0.08em;
}
.kl-addon-profile-bio p {
  margin: 0;
  overflow-wrap: anywhere;
  color: var(--kl-profile-text);
  line-height: 1.45;
}
.kl-addon-profile-facts {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
  padding: 0 22px 18px;
}
.kl-addon-profile-preferences-wrap { margin: 0 22px 16px; }
.kl-addon-profile-preferences-wrap:empty { display: none; }
.kl-profile-preferences-loading { margin: 0; padding: 10px 12px; border: 1px solid var(--kl-profile-border); border-radius: 13px; color: var(--kl-profile-muted); background: var(--kl-profile-panel); font-size: var(--kl-type-xs); }
.kl-addon-profile-fact {
  min-width: 0;
  min-height: 63px;
  display: grid;
  align-content: center;
  gap: 3px;
  padding: 10px 12px;
  border: 1px solid var(--kl-profile-border);
  border-radius: 13px;
  background: var(--kl-profile-panel);
}
.kl-addon-profile-fact > span {
  color: var(--kl-profile-muted);
  font-size: var(--kl-type-xxs);
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}
.kl-addon-profile-fact > strong { overflow-wrap: anywhere; font-size: var(--kl-type-sm); }
.kl-addon-profile-fact--compatibility {
  width: 100%;
  color: var(--kl-profile-text);
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.kl-addon-profile-fact--compatibility:hover {
  border-color: var(--kl-profile-border-strong);
  background: var(--kl-profile-panel-strong);
}
.kl-addon-profile-fact--compatibility:focus-visible { outline: 2px solid var(--kl-profile-highlight); outline-offset: 2px; }
.kl-addon-profile-fact-value { min-width: 0; display: grid; grid-template-columns: 20px minmax(0, 1fr) auto; align-items: center; gap: 7px; }
.kl-addon-profile-fact-value > .kl-icon { width: 18px; height: 18px; color: var(--kl-profile-highlight); }
.kl-addon-profile-fact-value > strong { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: var(--kl-type-sm); }
.kl-addon-profile-fact-next { color: var(--kl-profile-muted); font-size: 20px; line-height: 1; }
.kl-addon-profile-private {
  display: grid;
  gap: 6px;
  margin: 0 22px 18px;
  padding: 12px;
  border: 1px dashed var(--kl-profile-border-strong);
  border-radius: 14px;
  background: color-mix(in srgb, var(--kl-profile-panel), transparent 12%);
}
.kl-addon-profile-private p { margin: 0; overflow-wrap: anywhere; color: var(--kl-profile-muted); font-size: var(--kl-type-xs); }
.kl-addon-profile-section-title { display: flex; align-items: center; gap: 7px; color: var(--kl-profile-highlight); font-size: var(--kl-type-sm); }
.kl-addon-profile-section-title .kl-icon { width: 16px; height: 16px; }
.kl-addon-profile-actions {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 7px;
  padding: 0 22px 22px;
}
.kl-addon-profile-action {
  width: 100%;
  min-width: 0;
  min-height: 42px;
  padding-inline: 10px;
  overflow-wrap: anywhere;
}
.kl-addon-profile-action--primary { grid-column: span 2; }
.kl-addon-profile-action:disabled { opacity: 0.48; cursor: not-allowed; }
:is(.kl-addon-profile-card,.kl-profile-appearance-preview)[data-profile-style="garden"] .kl-addon-profile-action:not(.kl-text-button--primary),
:is(.kl-addon-profile-card,.kl-profile-appearance-preview)[data-profile-style="midnight"] .kl-addon-profile-action:not(.kl-text-button--primary) {
  border-color: var(--kl-profile-border);
  background: var(--kl-profile-panel);
  color: var(--kl-profile-text);
}
:is(.kl-addon-profile-card,.kl-profile-appearance-preview)[data-profile-style="garden"] .kl-addon-profile-action:not(.kl-text-button--primary):hover,
:is(.kl-addon-profile-card,.kl-profile-appearance-preview)[data-profile-style="midnight"] .kl-addon-profile-action:not(.kl-text-button--primary):hover {
  background: var(--kl-profile-panel-strong);
}
.kl-composer-row { grid-template-columns: auto minmax(0, 1fr) auto; }
.kl-attach-image { width: 44px; height: 44px; border-radius: 13px; color: var(--kl-gold); }
.kl-image-source-tabs { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 4px; padding: 4px; border: 1px solid var(--kl-border); border-radius: 13px; background: var(--kl-surface); }
.kl-image-source-tab { min-height: 38px; padding: 7px 10px; border: 0; border-radius: 9px; background: transparent; color: var(--kl-muted); font: inherit; font-weight: 750; cursor: pointer; }
.kl-image-source-tab[data-active="true"] { background: var(--kl-surface-2); color: var(--kl-text); box-shadow: inset 0 -2px var(--kl-accent); }
.kl-image-dialog .kl-dialog-actions { flex-wrap: wrap; }
.kl-image-dialog .kl-dialog-title { font-family: inherit; }
@media (max-height: 500px) {
  .kl-image-dialog { width: min(640px, calc(100vw - 24px)); max-height: calc(100dvh - 16px); }
  .kl-image-dialog :is(.kl-dialog-actions, .kl-dialog-header) { padding: 6px 12px; }
  .kl-image-dialog .kl-image-body { padding: 10px 12px; gap: 10px; }
  .kl-image-dialog .kl-image-source-panel { gap: 10px; }
}
.kl-image-body, .kl-image-source-tab { min-width: 0; overflow-wrap: anywhere; }
.kl-image-source-panel { display: grid; min-width: 0; grid-template-columns: minmax(0, 1fr); gap: 14px; }
.kl-image-compose-preview {
  min-height: 62px;
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 11px;
  border: 1px dashed var(--kl-border-strong);
  border-radius: 13px;
  background: var(--kl-surface);
  color: var(--kl-muted);
}
.kl-image-compose-preview[data-state="ready"] { border-style: solid; border-color: color-mix(in srgb, #39c884, transparent 36%); }
.kl-image-compose-preview[data-state="error"] { border-style: solid; border-color: color-mix(in srgb, var(--kl-danger), transparent 38%); color: var(--kl-danger); }
.kl-image-compose-preview[data-state="loading"] { border-style: solid; border-color: color-mix(in srgb, var(--kl-gold), transparent 42%); }
.kl-image-compose-icon { width: 30px; height: 30px; flex: 0 0 auto; display: grid; place-items: center; border-radius: 9px; background: var(--kl-surface-2); font-weight: 900; }
.kl-image-compose-preview > span:last-child { min-width: 0; display: grid; gap: 2px; }
.kl-image-compose-preview small { color: var(--kl-muted); white-space: normal; overflow-wrap: anywhere; }
.kl-image-upload-note { margin: -4px 0 0; color: var(--kl-muted); font-size: var(--kl-type-xs); }
.kl-image-file-actions { display: flex; flex-wrap: wrap; gap: 8px; }
.kl-gallery-storage-options {
  min-width: 0;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 7px;
  margin: 0;
  padding: 0;
  border: 0;
}
.kl-gallery-storage-options[hidden] { display: none; }
.kl-gallery-storage-options legend { grid-column: 1 / -1; margin-bottom: 1px; color: var(--kl-gold); font-size: var(--kl-type-xs); font-weight: 850; letter-spacing: 0.08em; }
.kl-gallery-storage-choice {
  position: relative;
  min-width: 0;
  min-height: 84px;
  display: grid;
  grid-template-columns: 25px minmax(0, 1fr);
  gap: 7px;
  align-items: start;
  padding: 10px;
  border: 1px solid var(--kl-border);
  border-radius: 12px;
  background: var(--kl-surface);
  cursor: pointer;
}
.kl-gallery-storage-choice:hover { border-color: var(--kl-border-strong); background: var(--kl-surface-2); }
.kl-gallery-storage-choice[data-active="true"] { border-color: color-mix(in srgb, var(--kl-gold), transparent 38%); background: color-mix(in srgb, var(--kl-gold), transparent 90%); box-shadow: inset 0 -2px var(--kl-gold); }
.kl-gallery-storage-choice input { position: absolute; width: 1px; height: 1px; opacity: 0; pointer-events: none; }
.kl-gallery-storage-choice:has(input:focus-visible) { outline: 2px solid color-mix(in srgb, var(--kl-accent), var(--kl-gold) 28%); outline-offset: 2px; }
.kl-gallery-storage-icon { width: 25px; height: 25px; display: grid; place-items: center; border-radius: 8px; background: var(--kl-surface-2); color: var(--kl-gold); }
.kl-gallery-storage-icon .kl-icon { width: 15px; height: 15px; }
.kl-gallery-storage-copy { min-width: 0; display: grid; gap: 2px; }
.kl-gallery-storage-copy strong { font-size: var(--kl-type-sm); }
.kl-gallery-storage-copy small { color: var(--kl-muted); font-size: var(--kl-type-xxs); line-height: 1.35; }
.kl-gallery-retention-field { grid-column: 1 / -1; display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 9px 10px; border: 1px solid var(--kl-border); border-radius: 11px; background: var(--kl-input-bg); color: var(--kl-muted); font-size: var(--kl-type-xs); font-weight: 750; }
.kl-gallery-retention-field[hidden] { display: none; }
.kl-gallery-retention { width: 138px; height: 36px; }
.kl-image-file-privacy { display: flex; align-items: flex-start; gap: 7px; }
.kl-image-file-privacy-icon { width: 16px; height: 16px; flex: 0 0 auto; display: grid; place-items: center; margin-top: 1px; color: var(--kl-gold); }
.kl-image-file-privacy-icon .kl-icon { width: 16px; height: 16px; }
.kl-local-image-thumbnail { width: 54px; height: 54px; flex: 0 0 auto; object-fit: cover; border-radius: 10px; background: #09090a; }
.kl-message-content { line-height: 1.48; unicode-bidi: plaintext; white-space: pre-wrap; }
a.kl-message-link, a.kl-image-open { color: #69c5ff; color: light-dark(#006ab0, #69c5ff); overflow-wrap: anywhere; text-decoration: underline; text-decoration-color: color-mix(in srgb, currentColor, transparent 48%); text-underline-offset: 2px; }
a:is(.kl-message-link, .kl-image-open):is(:hover, :focus-visible) { text-decoration-color: currentColor; }
:host .kl-panel:not([data-platform-preview="true"]) .kl-message-row[data-direction="outgoing"] .kl-message-link { color: #bce7ff; }
.kl-message-media { display: grid; gap: 7px; margin-top: 8px; }
.kl-message-content[data-media-only="true"] .kl-message-media { margin-top: 0; }
.kl-image-card { width: 100%; min-width: 0; max-width: 720px; margin: 0; overflow: hidden; border: 1px solid color-mix(in srgb, var(--kl-border-strong), transparent 12%); border-radius: 12px; background: var(--kl-surface); color: var(--kl-text); }
.kl-image-preview { min-height: 190px; display: grid; place-items: center; align-content: center; gap: 5px; overflow: hidden; padding: 14px; background: #09090a; color: #d8cec0; text-align: center; }
.kl-image-preview[data-state="loading"] { background: linear-gradient(110deg, #101012 30%, #202024 46%, #101012 62%); background-size: 240% 100%; animation: kl-image-loading 1.4s linear infinite; }
.kl-image-preview[data-state="loaded"] { min-height: 0; display: block; padding: 0; background: #09090a; }
.kl-image-preview img { display: block; width: 100%; height: auto; max-height: none; object-fit: contain; border-radius: 0; }
.kl-image-placeholder-icon { width: 25px; height: 25px; color: var(--kl-gold); }
.kl-image-placeholder-title { font-weight: 800; }
.kl-image-placeholder-help { max-width: 230px; color: #9f978d; font-size: var(--kl-type-xs); }
.kl-image-load { margin-top: 6px; }
.kl-image-caption { display: flex; align-items: center; justify-content: space-between; gap: 9px; padding: 7px 9px; color: var(--kl-muted); font-size: var(--kl-type-xs); }
.kl-image-host { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.kl-image-open { flex: 0 0 auto; }
.kl-gallery-grid {
  min-height: 0;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(300px, 100%), 1fr));
  align-content: start;
  gap: 14px;
  padding: 18px;
  overflow: auto;
}
.kl-gallery-header-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.kl-gallery-item { min-width: 0; display: grid; align-content: start; gap: 8px; padding: 10px; border: 1px solid var(--kl-border); border-radius: 16px; background: var(--kl-surface-1); }
.kl-gallery-item .kl-image-card { max-width: none; }
.kl-gallery-meta { min-width: 0; display: flex; justify-content: space-between; gap: 10px; color: var(--kl-muted); font-size: var(--kl-type-xs); }
.kl-gallery-meta strong { color: var(--kl-gold); text-transform: capitalize; }
.kl-gallery-meta span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.kl-gallery-actions { display: flex; flex-wrap: wrap; gap: 7px; }
.kl-gallery-remove { margin-left: auto; }
.kl-gallery-empty { grid-column: 1 / -1; place-self: center; display: grid; justify-items: center; gap: 12px; padding: 32px; color: var(--kl-muted); text-align: center; }

.kl-about-card {
  position: relative;
  isolation: isolate;
  min-height: 390px;
  display: grid;
  align-content: start;
  gap: 22px;
  padding: clamp(20px, 4vw, 34px);
  overflow: hidden;
  border: 1px solid color-mix(in srgb, var(--kl-gold), transparent 55%);
  border-radius: 24px;
  background:
    radial-gradient(circle at 92% 10%, color-mix(in srgb, var(--kl-accent), transparent 82%), transparent 35%),
    linear-gradient(145deg, color-mix(in srgb, var(--kl-surface-2), transparent 8%), var(--kl-surface));
}
.kl-about-watermark {
  position: absolute;
  z-index: -1;
  right: -7%;
  bottom: -19%;
  width: min(430px, 68%);
  opacity: 0.075;
  filter: saturate(0.85);
  pointer-events: none;
  user-select: none;
}
.kl-about-brand { display: flex; align-items: center; gap: 16px; }
.kl-about-emblem { width: 66px; height: 66px; flex: 0 0 auto; }
.kl-about-name {
  font-family: Georgia, "Times New Roman", serif;
  font-size: clamp(25px, 4vw, 34px);
  font-weight: 750;
  letter-spacing: 0.01em;
}
.kl-about-tagline { margin-top: 2px; color: var(--kl-muted); font-size: var(--kl-type-body); }
.kl-about-creator { display: grid; justify-items: start; gap: 2px; }
.kl-about-label { color: var(--kl-gold); font-size: var(--kl-type-xxs); font-weight: 900; letter-spacing: 0.16em; }
.kl-about-creator strong { font-family: Georgia, "Times New Roman", serif; font-size: var(--kl-type-xl); }
.kl-about-creator-number { color: var(--kl-muted); font-size: var(--kl-type-sm); }
.kl-about-facts { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 9px; margin: 0; }
.kl-about-fact { min-width: 0; padding: 11px 12px; border: 1px solid var(--kl-border); border-radius: 13px; background: color-mix(in srgb, var(--kl-surface), transparent 14%); }
.kl-about-fact dt { color: var(--kl-muted); font-size: var(--kl-type-xs); }
.kl-about-fact dd { margin: 2px 0 0; overflow-wrap: anywhere; color: var(--kl-text); font-size: var(--kl-type-sm); font-weight: 800; }
.kl-about-links { display: flex; flex-wrap: wrap; gap: 9px; }
.kl-about-link {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 9px 12px;
  border: 1px solid var(--kl-border-strong);
  border-radius: 999px;
  background: var(--kl-surface-2);
  color: var(--kl-text);
  font-size: var(--kl-type-sm);
  font-weight: 800;
  text-decoration: none;
}
.kl-about-link:hover { border-color: var(--kl-gold); background: var(--kl-surface-hover); }
.kl-about-link--discord { border-color: color-mix(in srgb, #7289da, var(--kl-border) 42%); }
.kl-about-link-icon { width: 14px; height: 14px; color: var(--kl-gold); }
.kl-about-note { max-width: 620px; margin: 0; color: var(--kl-muted); font-size: var(--kl-type-xs); line-height: 1.55; }
.kl-room-page { grid-template-rows: auto auto minmax(0, 1fr); }
.kl-room-admin-status { padding: 10px 20px; border-bottom: 1px solid var(--kl-border); color: var(--kl-muted); font-size: var(--kl-type-sm); }
.kl-room-admin-status[data-state="admin"] { color: #68d391; }
.kl-room-admin-status[data-state="readonly"] { color: var(--kl-gold); }
.kl-room-grid { min-height: 0; display: grid; grid-template-columns: minmax(0, 0.95fr) minmax(0, 1.05fr); gap: 16px; padding: 18px; overflow: auto; }
.kl-room-media,
.kl-room-players { min-width: 0; align-content: start; display: grid; gap: 12px; padding: 16px; border: 1px solid var(--kl-border); border-radius: 16px; background: var(--kl-surface-1); }
.kl-room-media h2,
.kl-room-players h2 { margin: 0; font-family: Georgia, "Times New Roman", serif; font-size: var(--kl-type-lg); }
.kl-room-field { display: grid; gap: 6px; color: var(--kl-muted); font-size: var(--kl-type-sm); font-weight: 750; }
.kl-room-media-note { margin: 0; color: var(--kl-muted); font-size: var(--kl-type-xs); line-height: 1.45; }
.kl-room-player-list { display: grid; gap: 8px; }
.kl-room-player { min-width: 0; display: grid; grid-template-columns: 42px minmax(0, 1fr) auto; align-items: center; gap: 10px; padding: 9px; border: 1px solid var(--kl-border); border-radius: 13px; background: var(--kl-surface); }
.kl-room-player .kl-avatar { width: 42px; height: 42px; border-radius: 11px; }
.kl-room-player-avatar-button { border-radius: 11px; }
.kl-room-player-copy { min-width: 0; display: grid; gap: 2px; }
.kl-room-player-copy > strong { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.kl-room-player-copy > span { color: var(--kl-muted); font-size: var(--kl-type-xs); }
.kl-room-player-badges { display: flex; flex-wrap: wrap; gap: 4px; }
.kl-room-player-badges span { padding: 2px 5px; border-radius: 999px; background: color-mix(in srgb, var(--kl-gold), transparent 84%); color: var(--kl-gold); font-size: 9px; font-weight: 900; }
.kl-room-player-actions { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 5px; }
.kl-room-player-actions .kl-text-button { min-height: 32px; padding: 4px 7px; font-size: var(--kl-type-xs); }

/* Identity and local time stay visible in the top bar without turning it into another toolbar. */
.kl-local-clock {
  flex: 0 0 auto;
  min-width: calc(8ch + 14px);
  box-sizing: border-box;
  padding: 3px 7px;
  border-radius: 7px;
  background: color-mix(in srgb, var(--kl-surface-2), transparent 45%);
  color: var(--kl-meta);
  font-size: var(--kl-type-xxs);
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.05em;
  text-align: center;
}
.kl-presence-trigger {
  position: relative;
  min-width: 142px;
  max-width: 210px;
  min-height: 42px;
  padding: 4px 25px 4px 5px;
  border-radius: 12px;
}
.kl-presence-trigger-avatar { width: 32px; height: 32px; flex: 0 0 auto; border-radius: 9px; font-size: 12px; }
.kl-presence-trigger-label { min-width: 0; display: grid; gap: 0; text-align: left; line-height: 1.15; }
.kl-presence-trigger-name,
.kl-presence-trigger-status { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.kl-presence-trigger-name { color: var(--kl-text); font-size: var(--kl-type-sm); }
.kl-presence-trigger-status { color: var(--kl-muted); font-size: var(--kl-type-xxs); font-weight: 650; }
.kl-presence-trigger > .kl-presence-dot { position: absolute; z-index: 10; right: 9px; top: 50%; margin-top: -4px; }
.kl-presence-note {
  display: inline-flex;
  max-width: min(260px, 46vw);
  margin-left: 4px;
  padding: 2px 7px;
  border: 1px solid var(--kl-border);
  border-radius: 999px;
  background: color-mix(in srgb, var(--kl-surface-2), transparent 28%);
  color: var(--kl-muted);
}

/* Room is one primary destination; lobbies and presets remain compact subtools inside it. */
.kl-room-subnav {
  display: flex;
  gap: 4px;
  padding: 7px 18px;
  border-bottom: 1px solid var(--kl-border);
  background: color-mix(in srgb, var(--kl-surface), transparent 30%);
}
.kl-room-subnav-button {
  min-height: 34px;
  padding: 5px 13px;
  border: 1px solid transparent;
  border-radius: 9px;
  background: transparent;
  color: var(--kl-muted);
  font: inherit;
  font-size: var(--kl-type-sm);
  font-weight: 800;
  cursor: pointer;
}
.kl-room-subnav-button:hover { border-color: var(--kl-border); color: var(--kl-text); }
.kl-room-subnav-button[data-active="true"] { border-color: var(--kl-border-strong); background: var(--kl-surface-2); color: var(--kl-text); box-shadow: inset 0 -2px var(--kl-accent); }
.kl-room-content,
.kl-room-subpanel { min-width: 0; min-height: 0; height: 100%; }
.kl-room-content { overflow: hidden; }
.kl-room-current-panel { display: grid; grid-template-rows: auto minmax(0, 1fr); overflow: hidden; }
.kl-lobbies-panel,
.kl-room-presets-panel { overflow-y: auto; padding: 16px 18px 22px; }
.kl-lobby-toolbar,
.kl-room-preset-create { display: flex; align-items: flex-end; justify-content: space-between; gap: 16px; margin-bottom: 12px; }
.kl-lobby-toolbar h2,
.kl-room-preset-create h2 { margin: 0; font-family: Georgia, "Times New Roman", serif; font-size: var(--kl-type-lg); }
.kl-lobby-search-wrap { width: min(520px, 60%); min-width: 0; display: grid; grid-template-columns: 122px minmax(0, 1fr) 44px; gap: 7px; }
.kl-lobby-search-wrap > :is(input, select) { width: 100%; min-width: 0; max-width: 100%; }
.kl-lobby-refresh { width: 44px; height: 44px; padding: 0; }
.kl-lobby-refresh:disabled .kl-icon { animation: kl-spin 900ms linear infinite; }
.kl-room-directory-status { margin-bottom: 9px; color: var(--kl-muted); font-size: var(--kl-type-xs); }
.kl-room-directory-status[data-state="error"] { color: var(--kl-danger); }
.kl-lobby-list,
.kl-room-preset-list { display: grid; gap: 8px; }
.kl-lobby-card {
  display: grid;
  gap: 6px;
  padding: 11px 12px;
  border: 1px solid var(--kl-border);
  border-radius: 13px;
  background: var(--kl-surface);
}
.kl-lobby-card[data-has-friends="true"] { border-color: color-mix(in srgb, var(--kl-accent), transparent 42%); background: color-mix(in srgb, var(--kl-accent), transparent 94%); }
.kl-lobby-card[data-favorite="true"] { border-color: color-mix(in srgb, var(--kl-gold), transparent 36%); background: color-mix(in srgb, var(--kl-gold), transparent 92%); box-shadow: inset 3px 0 color-mix(in srgb, var(--kl-gold), transparent 12%); }
.kl-lobby-card[data-current="true"] {
  border-color: color-mix(in srgb, var(--kl-success), transparent 30%);
  box-shadow: inset 3px 0 color-mix(in srgb, var(--kl-success), transparent 8%);
}
.kl-lobby-card-main { min-width: 0; display: flex; align-items: center; gap: 8px; }
.kl-lobby-card-main > .kl-lobby-indicators { flex: 0 0 auto; margin-left: auto; }
.kl-lobby-name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.kl-lobby-count,
.kl-lobby-friend-label { flex: 0 0 auto; padding: 2px 6px; border-radius: 999px; background: var(--kl-surface-2); color: var(--kl-muted); font-size: var(--kl-type-xxs); font-weight: 800; }
.kl-lobby-friend-label { background: color-mix(in srgb, var(--kl-accent), transparent 84%); color: color-mix(in srgb, var(--kl-accent-strong), white 18%); }
.kl-lobby-favorite { width: 30px; height: 30px; margin-left: auto; border-color: transparent; background: transparent; color: var(--kl-muted); }
.kl-lobby-favorite:hover,
.kl-lobby-favorite[aria-pressed="true"] { border-color: color-mix(in srgb, var(--kl-gold), transparent 55%); background: color-mix(in srgb, var(--kl-gold), transparent 86%); color: var(--kl-gold); }
.kl-lobby-favorite .kl-lobby-favorite-icon { width: 16px; height: 16px; }
.kl-lobby-description { margin: 0; overflow: hidden; color: var(--kl-muted); font-size: var(--kl-type-xs); text-overflow: ellipsis; white-space: nowrap; }
.kl-current-room-summary .kl-lobby-description { display: -webkit-box; white-space: normal; overflow-wrap: anywhere; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }
.kl-room-description-button { width:100%; border:0; padding:0; background:none; text-align:start; font-family:inherit; cursor:pointer; }
.kl-room-description-button:hover { color:var(--kl-text); }
.kl-room-description-button:focus-visible { outline:2px solid var(--kl-accent); outline-offset:3px; }
.kl-room-description-full { white-space:pre-wrap; overflow-wrap:anywhere; }
.kl-lobby-card-footer { min-width: 0; display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 9px; }
/* Friends start at the same left inset in every card. Only the metadata track
   flexes, so creator names and Join / Full / Locked cannot move the avatars. */
.kl-lobby-card-footer:has(.kl-room-people-button) { grid-template-columns: auto minmax(0, 1fr) auto; }
.kl-lobby-flags { min-width: 0; overflow: hidden; color: var(--kl-meta); font-size: var(--kl-type-xxs); text-overflow: ellipsis; white-space: nowrap; }
.kl-lobby-friends { display: flex; flex: 0 0 auto; align-items: center; padding-left: 6px; }
.kl-lobby-friend-avatar { width: 27px; height: 27px; margin-left: -6px; border: 2px solid var(--kl-panel-bg); border-radius: 9px; font-size: 9px; }
.kl-lobby-friend-more { margin-left: 3px; color: var(--kl-muted); font-size: var(--kl-type-xxs); }
.kl-lobby-join, .kl-room-manage { min-height: 32px; padding: 4px 10px; }
.kl-lobby-current { flex: 0 0 auto; min-height: 32px; display: inline-flex; align-items: center; padding: 4px 10px; border: 1px solid color-mix(in srgb, var(--kl-success), transparent 48%); border-radius: 9px; background: color-mix(in srgb, var(--kl-success), transparent 88%); color: var(--kl-success); font-size: var(--kl-type-xs); font-weight: 800; }
.kl-room-preset-create-actions { width: min(420px, 54%); display: flex; gap: 7px; }
.kl-preset-name { min-width: 0; }
.kl-room-preset-card { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 12px; align-items: center; padding: 12px; border: 1px solid var(--kl-border); border-radius: 13px; background: var(--kl-surface); }
.kl-room-preset-copy { min-width: 0; display: grid; gap: 2px; }
.kl-room-preset-copy > strong,
.kl-room-preset-copy > span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.kl-room-preset-copy > span,
.kl-room-preset-copy > small { color: var(--kl-muted); }
.kl-room-preset-actions { display: flex; gap: 6px; }

/* Room settings use the same surfaces, controls and selection tiles as Activities. */
.kl-room-manager, .kl-room-secondary { min-width: 0; align-self: start; display: grid; gap: 14px; }
.kl-room-manager { padding: 16px; border: 1px solid var(--kl-border); border-radius: 16px; background: var(--kl-surface-1); }
.kl-room-manager h2 { margin: 0; font-family: Georgia, "Times New Roman", serif; font-size: var(--kl-type-lg); }
.kl-room-manager-fields { min-width: 0; border: 0; padding: 0; margin: 0; display: grid; gap: 14px; }
.kl-room-manager :is(input, select, textarea) { box-sizing: border-box; min-width: 0; max-width: 100%; width: 100%; }
.kl-room-manager .kl-input { padding: 9px 10px; border: 1px solid var(--kl-border); border-radius: 9px; background: var(--kl-input-bg); color: var(--kl-text); font: inherit; }
.kl-room-manager textarea { resize: vertical; min-height: 74px; }
.kl-room-form-grid { min-width: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 150px), 1fr)); gap: 12px; }
.kl-room-size-control { min-width: 0; display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 10px; align-items: center; }
.kl-room-size-control output { white-space: nowrap; color: var(--kl-gold); }
.kl-room-manager-status { margin: 0; min-height: 1.5em; color: var(--kl-muted); font-size: var(--kl-type-sm); overflow-wrap: anywhere; }
.kl-room-settings-disclosure > summary { cursor: pointer; color: var(--kl-gold); font-weight: 750; padding: 10px 0; }
.kl-room-members-editors { min-width: 0; display: grid; gap: 14px; }
.kl-room-member-editor { min-width: 0; display: grid; gap: 8px; }
.kl-room-member-editor h3 { margin: 0; font-size: var(--kl-type-sm); }
.kl-room-member-add { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 8px; }
.kl-room-member-chips { min-width: 0; display: flex; flex-wrap: wrap; gap: 6px; max-height: 180px; overflow-y: auto; }
.kl-room-member-chip { max-width: 100%; display: flex; align-items: center; gap: 6px; padding: 6px 8px; border: 1px solid var(--kl-border); border-radius: 9px; background: var(--kl-surface-2); color: var(--kl-text); font: inherit; font-size: var(--kl-type-xs); cursor: pointer; }
.kl-room-member-chip span { min-width: 0; overflow-wrap: anywhere; }
.kl-room-member-chip .kl-icon { width: 12px; height: 12px; flex: 0 0 auto; }
.kl-room-member-chip:disabled { color: var(--kl-muted); cursor: default; }
.kl-room-background-grid { min-width: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 112px), 1fr)); gap: 8px; }
.kl-room-background-choice { display: flex; flex-direction: column; gap: 6px; padding: 6px; }
.kl-room-background-choice :is(img, .kl-room-background-placeholder) { display: block; width: 100%; min-width: 0; aspect-ratio: 2; object-fit: cover; border-radius: 6px; background: var(--kl-surface-2); }
.kl-room-background-choice .kl-room-background-placeholder { display: grid; place-items: center; color: var(--kl-muted); }
.kl-lobby-indicators { --kl-lobby-indicator-size: 30px; position: relative; display: grid; grid-template-columns: var(--kl-lobby-indicator-size); justify-items: center; align-self: start; }
.kl-lobby-indicators > .kl-lobby-favorite, .kl-lobby-locked { width: var(--kl-lobby-indicator-size); height: var(--kl-lobby-indicator-size); margin: 0; }
/* Fit both 16px glyphs with a 4px gap in the existing header/padding area.
   Only the star-sized box is in flow; the lock ends before the next row,
   including cards without a description. Keep the 44px touch target intact. */
.kl-lobby-indicators > .kl-lobby-favorite { position: relative; top: var(--kl-lobby-star-offset, calc((var(--kl-lobby-indicator-size) - 44px) / 2)); }
.kl-lobby-locked { position: absolute; inset-inline: 0; top: calc(100% - 10px); height: 16px; display: grid; place-items: center; color: var(--kl-muted); pointer-events: none; }
.kl-lobby-locked[hidden] { display: none; }
.kl-lobby-lock { width: 16px; height: 16px; }
@media (pointer: coarse) { .kl-lobby-indicators { --kl-lobby-indicator-size: 44px; } }
:host([data-density="super-compact"]) .kl-lobby-indicators { --kl-lobby-star-offset: -5px; }
@media (max-width: 720px) { :host([data-density="super-compact"]) .kl-lobby-indicators { --kl-lobby-star-offset: 0px; } }

:host([data-density="compact"]) .kl-room-manager, :host([data-density="super-compact"]) .kl-room-manager { padding: 12px; }
@media (max-width: 720px), (pointer: coarse) {
  .kl-room-manager :is(button, select, input), .kl-sequence-slider input { min-height: 44px; }
  .kl-room-manager .kl-switch input { min-height: 0; }
  .kl-room-manager { padding: 12px; }
}

/* Music keeps the deep lacquer/gold KikiLink language while staying dense enough for a queue. */
.kl-music-page { grid-template-rows: auto minmax(0, 1fr) auto; }
.kl-music-body { min-width: 0; min-height: 0; display: grid; grid-template-columns: minmax(0, 1.55fr) minmax(270px, 0.72fr); gap: 14px; padding: 16px; overflow: hidden; }
.kl-music-library,
.kl-music-add,
.kl-music-now-card { min-width: 0; min-height: 0; display: grid; align-content: start; gap: 10px; padding: 13px; border: 1px solid var(--kl-border); border-radius: 15px; background: var(--kl-surface); }
.kl-music-library { grid-template-rows: auto auto minmax(0, 1fr); }
.kl-music-side { min-width: 0; min-height: 0; display: grid; grid-template-rows: auto minmax(0, 1fr); gap: 12px; overflow-y: auto; }
.kl-music-add { overflow: visible; }
.kl-music-add h2 { margin: 0; font-family: Georgia, "Times New Roman", serif; font-size: var(--kl-type-lg); }
.kl-music-add input[type="file"] { min-width: 0; width: 100%; max-width: 100%; overflow: hidden; color: var(--kl-muted); font-size: var(--kl-type-xs); }
.kl-music-add input[type="file"]::file-selector-button { min-height: 34px; margin-right: 8px; padding: 5px 9px; border: 1px solid var(--kl-border); border-radius: 9px; background: var(--kl-surface-2); color: var(--kl-text); font: inherit; cursor: pointer; }
.kl-music-add label,
.kl-music-playlist-toolbar label,
.kl-music-session-options label { display: grid; gap: 5px; color: var(--kl-muted); font-size: var(--kl-type-xs); font-weight: 800; }
.kl-music-playlist-toolbar { position: relative; z-index: 3; display: grid; grid-template-columns: minmax(170px, 1fr) auto; align-items: end; gap: 9px; }
.kl-music-playlist-toolbar label { min-width: 0; flex: 1 1 auto; }
.kl-music-playlist-menu { position: relative; align-self: end; }
.kl-music-playlist-menu > summary { min-height: 38px; display: flex; align-items: center; list-style: none; cursor: pointer; }
.kl-music-playlist-menu > summary::-webkit-details-marker { display: none; }
.kl-music-playlist-actions { position: absolute; z-index: 18; right: 0; top: calc(100% + 5px); width: 150px; display: grid; gap: 3px; padding: 6px; border: 1px solid var(--kl-border-strong); border-radius: 12px; background: var(--kl-panel-bg); box-shadow: 0 14px 34px rgba(0, 0, 0, .35); }
.kl-music-playlist-actions .kl-text-button { width: 100%; min-height: 34px; justify-content: flex-start; padding: 5px 9px; font-size: var(--kl-type-xs); }
.kl-music-queue-tools { min-width: 0; display: flex; align-items: center; gap: 10px; }
.kl-music-queue-search-wrap { min-width: 0; flex: 1 1 auto; position: relative; }
.kl-music-queue-search-wrap > .kl-icon { position: absolute; left: 10px; top: 50%; width: 16px; height: 16px; color: var(--kl-meta); transform: translateY(-50%); pointer-events: none; }
.kl-music-queue-search { width: 100%; padding-left: 34px; }
.kl-music-queue-summary { flex: 0 0 auto; color: var(--kl-meta); font-size: var(--kl-type-xxs); font-variant-numeric: tabular-nums; }
.kl-music-add-divider { display: flex; align-items: center; gap: 8px; color: var(--kl-meta); font-size: var(--kl-type-xxs); text-transform: uppercase; }
.kl-music-add-divider::before,
.kl-music-add-divider::after { content: ""; height: 1px; flex: 1 1 auto; background: var(--kl-border); }
.kl-music-add-status { min-height: 18px; color: var(--kl-muted); font-size: var(--kl-type-xs); }
.kl-music-queue { min-height: 0; display: grid; align-content: start; gap: 6px; overflow-y: auto; }
.kl-music-track { display: grid; grid-template-columns: 22px 36px minmax(0, 1fr) 34px; gap: 7px; align-items: center; padding: 7px; border: 1px solid transparent; border-radius: 11px; }
.kl-music-track:hover { border-color: var(--kl-border); background: var(--kl-surface-2); }
.kl-music-track[data-active="true"] { border-color: color-mix(in srgb, var(--kl-accent), transparent 48%); background: color-mix(in srgb, var(--kl-accent), transparent 91%); }
.kl-music-track-number { color: var(--kl-meta); font-size: var(--kl-type-xs); text-align: center; }
.kl-music-track-play,
.kl-music-track-menu > summary { width: 34px; height: 34px; border-radius: 9px; }
.kl-music-track-copy { min-width: 0; display: grid; gap: 1px; }
.kl-music-track-copy strong,
.kl-music-track-copy span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.kl-music-track-copy span { color: var(--kl-muted); font-size: var(--kl-type-xxs); }
.kl-music-track-menu { position: relative; color: var(--kl-muted); }
.kl-music-track-menu > summary { display: grid; place-items: center; list-style: none; cursor: pointer; }
.kl-music-track-menu > summary::-webkit-details-marker { display: none; }
.kl-music-track-menu-popover { position: absolute; z-index: 12; right: 0; top: calc(100% + 4px); width: 190px; display: grid; gap: 2px; padding: 5px; border: 1px solid var(--kl-border-strong); border-radius: 11px; background: var(--kl-panel-bg); box-shadow: 0 12px 30px rgba(0, 0, 0, .28); }
.kl-music-track-menu-popover button,
.kl-music-track-menu-popover a { min-height: 31px; display: flex; align-items: center; padding: 5px 8px; border: 0; border-radius: 7px; background: transparent; color: var(--kl-text); font: inherit; font-size: var(--kl-type-xs); text-align: left; text-decoration: none; cursor: pointer; }
.kl-music-track-menu-popover button:hover,
.kl-music-track-menu-popover a:hover { background: var(--kl-surface-2); color: var(--kl-gold); }
.kl-music-track-menu-popover .kl-music-track-room { color: var(--kl-gold); }
.kl-music-track-menu-popover .kl-music-track-delete { color: var(--kl-danger); }
.kl-music-now-card { position: relative; justify-items: center; overflow: hidden; padding: 17px; background: radial-gradient(circle at 50% 36%, color-mix(in srgb, var(--kl-accent), transparent 76%), transparent 43%), linear-gradient(145deg, color-mix(in srgb, var(--kl-surface), #090708 16%), var(--kl-surface)); }
.kl-music-now-card::before { content: "\u7D46"; position: absolute; right: 7px; top: -17px; color: color-mix(in srgb, var(--kl-gold), transparent 93%); font: 700 86px/1 Georgia, serif; pointer-events: none; }
.kl-music-now-eyebrow { position: relative; z-index: 1; color: var(--kl-gold); font-size: var(--kl-type-xxs); font-weight: 900; letter-spacing: .17em; }
.kl-music-artwork { position: relative; width: 112px; height: 112px; display: grid; place-items: center; border: 1px solid color-mix(in srgb, var(--kl-gold), transparent 46%); border-radius: 50%; background: repeating-radial-gradient(circle, #171316 0 3px, #0e0c0d 4px 6px); box-shadow: 0 14px 28px rgba(0, 0, 0, .32), inset 0 0 0 8px rgba(0, 0, 0, .24); }
.kl-music-artwork[data-playing="true"] { animation: kl-music-turntable 8s linear infinite; }
.kl-music-artwork-ring { position: absolute; inset: 15px; border: 1px solid color-mix(in srgb, var(--kl-gold), transparent 65%); border-radius: 50%; }
.kl-music-artwork-center { width: 42px; height: 42px; display: grid; place-items: center; border: 2px solid color-mix(in srgb, var(--kl-gold), transparent 24%); border-radius: 50%; background: var(--kl-accent); color: var(--kl-accent-foreground); }
.kl-music-artwork-center .kl-icon { width: 21px; height: 21px; }
.kl-music-now-card-copy { position: relative; z-index: 1; min-width: 0; width: 100%; display: grid; gap: 3px; text-align: center; }
.kl-music-now-card-copy .kl-music-now-title { font-family: Georgia, "Times New Roman", serif; font-size: var(--kl-type-lg); }
.kl-music-session-options { width: 100%; display: grid; grid-template-columns: minmax(0, .7fr) minmax(0, 1.3fr); gap: 8px; }
.kl-music-rate,
.kl-music-sleep { width: 100%; }
.kl-music-sleep-status { min-height: 16px; color: var(--kl-meta); font-size: var(--kl-type-xxs); text-align: center; }
.kl-music-player { display: grid; grid-template-columns: minmax(180px, 1fr) auto; gap: 14px; align-items: center; padding: 10px 15px; border-top: 1px solid var(--kl-border); background: var(--kl-composer-bg); }
.kl-music-now-title,
.kl-music-now-source { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.kl-music-now-source { color: var(--kl-muted); font-size: var(--kl-type-xxs); }
.kl-music-seek { min-width: 0; display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 8px; align-items: center; }
.kl-music-progress { width: 100%; accent-color: var(--kl-accent); }
.kl-music-time { color: var(--kl-meta); font-size: var(--kl-type-xxs); font-variant-numeric: tabular-nums; }
.kl-music-controls { display: flex; align-items: center; justify-content: flex-end; gap: 5px; flex-wrap: wrap; }
.kl-music-play { border-color: color-mix(in srgb, var(--kl-accent), var(--kl-gold) 20%); background: var(--kl-accent); color: var(--kl-accent-foreground); }
.kl-music-mode { min-height: 34px; padding: 4px 8px; color: var(--kl-muted); font-size: var(--kl-type-xxs); }
.kl-music-mode[data-active="true"] { border-color: var(--kl-border-strong); color: var(--kl-gold); }
.kl-music-volume { display: grid; grid-template-columns: auto 74px; gap: 5px; align-items: center; color: var(--kl-muted); font-size: var(--kl-type-xxs); }
.kl-music-volume .kl-volume-input { width: 74px; }
@keyframes kl-spin { to { transform: rotate(360deg); } }
@keyframes kl-music-turntable { to { transform: rotate(360deg); } }
@keyframes kl-image-loading { to { background-position: -240% 0; } }

.kl-alias-dialog { width: min(500px, calc(100vw - 32px)); }
.kl-personal-mail-compose { display:grid; gap:14px; min-width:0; }
.kl-personal-mail-compose p { margin:0; }
.kl-personal-mail-body-input { box-sizing:border-box; width:100%; min-height:7em; max-height:30vh; resize:vertical; border:1px solid var(--kl-border); border-radius:8px; padding:10px 12px; background:var(--kl-input-bg); color:var(--kl-text); font:inherit; }
.kl-alias-body { display: grid; gap: 15px; }
.kl-local-only-note { display: flex; align-items: flex-start; gap: 9px; margin: 0; color: var(--kl-muted); font-size: var(--kl-type-xs); }
.kl-local-only-note .kl-icon { width: 17px; height: 17px; margin-top: 1px; color: var(--kl-gold); }
.kl-dialog-actions-spacer { flex: 1 1 auto; }
.kl-remove-chat-dialog { width: min(480px, calc(100vw - 32px)); }
.kl-remove-chat-body { display: grid; justify-items: center; gap: 10px; padding-block: 24px; text-align: center; }
.kl-remove-chat-body p { margin: 0; }
.kl-remove-chat-icon { width: 48px; height: 48px; display: grid; place-items: center; border-radius: 15px; background: color-mix(in srgb, var(--kl-danger), transparent 88%); color: var(--kl-danger); }
.kl-remove-chat-icon .kl-icon { width: 23px; height: 23px; }
.kl-remove-chat-safe { max-width: 360px; color: var(--kl-muted); font-size: var(--kl-type-xs); }
.kl-text-button--danger { border-color: color-mix(in srgb, var(--kl-danger), transparent 50%); background: color-mix(in srgb, var(--kl-danger), transparent 90%); }

/* Group chats are deliberately separated from direct Beeps in both navigation and content. */
.kl-group-sidebar {
  min-width: 0;
  min-height: 118px;
  max-height: min(38%, 300px);
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  padding: 9px 8px 10px;
  border-block: 1px solid color-mix(in srgb, var(--kl-gold), var(--kl-border) 68%);
  background:
    linear-gradient(105deg, color-mix(in srgb, var(--kl-accent), transparent 91%), transparent 46%),
    color-mix(in srgb, var(--kl-sidebar-bg), var(--kl-surface-2) 26%);
  box-shadow: inset 3px 0 color-mix(in srgb, var(--kl-accent), var(--kl-gold) 35%);
}
.kl-group-sidebar[data-has-unread="true"] {
  background:
    linear-gradient(105deg, color-mix(in srgb, var(--kl-accent), transparent 84%), transparent 58%),
    color-mix(in srgb, var(--kl-sidebar-bg), var(--kl-surface-2) 30%);
}
.kl-group-sidebar-header {
  min-width: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 0 3px 8px 8px;
}
.kl-group-sidebar-summary { min-width: 0; display: flex; align-items: center; gap: 6px; }
.kl-group-sidebar-title {
  margin: 0;
  color: var(--kl-gold);
  font-size: var(--kl-type-sm);
  font-weight: 850;
  letter-spacing: .11em;
  text-transform: uppercase;
}
.kl-group-sidebar-title::before {
  content: "";
  width: 7px;
  height: 7px;
  display: inline-block;
  margin-right: 7px;
  border-radius: 2px;
  background: linear-gradient(135deg, var(--kl-accent), var(--kl-gold));
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--kl-accent), transparent 84%);
  transform: rotate(45deg);
}
.kl-group-sidebar-count {
  min-width: 20px;
  height: 20px;
  display: grid;
  place-items: center;
  padding-inline: 5px;
  border: 1px solid var(--kl-border);
  border-radius: 999px;
  background: var(--kl-surface-2);
  color: var(--kl-muted);
  font-size: 10px;
  font-weight: 850;
  font-variant-numeric: tabular-nums;
}
.kl-group-sidebar-unread {
  min-width: 20px;
  height: 20px;
  display: grid;
  place-items: center;
  padding-inline: 5px;
  border-radius: 999px;
  background: var(--kl-accent);
  color: var(--kl-accent-foreground);
  font-size: 10px;
  font-weight: 900;
  font-variant-numeric: tabular-nums;
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--kl-accent), transparent 78%);
}
.kl-group-new,
.kl-group-pin,
.kl-group-remove,
.kl-group-pane-close,
.kl-group-send,
.kl-group-dialog button {
  min-height: 36px;
  padding: 6px 11px;
  border: 1px solid var(--kl-border);
  border-radius: 10px;
  background: var(--kl-surface-2);
  color: var(--kl-text);
  font: inherit;
  font-size: var(--kl-type-xs);
  font-weight: 760;
  cursor: pointer;
}
.kl-group-new {
  min-height: 32px;
  padding: 4px 10px;
  border-color: color-mix(in srgb, var(--kl-gold), transparent 58%);
  background: color-mix(in srgb, var(--kl-gold), transparent 91%);
  color: var(--kl-gold);
}
.kl-group-new:hover,
.kl-group-pin:hover,
.kl-group-pane-close:hover,
.kl-group-dialog button:hover { border-color: var(--kl-border-strong); background: var(--kl-surface-hover); }
.kl-group-remove { color: var(--kl-danger); }
.kl-group-remove:hover { border-color: color-mix(in srgb, var(--kl-danger), transparent 45%); background: color-mix(in srgb, var(--kl-danger), transparent 90%); }
.kl-group-list { min-height: 0; display: grid; align-content: start; gap: 5px; overflow-y: auto; scrollbar-width: thin; }
.kl-group-list-empty { grid-row: 2; align-self: center; margin: 4px 8px 8px; color: var(--kl-muted); font-size: var(--kl-type-xs); text-align: center; }
.kl-group-list-entry { min-width: 0; }
.kl-group-list-item {
  width: 100%;
  min-width: 0;
  display: grid;
  grid-template-columns: 62px minmax(0, 1fr);
  gap: 9px;
  align-items: center;
  padding: 8px 9px 8px 7px;
  border: 1px solid transparent;
  border-radius: 12px;
  background: transparent;
  color: var(--kl-text);
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.kl-group-list-item:hover { border-color: var(--kl-border); background: var(--kl-surface-hover); }
.kl-group-list-item[data-has-unread="true"] {
  border-color: color-mix(in srgb, var(--kl-accent), transparent 70%);
  background: color-mix(in srgb, var(--kl-accent), transparent 94%);
}
.kl-group-list-item[data-active="true"] { border-color: color-mix(in srgb, var(--kl-gold), transparent 52%); background: color-mix(in srgb, var(--kl-gold), transparent 90%); }
.kl-group-list-copy { min-width: 0; display: grid; gap: 3px; }
.kl-group-list-topline { min-width: 0; display: flex; align-items: center; gap: 6px; }
.kl-group-list-name { min-width: 0; flex: 1 1 auto; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: var(--kl-type-body); font-weight: 780; }
.kl-group-list-badges { flex: 0 0 auto; display: inline-flex; align-items: center; gap: 4px; }
.kl-group-list-pinned { color: var(--kl-gold); font-size: 9px; font-weight: 850; text-transform: uppercase; }
.kl-group-list-unread { min-width: 18px; height: 18px; display: grid; place-items: center; padding-inline: 4px; border-radius: 999px; background: var(--kl-accent); color: var(--kl-accent-foreground); font-size: 10px; font-weight: 850; }
.kl-group-list-preview { overflow: hidden; color: var(--kl-muted); font-size: var(--kl-type-xs); text-overflow: ellipsis; white-space: nowrap; }
.kl-group-list-preview[data-draft="true"] { color: color-mix(in srgb, var(--kl-accent), var(--kl-gold) 26%); font-style: italic; }
.kl-group-avatar-stack {
  position: relative;
  width: 62px;
  min-width: 0;
  height: 36px;
  display: flex;
  align-items: center;
  padding-left: 1px;
  isolation: isolate;
}
.kl-group-avatar-stack-item {
  position: relative;
  width: 28px;
  height: 28px;
  flex: 0 0 28px;
  display: grid;
  place-items: center;
  margin-left: -11px;
  border: 2px solid var(--kl-sidebar-bg);
  border-radius: 10px;
  overflow: visible;
  background: var(--kl-avatar-bg);
  color: var(--kl-text);
  font-size: 10px;
  font-weight: 850;
  text-transform: uppercase;
  box-shadow: 0 3px 9px rgba(0, 0, 0, 0.24);
}
.kl-group-avatar-stack-item:first-child { z-index: 3; margin-left: 0; }
.kl-group-avatar-stack-item:nth-child(2) { z-index: 2; }
.kl-group-avatar-stack-item:nth-child(3) { z-index: 1; }
.kl-group-avatar-stack-item img { width: 100%; height: 100%; display: block; object-fit: cover; }
.kl-group-avatar-stack-item > .kl-presence-dot {
  position: absolute;
  z-index: 10;
  right: -1px;
  bottom: -1px;
  width: 9px;
  height: 9px;
  border-width: 2px;
}
.kl-group-avatar-stack-item .kl-group-member-avatar,
.kl-group-avatar-stack-item.kl-group-member-avatar {
  width: 100%;
  height: 100%;
  border: 0;
  border-radius: inherit;
  font-size: 10px;
  box-shadow: none;
}
.kl-group-avatar-stack-more {
  position: absolute;
  z-index: 4;
  right: -3px;
  bottom: -2px;
  min-width: 22px;
  height: 22px;
  display: grid;
  place-items: center;
  margin-left: 0;
  padding-inline: 4px;
  border: 2px solid var(--kl-sidebar-bg);
  border-radius: 999px;
  background: var(--kl-surface-hover);
  color: var(--kl-gold);
  font-size: 9px;
  font-weight: 900;
}

.kl-group-pane {
  min-width: 0;
  min-height: 0;
  display: grid;
  grid-template-rows: auto minmax(0, 1fr) auto auto;
  background: transparent;
}
.kl-group-pane-header {
  min-width: 0;
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 9px;
  padding: 8px 12px;
  border-bottom: 1px solid color-mix(in srgb, var(--kl-gold), var(--kl-border) 72%);
  background:
    linear-gradient(105deg, color-mix(in srgb, var(--kl-accent), transparent 90%), transparent 48%),
    color-mix(in srgb, var(--kl-surface), transparent 7%);
}
.kl-group-header-avatar {
  --kl-group-outline: var(--kl-gold);
  position: relative;
  width: 42px;
  height: 42px;
  display: grid;
  place-items: center;
  border: 2px solid var(--kl-group-outline);
  border-radius: 14px;
  overflow: hidden;
  background: var(--kl-avatar-bg);
  color: var(--kl-text);
  font-size: 12px;
  font-weight: 850;
  text-transform: uppercase;
  isolation: isolate;
}
.kl-group-header-avatar > img,
.kl-group-header-avatar .kl-group-avatar-image { width: 100%; height: 100%; display: block; object-fit: cover; }
.kl-group-header-avatar .kl-group-member-avatar { width: 100%; height: 100%; border: 0; border-radius: inherit; }
.kl-group-pane-heading { min-width: 0; flex: 1 1 auto; display: grid; gap: 1px; }
.kl-group-pane-header .kl-group-pane-heading {
  grid-template-areas:
    "title participants"
    "summary participants";
  grid-template-columns: minmax(0, 1fr) auto;
  column-gap: 8px;
  align-items: center;
}
.kl-group-pane-header .kl-group-pane-eyebrow { display: none; }
.kl-group-pane-header .kl-group-pane-title-row { grid-area: title; }
.kl-group-pane-header .kl-group-member-summary { grid-area: summary; }
.kl-group-pane-header .kl-group-participant-strip {
  grid-area: participants;
  flex-wrap: nowrap;
  overflow: visible;
  padding: 3px;
}
.kl-group-pane-header .kl-group-participant-item:nth-child(n + 4) { display: none; }
.kl-group-pane-eyebrow {
  color: var(--kl-gold);
  font-size: 8px;
  font-weight: 900;
  letter-spacing: .15em;
  text-transform: uppercase;
}
.kl-group-pane-title { margin: 0; overflow: hidden; font-family: Georgia, "Times New Roman", serif; font-size: var(--kl-type-md); font-weight: 850; text-overflow: ellipsis; white-space: nowrap; }
.kl-group-member-summary { margin: 0; overflow: hidden; color: var(--kl-muted); font-size: var(--kl-type-xs); text-overflow: ellipsis; white-space: nowrap; }
.kl-group-participant-strip {
  min-width: 0;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  overflow: visible;
  padding: 2px;
}
.kl-group-participant-item { position: relative; flex: 0 0 auto; }
.kl-group-member-target {
  position: relative;
  min-width: 0;
  display: inline-grid;
  place-items: center;
  padding: 0;
  border: 0;
  border-radius: 12px;
  background: transparent;
  color: inherit;
  font: inherit;
  cursor: default;
}
button.kl-group-member-target { cursor: pointer; }
button.kl-group-member-target:hover .kl-group-member-avatar {
  border-color: color-mix(in srgb, var(--kl-accent), var(--kl-gold) 34%);
  filter: brightness(1.07);
  transform: translateY(-1px);
}
button.kl-group-member-target:focus-visible {
  outline: 2px solid var(--kl-gold);
  outline-offset: 2px;
}
.kl-group-member-avatar {
  width: 36px;
  height: 36px;
  border-radius: 12px;
  font-size: 11px;
  transition: border-color 140ms ease, filter 140ms ease, transform 140ms ease;
}
.kl-group-member-presence {
  position: absolute;
  z-index: 10;
  right: -2px;
  bottom: -2px;
  width: 12px;
  height: 12px;
  border-width: 3px;
}
.kl-group-participant .kl-group-member-avatar { width: 34px; height: 34px; border-radius: 11px; }
.kl-group-pane-actions { min-width: 0; display: flex; align-items: center; justify-content: flex-end; gap: 5px; }
.kl-group-pane-menu,
.kl-group-menu-trigger,
.kl-group-pane-menu-trigger {
  width: 34px;
  height: 34px;
  min-height: 34px;
  display: grid;
  place-items: center;
  padding: 0;
  border: 1px solid var(--kl-border);
  border-radius: 10px;
  background: color-mix(in srgb, var(--kl-surface-2), transparent 14%);
  color: var(--kl-muted);
  cursor: pointer;
}
.kl-group-pane-menu:hover,
.kl-group-menu-trigger:hover,
.kl-group-pane-menu-trigger:hover { border-color: var(--kl-border-strong); background: var(--kl-surface-hover); color: var(--kl-text); }
.kl-group-pane-menu .kl-icon,
.kl-group-menu-trigger .kl-icon,
.kl-group-pane-menu-trigger .kl-icon { width: 17px; height: 17px; }
.kl-group-pane-title-row { min-width: 0; display: flex; align-items: center; gap: 7px; }
.kl-group-pane-title-row .kl-group-pane-title { min-width: 0; }
.kl-group-creator-badge {
  flex: 0 0 auto;
  padding: 2px 6px;
  border: 1px solid color-mix(in srgb, var(--kl-gold), transparent 52%);
  border-radius: 999px;
  background: color-mix(in srgb, var(--kl-gold), transparent 88%);
  color: var(--kl-gold);
  font-size: 8px;
  font-weight: 900;
  letter-spacing: .07em;
  text-transform: uppercase;
}
.kl-group-transcript { min-height: 0; display: grid; grid-template-rows: auto minmax(0, 1fr); overflow: hidden; }
.kl-group-load-older {
  width: fit-content;
  min-height: 34px;
  justify-self: center;
  margin: 9px 10px 0;
  padding: 5px 11px;
  border: 1px solid var(--kl-border);
  border-radius: 999px;
  background: var(--kl-surface-2);
  color: var(--kl-muted);
  font: inherit;
  font-size: var(--kl-type-xs);
  font-weight: 760;
  cursor: pointer;
}
.kl-group-load-older:hover { border-color: var(--kl-border-strong); background: var(--kl-surface-hover); color: var(--kl-text); }
.kl-group-message-log { min-height: 0; display: grid; align-content: start; gap: 10px; overflow-y: auto; padding: 14px 18px 18px; overscroll-behavior: contain; scrollbar-width: thin; }
.kl-group-message-empty { place-self: center; color: var(--kl-muted); text-align: center; }
.kl-group-message {
  width: fit-content;
  max-width: min(72%, 540px);
  display: grid;
  grid-template-columns: 30px minmax(0, 1fr);
  grid-template-areas:
    "profile meta"
    "profile content";
  column-gap: 7px;
  row-gap: 2px;
  justify-self: start;
  padding: 8px 11px 7px 8px;
  border: 1px solid var(--kl-border);
  border-radius: 7px 16px 16px;
  background: var(--kl-message-in);
  box-shadow: 0 4px 13px rgba(0, 0, 0, 0.09);
}
.kl-group-message[data-direction="outgoing"] { justify-self: end; border-color: color-mix(in srgb, var(--kl-accent), transparent 56%); border-radius: 15px 6px 15px 15px; background: var(--kl-message-out); }
.kl-group-message-profile { grid-area: profile; align-self: start; }
.kl-group-message-profile .kl-group-member-avatar { width: 30px; height: 30px; border-radius: 10px; font-size: 10px; }
.kl-group-message-profile--large { width: 30px; height: 30px; }
.kl-group-message-avatar,
.kl-group-message-profile--large .kl-group-member-avatar { width: 30px; height: 30px; border-radius: 10px; font-size: 10px; }
.kl-group-message-meta { grid-area: meta; min-width: 0; display: flex; align-items: baseline; gap: 8px; }
.kl-group-message-author { min-width: 0; flex: 1 1 auto; overflow: hidden; color: var(--kl-gold); font-size: var(--kl-type-xs); text-overflow: ellipsis; white-space: nowrap; }
.kl-group-message-relay-warning { min-width: 0; color: var(--kl-warning, #f0b35a); font-size: 10px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.kl-group-message-time { flex: 0 0 auto; color: var(--kl-meta); font-size: 10px; }
.kl-group-message-content { grid-area: content; min-width: 0; margin: 0; overflow-wrap: anywhere; white-space: pre-wrap; }
.kl-group-composer-area { position: relative; }
.kl-group-composer-label {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
  border: 0;
}
.kl-group-title-input,
.kl-group-contact-search {
  width: 100%;
  border: 1px solid var(--kl-border);
  border-radius: 11px;
  outline: none;
  background: var(--kl-input-bg);
  color: var(--kl-text);
  font: inherit;
}
.kl-group-title-input:focus,
.kl-group-contact-search:focus { border-color: var(--kl-border-strong); box-shadow: 0 0 0 3px color-mix(in srgb, var(--kl-accent), transparent 78%); }
.kl-group-composer-row { min-width: 0; grid-template-columns: auto minmax(0, 1fr) auto; }
.kl-group-composer-footer { justify-content: flex-end; }
.kl-group-composer-counter { color: var(--kl-muted); font-size: var(--kl-type-xs); font-variant-numeric: tabular-nums; }
.kl-group-composer-counter[data-near-limit="true"] { color: var(--kl-gold); }
.kl-group-feedback { min-height: 0; margin: 0; padding: 5px 14px 7px; color: var(--kl-muted); font-size: var(--kl-type-xs); background: var(--kl-composer-bg); }
.kl-group-feedback:empty { display: none; }
.kl-group-feedback[data-tone="warning"] { color: var(--kl-gold); }
.kl-group-feedback[data-tone="error"] { color: var(--kl-danger); }
.kl-group-feedback[data-tone="success"] { color: var(--kl-success); }

.kl-group-menu-layer {
  position: fixed;
  z-index: 2147483099;
  inset: 0;
  width: 100vw;
  max-width: none;
  height: 100vh;
  max-height: none;
  margin: 0;
  padding: 0;
  border: 0;
  overflow: visible;
  background: transparent;
  color: var(--kl-text);
}
.kl-group-menu-layer::backdrop { background: transparent; }
.kl-group-menu {
  position: fixed;
  z-index: 2147483100;
  width: min(310px, calc(100vw - 16px));
  max-height: min(590px, calc(100vh - 16px));
  overflow: auto;
  padding: 7px;
  border: 1px solid var(--kl-border-strong);
  border-radius: 17px;
  background: var(--kl-panel-art), var(--kl-panel-bg);
  color: var(--kl-text);
  box-shadow: 0 20px 58px rgba(0, 0, 0, .58);
  scrollbar-width: thin;
}
.kl-group-menu-header {
  min-width: 0;
  display: flex;
  gap: 10px;
  align-items: center;
  padding: 8px 8px 10px;
  border-bottom: 1px solid var(--kl-border);
}
.kl-group-menu-header .kl-group-header-avatar { width: 44px; height: 44px; border-radius: 14px; }
.kl-group-menu-copy { min-width: 0; flex: 1 1 auto; display: grid; gap: 2px; }
.kl-group-menu-title { overflow: hidden; font-weight: 820; text-overflow: ellipsis; white-space: nowrap; }
.kl-group-menu-meta { overflow: hidden; color: var(--kl-muted); font-size: var(--kl-type-xs); text-overflow: ellipsis; white-space: nowrap; }
.kl-group-menu-section { display: grid; gap: 2px; padding: 6px 0; }
.kl-group-menu-section + .kl-group-menu-section { border-top: 1px solid var(--kl-border); }
.kl-group-menu-action {
  width: 100%;
  min-height: 39px;
  display: flex;
  gap: 8px;
  align-items: center;
  padding: 7px 8px;
  border: 0;
  border-radius: 10px;
  background: transparent;
  color: var(--kl-text);
  font: inherit;
  font-size: var(--kl-type-sm);
  font-weight: 740;
  text-align: left;
  cursor: pointer;
}
.kl-group-menu-action:hover { background: var(--kl-surface-2); }
.kl-group-menu-action:disabled { opacity: .44; cursor: not-allowed; }
.kl-group-menu-action .kl-icon { width: 17px; height: 17px; color: var(--kl-gold); }
.kl-group-menu-action-label { min-width: 0; flex: 1 1 auto; }
.kl-group-menu-action--danger,
.kl-group-menu-action--danger .kl-icon { color: var(--kl-danger); }

.kl-group-dialog {
  width: min(560px, calc(100vw - 24px));
  max-height: min(760px, calc(100vh - 24px));
  padding: 0;
  overflow: hidden;
  border: 1px solid var(--kl-border-strong);
  border-radius: 20px;
  background: var(--kl-panel-bg);
  color: var(--kl-text);
  box-shadow: 0 24px 70px rgba(0, 0, 0, .55);
}
.kl-group-dialog::backdrop { background: rgba(0, 0, 0, .66); backdrop-filter: blur(3px); }
.kl-group-dialog-title { margin: 0; padding: 17px 18px 10px; font-family: Georgia, "Times New Roman", serif; font-size: var(--kl-type-lg); }
.kl-group-dialog-body { min-height: 180px; max-height: min(520px, calc(100vh - 220px)); display: grid; align-content: start; gap: 10px; overflow-y: auto; padding: 8px 18px 16px; }
.kl-group-dialog-label { display: grid; gap: 5px; color: var(--kl-muted); font-size: var(--kl-type-xs); font-weight: 720; }
.kl-group-title-input,
.kl-group-contact-search { height: 42px; padding: 0 11px; }
.kl-group-dialog-help,
.kl-group-selection-status,
.kl-group-dialog-feedback,
.kl-group-confirm-count,
.kl-group-confirm-notice { margin: 0; color: var(--kl-muted); font-size: var(--kl-type-xs); }
.kl-group-contact-list { display: grid; gap: 10px; }
.kl-group-contact-empty { margin: 16px 0; color: var(--kl-muted); text-align: center; }
.kl-group-contact-item {
  min-width: 0;
  display: grid;
  grid-template-columns: 48px minmax(0, 1fr) 42px;
  gap: 9px;
  align-items: center;
  padding: 7px 9px;
  border: 1px solid var(--kl-border);
  border-radius: 13px;
  background: var(--kl-surface-2);
  transition: border-color 140ms ease, background-color 140ms ease, box-shadow 140ms ease;
}
.kl-group-contact-item:hover { border-color: var(--kl-border-strong); background: var(--kl-surface-hover); }
.kl-group-contact-item:focus-within {
  border-color: color-mix(in srgb, var(--kl-accent), var(--kl-gold) 28%);
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--kl-accent), transparent 78%);
}
.kl-group-contact-item[data-selected="true"] {
  border-color: color-mix(in srgb, var(--kl-gold), transparent 36%);
  background: color-mix(in srgb, var(--kl-gold), transparent 90%);
}
.kl-group-dialog .kl-group-contact-profile {
  width: 48px;
  height: 48px;
  min-height: 48px;
  display: grid;
  place-items: center;
  padding: 0;
  border: 0;
  background: transparent;
  overflow: visible;
}
.kl-group-contact-profile .kl-group-member-avatar { width: 42px; height: 42px; border-radius: 13px; }
.kl-group-dialog .kl-group-contact {
  width: 100%;
  min-width: 0;
  min-height: 48px;
  display: grid;
  align-content: center;
  gap: 2px;
  padding: 5px 2px;
  border: 0;
  border-radius: 0;
  background: transparent;
  text-align: left;
}
.kl-group-dialog .kl-group-contact-profile:hover,
.kl-group-dialog .kl-group-contact:hover { border-color: transparent; background: transparent; }
.kl-group-dialog .kl-group-contact-profile:focus-visible,
.kl-group-dialog .kl-group-contact:focus-visible { outline: none; }
.kl-group-contact[aria-pressed="true"] { color: var(--kl-text); }
.kl-group-contact-name { font-weight: 780; }
.kl-group-contact-detail { color: var(--kl-muted); font-size: var(--kl-type-xs); }
.kl-group-dialog .kl-group-contact-toggle {
  width: 40px; height: 40px; min-height: 40px; display: grid; place-items: center; padding: 0;
  border: 1px solid var(--kl-border-strong); border-radius: 11px; background: var(--kl-input-bg); color: var(--kl-muted);
}
.kl-group-dialog .kl-group-contact-toggle .kl-icon { width: 18px; height: 18px; }
.kl-group-dialog .kl-group-contact-toggle:not(:disabled):hover { border-color: var(--kl-gold); color: var(--kl-text); background: var(--kl-surface-hover); }
.kl-group-dialog .kl-group-contact-toggle[aria-pressed="true"] { border-color: var(--kl-gold); color: var(--kl-gold); background: color-mix(in srgb, var(--kl-gold), transparent 88%); }
.kl-group-confirm-summary { margin: 4px 0 0; font-size: var(--kl-type-md); font-weight: 820; overflow-wrap: anywhere; }
.kl-group-confirm-members { display: grid; gap: 7px; margin: 2px 0; padding: 0; list-style: none; }
.kl-group-confirm-member {
  min-width: 0;
  display: grid;
  grid-template-columns: 40px minmax(0, 1fr);
  gap: 9px;
  align-items: center;
  padding: 6px 8px;
  border: 1px solid var(--kl-border);
  border-radius: 12px;
  background: var(--kl-surface-2);
  overflow-wrap: anywhere;
}
.kl-group-confirm-profile {
  position: relative;
  width: 40px;
  min-width: 40px;
  height: 40px;
  min-height: 40px !important;
  align-self: center;
  overflow: visible;
}
.kl-group-confirm-profile .kl-group-member-avatar {
  position: absolute;
  inset: 2px;
  width: 36px;
  height: 36px;
  margin: 0;
  border-radius: 12px;
  transform: none;
}
button.kl-group-confirm-profile:hover .kl-group-member-avatar { transform: none; }
.kl-group-confirm-member-copy { min-width: 0; }
.kl-group-confirm-notice { padding: 10px; border: 1px solid var(--kl-border); border-radius: 11px; background: var(--kl-surface-2); }
.kl-group-dialog-feedback { min-height: 22px; padding: 0 18px 5px; }
.kl-group-dialog-feedback[data-tone="error"] { color: var(--kl-danger); }
.kl-group-dialog-actions { display: flex; justify-content: flex-end; gap: 8px; padding: 10px 18px 16px; border-top: 1px solid var(--kl-border); }
.kl-group-dialog-confirm,
.kl-group-dialog-review { border-color: color-mix(in srgb, var(--kl-accent), var(--kl-gold) 20%) !important; background: var(--kl-accent) !important; color: var(--kl-accent-foreground) !important; }
.kl-group-sidebar button:disabled,
.kl-group-pane button:disabled,
.kl-group-dialog button:disabled { opacity: .48; cursor: not-allowed; }
.kl-group-sidebar button:focus-visible,
.kl-group-pane button:focus-visible,
.kl-group-dialog button:focus-visible { outline: 2px solid var(--kl-gold); outline-offset: 2px; }

.kl-group-details-dialog {
  width: min(590px, calc(100vw - 24px));
  max-height: min(760px, calc(100vh - 24px));
  padding: 0;
  overflow: hidden;
  border: 1px solid var(--kl-border-strong);
  border-radius: 20px;
  background: var(--kl-panel-bg);
  color: var(--kl-text);
  box-shadow: 0 24px 70px rgba(0, 0, 0, .55);
}
.kl-group-details-dialog::backdrop { background: rgba(0, 0, 0, .66); backdrop-filter: blur(3px); }
.kl-group-details-title { margin: 0; padding: 16px 18px 10px; overflow-wrap: anywhere; font-family: Georgia, "Times New Roman", serif; font-size: var(--kl-type-lg); line-height: 1.16; }
.kl-group-details-body {
  min-height: 180px;
  max-height: min(570px, calc(100vh - 180px));
  display: grid;
  align-content: start;
  gap: 14px;
  overflow-y: auto;
  padding: 8px 18px 18px;
  overscroll-behavior: contain;
  scrollbar-width: thin;
}
.kl-group-details-summary {
  min-width: 0;
  display: grid;
  grid-template-columns: 64px minmax(0, 1fr);
  gap: 12px;
  align-items: center;
  padding: 11px;
  border: 1px solid var(--kl-border);
  border-radius: 15px;
  background: var(--kl-surface-2);
}
.kl-group-details-avatar {
  --kl-group-outline: var(--kl-gold);
  position: relative;
  width: 64px;
  height: 64px;
  display: grid;
  place-items: center;
  border: 2px solid var(--kl-group-outline);
  border-radius: 20px;
  overflow: hidden;
  background: var(--kl-avatar-bg);
  color: var(--kl-text);
  font-size: 16px;
  font-weight: 850;
  text-transform: uppercase;
  isolation: isolate;
}
.kl-group-details-avatar > img,
.kl-group-details-avatar .kl-group-avatar-image { width: 100%; height: 100%; display: block; object-fit: cover; }
.kl-group-details-avatar .kl-group-member-avatar { width: 100%; height: 100%; border: 0; border-radius: inherit; }
.kl-group-details-copy { min-width: 0; display: grid; gap: 4px; }
.kl-group-details-copy > strong { overflow-wrap: anywhere; font-size: var(--kl-type-md); }
.kl-group-details-copy > span { color: var(--kl-muted); font-size: var(--kl-type-xs); }
.kl-group-details-actions { display: flex; justify-content: flex-end; gap: 8px; padding: 10px 18px 16px; border-top: 1px solid var(--kl-border); }
.kl-group-details-actions button,
.kl-group-manage-save,
.kl-group-manage-reset-outline,
.kl-group-manage-kick,
.kl-group-manage-add-button {
  min-height: 36px;
  padding: 6px 11px;
  border: 1px solid var(--kl-border);
  border-radius: 10px;
  background: var(--kl-surface-2);
  color: var(--kl-text);
  font: inherit;
  font-size: var(--kl-type-xs);
  font-weight: 760;
  cursor: pointer;
}
.kl-group-details-actions button:hover,
.kl-group-manage-save:hover,
.kl-group-manage-reset-outline:hover,
.kl-group-manage-add-button:hover { border-color: var(--kl-border-strong); background: var(--kl-surface-hover); }
.kl-group-manage-save { display: inline-flex; align-items: center; justify-content: center; }
.kl-group-manage-notice {
  margin: 0;
  padding: 9px 10px;
  border: 1px solid color-mix(in srgb, var(--kl-gold), transparent 66%);
  border-radius: 11px;
  background: color-mix(in srgb, var(--kl-gold), transparent 93%);
  color: var(--kl-muted);
  font-size: var(--kl-type-xs);
}
.kl-group-manage-fields { min-width: 0; display: grid; gap: 11px; }
.kl-group-manage-field {
  min-width: 0;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
  padding: 10px;
  border: 1px solid var(--kl-border);
  border-radius: 13px;
  background: color-mix(in srgb, var(--kl-surface-2), transparent 28%);
  color: var(--kl-muted);
  font-size: var(--kl-type-xs);
  font-weight: 740;
}
.kl-group-manage-field > .kl-group-dialog-label,
.kl-group-manage-field > input,
.kl-group-manage-field > .kl-group-manage-upload-help,
.kl-group-manage-field > .kl-group-manage-outline-row { grid-column: 1 / -1; }
.kl-group-manage-upload-help { margin: 2px 0; line-height: 1.4; }
.kl-group-manage-field > .kl-group-menu-action,
.kl-group-manage-field > .kl-group-manage-save {
  width: 100%;
  min-height: 34px;
  justify-content: center;
  padding: 5px 8px;
  border: 1px solid var(--kl-border);
  background: var(--kl-surface-2);
}
.kl-group-manage-field > .kl-group-menu-action:hover,
.kl-group-manage-field > .kl-group-manage-save:hover { border-color: var(--kl-border-strong); background: var(--kl-surface-hover); }
.kl-group-manage-field > .kl-group-menu-action:only-of-type,
.kl-group-manage-field > .kl-group-manage-save:only-of-type { grid-column: 3; }
.kl-group-manage-title,
.kl-group-manage-avatar-url,
.kl-group-manage-add-select {
  width: 100%;
  min-width: 0;
  height: 40px;
  padding: 0 10px;
  border: 1px solid var(--kl-border);
  border-radius: 10px;
  outline: none;
  background: var(--kl-input-bg);
  color: var(--kl-text);
  font: inherit;
}
.kl-group-manage-title:focus,
.kl-group-manage-avatar-url:focus,
.kl-group-manage-add-select:focus { border-color: var(--kl-border-strong); box-shadow: 0 0 0 3px color-mix(in srgb, var(--kl-accent), transparent 78%); }
.kl-group-manage-outline-row { min-width: 0; display: grid; grid-template-columns: 44px minmax(0, 1fr) auto; gap: 8px; align-items: center; }
.kl-group-manage-outline { width: 44px; height: 40px; padding: 3px; border: 1px solid var(--kl-border); border-radius: 10px; background: var(--kl-input-bg); cursor: pointer; }
.kl-group-manage-members { display: grid; gap: 7px; margin: 0; padding: 0; list-style: none; }
.kl-group-manage-members > .kl-group-menu-title { margin: 0 0 2px; font-size: var(--kl-type-sm); }
.kl-group-manage-member {
  min-width: 0;
  display: grid;
  grid-template-columns: 42px minmax(0, 1fr) auto;
  gap: 9px;
  align-items: center;
  padding: 7px 8px;
  border: 1px solid var(--kl-border);
  border-radius: 12px;
  background: var(--kl-surface-2);
}
.kl-group-manage-member .kl-group-member-avatar { width: 38px; height: 38px; border-radius: 12px; }
.kl-group-manage-member-copy { min-width: 0; display: grid; gap: 2px; }
.kl-group-manage-member-copy > strong { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.kl-group-manage-member-copy > span { color: var(--kl-muted); font-size: var(--kl-type-xs); }
.kl-group-manage-member-role {
  width: fit-content;
  padding: 1px 5px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--kl-gold), transparent 86%);
  color: var(--kl-gold);
  font-size: 8px;
  font-weight: 900;
  letter-spacing: .06em;
  text-transform: uppercase;
}
.kl-group-manage-kick { color: var(--kl-danger); }
.kl-group-manage-kick:hover { border-color: color-mix(in srgb, var(--kl-danger), transparent 46%); background: color-mix(in srgb, var(--kl-danger), transparent 90%); }
.kl-group-manage-add { min-width: 0; display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 8px; align-items: end; }
.kl-group-manage-add-button { min-width: 74px; }
.kl-group-details-dialog button:disabled { opacity: .46; cursor: not-allowed; }
.kl-group-details-dialog button:focus-visible { outline: 2px solid var(--kl-gold); outline-offset: 2px; }
.kl-group-manage-notice[data-tone="error"] { border-color: color-mix(in srgb, var(--kl-danger), transparent 60%); background: color-mix(in srgb, var(--kl-danger), transparent 92%); color: var(--kl-danger); }
.kl-group-manage-notice[data-tone="success"] { border-color: color-mix(in srgb, var(--kl-success), transparent 62%); background: color-mix(in srgb, var(--kl-success), transparent 93%); color: var(--kl-success); }

@media (max-width: 900px) {
  .kl-music-body { grid-template-columns: minmax(0, 1fr); overflow-y: auto; overscroll-behavior: contain; }
  .kl-music-library { min-height: 300px; }
  .kl-music-queue { max-height: 250px; }
  .kl-music-side { overflow: visible; }
  .kl-music-player { grid-template-columns: minmax(0, 1fr); gap: 8px; }
  .kl-music-controls { justify-content: center; }
}

@media (max-width: 720px) {
  .kl-presence-trigger { min-width: 118px; max-width: 150px; min-height: 42px; padding-right: 21px; }
  .kl-presence-trigger-avatar { width: 32px; height: 32px; }
  .kl-presence-trigger > .kl-presence-dot { right: 7px; }
  .kl-presence-options { grid-template-columns: minmax(0, 1fr); }
  .kl-addon-profile-dialog {
    width: calc(100vw - 16px);
    max-height: calc(100vh - 16px);
    border-radius: 18px;
  }
  .kl-addon-profile-body { padding: 10px; }
  .kl-addon-profile-card { border-radius: 20px; }
  .kl-addon-profile-facts { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .kl-addon-profile-fact--compatibility { grid-column: 1 / -1; }
  .kl-addon-profile-actions { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .kl-addon-profile-action { min-height: 44px; }
  .kl-group-sidebar { min-height: 150px; max-height: 42%; }
  .kl-group-new,
  .kl-group-pin,
  .kl-group-remove,
  .kl-group-pane-close,
  .kl-group-send,
  .kl-group-dialog button { min-height: 44px; }
  .kl-group-pane-header { grid-template-columns: 38px minmax(0, 1fr) auto; padding: 7px 10px; }
  .kl-group-header-avatar { width: 38px; height: 38px; border-radius: 12px; }
  .kl-group-pane-menu,
  .kl-group-menu-trigger,
  .kl-group-pane-menu-trigger { width: 40px; height: 40px; min-height: 40px; }
  .kl-group-pane-heading { width: 100%; }
  .kl-group-pane-header .kl-group-pane-heading {
    grid-template-areas: "title" "summary";
    grid-template-columns: minmax(0, 1fr);
  }
  .kl-group-pane-header .kl-group-participant-strip { display: none; }
  .kl-group-pane-actions { justify-content: flex-end; }
  .kl-group-message-log { padding: 13px 11px; }
  .kl-group-message { width: fit-content; max-width: 88%; }
  .kl-group-composer-area { padding: 10px 10px calc(10px + env(safe-area-inset-bottom)); }
  .kl-group-dialog { width: calc(100vw - 12px); max-height: calc(100vh - 12px); border-radius: 16px; }
  .kl-group-dialog-body { max-height: calc(100vh - 200px); padding-inline: 13px; }
  .kl-group-dialog-title { padding-inline: 13px; }
  .kl-group-dialog-actions { padding: 9px 13px 13px; }
  .kl-group-details-dialog { width: calc(100vw - 12px); max-height: calc(100vh - 12px); border-radius: 16px; }
  .kl-group-details-title { padding-inline: 13px; }
  .kl-group-details-body { max-height: calc(100vh - 170px); padding-inline: 13px; }
  .kl-group-details-actions { padding: 9px 13px 13px; }
  .kl-group-details-actions button,
  .kl-group-manage-save,
  .kl-group-manage-reset-outline,
  .kl-group-manage-kick,
  .kl-group-manage-add-button { min-height: 44px; }
  .kl-group-manage-outline-row { grid-template-columns: 44px minmax(0, 1fr); }
  .kl-group-manage-reset-outline { grid-column: 1 / -1; }
  .kl-composer-row { grid-template-columns: 44px minmax(0, 1fr) 48px; gap: 7px; }
  .kl-message-bubble[data-media="true"] { width: 94%; max-width: 94%; }
  .kl-image-card { min-width: 0; }
  .kl-chat-presence .kl-presence-note { display: none; }
  .kl-lobby-toolbar,
  .kl-room-preset-create { align-items: stretch; flex-direction: column; }
  .kl-lobby-search-wrap,
  .kl-room-preset-create-actions { width: 100%; }
  .kl-lobby-favorite { width: 44px; height: 44px; }
  .kl-lobby-indicators { --kl-lobby-indicator-size: 44px; }
  .kl-lobby-join,
  .kl-lobby-current { min-height: 44px; padding-block: 8px; }
  .kl-music-body { padding: 11px; gap: 10px; }
  .kl-music-library { min-height: 310px; }
  .kl-music-queue { max-height: 260px; }
  .kl-music-playlist-toolbar { grid-template-columns: minmax(0, 1fr) auto; }
  .kl-music-player { gap: 7px; padding: 9px 12px; }
  .kl-music-controls { justify-content: center; flex-wrap: wrap; }
}

@media (max-width: 560px) {
  .kl-brand-copy,
  .kl-local-clock,
  .kl-topbar-drag-space,
  .kl-presence-trigger-label { display: none; }
  .kl-presence-trigger {
    width: 44px;
    min-width: 44px;
    max-width: 44px;
    padding: 5px;
  }
  .kl-presence-trigger > .kl-presence-dot {
    right: 4px;
    top: auto;
    bottom: 4px;
    margin: 0;
  }
}

@media (max-width: 410px) {
  .kl-brand-copy { display: none; }
  .kl-local-clock { display: none; }
  .kl-presence-trigger { width: 44px; min-width: 44px; max-width: 44px; }
  .kl-presence-trigger-name { font-size: var(--kl-type-xs); }
  .kl-presence-trigger-status { max-width: 54px; }
  .kl-chat-number { display: none; }
  .kl-chat-presence::before { display: none; }
  .kl-profile-more { display: none; }
  .kl-profile-style-fields,
  .kl-profile-customization-grid { grid-template-columns: minmax(0, 1fr); }
  .kl-profile-style-fields .kl-select { width: 100%; }
  .kl-profile-banner-actions { align-items: stretch; flex-direction: column; }
  .kl-profile-banner-actions > :first-child { width: 100%; flex-basis: auto; }
  .kl-profile-outline-controls { align-items: stretch; }
  .kl-profile-outline-controls input[type="text"] { flex-basis: calc(100% - 57px); }
  .kl-addon-profile-dialog-header .kl-dialog-subtitle { display: none; }
  .kl-addon-profile-hero {
    grid-template-columns: 84px minmax(0, 1fr);
    gap: 12px;
    padding: calc(var(--kl-profile-banner-height) - 40px) 14px 15px;
  }
  .kl-addon-profile-avatar-shell { width: 84px; height: 84px; padding: 5px; border-radius: 28px; }
  .kl-addon-profile-avatar { width: 72px; height: 72px; border-radius: 23px; font-size: 20px; }
  .kl-addon-profile-avatar-shell > .kl-presence-dot { z-index: 10; right: -1px; bottom: -1px; width: 18px; height: 18px; }
  .kl-addon-profile-avatar .kl-addon-badge { width: 18px; height: 18px; }
  /* Mobile hero starts 40px above the banner edge; keep the same 10px text inset. */
  .kl-addon-profile-identity { gap: 4px; padding-top: 50px; padding-right: 16px; }
  .kl-addon-profile-identity h2 { font-size: 21px; }
  .kl-addon-profile-bio { margin: 0 14px 14px; padding: 10px; }
  .kl-addon-profile-preferences-wrap { margin: 0 14px 14px; }
  .kl-addon-profile-facts { gap: 7px; padding: 0 14px 14px; }
  .kl-addon-profile-facts { grid-template-columns: minmax(0, 1fr); }
  .kl-addon-profile-fact--compatibility { grid-column: auto; }
  .kl-addon-profile-fact { min-height: 60px; padding: 9px; }
  .kl-addon-profile-private { margin: 0 14px 14px; padding: 10px; }
  .kl-addon-profile-actions { grid-template-columns: repeat(2, minmax(0, 1fr)); padding: 0 14px 14px; }
  .kl-addon-profile-action--primary,
  .kl-addon-profile-action:last-child:nth-child(odd) { grid-column: 1 / -1; }
  .kl-room-subnav { padding-inline: 9px; }
  .kl-group-details-summary { grid-template-columns: 52px minmax(0, 1fr); gap: 9px; padding: 9px; }
  .kl-group-details-avatar { width: 52px; height: 52px; border-radius: 17px; }
  .kl-group-manage-field { grid-template-columns: minmax(0, 1fr); }
  .kl-group-manage-field > .kl-group-dialog-label,
  .kl-group-manage-field > input,
  .kl-group-manage-field > .kl-group-manage-outline-row,
  .kl-group-manage-field > .kl-group-menu-action,
  .kl-group-manage-field > .kl-group-manage-save,
  .kl-group-manage-field > .kl-group-menu-action:only-of-type,
  .kl-group-manage-field > .kl-group-manage-save:only-of-type { grid-column: 1; }
  .kl-group-manage-member { grid-template-columns: 38px minmax(0, 1fr); }
  .kl-group-manage-member .kl-group-member-avatar { width: 36px; height: 36px; }
  .kl-group-manage-kick { grid-column: 2; justify-self: start; }
  .kl-group-manage-add { grid-template-columns: minmax(0, 1fr); }
  .kl-group-manage-add-button { width: 100%; }
  .kl-room-subnav-button { flex: 1 1 0; padding-inline: 5px; }
  .kl-lobbies-panel,
  .kl-room-presets-panel { padding: 12px; }
  .kl-lobby-search-wrap { grid-template-columns: 104px minmax(0, 1fr) 44px; }
  .kl-music-queue-tools { align-items: stretch; flex-direction: column; gap: 5px; }
  .kl-music-queue-summary { align-self: flex-end; }
  .kl-music-session-options { grid-template-columns: minmax(0, 1fr); }
  .kl-music-volume { flex-basis: 100%; grid-template-columns: auto minmax(100px, 1fr); }
  .kl-music-volume .kl-volume-input { width: 100%; }
  .kl-room-preset-card { grid-template-columns: minmax(0, 1fr); }
  .kl-room-preset-actions { justify-content: flex-end; }
}

@media (max-width: 370px) {
  .kl-topbar-drag-space { display: none; }
  .kl-presence-trigger { width: 44px; min-width: 44px; max-width: 44px; padding: 5px; }
  .kl-presence-trigger-label { display: none; }
  .kl-presence-trigger > .kl-presence-dot { right: 4px; top: auto; bottom: 4px; margin: 0; }
  .kl-addon-profile-facts { grid-template-columns: minmax(0, 1fr); }
  .kl-group-list-item { gap: 7px; }
}

@media (forced-colors: active) {
  .kl-addon-profile-card,
  .kl-addon-profile-card[data-custom-gradient="true"],
  .kl-addon-profile-fact,
  .kl-addon-profile-private,
  .kl-addon-profile-action,
  .kl-addon-profile-badge,
  .kl-profile-banner-field,
  .kl-profile-banner-preview,
  .kl-profile-outline-field,
  .kl-profile-gradient-field {
    border-color: CanvasText;
    background: Canvas;
    color: CanvasText;
    box-shadow: none;
  }
  .kl-addon-profile-banner { border-color: CanvasText; background: Highlight; }
  .kl-addon-profile-banner::after,
  .kl-addon-profile-banner[data-banner-state="loading"]::before,
  .kl-addon-profile-avatar-shell::after,
  .kl-profile-banner-preview::after,
  .kl-profile-banner-preview[data-banner-state="loading"]::before,
  .kl-avatar:not(.kl-addon-profile-avatar)[data-avatar-frame]::after { display: none; }
  .kl-addon-profile-avatar-shell { border: 3px solid Highlight; background: Canvas; box-shadow: none; }
  .kl-addon-profile-avatar-shell > .kl-presence-dot { border-color: Canvas; }
  .kl-avatar:not(.kl-addon-profile-avatar)[data-avatar-frame] { border-color: Highlight; box-shadow: inset 0 0 0 1px Highlight; }
  .kl-group-sidebar,
  .kl-group-list-item,
  .kl-group-message,
  .kl-group-dialog,
  .kl-group-details-dialog,
  .kl-group-details-summary,
  .kl-group-details-avatar,
  .kl-group-manage-field,
  .kl-group-manage-member,
  .kl-group-menu,
  .kl-group-contact-item,
  .kl-group-contact,
  .kl-group-confirm-member,
  .kl-group-load-older,
  .kl-group-avatar-stack-item,
  .kl-group-avatar-stack-more { border-color: CanvasText; background: Canvas; color: CanvasText; box-shadow: none; }
  .kl-group-sidebar { border-inline-start: 3px solid Highlight; }
  .kl-group-sidebar-title::before,
  .kl-group-sidebar-unread,
  .kl-group-list-unread { background: Highlight; color: HighlightText; box-shadow: none; }
  .kl-group-creator-badge,
  .kl-group-manage-member-role { border: 1px solid Highlight; background: Canvas; color: Highlight; }
  .kl-group-contact-item[data-selected="true"] { border-color: Highlight; }
  .kl-group-member-target:focus-visible,
  .kl-profile-menu-target:not(button):focus-visible { outline-color: Highlight; }
}

:host([data-reduced-motion="true"]) *,
:host([data-reduced-motion="true"]) *::before,
:host([data-reduced-motion="true"]) *::after {
  animation-duration: 1ms !important;
  transition-duration: 1ms !important;
}

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation-duration: 1ms !important; transition-duration: 1ms !important; }
}

/* Rooms and Players share the existing deck surfaces; their width, not just the device,
   controls when browsing and details use separate panes. */
.kl-roster-page { container: kl-people / inline-size; }
.kl-room-page { container: kl-rooms / inline-size; }
.kl-room-page .kl-feature-page-header, .kl-roster-page .kl-feature-page-header { flex-wrap: wrap; gap: 8px; }
.kl-directory-header-actions { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 7px; }
.kl-directory-filters { min-width: 0; display: flex; flex-wrap: wrap; gap: 6px; }
.kl-directory-filter {
  min-height: 34px; min-width: 0; display: inline-flex; align-items: center; justify-content: center;
  gap: 5px; padding: 5px 10px; border: 1px solid var(--kl-border); border-radius: 9px;
  background: var(--kl-surface); color: var(--kl-muted); font: inherit; font-size: var(--kl-type-xs); cursor: pointer;
}
.kl-directory-filter .kl-icon, .kl-directory-flower { flex: 0 0 auto; width: 13px; height: 13px; object-fit: contain; }
.kl-directory-filter:hover { color: var(--kl-text); background: var(--kl-surface-hover); }
.kl-directory-filter[aria-pressed="true"] { color: var(--kl-gold); border-color: var(--kl-gold); background: var(--kl-surface-2); }
.kl-directory-filter:focus-visible, .kl-room-people-button:focus-visible, .kl-roster-location-button:focus-visible {
  outline: 2px solid var(--kl-gold); outline-offset: 2px;
}
.kl-roster-page[data-detail="true"] .kl-roster-body { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
.kl-roster-list-pane { grid-template-rows: auto auto auto auto minmax(0, 1fr); min-height: 0; }
.kl-roster-search { grid-row: 1; }
.kl-roster-scopes { grid-row: 2; }
.kl-friend-navigation { grid-row: 3; }
.kl-roster-filters { grid-row: 3; }
.kl-roster-room-context { grid-row: 4; }
.kl-roster-results { grid-row: 5; min-width: 0; min-height: 0; position: relative; display: grid; }
.kl-roster-list { max-height: none; height: 100%; }
.kl-roster-results > .kl-roster-empty { position: absolute; inset: 0; pointer-events: none; }
.kl-roster-list:not(:empty) + .kl-roster-empty { display: none; }
.kl-roster-entry { grid-template-columns: 42px minmax(0, 1fr) auto; }
:host([data-density="super-compact"]) .kl-roster-entry { grid-template-columns: 35px minmax(0, 1fr) auto; }
.kl-roster-entry-select { display: flex; align-items: center; gap: 6px; max-width: 100%; min-height: 24px; }
.kl-roster-entry-name { min-width: 0; }
.kl-roster-entry-markers { flex: 0 0 auto; display: inline-flex; gap: 4px; align-items: center; }
.kl-roster-note-marker { width: 12px; height: 12px; color: var(--kl-muted); }
.kl-roster-location-button {
  display: block; max-width: 100%; padding: 2px 0; border: 0; background: transparent;
  color: var(--kl-muted); text-align: left; font: inherit; font-size: var(--kl-type-xs);
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis; cursor: pointer;
}
.kl-roster-location-button:not(:disabled):hover { color: var(--kl-gold); text-decoration: underline; }
.kl-roster-location-button:disabled { opacity: 1; cursor: default; }
.kl-roster-entry-actions { display: flex; align-items: center; gap: 4px; }
.kl-roster-entry-actions .kl-text-button { min-height: 32px; padding: 4px 7px; font-size: var(--kl-type-xs); }
.kl-roster-entry-actions .kl-icon-button { width: 32px; height: 32px; min-width: 32px; }
.kl-roster-detail-back { margin-bottom: 12px; }
.kl-roster-room-context { display: flex; min-width: 0; align-items: center; gap: 6px; color: var(--kl-gold); font-size: var(--kl-type-xs); }
.kl-roster-room-context > span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.kl-roster-room-context .kl-icon-button { margin-left: auto; flex: 0 0 auto; width: 32px; height: 32px; }
.kl-current-room-summary { margin-bottom: 14px; }
.kl-room-settings-disclosure { border-bottom: 1px solid var(--kl-border); padding-bottom: 10px; }
.kl-room-settings-disclosure > summary { cursor: pointer; color: var(--kl-gold); font-weight: 750; padding-block: 4px; }
.kl-room-settings-summary { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; padding-top: 9px; }
.kl-room-settings-summary > p { grid-column: 1 / -1; overflow-wrap: anywhere; }
.kl-lobby-search-wrap { width: 100%; grid-template-columns: minmax(0, 1fr) 122px 44px; }
.kl-lobby-search { grid-column: 1; grid-row: 1; }
.kl-lobby-space { grid-column: 2; grid-row: 1; }
.kl-lobby-refresh { grid-column: 3; grid-row: 1; }
.kl-lobby-filters { margin-bottom: 10px; }
.kl-lobby-filter-button { margin-left: auto; display: inline-flex; align-items: center; gap: 6px; }
.kl-lobby-filter-button .kl-icon { width: 16px; height: 16px; }
.kl-lobby-filter-summary { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-bottom: 10px; color: var(--kl-muted); font-size: var(--kl-type-xs); }
.kl-lobby-filter-summary > span { border: 1px solid var(--kl-border); border-radius: 6px; padding: 4px 8px; }
.kl-lobby-filter-help { color: var(--kl-muted); font-size: var(--kl-type-xs); line-height: 1.5; }

.kl-lobby-card-main { display: grid; grid-template-columns: minmax(0, 1fr) auto auto; }
.kl-lobby-card[data-current="true"] .kl-lobby-card-main { grid-template-columns: minmax(0, 1fr) auto auto auto; }
.kl-lobby-join { justify-self: end; }
.kl-lobby-people { min-width: 0; max-width: 100%; }
.kl-lobby-people:empty { display: none; }
.kl-room-people-button {
  display: inline-flex; align-items: center; gap: 7px; max-width: 100%; min-height: 34px;
  padding: 3px 5px; border: 1px solid transparent; border-radius: 9px; background: transparent;
  color: var(--kl-muted); font: inherit; font-size: var(--kl-type-xs); cursor: pointer;
}
.kl-room-people-button:hover { background: var(--kl-surface-hover); color: var(--kl-text); }
.kl-room-people-label { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.kl-room-manage { justify-self: end; }
.kl-lobby-friend-avatar .kl-addon-badge { width: 9px; height: 9px; }
.kl-lobby-list:not(:empty) + .kl-gallery-empty { display: none; }
@container kl-people (max-width: 820px) {
  .kl-roster-page[data-detail="true"] .kl-roster-body { grid-template-columns: minmax(0, 1fr); }
  .kl-roster-page[data-detail="true"] .kl-roster-list-pane { display: none; }
}
@container kl-people (max-width: 470px) {
  .kl-roster-entry-actions { grid-column: 2 / -1; justify-content: flex-start; }
  .kl-roster-quick-actions { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .kl-roster-stats { grid-template-columns: minmax(0, 1fr); }
  .kl-roster-stat-value { white-space: normal; }
}
@container kl-rooms (max-width: 650px) {
  .kl-lobby-card-footer:has(.kl-room-people-button) { grid-template-columns: minmax(0, 1fr) auto; }
  .kl-lobby-card-footer:has(.kl-room-people-button) .kl-lobby-flags { grid-column: 1 / -1; grid-row: 1; }
  .kl-room-grid { grid-template-columns: minmax(0, 1fr); padding: 12px; }
  .kl-room-player { grid-template-columns: 40px minmax(0, 1fr); }
  .kl-room-player-actions { grid-column: 1 / -1; justify-content: flex-start; }
}
@container kl-rooms (max-width: 440px) {
  .kl-lobby-search-wrap { grid-template-columns: minmax(0, 1fr) 44px; }
  .kl-lobby-space { grid-column: 1 / -1; grid-row: 2; }
  .kl-lobby-refresh { grid-column: 2; }
  .kl-lobby-card[data-current="true"] .kl-lobby-card-main { grid-template-columns: minmax(0, 1fr) auto auto; }
  .kl-lobby-card[data-current="true"] .kl-lobby-current { grid-column: 1; grid-row: 2; justify-self: start; min-height: 24px; padding: 2px 0; }
  .kl-lobby-card[data-current="true"] .kl-lobby-count { grid-column: 2; grid-row: 1; }
  .kl-lobby-card[data-current="true"] .kl-lobby-indicators { grid-column: 3; grid-row: 1; }
}
@media (max-width: 720px) {
  .kl-roster-body { overflow: hidden; }
  .kl-roster-page[data-detail="true"] .kl-roster-body { grid-template-columns: minmax(0, 1fr); }
  .kl-roster-page[data-detail="true"] .kl-roster-list-pane { display: none; }
  .kl-roster-detail { overflow-y: auto; }
  .kl-directory-filter, .kl-roster-scope, .kl-room-people-button,
  .kl-roster-entry-actions .kl-text-button, .kl-roster-detail-back, .kl-room-manage { min-height: 44px; }
  .kl-roster-entry-actions .kl-icon-button, .kl-roster-room-context .kl-icon-button { width: 44px; height: 44px; }
  .kl-roster-entry-select { min-height: 28px; }
  .kl-roster-location-button { min-height: 32px; }
  .kl-roster-entry-actions { grid-column: 2 / -1; justify-content: flex-start; }
  .kl-roster-entry { row-gap: 3px; }
  .kl-roster-page .kl-feature-page-header { flex-wrap: wrap; gap: 6px; }
  .kl-players-toolbar.kl-cloud-actions { width: 100%; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); align-items: stretch; margin-left: 0; }
  .kl-players-toolbar .kl-text-button { width: 100%; min-width: 0; padding-inline: 7px; }
  .kl-directory-header-actions { max-width: 100%; }
  .kl-lobby-refresh { width: 44px; height: 44px; }
}
${COMMUNITY_STYLES}
${APPEARANCE_STYLES}

.kl-profile-view-as-controls { display:flex; flex-wrap:wrap; align-items:center; gap:8px; padding:4px 44px 8px 0; }
.kl-profile-view-as-control { display:inline-flex; align-items:center; gap:6px; min-width:0; font-size:12px; }
.kl-profile-view-as-control select { max-width:100%; min-height:32px; border:1px solid var(--kl-border); border-radius:6px; background:var(--kl-surface-2); color:var(--kl-text); font:inherit; padding:4px; }
.kl-profile-view-as figure { margin:8px 0; min-width:0; }
.kl-profile-view-as figure img { max-width:100%; height:auto; }
.kl-profile-view-as p,.kl-profile-view-as strong,.kl-profile-view-as figcaption { overflow-wrap:anywhere; }

.kl-workshop-host{height:100%;min-width:0;min-height:0;overflow:hidden}.kl-workshop-page{height:100%;box-sizing:border-box;overflow:auto;padding:20px 24px;background:var(--kl-surface);color:var(--kl-text)}
.kl-workshop-host[hidden],.kl-workshop-page[hidden]{display:none!important}.kl-workshop-page h1{margin:0 0 10px;font-size:24px}.kl-workshop-page h2{font-size:19px}.kl-workshop-page h3{font-size:15px}
.kl-workshop-page p,.kl-workshop-card,.kl-workshop-page summary{overflow-wrap:anywhere;white-space:pre-wrap}.kl-workshop-actions{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:12px 0}.kl-workshop-actions>*{max-width:100%;min-width:0}
.kl-workshop-fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}.kl-workshop-fields>fieldset,.kl-workshop-fields>p,.kl-workshop-payload{grid-column:1/-1}.kl-workshop-fields label{display:flex;flex-direction:column;gap:6px;min-width:0}.kl-workshop-fields fieldset{min-width:0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;border:1px solid var(--kl-border);border-radius:8px;padding:12px}
.kl-workshop-page input,.kl-workshop-page textarea,.kl-workshop-page select{min-width:0;box-sizing:border-box;max-width:100%;font:inherit;border:1px solid var(--kl-border);border-radius:7px;padding:8px;background:var(--kl-surface-2);color:var(--kl-text)}.kl-workshop-page textarea{min-height:90px;resize:vertical}
.kl-workshop-page .kl-text-button,.kl-profile-creations .kl-text-button{font:inherit;color:inherit;background:transparent;border:1px solid var(--kl-border);border-radius:7px;padding:8px 12px;white-space:normal}.kl-profile-creations>.kl-text-button{margin:0 8px 8px 0}
.kl-workshop-card,.kl-workshop-saved-draft,.kl-workshop-page details{padding:14px;border:1px solid var(--kl-border);border-radius:9px;margin:12px 0}.kl-workshop-page summary{cursor:pointer}.kl-workshop-page :is(button,input,textarea,select,summary):focus-visible{outline:2px solid var(--kl-accent);outline-offset:2px}.kl-workshop-page [role=alert],.kl-workshop-page [role=status]{overflow-wrap:anywhere}
@media(max-width:700px){.kl-workshop-page{padding:16px 14px}.kl-workshop-fields,.kl-workshop-fields fieldset{grid-template-columns:minmax(0,1fr)}.kl-workshop-actions input{flex:1;min-width:120px}}
@media(pointer:coarse){.kl-workshop-page button,.kl-profile-creations button{min-height:44px}}

.kl-workshop-installed{margin:16px 0;min-width:0}.kl-workshop-installed>.kl-text-button{margin:4px 8px 4px 0;max-width:100%;overflow-wrap:anywhere}.kl-workshop-consent{display:flex;align-items:center;gap:10px;margin:16px 0}.kl-workshop-consent input{flex:none;width:20px;height:20px}.kl-workshop-installed>select{display:block;width:100%;margin:12px 0}.kl-workshop-page button:disabled{opacity:.5;cursor:not-allowed}
.kl-workshop-dependency-search{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:8px;min-width:0}.kl-workshop-dependency-search>input{flex:1;min-width:150px}.kl-workshop-dependency-search>[role=status]{width:100%}.kl-workshop-import{display:block;margin:16px 0}
${workshopStyles}
${workshopEditorStyles}
:host input[type="checkbox"]:not(.kl-switch input) {
  box-sizing:border-box; width:16px!important; min-width:16px!important; max-width:16px!important;
  height:16px!important; min-height:16px!important; max-height:16px!important; flex:0 0 16px!important; padding:0!important;
}

/* List portraits can use a circular crop. Clip the artwork on its own layer so
   the presence glyph can paint across the lower-right edge of the portrait. */
[data-avatar-presence] { position:relative; overflow:visible!important; }
[data-avatar-presence] > :is(img,.kl-cloud-image-wrap,.kl-social-avatar-media) { border-radius:inherit; }
[data-avatar-presence] > :is(.kl-cloud-image-wrap,.kl-social-avatar-media) { overflow:hidden; }
[data-portrait-member] {
  position:absolute; inset:0; border-radius:inherit; pointer-events:none; opacity:0;
  background:var(--kl-avatar-bg,var(--kl-surface)); clip-path:inset(0 round 50%);
}
[data-portrait-member]:has(> .kl-social-avatar-media[data-state="ready"]) { opacity:1; }
[data-avatar-presence]::before {
  content:"";position:absolute;z-index:5;right:0;bottom:0;width:clamp(7px,27%,13px);aspect-ratio:1;
  box-sizing:border-box;border:2px solid var(--kl-panel-bg);border-radius:50%;pointer-events:none;
}
:is(.kl-message-row,.kl-group-message,.kl-chat-message-avatar-button,.kl-profile-appearance-preview) [data-avatar-presence]::before,
.kl-addon-profile-avatar-shell > [data-avatar-presence]::before { display:none; }
.kl-avatar-wrap:has([data-avatar-presence]) > .kl-presence-dot { display:none; }
`;
