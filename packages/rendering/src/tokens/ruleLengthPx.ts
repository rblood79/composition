// rule 길이 값의 px 계산 — tokenResolver.ts 와 ruleLength.ts 가 같이 쓴다.
// ruleLength.ts 에 두면 두 파일이 서로를 import 한다.
import type { TokenRef } from "../types/token.types";

/** One scaled term of a length ref: the base token × the ratio (the touch ratio on the touch set). */
export interface RuleLengthTerm {
  base: TokenRef;
  ratio: number;
  ratioText: string;
  touch?: { ratio: number; ratioText: string };
}

export const NUM = String.raw`-?\d+(?:\.\d+)?`;

export const TERM = new RegExp(
  `^([a-z]+\\.[A-Za-z0-9.-]+?)\\*(${NUM})\\/(\\d+(?:\\.\\d+)?)(?:~(${NUM})\\/(\\d+(?:\\.\\d+)?))?([+-]\\d+(?:\\.\\d+)?)?$`,
);

/**
 * `{length.<term>[+<term>…][±<px>]}` → its terms and px offset, else `undefined`. A term is
 * `<base>*<a>/<b>[~<c>/<d>]` (a negative `a` subtracts); the px offset follows the last term. ADR-295 Phase
 * 3c-3b: a length of several bases — a SearchField's text start (height / 2 + the font's line + 6/14 em), a
 * field button's room (the end inset + its square + 10/14 em).
 */
export function parseRuleLengthTerms(
  ref: string,
): { terms: RuleLengthTerm[]; add: number } | undefined {
  const body = /^\{length\.([^{}]+)\}$/.exec(ref)?.[1];
  if (!body) return undefined;
  const terms: RuleLengthTerm[] = [];
  let add = 0;
  const parts = body.split("+");
  for (const [index, part] of parts.entries()) {
    const match = TERM.exec(part);
    if (!match) {
      // (A trailing positive px offset: `…+12`.)
      if (
        index === parts.length - 1 &&
        index > 0 &&
        /^\d+(?:\.\d+)?$/.test(part)
      ) {
        add += Number(part);
        continue;
      }
      return undefined;
    }
    const [, base, a, b, c, d, offset] = match;
    if (offset !== undefined) {
      if (index !== parts.length - 1) return undefined;
      add += Number(offset);
    }
    terms.push({
      base: `{${base}}` as TokenRef,
      ratio: Number(a) / Number(b),
      ratioText: `${a} / ${b}`,
      ...(c !== undefined && d !== undefined
        ? { touch: { ratio: Number(c) / Number(d), ratioText: `${c} / ${d}` } }
        : {}),
    });
  }
  return terms.length ? { terms, add } : undefined;
}

/** The device-set flag of the size map (`{size.device.touch}` — 0 desktop, 1 touch). */
export const DEVICE_TOUCH_REF = "{size.device.touch}" as TokenRef;

/** A length ref's px in the maps `resolve` reads (`resolveToken`), else `undefined`. */
export function ruleLengthPx(
  ref: string,
  resolve: (ref: TokenRef) => unknown,
): number | undefined {
  const parsed = parseRuleLengthTerms(ref);
  if (!parsed) return undefined;
  const touch = resolve(DEVICE_TOUCH_REF) === 1;
  let total = parsed.add;
  for (const term of parsed.terms) {
    const base = resolve(term.base);
    if (typeof base !== "number") return undefined;
    total += base * (touch && term.touch ? term.touch.ratio : term.ratio);
  }
  return total;
}
