/**
 * ADR-355 — the two tables only a chart reads (breakdown §8 · §11): a day's prices and how groups
 * overlap. No business of the world makes them, so each is made on its own, tied to no other table.
 */
import { generateWorstCaseRows } from "@composition/sample-data";
import { isoDay } from "./rowText";
import { code, date, money, number, PEOPLE } from "./fields";
import type { SampleConcepts, SampleRow, SampleText } from "./types";
import { DAY, type SampleWorld } from "./world";

const TONNES = { text: ["t", "t"] } as const;
/** (A price over several days is their average, never their sum.) */
const quote = (label: SampleText) => money(label, { aggregate: "mean" });

const PRICE_DAYS = { small: 30, medium: 60, large: 250 } as const;

/** One material's prices, a working day a row, up to the world's date. */
function priceRows({ input, now, stream }: SampleWorld): SampleRow[] {
  if (input.size === "structure") return [];
  const random = stream("prices");
  // (A tonne of copper, in steps of what such a price is quoted in.)
  const [first, step] = input.locale === "ko" ? [13_500_000, 1000] : [9450, 1];
  const days: number[] = [];
  for (let day = now; days.length < PRICE_DAYS[input.size]; day -= DAY)
    if (![0, 6].includes(new Date(day).getUTCDay())) days.unshift(day);
  const one = (spread: number) => random.float(-spread, spread, 5);
  let close = 1;
  let drift = one(0.004);
  return days.map((day, index) => {
    // (It turns every few weeks, and never leaves the range it began in.)
    if (index % 15 === 14)
      drift = close > 1.25 ? -0.004 : close < 0.8 ? 0.004 : one(0.006);
    const open = close * (1 + one(0.005));
    close = open * (1 + drift + one(0.014));
    const high = Math.max(open, close) * (1 + random.float(0, 0.009, 5));
    const low = Math.min(open, close) * (1 - random.float(0, 0.009, 5));
    const price = (value: number) => Math.round((first * value) / step) * step;
    return {
      date: isoDay(day),
      open: price(open),
      high: price(high),
      low: price(low),
      close: price(close),
      volume: Math.round(
        random.int(900, 2600) * (1 + 20 * Math.abs(close / open - 1)),
      ),
    };
  });
}

const GROUPS: readonly SampleText[] = [
  ["Electrical", "전기"],
  ["Mechanical", "기계"],
  ["Safety", "안전"],
];
/** How many hold exactly none, one, two or all three. */
const PEOPLE_BY_COUNT: readonly (readonly [least: number, most: number])[] = [
  [0, 0],
  [9, 16],
  [3, 6],
  [1, 3],
];
const HOLDERS = { small: 1, medium: 4, large: 20 } as const;

/** Who holds which licences: a group's size counts those who hold another too. */
function overlapRows({ input, stream }: SampleWorld): SampleRow[] {
  if (input.size === "structure") return [];
  const random = stream("overlaps");
  const scale = HOLDERS[input.size];
  // (People by exactly what they hold — a bit a licence: counted once, whatever is added up.)
  const exactly = [0, 1, 2, 3, 4, 5, 6, 7].map((held) => {
    const [least, most] =
      PEOPLE_BY_COUNT[[1, 2, 4].filter((bit) => held & bit).length]!;
    return random.int(least * scale, most * scale);
  });
  return [1, 2, 4, 3, 5, 6, 7].map((group) => ({
    sets: GROUPS.filter((_, index) => group & (1 << index))
      .map((name) => name[input.locale === "ko" ? 1 : 0])
      .join(" & "),
    size: exactly.reduce(
      (sum, count, held) => ((held & group) === group ? sum + count : sum),
      0,
    ),
  }));
}

/** Each is a whole of its own (`chartTable`). */
export const SAMPLE_CHART_TABLES: Readonly<Record<string, SampleConcepts>> = {
  prices: {
    tables: {
      prices: {
        name: ["Material prices", "원자재 시세"],
        description: [
          "A day's open, high, low and close of copper, a tonne",
          "구리 1톤의 하루 시가 · 고가 · 저가 · 종가와 거래량",
        ],
        keyField: "§prices.date",
        fields: {
          date: date(["Date", "일자"], { required: true }),
          open: quote(["Open", "시가"]),
          high: quote(["High", "고가"]),
          low: quote(["Low", "저가"]),
          close: quote(["Close", "종가"]),
          volume: number(["Volume", "거래량"], {
            aggregate: "sum",
            unit: TONNES,
          }),
        },
      },
    },
    rows: (world) => ({ prices: priceRows(world) }),
  },
  overlaps: {
    tables: {
      overlaps: {
        name: ["Licence overlap", "자격 보유 겹침"],
        description: [
          "How many people hold a licence, and how many hold several",
          "자격마다의 인원과 여러 자격을 함께 가진 인원",
        ],
        keyField: "§overlaps.sets",
        fields: {
          sets: code(["Licences", "자격"]),
          // (Who holds two is in three of the rows.)
          size: number(["People", "인원"], { aggregate: "none", unit: PEOPLE }),
        },
      },
    },
    rows: (world) => ({ overlaps: overlapRows(world) }),
  },
};

export interface ChartTableOptions {
  /** How often a cell that is not the key is left out, 0 ~ 1. */
  readonly blankRate?: number;
  /** In place of the numbers, the ones that break a screen: 0, negative, very large (development). */
  readonly worstCase?: boolean;
}
/**
 * A chart's table as `buildSampleChange` `base` takes it. Gaps and worst values are made here only:
 * in a world they would undo what its tables say of each other (breakdown §12).
 */
export function chartTable(
  name: string,
  { blankRate = 0, worstCase = false }: ChartTableOptions = {},
): SampleConcepts {
  const { tables, rows } = SAMPLE_CHART_TABLES[name]!;
  const { keyField, fields } = tables[name]!;
  const others = Object.keys(fields).filter(
    (key) => keyField !== `§${name}.${key}`,
  );
  return {
    tables,
    rows: (world) => {
      const made = rows(world)[name]!;
      if (import.meta.env.DEV && worstCase) {
        const worst = generateWorstCaseRows(
          others.map((key) => ({ key, rule: { kind: "amount" } })),
          { count: made.length, seed: world.input.seed, blankRate },
        ).rows;
        return { [name]: made.map((row, at) => ({ ...row, ...worst[at] })) };
      }
      const random = world.stream(`${name}-blanks`);
      return {
        [name]: made.map((row) =>
          Object.fromEntries(
            Object.entries(row).filter(
              ([key]) => !others.includes(key) || !random.bool(blankRate),
            ),
          ),
        ),
      };
    },
  };
}
