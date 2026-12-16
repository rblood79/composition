import { describe, expect, it } from "vitest";
import type { TokenRef } from "../../types/token.types";
import {
  defineRuleLengthForms,
  em,
  isFilledSizeKey,
  ofHeight,
  ruleSizeLengthRef,
  scaled,
} from "../ruleLength";

// ADR-348 — a size block that leaves out a key reads the rule's default size, on the same block object.
// The oracle is what a reader of the block gets (the value, the length ref) — not the fill's own state.

const resolve = (ref: TokenRef) => (String(ref).includes("text-sm") ? 14 : 20);

const rule = (sizes: Record<string, object>, defaultSize?: string) => ({
  ...(defaultSize ? { defaultSize } : {}),
  sizes,
});

describe("ADR-348 fill of a size left out of a key", () => {
  it("gives the omitted key the default size's value and keeps its length ref and getter", () => {
    const M = {
      height: "{size.height.M}",
      fontSize: "{typography.text-sm}",
      gap: em(6, 14, [8, 17]),
      borderRadius: "{radius.md}",
    };
    const S = { height: "{size.height.S}", fontSize: "{typography.text-xs}" };
    defineRuleLengthForms({ R: rule({ M, S }) }, resolve);
    // value and ref are the default size's — `em` is not rebased on S's own (smaller) font
    expect((S as Record<string, unknown>).gap).toBe(14);
    expect(ruleSizeLengthRef(S, "gap")).toBe(ruleSizeLengthRef(M, "gap"));
    expect(ruleSizeLengthRef(S, "gap")).toContain("text-sm");
    expect((S as Record<string, unknown>).borderRadius).toBe("{radius.md}");
    expect(Object.keys(S)).toContain("gap");
    expect(isFilledSizeKey(S, "gap")).toBe(true);
    expect(isFilledSizeKey(S, "fontSize")).toBe(false);
    // the default size is untouched
    expect(isFilledSizeKey(M, "gap")).toBe(false);
  });

  it("a stated 0 or a stated value is the block's own", () => {
    const M = { gap: scaled(8), borderWidth: "{border.width.thin}" };
    const S = { gap: 0 };
    defineRuleLengthForms({ R: rule({ M, S }) }, resolve);
    expect((S as Record<string, unknown>).gap).toBe(0);
    expect(ruleSizeLengthRef(S, "gap")).toBeUndefined();
    expect(isFilledSizeKey(S, "gap")).toBe(false);
    expect((S as Record<string, unknown>).borderWidth).toBe(
      "{border.width.thin}",
    );
  });

  it("a relative form on a size that leaves out its base reads the default size's base", () => {
    const M = { fontSize: "{typography.text-sm}", height: "{size.height.M}" };
    const S = { gap: em(6, 14), paddingX: ofHeight(3, 8) };
    expect(() =>
      defineRuleLengthForms({ R: rule({ M, S }) }, resolve),
    ).not.toThrow();
    expect(ruleSizeLengthRef(S, "gap")).toContain("text-sm");
    expect(ruleSizeLengthRef(S, "paddingX")).toContain("size.height.M");
  });

  it("without the base on either size the form throws (the validator refuses it first — V10)", () => {
    const M = { height: "{size.height.M}" };
    const S = { gap: em(6, 14) };
    expect(() => defineRuleLengthForms({ R: rule({ M, S }) }, resolve)).toThrow(
      /em needs/,
    );
  });

  it("fills a part block left out whole, and inside one stated in part", () => {
    const M = { indicator: { dotSize: scaled(10), gap: 4 } };
    const XL = {};
    const L = { indicator: { gap: 6 } };
    defineRuleLengthForms({ R: rule({ M, L, XL }) }, resolve);
    const xl = XL as { indicator: { dotSize: number } };
    expect(xl.indicator).toBe(M.indicator);
    expect(ruleSizeLengthRef(xl.indicator, "dotSize")).toBe(
      ruleSizeLengthRef(M.indicator, "dotSize"),
    );
    const l = L as { indicator: { dotSize: number; gap: number } };
    expect(l.indicator.gap).toBe(6);
    expect(l.indicator.dotSize).toBe(M.indicator.dotSize);
  });

  it("takes the rule's own default size as the source, not M", () => {
    const A = { fontSize: "{typography.text-sm}", gap: 3 };
    const B = { fontSize: "{typography.text-xs}" };
    defineRuleLengthForms({ R: rule({ A, B }, "A") }, resolve);
    expect((B as Record<string, unknown>).gap).toBe(3);
  });

  it("a rule without its default size block fills nothing", () => {
    const S = { gap: 2 };
    const L = {};
    defineRuleLengthForms({ R: rule({ S, L }) }, resolve);
    expect("gap" in L).toBe(false);
  });

  it("a block shared by two rules is filled from the first source and refuses a different one", () => {
    const shared = { fontSize: "{typography.text-xs}" };
    const first = { fontSize: "{typography.text-sm}", gap: 3 };
    const second = { fontSize: "{typography.text-sm}", gap: 5 };
    defineRuleLengthForms({ A: rule({ M: first, S: shared }) }, resolve);
    expect((shared as Record<string, unknown>).gap).toBe(3);
    // (the same source again — the second pass is a no-op)
    expect(() =>
      defineRuleLengthForms({ A: rule({ M: first, S: shared }) }, resolve),
    ).not.toThrow();
    expect(() =>
      defineRuleLengthForms({ B: rule({ M: second, S: shared }) }, resolve),
    ).toThrow(/shared by two rules/);
  });
});
