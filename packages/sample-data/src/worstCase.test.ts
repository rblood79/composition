import { describe, expect, it } from "vitest";
import {
  WORST_CASE_TEXT,
  generateRows,
  generateWorstCaseRows,
  type SampleColumn,
} from "./index";

/** 규칙 종류를 고루 담은 컬럼 — 정상 행과 최악 행의 타입 대조용 */
const COLUMNS: readonly SampleColumn[] = [
  { key: "no", rule: { kind: "rowNumber" }, required: true },
  { key: "gender", rule: { kind: "gender" }, required: true },
  { key: "first", rule: { kind: "firstName", genderKey: "gender" } },
  { key: "last", rule: { kind: "lastName" } },
  { key: "name", rule: { kind: "fullName" }, required: true },
  { key: "email", rule: { kind: "email", firstKey: "first", lastKey: "last" } },
  { key: "phone", rule: { kind: "phone" } },
  { key: "address", rule: { kind: "address" } },
  { key: "company", rule: { kind: "company" } },
  { key: "product", rule: { kind: "productName" } },
  { key: "sku", rule: { kind: "sku" } },
  { key: "price", rule: { kind: "price", min: 1, max: 100 } },
  { key: "amount", rule: { kind: "amount" } },
  { key: "qty", rule: { kind: "int", min: 1, max: 9 } },
  { key: "ratio", rule: { kind: "decimal" } },
  { key: "active", rule: { kind: "boolean" } },
  { key: "birth", rule: { kind: "birthDate" } },
  { key: "age", rule: { kind: "age", birthDateKey: "birth" } },
  { key: "created", rule: { kind: "pastDate", withTime: true } },
  { key: "due", rule: { kind: "futureDate", withTime: false } },
  {
    key: "status",
    rule: { kind: "enum", values: ["open", "in progress", "done"] },
  },
  { key: "tags", rule: { kind: "list", values: ["a", "bb", "ccc"], max: 3 } },
  { key: "title", rule: { kind: "title" } },
  { key: "body", rule: { kind: "paragraph" } },
  { key: "photo", rule: { kind: "image" } },
  { key: "color", rule: { kind: "colorHex" } },
  { key: "lat", rule: { kind: "latitude" } },
  { key: "owner", rule: { kind: "reference", name: "users" } },
  {
    key: "meta",
    rule: {
      kind: "object",
      fields: [{ key: "note", rule: { kind: "sentence" } }],
    },
  },
  {
    key: "lines",
    rule: { kind: "array", min: 1, max: 4, item: { kind: "word" } },
  },
];

const USERS = ["u-1", "u-2", "u-3"];
const options = {
  count: 20,
  seed: "worst",
  references: { users: USERS },
} as const;

const kindOf = (value: unknown): string =>
  value === null ? "null" : Array.isArray(value) ? "array" : typeof value;

