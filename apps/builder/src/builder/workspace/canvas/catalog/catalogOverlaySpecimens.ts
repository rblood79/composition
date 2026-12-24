/**
 * 선택 표시 (overlay) 견본 — 셰이더 미리 준비 (`skia/shaderPrewarm.ts`) 가 화면 밖에 그리는 overlay 장면들.
 *
 * 컴포넌트를 놓으면 곧바로 선택되고, 그 프레임의 overlay 가 처음 쓰는 GPU 프로그램은 그 프레임 안에서
 * 만들어진다. 2026-12-25 실측 (컴포넌트 30종을 각각 새 프로젝트에 처음 놓기 · CPU 4x): 프레임 안에서
 * 만들어진 프로그램 24개 중 15개가 overlay 의 것이었다 — grid 의 칸 선 (자식 상자를 Difference clip 으로
 * 뺀다: 선에 걸리는 자식 수마다 다른 프로그램이다), 빈 slot 의 빗금, 간격 손잡이 (요소의 보이는 상자로
 * clip), 바인딩 배지.
 *
 * 화면의 overlay 와 같은 코드 (`catalogOverlayNode`) 에 지어낸 상태를 넣어 그린다 — overlay 의 그리기가
 * 바뀌면 준비되는 프로그램도 같이 바뀐다. 장면 하나는 overlay 의 한 갈래를 맡는다 (한 번의 그리기에 컴파일이
 * 몰리지 않게 나눈다). 크기는 화면 px 로 잡는다: overlay 의 선 · 손잡이 · 글자는 줌과 무관하게 화면 크기가
 * 같다.
 *
 * 덮지 않는 것: 겹친 page 의 가림 (`occluders`) · AI 표시 · 수동 가이드 · 글자 편집 중의 상태.
 */
import type { Canvas, CanvasKit, FontMgr } from "canvaskit-wasm";

import type { CatalogGesturePreview } from "../../../catalogRuntime/canvasGesture";
import type { CatalogOverflowTree } from "../../../catalogRuntime/canvasOverflow";
import type {
  CatalogSelectionItem,
  CatalogSessionState,
} from "../../../catalogRuntime/session";
import { buildSpacingBands } from "../interaction/spacingGeometry";
import type { BoundingBox } from "../selection/types";
import {
  catalogOverlayNode,
  type CatalogOverlayInputs,
} from "./catalogOverlay";

/** 견본 장면의 줌 — 정수 배율이 아니게 (화면의 overlay 도 대개 소수 자리에 그려진다). */
const ZOOM = 0.8;
/** 견본 장면의 카메라 이동 (화면 px) — 화소 경계에 맞지 않게. */
const PAN_X = 6.3;
const PAN_Y = 5.7;

/** grid 의 칸 선에서 빼는 자식 상자 수 — Skia 는 넷까지 프로그램 안에서 계산하고 그 위는 mask 를 더한다. */
export const GRID_CHILD_COUNTS: readonly number[] = [1, 2, 3, 4, 6];

export interface CatalogOverlaySpecimenOptions {
  /** 그릴 surface 의 device px / css px. */
  dpr: number;
  /** 그릴 surface 한 변 (css px) — 장면을 이 안에 놓는다 (밖의 그리기는 프로그램을 만들지 않는다). */
  extent: number;
  fontMgr: () => FontMgr | undefined;
}

export interface CatalogOverlaySpecimen {
  /** 장면의 이름 (계측 · 테스트). */
  name: string;
  /** 장면에 넣는 overlay 입력 — 화면의 overlay 가 받는 것과 같은 형태. */
  inputs: CatalogOverlayInputs;
}

const item = (identity: string): CatalogSelectionItem => ({
  identity,
  target: { kind: "node", id: `project:node:${identity}` as const },
});

/**
 * overlay 의 갈래마다 하나씩인 견본 장면. 상자는 한 변 100 인 자리에 적고 (`extent` 에 맞춰 늘린다) scene
 * 좌표로 넘긴다.
 */
