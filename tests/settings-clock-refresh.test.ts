// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from "vitest";
import { bindClockText, formatClockTime, formatConversationClock, setTimeFormatPreference } from "../src/core/time-format";
import { setupPlatformView } from "./platform-view-fixture";

afterEach(() => { vi.useRealTimers(); document.body.replaceChildren(); vi.restoreAllMocks(); setTimeFormatPreference("12-hour"); });

it("only refreshes message clocks for a format change or a new day", async () => {
  const f = await setupPlatformView();
  try {
    vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] });
    const late = new Date(2026, 10, 28, 23, 59, 56);
    vi.setSystemTime(late);
    const label = bindClockText(document.createElement("time"), late.getTime(), "conversation");
    f.root.append(label);
    const queries = vi.spyOn(f.root, "querySelectorAll");
    const refreshCount = () => queries.mock.calls.filter(([selector]) => selector === "[data-kl-clock-at], [data-kl-clock-title-at]").length;
    f.settings.update(draft => { draft.linkMusic.volume = 42; });
    expect(refreshCount()).toBe(0);
    f.settings.update(draft => { draft.ui.timeFormat = "24-hour"; });
    expect(refreshCount()).toBe(1);
    expect(label.textContent).toBe(formatClockTime(late, "24-hour"));
    vi.advanceTimersByTime(4100);
    expect(label.textContent).toBe(formatConversationClock(late.getTime(), "24-hour"));
    expect(refreshCount()).toBe(2);
  } finally { f.view.destroy(); }
});
