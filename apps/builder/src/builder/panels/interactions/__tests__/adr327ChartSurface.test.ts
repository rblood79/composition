/**
 * ADR-327 Phase 3 — what the Interactions panel and the code view offer on a Chart (the registry —
 * `componentInteractionSpecs.ts` Chart `[multiSelection, action]`): When 「선택 바뀜」 · 「실행」, Do
 * 선택 · 해제 · 모두 해제. The Preview rows (`interactionWhenReach` · `adr280Reach`) run a rule
 * whatever the registry offers — this is the surface the user picks from.
 */
import { describe, expect, it } from "vitest";
import { resolveCapabilities, resolveTriggers } from "@composition/shared";

describe("ADR-327 Phase 3 — the Chart's When · Do", () => {
  it("When = onSelectionChange · onAction", () => {
    expect(resolveTriggers("Chart")).toEqual(
      expect.arrayContaining(["onSelectionChange", "onAction"]),
    );
  });
  it("Do = selectItem · deselectItem · clearSelection", () => {
    expect(Object.keys(resolveCapabilities("Chart")).sort()).toEqual(
      expect.arrayContaining(["clearSelection", "deselectItem", "selectItem"]),
    );
  });
});
