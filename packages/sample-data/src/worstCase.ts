/**
 * 최악 데이터 — break-ui (emilkowalski/skills, MIT) 어법을 이 생성기 규칙에 옮긴 것.
 *
 * 데모 데이터는 화면이 좋아 보이게 고른 값이다 (한 줄에 들어가는 이름 · 구분 기호가 필요 없는 수 ·
 * 다 채워진 선택 필드). 여기서는 같은 컬럼 규칙으로 **현실에 있는 최악 값**을 낸다:
 * 긴 이름 · 한 글자 이름 · 끊을 곳 없는 토큰 · 한글 장문 · 이모지 ZWJ · 줄바꿈 · 0 · 음수 · 큰 수 ·
 * 윤일 · 먼 과거와 미래 · 빈 목록 · 꽉 찬 목록 · 깨진 이미지 · 극단 비율 이미지 · 빠진 필드.
 *
 * 규칙 세 가지:
 * - **현실 값만** — 무의미한 반복 문자열을 쓰지 않는다. 실제로 있는 이름 · 주소 · 회사 이름의 모양이다.
 * - **타입은 정상 생성과 같다** — 숫자 컬럼은 숫자, 날짜 형식은 규칙 (`withTime`) 을 따른다.
 *   required 컬럼은 비지 않고, 목록 · 참조 값은 선언된 목록 안에서만 고른다.
 * - **결정적 회전** — 행 번호 + 컬럼 번호로 카탈로그를 돈다. 행이 카탈로그 길이만큼 있으면 전부 지나고,
 *   한 행 안에서는 컬럼마다 다른 값이 섞인다 (실제 데이터처럼). PRNG 는 정상 생성으로 돌아가는 규칙
 *   (식별자 · 불리언 · 파생 값) 에만 쓴다.
 *
 * 정상 생성 (`generateRows`) 은 이 모듈을 거치지 않는다 — 같은 생성 조건이면 같은 출력 (ADR-220 HC1) 이
 * 구조로 유지된다. 소비처는 개발 전용 경로뿐이다 (Data 패널 preset 의 개발용 선택지 · `/evaluate`).
 */

import { createGenerators } from "./generators";
import type {
  GeneratedRows,
  GenerateRowsOptions,
  SampleColumn,
  SampleRowContext,
  SampleRule,
} from "./rules";
import { generateValue } from "./rules";

/** 제목 · 문장 · 상품명 등 일반 텍스트 */
export const WORST_CASE_TEXT: readonly string[] = [
  "A",
  "Supercalifragilisticexpialidocious-Ultra-Pro-Max-Edition-2026",
  "고객 요청에 따라 배송지를 변경했으나 물류 센터 재고가 부족해 두 번에 나누어 발송될 예정입니다",
  "👩‍👩‍👧‍👦 Family plan",
  "첫 줄\n둘째 줄",
  "https://example.com/reports/2026/q4/regional-breakdown-final-v12-approved.pdf",
  "  앞뒤 공백  ",
  "Quarterly revenue forecast for the Asia-Pacific region, including currency adjustments",
];

