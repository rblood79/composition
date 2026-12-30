import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { CODE_FONT_STACK } from "@composition/rendering";
import { describe, expect, it } from "vitest";
import { COMPONENT_RULES_TABLE } from "../generated/componentRulesTable";
import {
  catalogCssFontFamily,
  DEFAULT_FONT_FAMILY,
} from "../runtime/fontDefaults";

/**
 * Code · Kbd draw the code font (Monoplex KR — a file of this repository, the face the Canvas and the DOM both
 * load) in both consumers: the variant's family is what the Canvas draws, the root selector's is what the DOM
 * draws (사용자 결정 2026-12-30 「빌더의 monospace 기본폰트는 Monoplex KR」 — 2026-12-22 의 「Source Code Pro」 를
 * 대신한다: 그 face 는 Adobe 서버에만 있어 폐쇄망에서 그려지지 않았다).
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
    it(`${type}: the Canvas and the DOM draw the code font`, () => {
      const rule = COMPONENT_RULES_TABLE[type]!;
      const variant = rule.variants[rule.defaultVariant!] as {
        fontFamily?: string;
      };
      expect(variant.fontFamily).toBe(CODE_FONT_STACK);
      const root = (
        rule.structure as unknown as {
          composition: {
            rootSelectors: Record<string, { styles: Record<string, string> }>;
          };
        }
      ).composition.rootSelectors["&"]!.styles;
      // (a glyph the code font lacks takes the default family before the generic — the Canvas's fallback)
      const dom = catalogCssFontFamily(CODE_FONT_STACK);
      expect(dom.startsWith(CODE_FONT_STACK.replace(/, monospace$/, ""))).toBe(
        true,
      );
      expect(dom.indexOf(DEFAULT_FONT_FAMILY)).toBeLessThan(
        dom.indexOf("monospace"),
      );
      expect(root["font-family"]).toBe(dom);
      expect(generated(type)).toContain(`font-family: ${dom};`);
    });
  }
});
