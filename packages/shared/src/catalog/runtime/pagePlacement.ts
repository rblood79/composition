/**
 * ADR-232 — 페이지 배치는 페이지 컨테이너의 **레이아웃 파생값**이다.
 *
 * 저장 좌표 (`pagePositions`) 대신 합성 grid root 하나에 페이지 frame 을 leaf 로 넣고
 * 엔진에 돌려 위치를 받는다. 입력이 바뀌면 다시 계산할 뿐이라 "추가 · 삭제 · breakpoint 전환 ·
 * 크기 변화 · reload · align 여섯 사건마다 좌표를 맞춰 주는 코드" 가 사라진다 (ADR-232 §Context).
 *
 * **입력** = 페이지 순서 · 페이지별 frame 크기 (`readPageFrameSize`, ADR-231 neutral 포함) ·
 * 컨테이너 설정 (`pageLayout`) · 페이지별 `placement` · activeBreakpoint · `placementModel`.
 * **출력** = `pagePositions` 와 같은 모양의 좌표 map (전환기 — 소비처 교체를 나눠 커밋하려고
 * 일부러 같은 형태로 낸다, breakdown Phase 1-3).
 *
 * **direction 매핑** (2026-09-22 엔진 실측 — `/tmp/.../adr232-engine-probe.mjs`):
 * | direction    | root style                                                            | 현행 `calculatePagePositions` 대조 |
 * | ------------ | --------------------------------------------------------------------- | ---------------------------------- |
 * | `auto`       | `gridTemplateColumns: repeat(N, <tier 폭>px)` · `gridAutoRows: auto`  | 열 stride · 행 = 행 최대 높이 일치 |
 * | `vertical`   | 같은 root, N = 1                                                       | x = 0 · y 누적 일치                |
 * | `horizontal` | `gridAutoFlow: column` · `gridTemplateRows: [auto]`                    | x 누적 (자기 폭) 일치              |
 *
 * `justifyContent: "start"` 가 필수다 — 없으면 implicit column 이 available width 로 늘어나
 * horizontal 의 x 가 현행과 어긋난다 (실측 [0, 4240, 7360] vs 기대 [0, 2000, 2880]).
 *
 * 열 track 이 **고정 폭**인 이유: `max-content` 면 빈 열이 0 폭으로 접혀 고정 칸이 밀린다
 * (리뷰 round 2 m3). 저작 폭이 track 보다 넓은 페이지는 칸을 넘치되 다음 칸을 밀지 않는다
 * (실측 G — 현행과 같음).
 *
 * 엔진 미준비 (부팅 초기) 면 `null` 을 낸다. 그 구간에 화면에 나오는 것은 없다 — `SkiaRenderer`
 * 는 `await initAllWasm()` 뒤에만 생성된다 (G0 §4 실측, R3 도달 불가).
 */

import type {
  PagePlacement,
  PagePlacementModel,
  PageLayoutSettingsDocument,
  PagePositionPoint,
} from "../../types/catalog-style.types";
import type { BreakpointName } from "../../types/responsive.types";
import {
  PAGE_PLACEMENT_STYLE_KEYS,
  getResponsiveValueWithCascade,
} from "../../types/responsive.types";
import { CANVAS_VIEWPORT } from "./canvasBreakpoints";
import { resolveResponsiveStyleMap } from "./resolveResponsive";

export type PagePositionMap = Record<string, PagePositionPoint>;

export type PageLayoutDirection = "auto" | "vertical" | "horizontal";

/** 페이지 배치 기본값 — 현행 Settings 기본과 같다 (`PAGE_STACK_GAP` 80 · auto). */
export const DEFAULT_PAGE_LAYOUT_GAP = 80;
export const DEFAULT_PAGE_LAYOUT_COLUMNS = 3;
/** Settings 입력 상한과 같은 값 — auto 도 이 위로는 가지 않는다. */
export const MAX_PAGE_LAYOUT_COLUMNS = 24;
/**
 * `columns: "auto"` 의 기준 배율 (%) — 이 배율로 줌아웃했을 때 모니터 한 폭에 들어가는 만큼이
 * 열 수다 (ADR-274 사용자 확정 2026-10-18 「Auto 의 기본 40%」). 범위는 빌더 최소 줌 0.1 ~ 1
 * (사용자 결정 2). breakpoint 공통이다 (사용자 결정 1).
 */