const FIRST_NAMES = [
  "Jo",
  "Aleksandra",
  "하늘별님구름햇님보다사랑스러우리",
  "María-José",
  "Zoë 🌸",
];
const LAST_NAMES = [
  "O",
  "Wiśniewska-Kowalczyk",
  "남궁",
  "O'Brien",
  "Carreño Quiñones",
];
const FULL_NAMES = [
  "Jo",
  "Aleksandra Wiśniewska-Kowalczyk",
  "박하늘별님구름햇님보다사랑스러우리",
  "María-José Carreño Quiñones",
  "O'Brien",
  "Zoë 🌸",
];
const EMAILS = [
  "bartholomew.fitzgerald@northwind-industries-holdings.example.com",
  "a@b.co",
  "o'reilly+billing@example.co.uk",
  "very.long.local.part.without.any.break@example.com",
];
const USERNAMES = ["jo", "aleksandra_wisniewska_kowalczyk_2026", "o'brien"];
const PASSWORDS = [
  "a",
  "correct horse battery staple correct horse battery staple",
];
const URLS = [
  "http://a.co",
  "https://example.com/very/long/path/without/any/break?ref=abcdefghijklmnopqrstuvwxyz0123456789",
];
const PHONES = [
  "112",
  "+82 10-1234-5678 ext. 1234",
  "+1 (800) 555-0199 ext. 98765",
];
const ADDRESSES = [
  "1",
  "Llanfairpwllgwyngyllgogerychwyrndrobwllllantysiliogogogoch",
  "서울특별시 강남구 테헤란로 152 강남파이낸스센터 37층 3701호",
  "Apartment 4B, 1600 Pennsylvania Avenue Northwest, Washington, District of Columbia 20500",
];
const PLACES = [
  "Y",
  "Llanfairpwllgwyngyllgogerychwyrndrobwllllantysiliogogogoch",
  "세종특별자치시",
  "Saint-Rémy-de-Provence",
];
const COMPANIES = [
  "X",
  "International Business Machines Corporation Holdings (Asia Pacific) Pte. Ltd.",
  "주식회사 한국에너지기술연구원부설국가핵융합연구소",
  "O'Reilly & Associates, Inc.",
];
/**
 * 식별자 모양 — 짧은 수 · 0 으로 채운 긴 번호 · 비ASCII 접두. 행 번호를 넣어 행마다 다르다 — `id` 는 바인딩
 * 항목 key 의 폴백이라 겹치면 생성기가 만든 key 충돌을 컴포넌트 결함으로 잘못 읽게 된다.
 */
const CODE_SHAPES: readonly ((n: number, prefix: string) => string)[] = [
  (n, prefix) => `${prefix}${n}`,
  (n, prefix) => `${prefix}ORD-2026-${String(n).padStart(21, "0")}`,
  (n, prefix) => `${prefix}SKU_ÜBER-LANG-ARTIKEL-${String(n).padStart(7, "0")}`,
];

/** `unique` 규칙 — 같은 모양에 행 번호를 붙여 겹치지 않게 (PRNG 없이) */
function uniqueEmail(email: string, n: number): string {
  const at = email.lastIndexOf("@");
  return `${email.slice(0, at)}.${n}${email.slice(at)}`;
}
const PARAGRAPHS = [
  "A",
  `${"고객 문의 내용이 길게 이어집니다. ".repeat(12).trim()}`,
  "첫 줄\n\n둘째 단락\n셋째 줄",
  "Supercalifragilisticexpialidocious-Ultra-Pro-Max-Edition-2026-without-any-space-to-break",
];

const INTS = [0, 1, -42, 1_234_567_890, 999_999];
const DECIMALS = [0, 0.01, -1234.56, 98_765_432.1, 0.000001];
const PRICES = [0, 0.01, 99_999_999.99, 1234.5678];
const AMOUNTS = [0, -1234.56, 98_765_432.1, 0.01];
const LATITUDES = [90, -90, 0];
const LONGITUDES = [180, -180, 0];

/** 날짜 — 먼 과거 · 윤일 · 세기말 자정 직전 · 먼 미래 (규칙의 창 안에 드는 것만 쓴다) */
const DATES = [
  "1900-01-01T00:00:00.000Z",
  "2024-02-29T12:00:00.000Z",
  "1999-12-31T23:59:59.000Z",
  "2099-12-31T00:00:00.000Z",
];
const DAY = 86_400_000;

const IMAGES = [
  "https://picsum.photos/id/99999/400/300",
  "https://picsum.photos/seed/worst-wide/2000/200",
  "https://picsum.photos/seed/worst-tall/200/2000",
];
const COLOR_HEX = ["#FFFFFF", "#000000", "#FFFF00"];
const COLOR_NAMES = ["Light Goldenrod Yellow", "Red"];

/** 빠진 필드 행 — 다섯 행마다 한 행은 선택 필드가 전부 빈다 */
const BLANK_ROW_PERIOD = 5;

