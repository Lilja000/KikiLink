// @vitest-environment happy-dom

import { afterEach, expect, it, vi } from "vitest";
import { AddonBanPanel } from "../src/cloud/addon-ban-panel";
import type { CloudClient } from "../src/cloud/client";

afterEach(() => document.body.replaceChildren());

function setup(memberNumber = 72385) {
  const request = vi.fn().mockResolvedValueOnce({ items: [], next: null })
    .mockResolvedValueOnce({ memberNumber: 101, displayName: "Alex", revision: null, ban: null });
  const panel = new AddonBanPanel({ memberNumber, connected: true, request } as unknown as CloudClient);
  document.body.append(panel.element);
  const control = (label: string) => {
    const button = [...panel.element.querySelectorAll("button")].find(entry => entry.textContent === label);
    if (!button) throw new Error("Missing " + label);
    return button;
  };
  panel.show();
  return { request, panel, control };
}

it("does not fetch or expose controls for another member", () => {
  const { request, panel } = setup(101);
  expect(request).not.toHaveBeenCalled();
  expect(panel.element.querySelector("input")).toBeNull();
});

it("shows a pending appeal to the owner and confirms the decision against the reviewed ban", async () => {
  const { request, panel, control } = setup();
  await Promise.resolve();
  const appeal = { message: "Please review <img src=x>", submittedAt: 2000, declinedAt: null };
  const ban = { reason: "Spam", issuedAt: 1000, expiresAt: null, appeal };
  const target = { memberNumber: 101, displayName: "Alex", revision: "v1", ban };
  request.mockReset().mockResolvedValueOnce({ items: [target], next: null }).mockResolvedValueOnce(target);
  control("Refresh").click();
  await Promise.resolve();
  control("Review appeal").click();
  await Promise.resolve();
  expect(panel.element.textContent).toContain(appeal.message);
  expect(panel.element.querySelector("img")).toBeNull();
  control("Decline appeal…").click();
  expect(request).toHaveBeenCalledTimes(2);
  request.mockResolvedValueOnce({ ...target, ban: { ...ban, appeal: { ...appeal, declinedAt: 3000 } } });
  control("Confirm decline").click();
  await Promise.resolve();
  expect(request.mock.calls[2]!.slice(0, 3)).toEqual(["PUT", "/v1/admin/addon-bans/101",
    { action: "uphold", revision: "v1" }]);
  expect(panel.element.textContent).toContain("Appeal declined for #101");
  expect(panel.element.textContent).not.toContain("Decline appeal…");
  expect(control("Unban…")).toBeDefined();
  panel.hide();
});

it.each([["60", 120], ["0", null]] as const)("reviews the member and reason before saving and unbanning (%s)", async (unit, durationMinutes) => {
  const { request, control, panel } = setup();
  await Promise.resolve();
  panel.element.querySelector("input")!.value = "#101";
  control("Check member").click();
  await Promise.resolve();
  expect(panel.element.textContent).toContain("Alex (#101)");
  const select = panel.element.querySelector("select")!;
  const amount = panel.element.querySelector("input")!;
  select.value = unit;
  select.dispatchEvent(new Event("change"));
  expect(amount.hidden).toBe(durationMinutes === null);
  amount.value = "2";
  control("Review ban").click();
  expect(panel.element.textContent).toContain("Enter a reason");
  panel.element.querySelector("textarea")!.value = " Spam ";
  control("Review ban").click();
  expect(panel.element.textContent).toContain("Spam");
  expect(panel.element.textContent).toContain(durationMinutes ? "2 hours" : "Permanent");
  const stale = control("Confirm ban");
  control("Cancel").click();
  stale.click();
  expect(request).toHaveBeenCalledTimes(2);
  control("Review ban").click();
  const target = { memberNumber: 101, displayName: "Alex", revision: "v1" };
  request.mockResolvedValueOnce({ ...target, ban: { reason: "Spam", expiresAt: null, issuedAt: 0 } });
  control("Confirm ban").click();
  await Promise.resolve();
  expect(request.mock.calls[2]!.slice(0, 3)).toEqual(["PUT", "/v1/admin/addon-bans/101",
    { action: "ban", reason: "Spam", durationMinutes, revision: null }]);
  control("Unban…").click();
  request.mockResolvedValueOnce({ ...target, ban: null });
  control("Confirm unban").click();
  await Promise.resolve();
  expect(request.mock.calls[3]!.slice(0, 3)).toEqual(["PUT", "/v1/admin/addon-bans/101",
    { action: "unban", revision: "v1" }]);
  expect(panel.element.textContent).toContain("Unbanned #101");
  panel.hide();
  expect(panel.element.textContent).not.toContain("Alex");
});