export const DEFAULT_PAGE_LAYOUT_AUTO_FIT_ZOOM = 40;
export const MIN_PAGE_LAYOUT_AUTO_FIT_ZOOM = 10;
export const MAX_PAGE_LAYOUT_AUTO_FIT_ZOOM = 100;
export const DEFAULT_PAGE_LAYOUT_DIRECTION: PageLayoutDirection = "auto";

export interface PagePlacementSize {
  width: number;
  height: number;
}

export interface DerivePagePositionsInput {
  /** canonical children 순서. Home = 첫 사용자 페이지 (흐름 원점, 이동 불가). */
  pages: readonly { id: string }[];
  /** 페이지별 frame 크기 (`readPageFrameSize`). 없으면 tier 크기. */
  pageSizes: Readonly<Record<string, PagePlacementSize | undefined>>;
  /** 문서 `pageLayout` (부재 = 기본값 + 미이관). */
  pageLayout?: PageLayoutSettingsDocument;
  activeBreakpoint: BreakpointName;
  /**
   * 시스템 페이지 (Components) — placement 가 없으면 **기본값** 으로 격자 밖 왼쪽 열에 둔다
   * (ADR-232 Decision 5 · ADR-231 시스템 열 재현). 저장하지 않는 기본값이라 align 이
   * placement 를 지워도 같은 자리로 돌아온다 (live 실측 2026-09-22 — 지웠더니 흐름 첫 칸에
   * 합류해 Home 을 밀어냈다).
   */
  systemPageIds?: ReadonlySet<string>;
  /**
   * `"legacy"` 모드에서 읽는 저장 좌표 — `pagePositions[pageId][tier]`.
   * `"derived"` 에서는 읽지 않는다 (`placementModel` 이 읽기 모드를 정한다 — 리뷰 round 3 l3).
   */
  legacyPositions?: Readonly<
    Record<string, Partial<Record<BreakpointName, PagePositionPoint>>>
  >;
  /**
   * `columns: "auto"` 의 입력 — 모니터 폭 (CSS px, `screen.width`). 열 수는 이 폭 · 기준 배율 ·
   * 트랙 폭 · gap 에서 나온다 (ADR-274 — zoom 은 입력이 아니다).
   */
  screenWidth?: number;
}

/** 활성 tier 로 해석된 컨테이너 설정. */
export interface ResolvedPageLayout {
  direction: PageLayoutDirection;
  gap: number;
  columns: number;
  /** 열 수가 설정값이 아니라 모니터 폭에서 나왔는가 (`columns: "auto"`). */
  columnsAuto: boolean;
  /** auto 의 기준 배율 (%) — breakpoint 공통 (ADR-274). */
  autoFitZoom: number;
  /** 열 track 폭 = 그 breakpoint 의 페이지 폭 (저장하지 않고 파생 시 계산). */
  trackWidth: number;
  placementModel: PagePlacementModel | null;
}

function normalizeDirection(value: unknown): PageLayoutDirection {
  return value === "vertical" || value === "horizontal" || value === "auto"
    ? value
    : DEFAULT_PAGE_LAYOUT_DIRECTION;
}

/**
 * `columns: "auto"` 의 열 수 — 기준 배율로 줌아웃했을 때 모니터 한 폭에 들어가는 개수
 * (ADR-274). 입력에 현재 zoom 은 없다: 확대 · 축소가 페이지 배치를 바꾸지 않는다 (사용자 지적
 * 2026-10-18 「확대를 했는데 auto로 인해 배치가 달라져 버린다」). gap 은 장면 좌표다.
 */
export function resolveAutoColumns(
  screenWidth: number,
  fitZoom: number,
  trackWidth: number,
  gap: number,
): number {
  if (!Number.isFinite(screenWidth) || screenWidth <= 0) {
    return DEFAULT_PAGE_LAYOUT_COLUMNS;
  }
  if (!Number.isFinite(fitZoom) || fitZoom <= 0)
    return DEFAULT_PAGE_LAYOUT_COLUMNS;
  const sceneWidth = screenWidth / fitZoom;
  const stride = trackWidth + gap;
  if (stride <= 0) return DEFAULT_PAGE_LAYOUT_COLUMNS;
  // 마지막 열 뒤의 gap 은 필요 없다 → (폭 + gap) / stride.
  const fits = Math.floor((sceneWidth + gap) / stride);
  return Math.min(MAX_PAGE_LAYOUT_COLUMNS, Math.max(1, fits));
}