function rotate<T>(items: readonly T[], turn: number): T {
  return items[turn % items.length]!;
}

/** 목록의 가장자리 — 가장 긴 값 · 가장 짧은 값 · 처음 · 끝 (선언된 목록 안에서만) */
function edges<T>(items: readonly T[]): T[] {
  if (items.length === 0) return [];
  const width = (item: T) => String(item).length;
  const longest = items.reduce((a, b) => (width(b) > width(a) ? b : a));
  const shortest = items.reduce((a, b) => (width(b) < width(a) ? b : a));
  return [longest, shortest, items[0]!, items[items.length - 1]!];
}

/**
 * 목록 길이 — 하한 · 상한, 그리고 규칙이 하한을 적지 않았고 required 가 아니면 빈 목록 (0).
 * 규칙이 적은 하한 · 상한은 넘지 않는다.
 */
function lengths(
  min: number | undefined,
  fallbackMin: number,
  max: number,
  required: boolean,
): number[] {
  const low = min ?? fallbackMin;
  const empty = min === undefined && !required ? 0 : low;
  return [empty, Math.max(low, max), low];
}

/**
 * 숫자 — 규칙에 범위 (min · max) 가 있으면 그 양 끝과 카탈로그 중 범위 안의 값, 없으면 카탈로그 전체
 * (0 · 음수 · 큰 수). 별점 1~5 칸에 1,234,567,890 을 넣으면 현실에 없는 값이라 잘못된 깨짐을 만든다.
 */
function numbersIn(
  catalog: readonly number[],
  min: number | undefined,
  max: number | undefined,
): number[] {
  const lo = min ?? -Infinity;
  const hi = max ?? Infinity;
  const ends = [min, max].filter((v): v is number => v !== undefined);
  return [...new Set([...ends, ...catalog.filter((v) => v >= lo && v <= hi)])];
}

/** 생성기의 기준 시각 (`refDate` · 오늘 0 시 UTC) — `recent(0)` 은 폭 0 의 과거라 기준 시각 그대로다 */
function refMsOf(ctx: SampleRowContext): number {
  return ctx.mock.date.recent(0).getTime();
}

const toMs = (value: string | number): number =>
  typeof value === "number" ? value : Date.parse(value);

/** 창 [lo, hi] 안의 최악 시각 — 양 끝 · 창 안의 윤일 정오 · 카탈로그 중 창 안의 값 */
function datesIn(lo: number, hi: number): number[] {
  const out = [lo, hi];
  for (
    let year = new Date(lo).getUTCFullYear();
    year <= new Date(hi).getUTCFullYear();
    year++
  ) {
    const leap = Date.UTC(year, 1, 29, 12);
    if (new Date(leap).getUTCMonth() === 1 && leap >= lo && leap <= hi) {
      out.push(leap);
      break;
    }
  }
  for (const iso of DATES) {
    const ms = Date.parse(iso);
    if (ms >= lo && ms <= hi) out.push(ms);
  }
  return [...new Set(out)];
}

function isoOf(ms: number, withTime: boolean | undefined): string {
  const iso = new Date(ms).toISOString();
  return withTime === false ? iso.slice(0, 10) : iso;
}

/** pastDate · futureDate 의 창 — 생성기와 같은 폭 (`days` 우선, 없으면 `years` · 기본 1 년) */
function spanOf(rule: { years?: number; days?: number }): number {
  return rule.days !== undefined
    ? rule.days * DAY
    : (rule.years ?? 1) * 365 * DAY;
}

/** birthDate 의 창 — 가장 어린 = 기준 − minAge 년 (minAge 살), 가장 늙은 = 기준 − maxAge − 1 년 + 하루 (maxAge 살) */
function birthWindow(
  ref: number,
  minAge: number | undefined,
  maxAge: number | undefined,
): [number, number] {
  const now = new Date(ref);
  const youngest = new Date(now);
  youngest.setFullYear(now.getFullYear() - (minAge ?? 18));
  const oldest = new Date(now);
  oldest.setFullYear(now.getFullYear() - (maxAge ?? 65) - 1);
  // 정확히 maxAge + 1 년 전에 태어나면 오늘 maxAge + 1 살이다 — 하루 뒤가 maxAge 살의 가장 늙은 날
  return [oldest.getTime() + DAY, youngest.getTime()];
}

