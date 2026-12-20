/**
 * X 의 식이 낸 길이는 터치 기기에서도 식이어야 한다: 기본 rule 과 다르게 적은 값은 길이 식(`$length` ·
 * `{length.…}`)이고, 고정 px 문자열이나 맨 숫자가 아니다.
 */
import { describe, expect, it } from "vitest";
import { storedRuleOf } from "../authoring";
import { designSystemGeneratedSheets } from "../css";
import { FORMULA_DESIGN_SYSTEM } from "../formula";
import { hydrateDesignSystem } from "../hydrate";
import { FORMULA_RULES } from "../formula/rules";

/** 길이가 아닌 값 (비율 · 배수). */
const RATIO_KEYS = new Set(["trackWidthEm", "lineHeight"]);

/** The non-zero px literals of a CSS value. */
const pxLiterals = (value: unknown): string[] =>
  typeof value === "string"
    ? (value.match(/(?<![\w.])-?\d+(\.\d+)?px/g) ?? []).filter(
        (px) => px !== "0px",
      )
    : [];

function fixed(
  value: unknown,
  base: unknown,
  path: string,
  out: string[],
): void {
  if (typeof value === "string") {
    // (a px literal the default's own string has — a Switch thumb's `- 1px` hairline — is not the formula's)
    const inBase = new Set(pxLiterals(base));
    if (value !== base && pxLiterals(value).some((px) => !inBase.has(px)))
      out.push(`${path} = ${value}`);
    return;
  }
  if (typeof value === "number") {
    const key = path.slice(path.lastIndexOf(".") + 1);
    if (value !== base && value !== 0 && !RATIO_KEYS.has(key))
      out.push(`${path} = ${value}`);
    return;
  }
  if (typeof value !== "object" || value === null || "$length" in value) return;
  for (const [key, item] of Object.entries(value))
    fixed(
      item,
      (base as Record<string, unknown> | undefined)?.[key],
      `${path}.${key}`,
      out,
    );
}

describe("X — 식이 낸 길이는 기기 배율을 따른다", () => {
  it("기본과 다른 값에 고정 px · 맨 숫자가 없다", () => {
    const out: string[] = [];
    for (const [type, rule] of Object.entries(FORMULA_RULES))
      fixed(rule, storedRuleOf(type), type, out);
    expect(out).toEqual([]);
  });

  it("생성 CSS 에 안 풀린 길이 식이 남지 않는다", () => {
    const result = hydrateDesignSystem(FORMULA_DESIGN_SYSTEM);
    if (!result.ok) throw new Error("design system invalid");
    const left = [...designSystemGeneratedSheets(result.set)].flatMap(
      ([type, css]) =>
        (css.match(/\{length\.[^{}]*\}/g) ?? []).map((ref) => `${type} ${ref}`),
    );
    expect(left).toEqual([]);
  });
});
