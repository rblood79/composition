/**
 * ADR-344 — `adaptive-v1` 의 Accent 채움 (`accent-fill` · `accent-fill-hover`) 과 그 위 전경 (`on-accent-fill`).
 *
 * **lazy chunk 전용** (`ladderGenerate` 가 읽는다) — 탐색 코드는 initial 에 싣지 않는다. 원색 표
 * (`accentPresets.ts`) 와 seed 는 첫 화면 모듈이다.
 *
 * 계약 (breakdown §3 「후보 선택과 실패」, 사용자 결정 2 · 3):
 *   - 휴지 면: 5개 배경 모두와 대비 ≥ 3, 전경과 ≥ 4.5. hover 면: 같은 전경과 ≥ 4.5 (바깥 대비는 요구하지 않는다 —
 *     결정 3), 휴지와 OKLab 거리 ≥ 0.02, 다른 HEX.
 *   - 전경은 흰색 · 검정 중 고른다 (결정 2). 직접 지정한 전경이 있으면 그것만 쓴다.
 *   - 원색이 조건을 모두 만족하면 그대로 (변환 없이 첫 후보). 아니면 OKLCH 에서 hue · chroma 를 두고 명도만 옮긴다
 *     (gamut 밖일 때만 chroma 를 줄인다 — `oklchToHexInGamut`). 비교는 8비트 HEX 의 반올림 전 `contrastRatio`.
 *   - 순서: 휴지 원색 일치 → 원색과 OKLab 거리 최소 → hover 의 명도 차가 0.06 에 가까운 값 → (같은 거리면 Light 는
 *     어둡게 · Dark 는 밝게) → 최저 글자 대비가 높은 조합 → 흰 전경 → HEX 사전순.
 */
import { contrastRatio, relativeLuminance } from "./accentContrast";
import { hexToOklch, oklchToHexInGamut } from "./oklchToHex";

type AccentMode = "light" | "dark";

const WHITE = "#ffffff";
const BLACK = "#000000";
const OUTER_CONTRAST = 3;
const TEXT_CONTRAST = 4.5;
const MIN_DISTANCE = 0.02;
const TARGET_LIGHTNESS_STEP = 0.06;
const GRID = 400;
const BISECT = 12;

export interface AccentFillInput {
  /** 원색 — 소문자 `#rrggbb`. */
  origin: string;
  mode: AccentMode;
  /** 비교할 배경 5개 (page-background · base · layer-1 · layer-2 · elevated) 의 최종 HEX. */
  backgrounds: readonly string[];
  /** 직접 지정한 전경 (명시 `on-accent`). */
  foreground?: string;
  /** 직접 지정한 채움 · hover — 그대로 두고 나머지만 맞춘다. */
  lockedFill?: string;
  lockedHover?: string;
}

interface AccentFillResult {
  fill: string;
  hover: string;
  foreground: string;
  /** 원색에서 명도를 옮겼는지. */
  adjusted: boolean;
}

type AccentFillOutcome =
  { ok: true; value: AccentFillResult } | { ok: false; reason: string };

interface Lab {
  l: number;
  a: number;
  b: number;
}

/** 색을 끌어 바꾸는 미리보기가 원색마다 부르므로 캐시는 상한을 둔다. */
const LAB_CACHE_LIMIT = 4096;
const GRID_CACHE_LIMIT = 32;
const labCache = new Map<string, Lab>();
function lab(hex: string): Lab {
  let cached = labCache.get(hex);
  if (!cached) {
    if (labCache.size >= LAB_CACHE_LIMIT) labCache.clear();
    const o = hexToOklch(hex);
    if (!o) return { l: Number.NaN, a: Number.NaN, b: Number.NaN };
    const r = (o.h * Math.PI) / 180;
    cached = { l: o.l, a: o.c * Math.cos(r), b: o.c * Math.sin(r) };
    labCache.set(hex, cached);
  }
  return cached;
}

function distance(x: string, y: string): number {
  const p = lab(x);
  const q = lab(y);
  return Math.hypot(p.l - q.l, p.a - q.a, p.b - q.b);
}