function fill<T>(source: readonly T[], length: number): T[] {
  if (source.length === 0) return [];
  const ordered = edges(source);
  return Array.from({ length }, (_, i) => ordered[i % ordered.length]!);
}

/** 규칙 하나 → 최악 값 하나. 카탈로그가 없는 규칙은 정상 생성으로 돌아간다 */
function worstValue(
  rule: SampleRule,
  ctx: SampleRowContext,
  turn: number,
  required: boolean,
): unknown {
  switch (rule.kind) {
    case "firstName":
      return rotate(FIRST_NAMES, turn);
    case "lastName":
      return rotate(LAST_NAMES, turn);
    case "fullName":
    case "quoteAuthor":
      return rotate(FULL_NAMES, turn);
    case "email": {
      const email = rotate(EMAILS, turn);
      return rule.unique ? uniqueEmail(email, ctx.index + 1) : email;
    }
    case "username": {
      const name = rotate(USERNAMES, turn);
      return rule.unique ? `${name}_${ctx.index + 1}` : name;
    }
    case "password":
      return rotate(PASSWORDS, turn);
    case "url":
      return rotate(URLS, turn);
    case "phone":
    case "cell":
      return rotate(PHONES, turn);
    case "street":
    case "streetAddress":
    case "address":
      return rotate(ADDRESSES, turn);
    case "city":
    case "district":
    case "region":
    case "country":
      return rotate(PLACES, turn);
    case "company":
    case "merchant":
    case "brand":
      return rotate(COMPANIES, turn);
    case "id":
      return rotate(CODE_SHAPES, turn)(ctx.index + 1, rule.prefix ?? "");
    case "sku":
    case "accountNumber":
      return rotate(CODE_SHAPES, turn)(ctx.index + 1, "");
    case "jobTitle":
    case "department":
    case "industry":
    case "productName":
    case "productCategory":
    case "transactionCategory":
    case "word":
    case "words":
    case "sentence":
    case "title":
    case "quote":
      return rotate(WORST_CASE_TEXT, turn);
    case "paragraph":
    case "reviewComment":
      return rotate(PARAGRAPHS, turn);
    case "int":
      return rotate(numbersIn(INTS, rule.min, rule.max), turn);
    case "decimal":
      return rotate(numbersIn(DECIMALS, rule.min, rule.max), turn);
    case "price":
      return rotate(numbersIn(PRICES, rule.min, rule.max), turn);
    case "amount":
      return rotate(numbersIn(AMOUNTS, rule.min, rule.max), turn);
    case "latitude":
      return rotate(LATITUDES, turn);
    case "longitude":
      return rotate(LONGITUDES, turn);
    case "pastDate": {
      const ref = refMsOf(ctx);
      return isoOf(
        rotate(datesIn(ref - spanOf(rule), ref), turn),
        rule.withTime,
      );
    }
    case "futureDate": {
      const ref = refMsOf(ctx);
      return isoOf(
        rotate(datesIn(ref, ref + spanOf(rule)), turn),
        rule.withTime,
      );
    }
    case "dateBetween": {
      const a = toMs(rule.from);
      const b = toMs(rule.to);
      return isoOf(
        rotate(datesIn(Math.min(a, b), Math.max(a, b)), turn),
        rule.withTime,
      );
    }
    case "birthDate": {
      const [oldest, youngest] = birthWindow(
        refMsOf(ctx),
        rule.minAge,
        rule.maxAge,
      );
      return isoOf(rotate(datesIn(oldest, youngest), turn), false);
    }
    case "enum":
      return rotate(edges(rule.values), turn);
    case "weighted":
      return rotate(edges(rule.options.map((option) => option.value)), turn);
    case "pool":
    case "weightedPool": {
      const values = ctx.mock.helpers.poolAll(rule.name);
      return values.length === 0 ? undefined : rotate(edges(values), turn);
    }
    case "reference": {
      const values = ctx.references[rule.name] ?? [];
      return values.length === 0 ? null : rotate(edges(values), turn);
    }
    case "list": {
      const source =
        rule.values ?? (rule.pool ? ctx.mock.helpers.poolAll(rule.pool) : []);
      const max = rule.max ?? Math.min(3, source.length);
      return fill(source, rotate(lengths(rule.min, 1, max, required), turn));
    }
    case "image":
    case "avatar":
      return rotate(IMAGES, turn);
    case "imageList": {
      const length = rotate(
        lengths(rule.min, 1, rule.max ?? 3, required),
        turn,
      );
      return Array.from({ length }, (_, i) => rotate(IMAGES, turn + i));
    }
    case "colorHex":
      return rotate(COLOR_HEX, turn);
    case "colorName":
      return rotate(COLOR_NAMES, turn);
    case "object":
      return worstRow(rule.fields, ctx, turn, false, undefined);
    case "array": {
      const length = rotate(
        lengths(rule.min, 1, rule.max ?? 3, required),
        turn,
      );
      return Array.from({ length }, (_, i) => {
        const itemCtx: SampleRowContext = { ...ctx, index: i, row: {} };
        return Array.isArray(rule.item)
          ? worstRow(
              rule.item as readonly SampleColumn[],
              itemCtx,
              turn + i,
              false,
              undefined,
            )
          : worstValue(rule.item as SampleRule, itemCtx, turn + i, true);
      });
    }
    default:
      // 식별자 · 성별 · 불리언 · 카드 · 파생 (age · formula · template) — 정상 생성. 파생은 같은 행의
      // 최악 값을 읽는다 (age ← birthDate 창의 양 끝).
      return generateValue(rule, ctx);
  }
}