/**
 * 직전 파생이 쓴 auto 열 수. 모니터 폭 없이 부르는 호출자 (scene 파생 테스트) 는 화면에 보이는
 * 격자와 **같은 열 수** 를 써야 한다 — 파생이 방금 쓴 값을 그대로 물려준다. 파생이 한 번도 안
 * 돌았으면 기본값. Canvas 편집 경로는 root 의 `pageLayout()` 이 모니터 폭을 넘긴다.
 */
let lastAutoColumns = DEFAULT_PAGE_LAYOUT_COLUMNS;

/** 하니스·테스트용 — 편집 경로가 물려받는 auto 열 수를 초기화한다. */
export function __resetAutoColumns(): void {
  lastAutoColumns = DEFAULT_PAGE_LAYOUT_COLUMNS;
}

function normalizeNumber(
  value: unknown,
  fallback: number,
  min: number,
): number {
  return typeof value === "number" && Number.isFinite(value) && value >= min
    ? value
    : fallback;
}

/** 기준 배율 (%) — 범위 밖은 경계값, 숫자가 아니면 기본 40. */
export function normalizeAutoFitZoom(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value))
    return DEFAULT_PAGE_LAYOUT_AUTO_FIT_ZOOM;
  return Math.min(
    MAX_PAGE_LAYOUT_AUTO_FIT_ZOOM,
    Math.max(MIN_PAGE_LAYOUT_AUTO_FIT_ZOOM, value),
  );
}

/**
 * 활성 tier 의 컨테이너 설정. `gap` · `columns` 만 tier override 대상이고 `direction` 과
 * auto 기준 배율은 breakpoint 공통이다 — `gridAutoFlow` 가 responsive eligible 이 아니기 때문
 * (F11), 배율은 값 하나로 tier 마다 열 수가 갈리는 것이 목적이라서 (ADR-274 사용자 결정 1).
 * cascade 는 style override 와 같은 함수 (`getResponsiveValueWithCascade`) 를 쓴다.
 */
export function resolvePageLayout(
  pageLayout: PageLayoutSettingsDocument | undefined,
  activeBreakpoint: BreakpointName,
  /** `columns: "auto"` 의 모니터 폭 (CSS px). 없으면 직전 파생값. */
  screenWidth?: number,
): ResolvedPageLayout {
  const baseGap = normalizeNumber(pageLayout?.gap, DEFAULT_PAGE_LAYOUT_GAP, 0);
  const gap = normalizeNumber(
    getResponsiveValueWithCascade(
      pageLayout?.responsive?.gap,
      activeBreakpoint,
      baseGap,
    ),
    baseGap,
    0,
  );
  const rawColumns = getResponsiveValueWithCascade(
    pageLayout?.responsive?.columns,
    activeBreakpoint,
    pageLayout?.columns,
  );
  // 기본값이 `auto` 다 (사용자 판정 2026-09-23) — 문서에 열 수가 없으면 모니터 폭에서 쓴다.
  //   숫자를 명시한 문서만 고정이다. `DEFAULT_PAGE_LAYOUT_COLUMNS` 는 "모니터 폭을 아직 못
  //   읽었을 때의 정수 fallback" 으로만 남는다.
  const columnsAuto = rawColumns === "auto" || rawColumns === undefined;
  const autoFitZoom = normalizeAutoFitZoom(pageLayout?.autoFitZoom);
  const trackWidth = CANVAS_VIEWPORT[activeBreakpoint].width;
  let columns: number;
  if (columnsAuto) {
    // 열 수는 tier 의 트랙 폭 · gap 과 같은 자리에서 나온다 — breakpoint 전환 · gap · 배율 편집이
    //   레이아웃 한 번에 들어간다 (ADR-274 F5 · F6 의 두 번째 패스 제거).
    columns =
      typeof screenWidth === "number" &&
      Number.isFinite(screenWidth) &&
      screenWidth > 0
        ? resolveAutoColumns(screenWidth, autoFitZoom / 100, trackWidth, gap)
        : lastAutoColumns;
    lastAutoColumns = columns;
  } else {
    columns = Math.min(
      MAX_PAGE_LAYOUT_COLUMNS,
      Math.max(
        1,
        Math.round(normalizeNumber(rawColumns, DEFAULT_PAGE_LAYOUT_COLUMNS, 1)),
      ),
    );
  }
  return {
    direction: normalizeDirection(pageLayout?.direction),
    gap,
    columns,
    columnsAuto,
    autoFitZoom,
    trackWidth,
    placementModel: pageLayout?.placementModel ?? null,
  };
}