export function catalogOverlaySpecimens(
  options: Pick<CatalogOverlaySpecimenOptions, "extent" | "fontMgr">,
): CatalogOverlaySpecimen[] {
  // (화면 px 로 `extent` 의 92% 를 쓴다 — 선 굵기 · 글자가 가장자리 밖으로 나가지 않게.)
  const unit = (options.extent * 0.92) / ZOOM / 100;
  const box = (
    x: number,
    y: number,
    width: number,
    height: number,
  ): BoundingBox => ({
    x: x * unit,
    y: y * unit,
    width: width * unit,
    height: height * unit,
  });
  const area = box(0, 0, 100, 100);
  const scene = (
    name: string,
    state: Partial<CatalogSessionState>,
    boxes: Record<string, BoundingBox>,
    rest: Partial<CatalogOverlayInputs> = {},
  ): CatalogOverlaySpecimen => {
    const bounds = new Map(Object.entries(boxes));
    return {
      name,
      inputs: {
        session: () => ({
          pageId: undefined,
          selection: [],
          hover: undefined,
          editingContext: undefined,
          textEditing: undefined,
          breakpoint: "desktop",
          ...state,
        }),
        bounds: () => bounds,
        hitBounds: () => bounds,
        viewport: () => area,
        recordsOf: () => [],
        zoom: () => ZOOM,
        fontMgr: options.fontMgr,
        handleAccepted: () => true,
        badgeHits: new Map(),
        ...rest,
      },
    };
  };

  const owner = box(8, 8, 84, 72);
  const first = box(16, 16, 30, 24);
  const second = box(54, 16, 30, 24);
  const third = box(16, 48, 30, 24);
  // 간격 띠 — 화면의 것과 같은 함수로 만든다 (padding 네 변 + gap 하나). 값이 0 인 변의 손잡이는 요소의
  // 변 위에 놓여 clip 을 가로지르고 (흔한 경우: padding 없는 컨테이너), 값이 있는 변의 것은 안에 놓인다.
  const bands = buildSpacingBands({
    ownerBounds: owner,
    border: { top: 0, right: 0, bottom: 0, left: 0 },
    padding: { top: 0, right: 7 * unit, bottom: 7 * unit, left: 0 },
    gap: {
      axis: "horizontal",
      value: 8 * unit,
      reverse: false,
      childBounds: [first, second],
    },
  });
  const cells = [0, 1, 2, 3, 4, 5].map((index) =>
    box(8 + (index % 3) * 28, 8 + Math.floor(index / 3) * 36, 28, 36),
  );
  // grid: 칸 선에서 자식 상자를 뺀다 — 프로그램은 선 하나 (칸의 테두리) 에 걸리는 자식 수로 갈린다. 칸
  // 하나가 자식 `count` 개를 담게 한다 (여러 칸에 걸친 자식 · 한 칸에 겹친 자식).
  const track = box(8, 8, 84, 72);
  const grid = (count: number): CatalogOverlaySpecimen => {
    const children = Array.from(
      { length: count },
      (_, index): [string, BoundingBox] => [
        `cell-${index}`,
        box(12 + (index % 3) * 27, 13 + Math.floor(index / 3) * 34, 21, 26),
      ],
    );
    return scene(
      `grid-${count}`,
      { selection: [item("grid")] },
      { grid: track, ...Object.fromEntries(children) },
      {
        gridCells: (identity) => (identity === "grid" ? [track] : []),
        childrenOf: (identity) =>
          identity === "grid" ? children.map(([id]) => id) : [],
      },
    );
  };
  const overflow = (
    clips: Record<string, string>,
    parents: Record<string, string>,
  ): CatalogOverflowTree => ({
    overflowOf: (id) => clips[id],
    parentOf: (id) => parents[id],
    childrenOf: (id) =>
      Object.keys(parents).filter((child) => parents[child] === id),
  });
  const gesture = (preview: CatalogGesturePreview) => ({
    gesture: () => preview,
  });

  return [
    // 요소 하나 선택: 선택선 · 손잡이 여덟 · 크기 표시.
    scene("selection", { selection: [item("owner")] }, { owner }),
    // 칸 하나를 고른 grid: 선택선이 점선이다.
    scene(
      "selection-dashed",
      { selection: [item("owner")] },
      { owner },
      { dashedSelection: () => "owner" },
    ),
    // 여럿 선택: 각자의 선택선 + 전체를 두른 상자.
    scene(
      "selection-many",
      { selection: [item("first"), item("second")] },
      { first, second },
    ),
    // 선택한 컨테이너의 간격 손잡이 — 요소의 보이는 상자로 clip 하고, 가리킨 띠는 빗금.
    scene(
      "spacing",
      { selection: [item("owner")] },
      { owner, first, second },
      {
        spacing: () => ({
          bands,
          clipRect: owner,
          hoveredBandId: bands[0]?.id ?? null,
        }),
      },
    ),
    // slot: 빈 slot 의 빗금, 찬 slot 의 테두리, 높이 0 인 slot 의 띠.
    scene(
      "slots",
      { selection: [item("owner")] },
      { owner },
      {
        slots: () => [
          { box: box(16, 16, 68, 20), empty: true, role: "origin" },
          { box: box(16, 42, 68, 14), empty: false, role: "instance" },
          {
            box: box(16, 62, 68, 0),
            empty: true,
            role: "origin",
            room: 12 * unit,
          },
        ],
      },
    ),
    ...GRID_CHILD_COUNTS.map(grid),
    // hover: 가리킨 컨테이너의 실선 · 그 잎의 점선 · 넘친 자식 · 들어간 편집 맥락의 테두리.
    scene(
      "hover",
      { hover: item("owner"), editingContext: "project:node:context" },
      { owner, first, second, outside: box(70, 60, 28, 30) },
      {
        hoverLeaves: () => ["first", "second"],
        recordsOf: () => ["owner"],
        overflow: () =>
          overflow(
            { owner: "hidden" },
            { first: "owner", second: "owner", outside: "owner" },
          ),
      },
    ),
    // 스크롤 상자를 벗어난 선택 자식의 빗금, Alt 로 재는 거리.
    scene(
      "overflow-measure",
      { selection: [item("third")], hover: item("second") },
      { owner: box(8, 8, 84, 52), second, third },
      {
        overflow: () => overflow({ owner: "auto" }, { third: "owner" }),
        measuring: () => true,
      },
    ),
    // 내용 자리 표시: page 테두리 · 화면 높이 점선 · 다 그리지 않은 행 · 채우는 중인 page · 바인딩 배지.
    scene(
      "content",
      {},
      { page: box(4, 4, 92, 92), loading: box(8, 62, 84, 30) },
      {
        pageBorders: () => ({
          roots: ["page"],
          color: Float32Array.of(0.5, 0.5, 0.5, 1),
          fold: 40 * unit,
        }),
        remainders: () => [{ box: box(8, 34, 84, 22), hiddenRows: 12 }],
        loadingPages: () => [{ identity: "loading", label: "Loading" }],
        badges: () => [
          {
            collectionId: "specimen",
            name: "Data",
            state: "normal",
            bounds: box(8, 8, 60, 20),
            pageId: null,
          },
        ],
      },
    ),
    // 끌기: 놓을 자리 · 정렬선 · 거리 · 크기 표시 · 간격 값.
    scene(
      "drag",
      { selection: [item("first")] },
      { first, second },
      gesture({
        ghost: box(20, 50, 30, 24),
        ghosts: [box(56, 50, 30, 24)],
        container: owner,
        line: box(50, 16, 0.6, 24),
        cells: cells.slice(0, 2),
        cell: cells[2],
        gridGuides: cells.slice(3),
        snapGuides: [
          {
            kind: "line",
            axis: "x",
            position: 20 * unit,
            start: 10 * unit,
            end: 80 * unit,
            markers: [16 * unit, 50 * unit],
          },
          {
            kind: "spacing",
            axis: "x",
            value: 8 * unit,
            cross: 28 * unit,
            segments: [
              { start: 46 * unit, end: 54 * unit },
              { start: 84 * unit, end: 92 * unit },
            ],
          },
        ],
        distances: [
          {
            axis: "x",
            start: 8 * unit,
            end: 20 * unit,
            cross: 62 * unit,
            value: 12 * unit,
          },
          {
            axis: "y",
            start: 8 * unit,
            end: 50 * unit,
            cross: 35 * unit,
            value: 42 * unit,
          },
        ],
        sizeLabel: box(20, 50, 30, 24),
      }),
    ),
    // 영역 선택 · 끌리는 요소의 선택선 · 끄는 중인 간격.
    scene(
      "drag-moving",
      { selection: [item("first")] },
      { first, second },
      gesture({
        marquee: box(10, 44, 60, 40),
        highlights: [second],
        moving: ["first"],
        ghost: box(20, 50, 30, 24),
        spacing: {
          bands,
          active: {
            bandId: bands[0]?.id ?? "",
            bandIds: bands.slice(0, 2).map((band) => band.id),
            mode: "drag",
          },
        },
      }),
    ),
  ];
}

/**
 * 견본 장면들을 그리는 함수들 — 하나가 장면 하나를 화면의 overlay 가 그려지는 변환 아래에서 그린다
 * (`SkiaRenderer.renderNodeWithCamera`: dpr → 카메라 이동 → 줌).
 */
export function catalogOverlaySpecimenDraws(
  ck: CanvasKit,
  options: CatalogOverlaySpecimenOptions,
): ((canvas: Canvas) => void)[] {
  const viewport = new DOMRect(
    -PAN_X / ZOOM,
    -PAN_Y / ZOOM,
    options.extent / ZOOM,
    options.extent / ZOOM,
  );
  return catalogOverlaySpecimens(options).map(({ inputs }) => (canvas) => {
    // (page 테두리의 Paint 는 node 가 가진다 — 장면을 그리는 동안만 둔다.)
    const overlay = catalogOverlayNode(ck, inputs);
    canvas.save();
    try {
      canvas.scale(options.dpr, options.dpr);
      canvas.translate(PAN_X, PAN_Y);
      canvas.scale(ZOOM, ZOOM);
      overlay.renderSkia(canvas, viewport);
    } finally {
      canvas.restore();
      overlay.dispose();
    }
  });
}
