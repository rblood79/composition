import { describe, expect, it } from "vitest";
import {
  readEncoded,
  readEncodedText,
  writeEncoded,
} from "../../../collections/intake/encoding";
import {
  parseJsonLossless,
  parseJsonLosslessWithSource,
  rawJsonNumber,
  stringifyJsonLossless,
} from "../../../collections/intake/parseJsonLossless";
import { catalogWaterfallLanes } from "../../runtime/waterfall";
import { rng, seeds, type Rng } from "./rng";

/**
 * Invariants of pure value functions that two consumers must agree on.
 *
 * J1 the scanning big-integer JSON parse equals the reviver (`context.source`) parse on any JSON
 * J2 `stringifyJsonLossless` writes the same text with and without `JSON.rawJSON`
 * J3 a stored `bigInt` value goes out as valid JSON that reads back to the same stored value,
 *    and the JSON and text intake paths store the same value. Was REFUTED (F4) — fixed.
 * W1 the DOM waterfall (`catalogWaterfallLanes`, f64) puts every item in the same column as the
 *    engine's `masonry_lanes` (Rust, f32). Was REFUTED (F5) at the 1px tie — fixed (f32 sums).
 */

const BIG = [
  "9007199254740993",
  "-9007199254740993",
  "12345678901234567890",
  "9007199254740991",
];

function randomJson(r: Rng, depth = 0): string {
  const scalar = () =>
    r.pick([
      () => String(r.int(1000) - 500),
      () => r.pick(BIG),
      () => `${r.int(100)}.${r.int(100)}`,
      () => `${r.int(9) + 1}e${r.int(30)}`,
      () => `12345678901234567${r.int(10)}e0`,
      () => "-0",
      () =>
        JSON.stringify(
          r.pick([
            "",
            'a"b',
            "\\",
            '\\"',
            "9007199254740993",
            "x y",
            '12345678901234567890 " 1',
          ]),
        ),
      () => r.pick(["true", "false", "null"]),
    ])();
  if (depth > 3 || r.chance(0.4)) return scalar();
  const ws = () => r.pick(["", " ", "\n", "\t "]);
  const n = r.int(4);
  if (r.chance(0.5))
    return `[${ws()}${Array.from({ length: n }, () => randomJson(r, depth + 1)).join(`,${ws()}`)}${ws()}]`;
  return `{${Array.from({ length: n }, (_, i) => `${ws()}${JSON.stringify(r.pick(["k", "12345678901234567890", 'a\\"', `k${i}`]) + i)}${ws()}:${ws()}${randomJson(r, depth + 1)}`).join(",")}}`;
}

describe("J — big-integer JSON", () => {
  it("J1 scanning parse ≡ reviver parse (random JSON texts)", () => {
    let count = 0;
    for (const seed of seeds(4000)) {
      const text = randomJson(rng(seed));
      expect(parseJsonLossless(text), text).toEqual(
        parseJsonLosslessWithSource(text),
      );
      count++;
    }
    expect(count).toBeGreaterThan(0);
  });

  it("J2 rawJSON and fallback stringify write the same text", () => {
    const rawJson = (JSON as { rawJSON?: (text: string) => unknown }).rawJSON;
    expect(rawJson).toBeTypeOf("function");
    for (const seed of seeds(2000, 10_000)) {
      const r = rng(seed);
      const value = {
        id: rawJsonNumber(r.pick(BIG).replace(/^-/, r.chance(0.5) ? "-" : "")),
        list: [rawJsonNumber(String(r.int(1e6))), "s", 1],
        text: r.pick(["", 'a"b', "__composition_raw_"]),
      };
      expect(stringifyJsonLossless(value, undefined)).toBe(
        stringifyJsonLossless(value, rawJson),
      );
    }
  });

  it("J3 canonical stored bigInt values round-trip (control: no leading zeros)", () => {
    const encoding = { kind: "bigInt" } as const;
    for (const stored of ["0", "7", "-7", ...BIG]) {
      const body = stringifyJsonLossless({
        id: writeEncoded(encoding, stored),
      });
      const back = readEncoded(
        encoding,
        (parseJsonLossless(body) as { id: unknown }).id,
      );
      expect(back, stored).toEqual({ ok: true, value: stored });
    }
  });

  it('F4a (fixed) a JSON bigInt "007" is stored as "7", and an old stored "007" leaves as valid JSON', () => {
    const encoding = { kind: "bigInt" } as const;
    expect(readEncoded(encoding, "007")).toEqual({ ok: true, value: "7" });
    expect(readEncoded(encoding, "-0")).toEqual({ ok: true, value: "0" });
    const body = stringifyJsonLossless({ id: writeEncoded(encoding, "007") });
    expect(JSON.parse(body)).toEqual({ id: 7 });
  });

  it('F4b (fixed) the JSON and text intake paths store "007" alike', () => {
    const encoding = { kind: "bigInt" } as const;
    expect(readEncoded(encoding, "007")).toEqual(
      readEncodedText(encoding, "007"),
    );
  });
});

/**
 * The engine's `masonry_lanes` (packages/engine/src/tree.rs), line for line, in f32 arithmetic
 * (`Math.fround` after every operation). Verified against the compiled Rust function on 20,000
 * random cases during the search (scratch harness): the port and Rust agreed on all of them.
 */
function engineLanes(
  extents: readonly (readonly [number, number, number])[],
  cols: number,
  rowGap: number,
): number[] {
  const f = Math.fround;
  const heights = new Array<number>(Math.max(1, cols)).fill(0);
  return extents.map(([mt, h, mb]) => {
    let min = Infinity;
    for (const v of heights) min = Math.min(min, v);
    const limit = f(min + 1);
    const found = heights.findIndex((v) => v <= limit);
    const lane = found < 0 ? 0 : found;
    heights[lane] = f(
      f(f(f(heights[lane]! + f(mt)) + f(h)) + f(mb)) + f(rowGap),
    );
    return lane;
  });
}

describe("W — waterfall columns, DOM vs engine", () => {
  it("W1 agree on integer extents (exact in both precisions)", () => {
    for (const seed of seeds(3000, 20_000)) {
      const r = rng(seed);
      const cols = 1 + r.int(5);
      const gap = r.pick([0, 8, 16]);
      const extents = Array.from(
        { length: 1 + r.int(14) },
        () => [r.int(5), r.int(400), r.int(5)] as const,
      );
      expect(catalogWaterfallLanes(extents, cols, gap)).toEqual(
        engineLanes(extents, cols, gap),
      );
    }
  });

  it("F5 (fixed) agree on sub-pixel heights at the 1px tie (shrunk from a random search)", () => {
    // Before the last card: column 1 = 137.7 (17.8 + 119.9), column 2 = 136.7 — 1px apart, the
    // tie tolerance. f64 sums column 1 to 137.70000000000002 (> 136.7 + 1, not a tie → column 2);
    // f32 rounds it to the tie → column 1 (leftmost). Before the fix the DOM summed in f64 and put
    // the card in column 2 while the Canvas put it in column 1.
    const extents = [
      [0, 99.9, 0],
      [0.5, 1.3, 0],
      [0, 120.7, 0],
      [0, 99.9, 0],
      [4, 99.9, 0],
      [0, 100, 0],
      [0, 120.7, 0],
      [0, 99.9, 0],
    ] as const;
    expect(engineLanes(extents, 4, 16)).toEqual([0, 1, 2, 3, 1, 0, 3, 1]);
    expect(catalogWaterfallLanes(extents, 4, 16)).toEqual(
      engineLanes(extents, 4, 16),
    );
  });
});