/**
 * 페이지 1개의 활성 tier placement style.
 *
 * base + override 병합은 **요소와 같은 SSOT** (`resolveResponsiveStyleMap`) 를 지난다 —
 * eligibility 표와 desktop→tablet→mobile cascade 가 그대로 적용된다. 표에 없는 키는
 * 그 함수가 skip 하므로 placement 가 eligibility 를 우회할 길이 없다.
 */
/** 시스템 페이지 기본 배치 — 사용자 격자 왼쪽 열 (폭은 그 페이지 자신의 frame 폭). */
export function resolveSystemPagePlacementStyle(
  width: number,
  gap: number,
): Record<string, string | number> {
  return { position: "absolute", left: -(width + gap), top: 0 };
}

export function resolvePagePlacementStyle(
  placement: PagePlacement | undefined,
  activeBreakpoint: BreakpointName,
): Record<string, string | number> {
  if (!placement) return {};
  const base = placement.style ?? {};
  const merged = resolveResponsiveStyleMap(
    base as Record<string, unknown>,
    placement.responsive ? { styles: placement.responsive } : undefined,
    activeBreakpoint,
  ) as Record<string, string | number>;
  const out: Record<string, string | number> = {};
  for (const key of PAGE_PLACEMENT_STYLE_KEYS) {
    const value = merged[key];
    if (value !== undefined) out[key] = value;
  }
  return out;
}

function toPx(value: string | number | undefined): string | undefined {
  if (value === undefined) return undefined;
  if (typeof value === "number") {
    return Number.isFinite(value) ? `${value}px` : undefined;
  }
  const trimmed = value.trim();
  if (trimmed === "") return undefined;
  return /^-?\d+(\.\d+)?$/.test(trimmed) ? `${trimmed}px` : trimmed;
}

/**
 * placement style → 엔진 leaf style.
 *
 * 흐름 복귀 reset 을 엔진 어법으로 옮긴다: line `"auto"` (또는 `"static"` position) 은
 * 키를 **싣지 않는 것**과 같다 (실측 — `"auto"` · `""` · `"0"` 전부 auto-placement).
 */
export function placementToEngineStyle(
  style: Record<string, string | number>,
): Record<string, string> {
  const out: Record<string, string> = {};
  if (style.position === "absolute") {
    out.position = "absolute";
    const left = toPx(style.left);
    const top = toPx(style.top);
    out.insetLeft = left ?? "0px";
    out.insetTop = top ?? "0px";
    return out; // absolute 는 격자 밖 — line 키는 의미가 없다.
  }
  for (const key of [
    "gridColumnStart",
    "gridColumnEnd",
    "gridRowStart",
    "gridRowEnd",
  ] as const) {
    const value = style[key];
    if (value === undefined) continue;
    const text = String(value).trim();
    if (text === "" || text === "auto" || text === "0") continue;
    out[key] = text;
  }
  return out;
}

/** 명시 track 수 — `null` 이면 그 축은 설정이 정하지 않는다 (implicit 이 설계다). */
export function explicitTrackCount(
  layout: ResolvedPageLayout,
  axis: "column" | "row",
): number | null {
  if (layout.direction === "horizontal") {
    // `gridAutoFlow: column` — 행은 하나 (`gridTemplateRows: ["auto"]`), 열은 자라는 축.
    return axis === "row" ? 1 : null;
  }
  if (axis === "row") return null; // `gridAutoRows: auto` — 행은 페이지 수가 정한다.
  return layout.direction === "vertical" ? 1 : layout.columns;
}

function parseLine(value: string | undefined): number | null {
  if (value === undefined) return null;
  if (!/^\d+$/.test(value)) return null; // `span 2` 등은 손대지 않는다.
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) && n >= 1 ? n : null;
}