/** L = 0 … 1 을 1/400 간격으로 훑은 후보 (hue · chroma 고정, gamut 밖만 chroma 감소) — 원색별로 한 번. */
const gridCache = new Map<string, { l: number; hex: string }[]>();
function grid(origin: string): { l: number; hex: string }[] {
  let cached = gridCache.get(origin);
  if (cached) return cached;
  if (gridCache.size >= GRID_CACHE_LIMIT) gridCache.clear();
  const { c, h } = hexToOklch(origin)!;
  cached = [];
  for (let i = 0; i <= GRID; i++) {
    const l = i / GRID;
    cached.push({ l, hex: oklchToHexInGamut(l, c, h) });
  }
  gridCache.set(origin, cached);
  return cached;
}

/**
 * 조건 `pass` 를 만족하는 후보 (중복 HEX 제거) — 훑은 점 + 통과 · 불통과가 바뀌는 구간의 경계를 최대 12회 이분
 * 탐색해 통과 쪽 HEX 를 더한다. 후보는 원색에 가장 가까운 경계를 놓치지 않게 하려는 것이다.
 */
function candidates(origin: string, pass: (hex: string) => boolean): string[] {
  const { c, h } = hexToOklch(origin)!;
  const points = grid(origin);
  const out = new Set<string>();
  const flags = points.map((p) => pass(p.hex));
  points.forEach((p, i) => {
    if (flags[i]) out.add(p.hex);
  });
  for (let i = 0; i < points.length - 1; i++) {
    if (flags[i] === flags[i + 1]) continue;
    let good = flags[i] ? points[i]!.l : points[i + 1]!.l;
    let bad = flags[i] ? points[i + 1]!.l : points[i]!.l;
    for (let k = 0; k < BISECT; k++) {
      const mid = (good + bad) / 2;
      if (pass(oklchToHexInGamut(mid, c, h))) good = mid;
      else bad = mid;
    }
    out.add(oklchToHexInGamut(good, c, h));
  }
  return [...out];
}

function round(value: number): number {
  return Math.round(value * 1e6) / 1e6;
}

/** 채움 위 전경 — 흰색이 같거나 더 읽히면 흰색, 아니면 검정. */
export function pickOnFill(fill: string): string {
  return contrastRatio(fill, WHITE) >= contrastRatio(fill, BLACK)
    ? WHITE
    : BLACK;
}

