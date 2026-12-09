import { describe, expect, it } from "vitest";
import { categories } from "./catalog/ecommerce";
import { components } from "./catalog/organization";
import { resolvePresetTranslate } from "./presetStrings";

const t = resolvePresetTranslate("en-US");

describe.each([categories, components])("$id hierarchy sample", (preset) => {
  it.each([0, 1, 25, 1000])(
    "%i rows reference existing earlier parents",
    (count) => {
      const { rows } = preset.generateSample(count, t, { seed: "hierarchy" });
      expect(rows).toHaveLength(count);
      const seen = new Set<unknown>();
      let children = 0;
      for (const row of rows) {
        expect(seen.has(row.id)).toBe(false);
        if (row.parentId != null) {
          expect(seen.has(row.parentId), `missing parent ${row.parentId}`).toBe(
            true,
          );
          children++;
        }
        seen.add(row.id);
      }
      if (count > 6) expect(children).toBeGreaterThan(0);
      expect(
        preset.generateSample(count, t, { seed: "hierarchy" }).rows,
      ).toEqual(rows);
    },
  );
});