/**
 * ADR-232 후속 (사용자 보고 2026-09-23) — **고정 칸은 격자를 넓히지 못한다.**
 *
 * grid 는 명시 track 밖의 line 번호를 만나면 implicit track 을 만들고, auto-placement 는
 * 그 늘어난 격자를 쓴다. 그래서 3열일 때 3번 칸에 고정한 페이지가 하나 있으면 열 수를 2로
 * 줄여도 implicit 3번째 열이 생겨 **모든 페이지가 그대로 있는다** — 「열 수」 설정이 통째로
 * 무시된 것처럼 보인다 (live 재현: columns 2·6 어느 쪽으로 바꿔도 frame Δ0).
 *
 * 그래서 파생 시점에 고정 칸을 명시 track 안으로 clamp 한다. 문서의 placement 는 그대로 두므로
 * (사용자가 놓은 자리) 열 수를 다시 늘리면 원래 칸으로 돌아온다. clamp 뒤 같은 칸이 겹치면
 * 뒤 페이지는 고정을 버리고 흐름으로 — 엔진은 같은 칸 중복을 허용해 그대로 두면 겹쳐 그린다.
 */
export function clampPinnedCell(
  engineStyle: Record<string, string>,
  layout: ResolvedPageLayout,
  usedCells: Set<string>,
): Record<string, string> {
  if (engineStyle.position === "absolute") return engineStyle;
  const out = { ...engineStyle };
  for (const axis of ["column", "row"] as const) {
    const count = explicitTrackCount(layout, axis);
    if (count === null) continue;
    const startKey = axis === "column" ? "gridColumnStart" : "gridRowStart";
    const endKey = axis === "column" ? "gridColumnEnd" : "gridRowEnd";
    const start = parseLine(out[startKey]);
    if (start === null) continue;
    const clamped = Math.min(start, count);
    if (clamped !== start) out[startKey] = String(clamped);
    const end = parseLine(out[endKey]);
    if (end !== null) {
      const clampedEnd = Math.min(Math.max(end, clamped + 1), count + 1);
      if (clampedEnd !== end) out[endKey] = String(clampedEnd);
    }
  }
  const col = parseLine(out.gridColumnStart);
  const row = parseLine(out.gridRowStart);
  if (col === null || row === null) return out;
  const cell = `${col}:${row}`;
  if (usedCells.has(cell)) {
    // 같은 칸을 두 페이지가 잡았다 — 뒤 페이지는 흐름으로 (겹쳐 그리지 않는다).
    delete out.gridColumnStart;
    delete out.gridColumnEnd;
    delete out.gridRowStart;
    delete out.gridRowEnd;
    return out;
  }
  usedCells.add(cell);
  return out;
}

/** 합성 root style — direction 별 매핑 (위 표). */
export function buildContainerStyle(
  layout: ResolvedPageLayout,
): Record<string, unknown> {
  const gap = `${layout.gap}px`;
  const common = {
    display: "grid",
    columnGap: gap,
    rowGap: gap,
    alignItems: "start",
    justifyItems: "start",
    // 없으면 implicit column 이 available width 로 늘어난다 (horizontal x 발산).
    justifyContent: "start",
    alignContent: "start",
  };
  if (layout.direction === "horizontal") {
    return {
      ...common,
      gridAutoFlow: "column",
      gridTemplateRows: ["auto"],
      gridAutoColumns: ["auto"],
    };
  }
  const columns = layout.direction === "vertical" ? 1 : layout.columns;
  return {
    ...common,
    gridTemplateColumns: Array<string>(columns).fill(`${layout.trackWidth}px`),
    gridAutoRows: ["auto"],
    width: `${columns * layout.trackWidth + (columns - 1) * layout.gap}px`,
  };
}

/** 컨테이너에 넣을 available width — 고정 track 합계 (horizontal 은 상한만 준다). */
export function resolveAvailableWidth(
  layout: ResolvedPageLayout,
  pageCount: number,
): number {
  if (layout.direction === "horizontal") {
    return Math.max(1, pageCount) * (layout.trackWidth + layout.gap) * 4;
  }
  const columns = layout.direction === "vertical" ? 1 : layout.columns;
  return columns * layout.trackWidth + (columns - 1) * layout.gap;
}

// ── 엔진 인스턴스 (파생 전용, 메인 레이아웃 트리와 분리) ───────────────────