function worstRow(
  columns: readonly SampleColumn[],
  ctx: SampleRowContext,
  turn: number,
  blankOptional: boolean,
  blankRate: number | undefined,
): Record<string, unknown> {
  const row: Record<string, unknown> = {};
  const rowCtx: SampleRowContext = { ...ctx, row };
  columns.forEach((column, columnIndex) => {
    const required = column.required === true;
    // 빠진 필드 행 + 정상 생성과 같은 빈 값 비율 (컬럼 `blank` → 화면의 Blank %)
    const blank = column.blank ?? (required ? 0 : (blankRate ?? 0));
    if (
      !required &&
      (blankOptional || (blank > 0 && ctx.mock.random.bool(blank)))
    ) {
      row[column.key] = null;
      return;
    }
    row[column.key] = worstValue(
      column.rule,
      rowCtx,
      turn + columnIndex,
      required,
    );
  });
  return row;
}

/**
 * 컬럼 규칙 그대로 최악 데이터 행을 만든다 — `generateRows` 와 같은 인자 · 같은 반환 모양.
 * 빈 값은 다섯 행마다 한 행 (선택 필드 전부) + 컬럼 `blank` · `blankRate` (정상 생성과 같은 판정).
 */
export function generateWorstCaseRows(
  columns: readonly SampleColumn[],
  options: GenerateRowsOptions,
): GeneratedRows {
  const mock =
    options.generators ??
    createGenerators({ seed: options.seed, locale: options.locale });
  const references = options.references ?? {};
  const t = options.t ?? ((key: string) => key);
  const count = Math.max(0, Math.floor(options.count));
  const rows = Array.from({ length: count }, (_, index) =>
    worstRow(
      columns,
      { index, row: {}, mock, references, t },
      index,
      index % BLANK_ROW_PERIOD === BLANK_ROW_PERIOD - 1,
      options.blankRate,
    ),
  );
  return { rows, seed: mock.seed };
}