/** 채움 · hover · 전경을 정한다. 해가 없으면 사유 (호출자가 기존 보정값으로 되돌리고 알린다). */
export function solveAccentFill(input: AccentFillInput): AccentFillOutcome {
  const origin = input.origin.toLowerCase();
  const { mode, backgrounds } = input;
  if (!hexToOklch(origin))
    return { ok: false, reason: `원색 ${input.origin} 은 HEX 가 아님` };
  // Each cold solve compares hundreds of candidates against the same backgrounds/foregrounds.
  // Keep just their pure luminance within this solve; do not retain theme results across calls.
  const luminances = new Map<string, number>();
  const luminance = (hex: string): number => {
    const held = luminances.get(hex);
    if (held !== undefined) return held;
    const value = relativeLuminance(hex);
    luminances.set(hex, value);
    return value;
  };
  const contrast = (a: string, b: string): number => {
    const la = luminance(a);
    const lb = luminance(b);
    // Same operation order as contrastRatio, including NaN for non-hex inputs.
    return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
  };
  if (backgrounds.some((bg) => Number.isNaN(contrast(bg, BLACK))))
    return { ok: false, reason: "배경이 HEX 가 아니라 대비를 잴 수 없음" };

  const foregrounds = input.foreground ? [input.foreground] : [WHITE, BLACK];
  const outer = (hex: string) =>
    backgrounds.every((bg) => contrast(hex, bg) >= OUTER_CONTRAST);
  const readable = (hex: string, fg: string) =>
    contrast(hex, fg) >= TEXT_CONTRAST;
  const restPass = (hex: string) =>
    outer(hex) && foregrounds.some((fg) => readable(hex, fg));

  // A canonical RGB origin has the unique zero distance, so it is the sorted first rest.
  // Try its unchanged hover selection before resolving/sorting every other rest. A failure
  // resumes the full original search, in the same order. Noncanonical and locked fills retain it.
  function* rests(): Generator<string> {
    if (input.lockedFill) {
      yield input.lockedFill;
      return;
    }
    const originFirst =
      input.lockedFill === undefined &&
      /^#[0-9a-f]{6}$/.test(origin) &&
      restPass(origin);
    if (originFirst) yield origin;
    const pool = candidates(origin, restPass);
    if (restPass(origin)) pool.push(origin);
    const originDistances = new Map<string, number>();
    const fromOrigin = (hex: string): number => {
      const held = originDistances.get(hex);
      if (held !== undefined) return held;
      const value = distance(hex, origin);
      originDistances.set(hex, value);
      return value;
    };
    const ordered = [...new Set(pool)].sort(
      (a, b) => fromOrigin(a) - fromOrigin(b) || (a < b ? -1 : a > b ? 1 : 0),
    );
    for (const rest of ordered) if (!originFirst || rest !== origin) yield rest;
  }

  // hover 후보의 hue · chroma — 채움을 잠갔으면 그 색에서 (원색 hue 로 만든 hover 가 옆에 놓이지 않게)
  const hueBase = (input.lockedFill ?? origin).toLowerCase();
  const hoverPools = new Map<string, string[]>();
  const hoversFor = (fg: string): string[] => {
    if (input.lockedHover)
      return readable(input.lockedHover, fg) ? [input.lockedHover] : [];
    let pool = hoverPools.get(fg);
    if (!pool) {
      pool = candidates(hueBase, (hex) => readable(hex, fg));
      hoverPools.set(fg, pool);
    }
    return pool;
  };

  const lighter = mode === "dark";
  for (const rest of rests()) {
    let best:
      { hover: string; fg: string; key: (number | string)[] } | undefined;
    let restLab: Lab | undefined;
    for (const fg of foregrounds) {
      const restContrast = contrast(rest, fg);
      if (!(restContrast >= TEXT_CONTRAST)) continue;
      for (const hover of hoversFor(fg)) {
        if (!input.lockedHover && hover.toLowerCase() === rest.toLowerCase())
          continue;
        const p = (restLab ??= lab(rest));
        const q = lab(hover);
        if (
          !input.lockedHover &&
          Math.hypot(p.l - q.l, p.a - q.a, p.b - q.b) < MIN_DISTANCE
        )
          continue;
        const dl = q.l - p.l;
        const key = [
          round(Math.abs(Math.abs(dl) - TARGET_LIGHTNESS_STEP)),
          dl > 0 === lighter ? 0 : 1,
          -round(Math.min(restContrast, contrast(hover, fg))),
          fg === WHITE ? 0 : 1,
          hover,
        ];
        if (!best || compare(key, best.key) < 0) best = { hover, fg, key };
      }
    }
    if (best)
      return {
        ok: true,
        value: {
          fill: rest,
          hover: best.hover,
          foreground: best.fg,
          adjusted: rest.toLowerCase() !== origin,
        },
      };
  }
  return {
    ok: false,
    reason: input.lockedFill
      ? `명시한 accent-fill ${input.lockedFill} 위에서 글자 대비 ${TEXT_CONTRAST} 를 만족하는 전경 · hover 가 없음 (명시값 충돌)`
      : `배경 5개와 대비 ${OUTER_CONTRAST} · 전경과 ${TEXT_CONTRAST} 를 함께 만족하는 채움이 없음`,
  };
}

function compare(a: (number | string)[], b: (number | string)[]): number {
  for (let i = 0; i < a.length; i++) {
    const x = a[i]!;
    const y = b[i]!;
    if (x === y) continue;
    return x < y ? -1 : 1;
  }
  return 0;
}
