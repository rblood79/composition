/**
 * ADR-345 Phase 3 (3a) — the shadcn/ui source fixture and the class reader.
 *
 * The fixture is the registry's own JSON (`shadcn/source/items`, written by
 * `scripts/design-system/refresh-shadcn-source.mjs`); nothing here reads the network. The reader
 * (`tailwind.ts`) turns a class string into px — its answers are pinned on the real files so a
 * fixture refresh that moves a number fails here before it reaches the set's comparison
 * (`adr345ShadcnSet.test.ts`).
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  classDims,
  cvaGroup,
  stringLiterals,
  tailwindLength,
} from "../shadcn/source/tailwind";

const SOURCE = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../shadcn/source",
);
const manifest = JSON.parse(
  fs.readFileSync(path.join(SOURCE, "manifest.json"), "utf8"),
) as { base: string; style: string; origin: string; items: string[] };

const contentOf = (name: string): string =>
  (
    JSON.parse(
      fs.readFileSync(path.join(SOURCE, "items", `${name}.json`), "utf8"),
    ) as { files: { content: string }[] }
  ).files[0].content;

describe("shadcn source fixture", () => {
  it("names the pinned base and has every listed item", () => {
    expect(manifest.base).toBe("aria-vega");
    expect(manifest.style).toBe("vega");
    expect(manifest.origin).toBe(
      "https://ui.shadcn.com/r/styles/aria-vega/{name}.json",
    );
    for (const name of manifest.items) {
      expect(contentOf(name).length, name).toBeGreaterThan(200);
    }
  });

  it("is the React Aria base (RAC primitives, not Radix)", () => {
    for (const name of ["button", "checkbox", "switch", "tabs"]) {
      expect(contentOf(name), name).toContain("react-aria-components");
      expect(contentOf(name), name).not.toContain("radix-ui");
    }
  });
});

describe("tailwind class reader", () => {
  it("reads spacing steps and arbitrary lengths", () => {
    expect(tailwindLength("9")).toBe(36);
    expect(tailwindLength("2.5")).toBe(10);
    expect(tailwindLength("[3px]")).toBe(3);
    expect(tailwindLength("[1.15rem]")).toBeCloseTo(18.4);
    expect(tailwindLength("full")).toBeUndefined();
  });

  it("skips conditional classes and takes md: as the desktop width", () => {
    expect(classDims("h-9 hover:h-10 has-data-[x]:pl-2 px-2.5")).toEqual({
      height: 36,
      paddingLeft: 10,
      paddingRight: 10,
    });
    expect(classDims("text-base md:text-sm").fontSize).toBe(14);
  });

  it("reads the Button size block of the source", () => {
    const sizes = cvaGroup(contentOf("button"), "size");
    expect(Object.keys(sizes)).toEqual([
      "default",
      "xs",
      "sm",
      "lg",
      "icon",
      "icon-xs",
      "icon-sm",
      "icon-lg",
    ]);
    expect(classDims(sizes.default)).toMatchObject({
      height: 36,
      gap: 6,
      paddingLeft: 10,
    });
    expect(classDims(sizes.xs)).toMatchObject({
      height: 24,
      gap: 4,
      fontSize: 12,
    });
    expect(classDims(sizes.sm).height).toBe(32);
    expect(classDims(sizes.lg).height).toBe(40);
  });

  it("reads the base classes of the other replaced types", () => {
    const literals = (name: string) => stringLiterals(contentOf(name));
    const find = (name: string, part: string) =>
      literals(name).find((value) => value.includes(part))!;
    // field box
    expect(classDims(find("input", "h-9"))).toMatchObject({
      height: 36,
      radius: 8,
      paddingLeft: 10,
      paddingTop: 4,
      fontSize: 14,
      borderWidth: 1,
    });
    expect(classDims(find("textarea", "min-h-16"))).toMatchObject({
      minHeight: 64,
      paddingTop: 8,
      radius: 8,
    });
    // checkbox · radio
    expect(classDims(find("checkbox", "size-4"))).toMatchObject({
      width: 16,
      radius: 4,
      borderWidth: 1,
    });
    expect(classDims(find("radio-group", "aspect-square"))).toMatchObject({
      width: 16,
      radius: 9999,
    });
    // badge
    expect(classDims(find("badge", "h-5"))).toMatchObject({
      height: 20,
      paddingLeft: 8,
      paddingTop: 2,
      radius: 26,
      fontSize: 12,
    });
    // card
    expect(classDims(find("card", "rounded-xl"))).toMatchObject({ radius: 14 });
  });
});
