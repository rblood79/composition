import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { SPECTRUM_CODE_STACK } from "@composition/rendering";
import { describe, expect, it } from "vitest";
import { COMPONENT_RULES_TABLE } from "../generated/componentRulesTable";
import {
  catalogCssFontFamily,
  DEFAULT_FONT_FAMILY,
} from "../runtime/fontDefaults";

/**
 * Code · Kbd draw the S2 code font (`source-code-pro` — S2 `font: 'code'`, the face the Canvas and the DOM both
 * load) in both consumers: the variant's family is what the Canvas draws, the root selector's is what the DOM
 * draws (사용자 결정 2026-12-22 「Source Code Pro」 — the rule had named a font no consumer loads, so both drew the
 * page font).
 */
const generated = (name: string) =>
  readFileSync(
    fileURLToPath(
      new URL(`../../components/styles/generated/${name}.css`, import.meta.url),
    ),
    "utf8",
  );

describe("Code · Kbd font", () => {
  for (const type of ["Code", "Kbd"] as const) {
    it(`${type}: the Canvas and the DOM draw the S2 code font`, () => {
      const rule = COMPONENT_RULES_TABLE[type]!;
      const variant = rule.variants[rule.defaultVariant!] as {
        fontFamily?: string;
      };
      expect(variant.fontFamily).toBe(SPECTRUM_CODE_STACK);
      const root = (
        rule.structure as unknown as {
          composition: {
            rootSelectors: Record<string, { styles: Record<string, string> }>;
          };
        }
      ).composition.rootSelectors["&"]!.styles;
      // (a glyph the code font lacks takes the default family before the generic — the Canvas's fallback)
      const dom = catalogCssFontFamily(SPECTRUM_CODE_STACK);
      expect(
        dom.startsWith(SPECTRUM_CODE_STACK.replace(/, monospace$/, "")),
      ).toBe(true);
      expect(dom.indexOf(DEFAULT_FONT_FAMILY)).toBeLessThan(
        dom.indexOf("monospace"),
      );
      expect(root["font-family"]).toBe(dom);
      expect(generated(type)).toContain(`font-family: ${dom};`);
    });
  }
});
