import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * ADR-335 Phase 2 (the completeness table — user answer 7(c), the reference side too): in forced
 * colors a fill Button with no border lost its edge (EventCalendar's · Calendar's previous · next)
 * and a selected ToggleButton looked like the others (the calendar's view group). S2 `Button.tsx` ·
 * `ActionButton.tsx` paint themselves there (`forcedColorAdjust: 'none'` + system colors); the rule's
 * paint trees carry S2's branches, a picker's trigger · a SearchField's part · a field's button keep
 * the browser's colors.
 */
const forced = (file: string) =>
  readFileSync(
    resolve(__dirname, `../../../components/styles/generated/${file}.css`),
    "utf8",
  )
    .split("@media (forced-colors: active)")
    .slice(1)
    .map((block) => block.slice(0, block.indexOf("}\n}") + 1))
    .join("\n");

describe("ADR-335 — Button · ToggleButton · ActionButton in forced colors", () => {
  it("a Button paints itself: a ButtonText pill, Highlight hovered, an outline one ButtonFace", () => {
    const sheet = forced("Button");
    // (Only a Button with a variant: a Calendar's previous · next (no variant) keeps the browser's.)
    expect(sheet).not.toMatch(
      /\.react-aria-Button\.react-aria-Button \{\s*forced-color-adjust: none;/,
    );
    for (const variant of ["accent", "primary", "secondary", "negative"]) {
      expect(sheet).toContain(
        `.react-aria-Button.react-aria-Button:where([data-variant="${variant}"]) {\n  forced-color-adjust: none;`,
      );
      expect(sheet).toMatch(
        new RegExp(
          `:where\\(\\[data-variant="${variant}"\\]\\) \\{\\s*background: ButtonText;`,
        ),
      );
      expect(sheet).toMatch(
        new RegExp(
          `:where\\(\\[data-variant="${variant}"\\]\\[data-hovered\\]\\) \\{\\s*background: Highlight;`,
        ),
      );
      expect(sheet).toMatch(
        new RegExp(
          `:where\\(\\[data-variant="${variant}"\\]\\[data-fill-style="outline"\\]\\) \\{\\s*background: ButtonFace;`,
        ),
      );
    }
    expect(sheet).toContain("color: ButtonFace;");
    expect(sheet).toContain("border-color: ButtonBorder;");
    // (premium · genai: no gradient.)
    expect(sheet).toContain("background-image: none;");
    // (The focus ring — S2 `outlineColor.forcedColors`.)
    expect(sheet).toContain("outline-color: Highlight;");
  });

  it("a picker's trigger, a SearchField's part and a field's button keep the browser's colors", () => {
    const sheet = forced("Button");
    for (const part of [
      "[data-picker]",
      "[data-search-field-part]",
      '[data-field-button="M"]',
    ])
      expect(sheet).toContain(
        `.react-aria-Button.react-aria-Button:where(${part}) {\n  forced-color-adjust: auto;`,
      );
    // (Their own non-system values in forced colors — the browser replaces those; a system color
    //  would stay: a Select's trigger became a ButtonText pill.)
    expect(sheet).toContain(
      '.react-aria-Button:where([data-variant="secondary"][data-picker]) {\n  background: var(--bg-picker);',
    );
    expect(sheet).toContain(
      '.react-aria-Button:where([data-variant="secondary"][data-field-button="M"]) {\n  background: var(--neutral-surface);',
    );
    // (S2 `Picker.tsx` `borderStyle.forcedColors: 'solid'` — a picker's trigger draws its edge there:
    //  its fill is gone. A Cascader's · a Select's closed button.)
    expect(sheet).toContain(
      ".react-aria-Button.react-aria-Button:where([data-picker]) {\n  border-width: 2px;",
    );
  });

  it("a selected ToggleButton · ActionButton is Highlight with HighlightText", () => {
    for (const type of ["ToggleButton", "ActionButton"]) {
      const sheet = forced(type);
      expect(sheet).toContain(
        `.react-aria-${type}.react-aria-${type}:where([data-variant="default"]) {\n  forced-color-adjust: none;`,
      );
      expect(sheet).toContain("outline-color: Highlight;");
      expect(sheet).toMatch(
        /\[data-selected\]\) \{\s*background: Highlight;\s*color: HighlightText;/,
      );
      expect(sheet).toMatch(
        /:where\(\[data-variant="default"\]\) \{\s*background: ButtonFace;\s*color: ButtonText;/,
      );
    }
  });
});
