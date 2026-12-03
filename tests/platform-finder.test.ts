// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from "vitest";
import type { CustomActivityDefinition } from "../src/core/types";
import { setupPlatformView } from "./platform-view-fixture";

vi.mock("../src/core/distribution", async importOriginal => ({
  ...await importOriginal<typeof import("../src/core/distribution")>(), KIKILINK_PLATFORM_PREVIEW: true,
}));

afterEach(() => { document.body.replaceChildren(); vi.restoreAllMocks(); });

async function search(root: ShadowRoot, text: string) {
  root.querySelector<HTMLButtonElement>(".kl-finder-trigger")!.click();
  const dialog = root.querySelector<HTMLDialogElement>(".kl-finder-dialog")!;
  await vi.waitFor(() => expect(dialog.querySelector(".kl-finder-loading")).toBeNull());
  const query = dialog.querySelector<HTMLInputElement>(".kl-finder-query")!;
  query.value = text;
  query.dispatchEvent(new Event("input", { bubbles: true }));
  return dialog;
}

const greeting: CustomActivityDefinition = {
  id: "greeting", name: "Wolf greeting", targetGroup: "ItemHead", targetMode: "other",
  template: "{me} greets {target}.", image: "Pet", arousal: 0,
};
const wave = { ...greeting, id: "wave", name: "Wave hello" };

it.each(["moved", "removed"] as const)("opens only the selected activity when its search result has %s", async change => {
  const { view, root, settings } = await setupPlatformView();
  try {
    settings.update(draft => {
      draft.linkActivities.enabled = true;
      draft.linkActivities.customActivities = [greeting, wave];
    });
    const dialog = await search(root, "Wolf greeting");
    const row = dialog.querySelector<HTMLButtonElement>('[data-finder-kind="activity"]')!;
    expect(row.textContent).toContain("Wolf greeting");
    settings.update(draft => { draft.linkActivities.customActivities = change === "moved" ? [wave, greeting] : [wave]; });
    row.click();
    expect(root.querySelector<HTMLElement>(".kl-panel")!.dataset.workspace).toBe("activities");
    const name = root.querySelector<HTMLInputElement>('dialog[open] [data-field="name"]');
    if (change === "moved") expect(name?.value).toBe("Wolf greeting");
    else expect(name).toBeNull();
  } finally { view.destroy(); }
});

it("keeps independent navigation results available if local chat history cannot be read", async () => {
  const { view, root, service } = await setupPlatformView();
  try {
    const history = vi.spyOn(service, "listConversations").mockRejectedValueOnce(new Error("History is unavailable"));
    const dialog = await search(root, "appearance");
    expect(history).toHaveBeenCalled();
    const result = dialog.querySelector<HTMLButtonElement>('[data-finder-kind="setting"]');
    expect(result?.textContent).toContain("Appearance");
    result!.click();
    expect(root.querySelector<HTMLElement>(".kl-panel")!.dataset.workspace).toBe("settings");
  } finally { view.destroy(); }
});
