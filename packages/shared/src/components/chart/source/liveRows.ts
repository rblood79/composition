/**
 * ADR-352 Phase 4 — 주기로 바뀌는 데이터의 표시 판본. 읽기는 collection 이 하고 (Chart 는 요청하지 않는다), 여기는 끝까지 읽은
 * 결과만 받아 판본을 매긴다. 순수 함수 — 받아들일 것이 없으면 준 것을 그대로 돌려준다.
 */
import type { ChartNamedWindow, ChartRefind } from "./chartSource";
import type { ChartRow } from "@composition/rendering";

/** 이력의 기본 · 최대 (개수, 초). */
export const LIVE_COUNT = { fallback: 1000, max: 100_000 };
export const LIVE_SECONDS = { fallback: 3600, max: 86_400 };

export const liveLimit = (
  value: unknown,
  { fallback, max }: { fallback: number; max: number },
): number =>
  typeof value === "number" && Number.isFinite(value) && value > 0
    ? Math.min(max, value)
    : fallback;

export interface LiveInput {
  /** 지금 묻는 것의 신원 — 연결 · 요청 · 조건이 다르면 다르다. */
  source: string;
  /** 이 행들은 아직 그 답이 아니다 (앞 요청의 것). */
  stale?: boolean;
  rows: readonly ChartRow[];
  /** 행마다의 key (행과 나란하다). */
  keys: readonly string[];
  /** 이 행들이 질의의 전부가 아닌 까닭. */
  notice?: "refused" | "failed" | "loading" | "incomplete";
}

export interface LiveConfig {
  mode: "latest" | "history";
  count: number;
  seconds: number;
  /** 행의 시각 (epoch ms) — 읽을 수 없으면 null. */
  timeOf: (row: ChartRow) => number | null;
}

export interface LiveBuffer {
  source: string;
  rows: readonly ChartRow[];
  keys: readonly string[];
  /** 내용이 바뀔 때마다 오른다. */
  revision: number;
  /** 마지막으로 받아들인 시각 (ms). */
  at: number;
  /** 그 뒤로 읽지 못했다. */
  failed: boolean;
  /** 끝을 알 수 없는 응답이다. */
  incomplete: boolean;
  /** 이력을 쌓지 못해 최신 결과만 보인다 — 행을 가리키는 key 가 없다 · 시각을 읽을 수 없다. */
  plain?: "key" | "time";
  /** 마지막으로 본 입력 — 같은 것을 다시 풀지 않는다. */
  seen: readonly ChartRow[];
  config: string;
}

/** 자리로 만든 key — 다음 응답에서 다른 행을 가리킨다. */
const PLACE_KEY = /^row-\d+$/;

function sameValue(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  return (
    typeof a === "object" &&
    typeof b === "object" &&
    a !== null &&
    b !== null &&
    JSON.stringify(a) === JSON.stringify(b)
  );
}

export function sameRow(a: ChartRow, b: ChartRow): boolean {
  if (a === b) return true;
  const keys = Object.keys(a);
  return (
    keys.length === Object.keys(b).length &&
    keys.every((key) => sameValue(a[key], b[key]))
  );
}

const sameRows = (a: readonly ChartRow[], b: readonly ChartRow[]) =>
  a.length === b.length && a.every((row, i) => sameRow(row, b[i]!));

/** 이력을 쌓을 수 없는 까닭 — 없으면 undefined. */
function unmergeable(
  { rows, keys }: LiveInput,
  times: readonly (number | null)[],
): LiveBuffer["plain"] {
  if (
    keys.length !== rows.length ||
    keys.some((key) => PLACE_KEY.test(key)) ||
    new Set(keys).size !== keys.length
  )
    return "key";
  return times.some((t) => t === null) ? "time" : undefined;
}

interface Sample {
  key: string;
  row: ChartRow;
  t: number;
}

