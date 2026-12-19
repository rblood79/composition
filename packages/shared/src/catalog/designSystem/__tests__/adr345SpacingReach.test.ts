import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { manualBoxRule } from "../../document/manualBoxRules";
import { DEFAULT_BASE_TYPOGRAPHY } from "../../runtime/fontDefaults";
import { resolveThemeSnapshot } from "../../runtime/resolveThemeSnapshot";
import { installThemeMaps } from "../../runtime/themeMaps";
import { createThemeDefinition } from "../../../theme/themesCollection";

// ADR-345 Phase 1 (G0 check 4 · round 2 h14) — where a manual sheet wins with `var(--spacing-*)`, the
// Canvas box reads the same `{spacing.*}` step: changing the set's spacing moves both, not the DOM alone.
const sheet = (name: string) =>
  readFileSync(
    new URL(`../../../components/styles/${name}`, import.meta.url),
    "utf8",
  );

function installSpacing(spacing: Record<string, number>): void {
  const snapshot = resolveThemeSnapshot(createThemeDefinition("t", "t"), {
    baseTypographySeed: DEFAULT_BASE_TYPOGRAPHY,
  });
  installThemeMaps({
    ...snapshot,
    spacing: { ...snapshot.spacing, ...spacing },
  });
}

afterEach(() => installThemeMaps(null));

describe("ADR-345 manual box spacing follows the installed {spacing.*}", () => {
  it("GridListItem padding — the rule's size block `{spacing.sm}` · `{spacing.md}` (generated `var(--spacing-sm) var(--spacing-md)`)", () => {
    expect(sheet("generated/GridListItem.css")).toMatch(
      /padding:\s*var\(--spacing-sm\)\s+var\(--spacing-md\)/,
    );
    expect(manualBoxRule("GridListItem")?.visual).toMatchObject({
      paddingTop: 8,
      paddingBottom: 8,
      paddingLeft: 12,
      paddingRight: 12,
    });
    installSpacing({ sm: 10, md: 20 });
    expect(manualBoxRule("GridListItem")?.visual).toMatchObject({
      paddingTop: 10,
      paddingBottom: 10,
      paddingLeft: 20,
      paddingRight: 20,
    });
  });

  it("TreeItem gap · padding — the Tree rule's row leaves `var(--spacing-2xs)` · `var(--spacing-xs) var(--spacing-sm)` (generated Tree.css)", () => {
    expect(sheet("generated/Tree.css")).toMatch(/gap:\s*var\(--spacing-2xs\)/);
    expect(sheet("generated/Tree.css")).toMatch(
      /padding:\s*var\(--spacing-xs\)\s+var\(--spacing-sm\)/,
    );
    installSpacing({ "2xs": 3, xs: 6, sm: 9 });
    expect(manualBoxRule("TreeItem")?.visual).toMatchObject({
      gap: 3,
      paddingY: 6,
      paddingX: 9,
    });
  });
});
