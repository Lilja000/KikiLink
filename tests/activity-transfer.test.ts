import { expect, it } from "vitest";
import type { CustomActivityDefinition } from "../src/core/types";
import {
  activityExport, mergeActivityImport, readActivityImport,
} from "../src/modules/link-activities/activity-transfer";

const wave: CustomActivityDefinition = {
  id: "wave", name: "Wave", targetGroup: "ItemArms", targetMode: "other",
  template: "{me} waves to {target}.", image: "Caress", arousal: 0,
  effects: {
    subject: "actor", restore: true,
    steps: [{ delayMs: 250, durationMs: 1500, expressions: [{ group: "Mouth", value: "Smile" }], poses: [], removeClothing: [] }],
  },
};

it("round-trips a custom activity with its trigger step through the current JSON format", () => {
  const json = activityExport([wave]);
  expect(JSON.parse(json)).toMatchObject({ format: "kikilink-custom-activities", version: 1 });
  expect(readActivityImport(json)).toEqual([wave]);
});

it("preserves the existing activity and its ID when merging duplicates and conflicting imports", () => {
  const existing = [structuredClone(wave)];
  const second = { ...wave, name: "Wave twice", template: "{me} waves twice." };
  const incoming = readActivityImport(activityExport([{ ...wave, id: "copy-of-wave" }, second]));
  const result = mergeActivityImport(existing, incoming);
  expect(result).toMatchObject({ added: 1, skipped: 1, renamed: 1 });
  expect(result.activities).toHaveLength(2);
  expect(result.activities[0]).toEqual(wave);
  expect(result.activities[1]).toMatchObject({ ...second, id: expect.not.stringMatching(/^wave$/) });
  expect(existing).toEqual([wave]);
  expect(incoming[1]).toEqual(second);
});
