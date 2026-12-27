/**
 * ADR-352 Phase 4 (G4c) — 저장한 데이터 파일의 행. 참조마다 하나만 읽고 (같은 파일의 차트들이 나눠 쓴다), 쓰는 곳이 없어지면
 * 놓는다. 파일은 바뀌지 않는다 — 교체는 다른 참조다.
 */
import type { ChartRow } from "@composition/rendering";
import {
  CHART_FILE_LIMITS,
  checkChartFileRows,
  type ChartFileRefusal,
} from "./fileRows";

export type ChartFileState =
  | { status: "pending" }
  | { status: "ready"; rows: readonly ChartRow[]; columns: readonly string[] }
  | { status: "failed"; reason: ChartFileRefusal };

interface Held {
  state: ChartFileState;
  users: number;
  stop: AbortController;
}
const PENDING: ChartFileState = { status: "pending" };
const files = new Map<string, Held>();
const listeners = new Set<(ref: string) => void>();
/**
 * 쓰는 곳이 없어도 남겨 두는 파일 수 — Canvas 는 그릴 때만 읽어 붙들고 있지 않다. Canvas 의 첫 읽기 (`readChartFile`) 가
 * 켠다: 화면이 준비를 마치기 전의 첫 그리기도 읽는다.
 */
const CANVAS_FILES = 4;
let kept = 0;

/** Canvas 가 떠난다. */
export function releaseCanvasChartFiles(): void {
  kept = 0;
  trim();
}

function trim(): void {
  // (읽는 중인 것은 두고 끝난 것만 놓는다 — 놓인 읽기는 누구에게도 끝을 알리지 않아, 기다리던 그림이 멈춘다. 읽기가 끝나면
  //  그때 다시 센다. Canvas 가 떠나면 모두 놓는다.)
  const idle = [...files].filter(
    ([, held]) =>
      held.users === 0 && (kept === 0 || held.state.status !== "pending"),
  );
  for (const [ref, held] of idle.slice(0, Math.max(0, idle.length - kept))) {
    held.stop.abort();
    files.delete(ref);
  }
}

const pause = () => new Promise<void>((done) => setTimeout(done, 0));

async function read(ref: string, signal: AbortSignal): Promise<ChartFileState> {
  const failed = (reason: ChartFileRefusal): ChartFileState => ({
    status: "failed",
    reason,
  });
  // (비동기 해석은 첫 화면 묶음에 싣지 않는다 — `assetRefAsync` 머리말.)
  const url = await import("../../../utils/assetRefAsync")
    .then(({ resolveAssetUrlAsync }) => resolveAssetUrlAsync(ref))
    .catch(() => null);
  if (!url) return failed("missing");
  let blob: Blob;
  try {
    const response = await fetch(url, { signal });
    if (!response.ok) return failed("network");
    blob = await response.blob();
  } catch {
    return failed("network");
  }
  if (blob.size > CHART_FILE_LIMITS.bytes) return failed("bytes");
  const text = await blob.text();
  await pause();
  let value: unknown;
  try {
    // (우리가 적은 파일이다 — 큰 정수는 넣을 때 글자로 적었다.)
    value = JSON.parse(text);
  } catch {
    return failed("json");
  }
  await pause();
  const checked = checkChartFileRows(value);
  return typeof checked === "string"
    ? failed(checked)
    : { status: "ready", ...checked };
}

function open(ref: string): Held {
  const found = files.get(ref);
  if (found) {
    // (최근에 쓴 것이 뒤로 — 놓는 차례.)
    files.delete(ref);
    files.set(ref, found);
    return found;
  }
  const held: Held = { state: PENDING, users: 0, stop: new AbortController() };
  files.set(ref, held);
  start(ref, held);
  return held;
}

const tell = (ref: string) => {
  for (const listener of [...listeners]) listener(ref);
};

function start(ref: string, held: Held): void {
  held.stop = new AbortController();
  const { signal } = held.stop;
  void read(ref, signal).then((state) => {
    // (그사이 놓였거나 다시 시작했으면 이 답은 버린다.)
    if (signal.aborted) return;
    held.state = state;
    tell(ref);
    trim();
  });
}

/** 받지 못한 파일을 다시 읽는다 — 읽는 중이거나 읽은 것은 그대로다. */
export function retryChartFile(ref: string): void {
  const held = files.get(ref);
  if (held?.state.status !== "failed") return;
  held.state = PENDING;
  start(ref, held);
  tell(ref);
}

/** 지금 상태 — 처음이면 읽기를 시작한다 (Canvas). */
export function readChartFile(ref: string): ChartFileState {
  kept = CANVAS_FILES;
  const { state } = open(ref);
  trim();
  return files.get(ref)?.state ?? state;
}

/** 이미 읽은 것만 — 읽기를 시작하지 않는다 (React snapshot). */
export const peekChartFile = (ref: string): ChartFileState =>
  files.get(ref)?.state ?? PENDING;

/** 읽기 시작 · 붙들기. 돌려주는 함수로 놓는다. */
export function retainChartFile(ref: string): () => void {
  const held = open(ref);
  held.users += 1;
  return () => {
    held.users -= 1;
    if (held.users === 0) trim();
  };
}

/** 읽기가 끝날 때 (실패도) — 그 참조와 함께. */
export function subscribeChartFiles(fn: (ref: string) => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

/** 저장 직후의 행 — 다시 읽지 않는다 (Builder 의 연결). */
export function primeChartFile(
  ref: string,
  own: { rows: readonly ChartRow[]; columns: readonly string[] },
): void {
  if (files.get(ref)?.state.status === "ready") return;
  const held = open(ref);
  held.stop.abort();
  held.state = { status: "ready", ...own };
  tell(ref);
}