describe("generateWorstCaseRows — break-ui 어법의 최악 데이터 (현실 · schema 안)", () => {
  it("같은 컬럼 · seed 면 같은 행", () => {
    expect(generateWorstCaseRows(COLUMNS, options)).toEqual(
      generateWorstCaseRows(COLUMNS, options),
    );
  });

  it("값의 타입이 정상 생성과 같다 — 숫자 컬럼에 문자열을 넣지 않는다", () => {
    const normal = generateRows(COLUMNS, options).rows[0]!;
    const { rows } = generateWorstCaseRows(COLUMNS, options);
    for (const row of rows) {
      for (const column of COLUMNS) {
        const value = row[column.key];
        if (value === null) continue;
        expect(kindOf(value), `${column.key} = ${JSON.stringify(value)}`).toBe(
          kindOf(normal[column.key]),
        );
      }
    }
  });

  it("required 컬럼은 비지 않고, 빠진 필드 행이 있다", () => {
    const { rows } = generateWorstCaseRows(COLUMNS, options);
    for (const row of rows) {
      for (const column of COLUMNS.filter((c) => c.required)) {
        expect(row[column.key]).not.toBeNull();
      }
    }
    const optional = COLUMNS.filter((c) => !c.required);
    expect(rows.some((row) => optional.every((c) => row[c.key] === null))).toBe(
      true,
    );
  });

  it("목록 · 참조 값은 선언된 목록 안에서만 고른다", () => {
    const { rows } = generateWorstCaseRows(COLUMNS, options);
    for (const row of rows) {
      if (row.status !== null)
        expect(["open", "in progress", "done"]).toContain(row.status);
      if (row.owner !== null) expect(USERS).toContain(row.owner);
      if (row.tags !== null)
        for (const tag of row.tags as string[])
          expect(["a", "bb", "ccc"]).toContain(tag);
    }
  });

  it("목록 길이는 0 과 상한을 둘 다 낸다 — 빈 목록 · 꽉 찬 목록", () => {
    const { rows } = generateWorstCaseRows(COLUMNS, options);
    const lengths = rows
      .map((row) => row.tags)
      .filter(Array.isArray)
      .map((tags) => tags.length);
    expect(lengths).toContain(0);
    expect(lengths).toContain(3);
    const lines = rows
      .map((row) => row.lines)
      .filter(Array.isArray)
      .map((items) => items.length);
    expect(lines).toContain(1);
    expect(lines).toContain(4);
  });

  it("날짜 형식은 규칙을 따른다 — withTime 이면 ISO 시각, 아니면 YYYY-MM-DD", () => {
    const { rows } = generateWorstCaseRows(COLUMNS, options);
    for (const row of rows) {
      if (row.created !== null)
        expect(row.created).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/);
      if (row.due !== null) expect(row.due).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      if (row.birth !== null) expect(row.birth).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it("파생 값은 같은 행의 최악 값을 읽는다 — age 는 birthDate 에서, 나이 범위의 양 끝", () => {
    const { rows } = generateWorstCaseRows(COLUMNS, {
      ...options,
      count: 40,
    });
    const ages = rows
      .map((row) => row.age)
      .filter((age): age is number => typeof age === "number");
    for (const age of ages) {
      expect(age).toBeGreaterThanOrEqual(18);
      expect(age).toBeLessThanOrEqual(65);
    }
    expect(Math.min(...ages)).toBe(18);
    expect(Math.max(...ages)).toBe(65);
  });

  it("birthDate 의 maxAge · minAge 를 넘지 않는다 (Profiles 18~75)", () => {
    const columns: SampleColumn[] = [
      {
        key: "birth",
        rule: { kind: "birthDate", minAge: 18, maxAge: 75 },
        required: true,
      },
      {
        key: "age",
        rule: { kind: "age", birthDateKey: "birth" },
        required: true,
      },
    ];
    const { rows } = generateWorstCaseRows(columns, { count: 12, seed: 1 });
    const ages = rows.map((row) => row.age as number);
    expect(Math.min(...ages)).toBe(18);
    expect(Math.max(...ages)).toBe(75);
  });

  it("규칙에 범위가 있으면 그 범위 안의 양 끝을 낸다 — 숫자 min · max", () => {
    const columns: SampleColumn[] = [
      { key: "stars", rule: { kind: "int", min: 1, max: 5 }, required: true },
      {
        key: "price",
        rule: { kind: "price", min: 1, max: 100 },
        required: true,
      },
      { key: "free", rule: { kind: "int" }, required: true },
    ];
    const { rows } = generateWorstCaseRows(columns, { count: 20, seed: 1 });
    const stars = rows.map((row) => row.stars as number);
    expect(Math.min(...stars)).toBe(1);
    expect(Math.max(...stars)).toBe(5);
    for (const price of rows.map((row) => row.price as number)) {
      expect(price).toBeGreaterThanOrEqual(1);
      expect(price).toBeLessThanOrEqual(100);
    }
    // 범위가 없는 칸은 카탈로그의 극단값 (0 · 음수 · 큰 수)
    const free = rows.map((row) => row.free as number);
    expect(free).toContain(0);
    expect(Math.min(...free)).toBeLessThan(0);
    expect(Math.max(...free)).toBeGreaterThan(1_000_000);
  });

  it("날짜는 규칙의 창 안 — 과거 · 미래 · 구간", () => {
    const columns: SampleColumn[] = [
      {
        key: "past",
        rule: { kind: "pastDate", years: 1, withTime: true },
        required: true,
      },
      {
        key: "future",
        rule: { kind: "futureDate", days: 30, withTime: false },
        required: true,
      },
      {
        key: "between",
        rule: { kind: "dateBetween", from: "2020-01-01", to: "2020-12-31" },
        required: true,
      },
    ];
    const { rows } = generateWorstCaseRows(columns, { count: 12, seed: 1 });
    const now = Date.now();
    const DAY = 86_400_000;
    for (const row of rows) {
      const past = Date.parse(row.past as string);
      expect(past).toBeLessThanOrEqual(now);
      expect(past).toBeGreaterThanOrEqual(now - 367 * DAY);
      const future = Date.parse(row.future as string);
      expect(future).toBeGreaterThanOrEqual(now - DAY);
      expect(future).toBeLessThanOrEqual(now + 31 * DAY);
      expect((row.between as string) >= "2020-01-01").toBe(true);
      expect((row.between as string) <= "2020-12-31T23:59:59.999Z").toBe(true);
    }
    // 구간의 양 끝과 윤일이 나온다
    const between = rows.map((row) => (row.between as string).slice(0, 10));
    expect(between).toContain("2020-01-01");
    expect(between).toContain("2020-12-31");
    expect(between).toContain("2020-02-29");
  });

  it("화면의 빈 값 비율 (blankRate) 을 따른다 — required 는 비지 않는다", () => {
    const all = generateWorstCaseRows(COLUMNS, { ...options, blankRate: 1 });
    for (const row of all.rows) {
      for (const column of COLUMNS) {
        if (column.required) expect(row[column.key]).not.toBeNull();
        else expect(row[column.key], column.key).toBeNull();
      }
    }
  });

  it("행 수가 카탈로그 길이 이상이면 텍스트 카탈로그를 전부 지난다", () => {
    const columns: SampleColumn[] = [
      { key: "title", rule: { kind: "title" }, required: true },
    ];
    const { rows } = generateWorstCaseRows(columns, {
      count: WORST_CASE_TEXT.length,
      seed: 1,
    });
    expect(new Set(rows.map((row) => row.title))).toEqual(
      new Set(WORST_CASE_TEXT),
    );
  });

  it("식별자 · unique 값은 행마다 다르다 — 항목 key 로 쓰이는 값이 겹치지 않는다", () => {
    const columns: SampleColumn[] = [
      { key: "id", rule: { kind: "id", prefix: "usr_" }, required: true },
      { key: "sku", rule: { kind: "sku" }, required: true },
      { key: "account", rule: { kind: "accountNumber" }, required: true },
      { key: "email", rule: { kind: "email", unique: true }, required: true },
      {
        key: "username",
        rule: { kind: "username", unique: true },
        required: true,
      },
    ];
    const { rows } = generateWorstCaseRows(columns, { count: 40, seed: 1 });
    for (const column of columns) {
      const values = rows.map((row) => row[column.key]);
      expect(new Set(values).size, column.key).toBe(values.length);
    }
  });

  it("한 행 안에서 컬럼마다 다른 최악 값이 섞인다", () => {
    const columns: SampleColumn[] = [
      { key: "a", rule: { kind: "title" }, required: true },
      { key: "b", rule: { kind: "title" }, required: true },
    ];
    const { rows } = generateWorstCaseRows(columns, { count: 3, seed: 1 });
    for (const row of rows) expect(row.a).not.toBe(row.b);
  });
});