/** 쌓기 — 같은 key 는 새 값으로, 늦게 온 것은 제 시각의 자리로. 최신에서 거슬러 기간 · 개수로 자른다. */
function merged(
  prev: LiveBuffer | null,
  { rows, keys }: LiveInput,
  times: readonly (number | null)[],
  { count, seconds, timeOf }: LiveConfig,
): Sample[] {
  const held = new Map<string, Sample>();
  prev?.rows.forEach((row, i) => {
    const key = prev.keys[i]!;
    held.set(key, { key, row, t: timeOf(row) ?? 0 });
  });
  rows.forEach((row, i) => {
    const key = keys[i]!;
    const old = held.get(key);
    // (같은 내용이면 앞 객체를 둔다 — 바뀐 것이 있는지를 객체로 본다.)
    held.set(key, {
      key,
      row: old && sameRow(old.row, row) ? old.row : row,
      t: times[i]!,
    });
  });
  const all = [...held.values()];
  if (all.some((s, i) => i > 0 && s.t < all[i - 1]!.t))
    all.sort(
      (a, b) => a.t - b.t || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0),
    );
  const newest = all[all.length - 1]?.t ?? 0;
  const from = newest - seconds * 1000;
  return all.filter((s) => s.t >= from).slice(-count);
}

export function acceptLiveRows(
  prev: LiveBuffer | null,
  input: LiveInput,
  config: LiveConfig,
  now: number,
): LiveBuffer | null {
  const { source, rows, keys, notice } = input;
  // 상한을 넘은 질의는 지금 규칙대로 거절이다 — 앞 결과로 가리지 않는다.
  if (notice === "refused") return null;
  // 다른 것을 물으면 앞의 판본은 다른 질문의 답이다 — 답이 늦거나 거절돼도 보이지 않는다.
  const base = prev?.source === source ? prev : null;
  if (notice === "failed")
    return base === null || base.failed ? base : { ...base, failed: true };
  // 답이 (다) 오지 않았다 — 앞 판본을 그대로 보인다.
  if (notice === "loading" || input.stale) return base;
  const configKey = `${config.mode}|${config.count}|${config.seconds}`;
  if (
    prev &&
    prev.seen === rows &&
    prev.source === source &&
    prev.config === configKey &&
    !prev.failed
  )
    return prev;
  const times =
    config.mode === "history" ? rows.map((row) => config.timeOf(row)) : [];
  const plain =
    config.mode === "history" ? unmergeable(input, times) : undefined;
  const next =
    config.mode === "history" && !plain
      ? merged(
          base && !base.plain && base.config.startsWith("history")
            ? base
            : null,
          input,
          times,
          config,
        )
      : null;
  const shown = next ? next.map((s) => s.row) : rows;
  const shownKeys = next ? next.map((s) => s.key) : keys;
  const same =
    base !== null &&
    base.plain === plain &&
    sameRows(base.rows, shown) &&
    base.keys.length === shownKeys.length &&
    base.keys.every((key, i) => key === shownKeys[i]);
  return {
    source,
    rows: same ? base.rows : shown,
    keys: same ? base.keys : shownKeys,
    revision: same ? base.revision : (prev?.revision ?? 0) + 1,
    at: now,
    failed: false,
    incomplete: notice === "incomplete",
    ...(plain ? { plain } : {}),
    seen: rows,
    config: configKey,
  };
}

/** 멈춘 판본에서 지금 이력에는 없는 행의 수 (보존 기간을 지났다). */
export function expiredRows(held: LiveBuffer, live: LiveBuffer): number {
  if (held.source !== live.source) return held.keys.length;
  const now = new Set(live.keys);
  return held.keys.reduce((n, key) => (now.has(key) ? n : n + 1), 0);
}

/** 창의 양 끝을 범주 이름으로 붙든다. */
export function namedWindow(labels: readonly string[]): ChartNamedWindow {
  return {
    at: (seen) => {
      const last =
        seen?.last === undefined ? -1 : labels.lastIndexOf(seen.last);
      // (손대지 않았거나 보던 것이 다 만료됐으면 최신이다.)
      return last < 0
        ? { start: Number.MAX_SAFE_INTEGER }
        : {
            start: Math.max(0, labels.indexOf(seen?.first ?? "")),
            end: last + 1,
          };
    },
    names: (start, end) => ({ first: labels[start], last: labels[end - 1] }),
  };
}

export const refindOption: ChartRefind = (held, under, options, targets) => {
  if (held.by === "pointer") return under();
  const [, name = "", key = "", part = ""] = held.token.split("\n");
  return name || key
    ? options.findIndex(
        (o) =>
          (targets[o.target]?.key ?? "") === name &&
          (o.key ?? "") === key &&
          String(o.part ?? "") === part,
      )
    : -1;
};
