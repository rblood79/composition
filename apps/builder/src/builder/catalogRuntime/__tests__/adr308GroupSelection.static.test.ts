import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * ADR-308 G2 (c) — a group's selection · expansion is read and written as the group's props only
 * (`groupSelection.ts`): no runtime · command · Builder write path reads an item's `isSelected` ·
 * `isExpanded` for its group, or writes one. What remains is listed with why — a standalone
 * toggle · Card · Disclosure (RAC's own state), a state origin's display state, a Components page
 * sample. A new reading fails here: route it through `catalogItemSelected` · `catalogGroupSelection`.
 */
const REPO = join(__dirname, "../../../../../..");
const SCANNED = [
  "packages/shared/src/catalog/runtime",
  "packages/shared/src/catalog/commands",
  "packages/shared/src/interactions",
  "apps/builder/src/builder/catalogRuntime/singleSelection.ts",
  "apps/builder/src/builder/catalogRuntime/viewAuthoring.ts",
  "apps/builder/src/builder/catalogRuntime/itemInsert.ts",
  "apps/builder/src/builder/panels/properties/catalog",
];
const PATTERN =
  /props\.isSelected|props\.isExpanded|isSelected: (?:true|set\(true\)|\{ kind: "set")|isExpanded: \{ kind: "set"/g;

/** file → occurrences, each one kept on purpose. */
const KEPT: ReadonlyMap<string, [number, string]> = new Map([
  [
    "packages/shared/src/catalog/runtime/rulePaint.ts",
    [
      5,
      "the owner's derived `_isSelected` paints the item · a state origin's forced state",
    ],
  ],
  [
    "packages/shared/src/catalog/runtime/presence.ts",
    [
      4,
      "a TreeItem outside a Tree · a standalone item's own Selected · a standalone own expansion · a Switch's own Selected (its thumb's baseline)",
    ],
  ],
  [
    "packages/shared/src/catalog/runtime/domBinding.runtime.ts",
    [1, "a Components page sample Radio's orphan host"],
  ],
  // (ADR-353 — the delegated bindings live in their DOM family modules; the seven reads that were
  //  `delegatedDom.runtime.ts`'s are these three files'.)
  [
    "packages/shared/src/catalog/runtime/dom/delegated.toggle.ts",
    [
      5,
      "standalone Switch · Radio · Checkbox · ToggleButton (RAC's own state) and the generic own-state reads",
    ],
  ],
  [
    "packages/shared/src/catalog/runtime/dom/delegated.card.ts",
    [1, "a standalone Card (RAC's own state)"],
  ],
  [
    "packages/shared/src/catalog/runtime/dom/delegated.disclosure.ts",
    [1, "a standalone Disclosure (RAC's own state)"],
  ],
  [
    "packages/shared/src/catalog/runtime/delegatedDom.base.ts",
    [
      2,
      "`catalogStateSourceValue` — a standalone component's own start state (moved from delegatedDom.runtime.ts with the runtime ↔ components cycle split)",
    ],
  ],
  [
    "packages/shared/src/catalog/runtime/eventCalendarSource.ts",
    [
      1,
      "an EventCalendar header's standalone 「Resources」 ToggleButton — its own start state",
    ],
  ],
  [
    "packages/shared/src/catalog/runtime/navigationMenuLayout.ts",
    [
      1,
      "a NavigationMenu is a nav, not a DisclosureGroup: with no `defaultValue` on it, an item Disclosure's own start state opens",
    ],
  ],
  [
    "packages/shared/src/catalog/commands/materialize.ts",
    [1, "a Components page sample's display state (comment)"],
  ],
]);

function files(path: string): string[] {
  const full = join(REPO, path);
  if (statSync(full).isFile()) return [full];
  return readdirSync(full, { recursive: true, encoding: "utf8" })
    .map((name) => join(full, name))
    .filter(
      (name) =>
        /\.tsx?$/.test(name) &&
        !name.includes("__tests__") &&
        !/\.test\.tsx?$/.test(name),
    );
}

describe("ADR-308 G2 (c) — no item isSelected · isExpanded for a group", () => {
  it("every remaining item read · write is a standalone state, listed", () => {
    const found = new Map<string, number>();
    for (const path of SCANNED)
      for (const file of files(path)) {
        const count = (readFileSync(file, "utf8").match(PATTERN) ?? []).length;
        if (count) found.set(relative(REPO, file), count);
      }
    expect(Object.fromEntries(found)).toEqual(
      Object.fromEntries([...KEPT].map(([file, [count]]) => [file, count])),
    );
  });

  it("the old item-aggregating readers are gone", () => {
    const text = SCANNED.flatMap(files)
      .map((file) => readFileSync(file, "utf8"))
      .join("\n");
    for (const name of [
      "catalogItemStartsSelected(",
      "selectBoxKeySelected(",
      "resolveGroupExpandedDisclosureIds(",
      "catalogSingleSelectionCommand",
    ])
      expect(text.includes(name), name).toBe(false);
  });
});
