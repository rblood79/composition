/**
 * 셰이더 미리 준비 — 화면 밖 작은 surface 에 노드를 미리 그려 GPU 프로그램을 쉬는 시간에 만들어 둔다.
 *
 * Skia 는 새로운 그리기 조합 (도형 종류 × 칠 × clip × blur 폭) 을 처음 flush 할 때 그 프레임 안에서
 * GLSL 을 만들고 컴파일 · 링크를 기다린다. 2026-12-23 실측 (headed · DPR 2): 빈 프로젝트에서 컴포넌트
 * 30종을 놓고 이동 · 확대하는 동안 프로그램 44 ~ 48개가 상호작용 프레임에서 만들어졌고, 그 프레임은
 * Card 배치 96 ~ 371 ms · 첫 확대 62 ~ 277 ms 였다 (같은 동작의 두 번째는 50 ms 아래). blur 는 화면 배율에
 * 따라 반복 횟수 상수가 다른 프로그램이라, 그림자가 있는 문서는 새 배율마다 다시 걸린다.
 *
 * 프로그램 캐시는 `GrDirectContext` 하나에 묶여 있어 (`createSurface.ts` — resize 에서 유지, context 복원
 * 에서 사라진다) 같은 context 의 다른 surface 에 그려도 채워진다. 그래서:
 *
 * - 등록된 노드 (`useSkiaNode` registry) 와 그 안의 내부 자식 (`children`) 을 그리기 특징으로 묶어
 *   (`prewarmSignature`) 종류마다 하나만, Builder 의 줌 범위를 훑는 배율들로 (`prewarmZoomsOf`), 조상의 자식
 *   clip 이 없는 경우와 clip 아래의 세 자리로 (`PrewarmClip`) 그린다.
 * - 그리기는 화면과 같은 실행기를 거친다 (`renderCommands.ts` `drawDetachedNode` — 요소에 내는 것과 같은
 *   명령을 같은 함수로 만든다). 실행기 · leaf 렌더러가 바뀌면 준비되는 프로그램도 같이 바뀐다. 화면은 바뀌지
 *   않는다 (scratch surface).
 * - 일은 idle 조각으로 나눈다 (`pump`). 프로그램 하나의 컴파일은 쪼갤 수 없으므로 조각마다 시간 상한을 둔다.
 * - 문서에 아직 없는 종류는 처음 놓는 프레임에서 걸린다 (빈 프로젝트의 Card 96 ms · Table 108 ms @4x) —
 *   흔한 종류는 견본 (`prewarmSpecimens`) 으로 먼저 그린다. 견본은 실제 컴포넌트의 노드 데이터를 본뜬 것이다.
 * - 놓은 요소는 곧바로 선택된다 — 그 프레임의 선택 표시 (overlay) 도 견본 장면으로 먼저 그린다
 *   (`chrome`, `catalog/catalogOverlaySpecimens.ts` — 처음 놓는 프레임의 프로그램 24개 중 15개가 overlay 였다).
 *
 * 덮지 않는 것: 이미지를 쓰는 노드 (미리 그리면 화면 밖 이미지의 디코드 · 업로드를 앞당긴다) · 조상의
 * transform · clip-path 아래에서 그려지는 조합 (노드를 하나씩 따로 그린다) · 겹친 clip (둥근 조상이 그 위
 * 조상의 clip 에 잘리면 Skia 는 타원 모서리나 stencil 로 계산한다) · 견본에도 문서에도 없는 종류의 노드.
 */
import type { Canvas, CanvasKit, FontMgr, Surface } from "canvaskit-wasm";

import { MAX_ZOOM, MIN_ZOOM } from "../viewport/zoomLimits";
import type { SkiaNodeData } from "./nodeRendererTypes";
import { acquirePooledPaint, releasePooledPaint } from "./paints";
import { DRAG_ELEMENT_ALPHA, drawDetachedNode } from "./renderCommands";
import { releaseParagraphsIn } from "./retainedParagraph";
import { drawSnapshot } from "./SkiaRenderer";

/** 조각 하나가 쓰는 시간 상한 — 입력 지연을 한 프레임 안에 둔다 (컴파일 한 번은 이보다 길 수 있다). */
const SLICE_BUDGET_MS = 6;
/** idle 남은 시간이 이보다 적으면 조각을 끝낸다. */
const MIN_IDLE_MS = 2;
/** 등록소를 훑다가 이만큼마다 시간을 확인한다 (큰 문서는 노드가 1만 개를 넘는다). */
const SCAN_BATCH = 256;
/** 미리 그리는 노드 종류의 상한 — 문서가 아무리 다양해도 일이 끝난다. */
const MAX_SIGNATURES = 400;

/** 보통 노드: 글자 · 선 · 경로가 배율 구간마다 다른 그리기 방식을 쓴다. 지금 배율에 가까운 순서. */
const BASE_ZOOMS: readonly number[] = [1, 0.5, 2, 0.25, 4, MIN_ZOOM];
/**
 * blur 가 있는 노드: 화면 sigma (= sigma × 줌 × DPR) 가 약 0.7 바뀔 때마다 반복 횟수 상수가 다른
 * 프로그램이다 — 줌 범위를 촘촘히 (배율 1.15) 훑는다.
 */
const BLUR_ZOOMS: readonly number[] = (() => {
  const zooms: number[] = [];
  for (let zoom = MIN_ZOOM; zoom < MAX_ZOOM; zoom *= 1.15) zooms.push(zoom);
  zooms.push(MAX_ZOOM);
  // 1 에 가까운 배율부터.
  return zooms.sort((a, b) => Math.abs(Math.log(a)) - Math.abs(Math.log(b)));
})();

/**
 * 실행기가 요소의 BEGIN 에 옮기는 필드 (transform · clip-path · blend · 효과 · mask) 와 leaf 렌더러가 읽는
 * 필드 (`arc` 는 box 가 그린다) — 특징은 이것만으로 만든다. 자식 · 쌓임 · 자리 · 식별자는 이 노드의 그리기를
 * 바꾸지 않는다. 실행기 · 렌더러가 새 필드를 읽게 되면 여기에 더한다 (BEGIN 쪽은 테스트가 대조한다).
 */
const DRAWN_KEYS = [
  "type",
  "transform",
  "clipPath",
  "maskImage",
  "blendMode",
  "effects",
  "box",
  "text",
  "line",
  "arc",
  "path",
  "partialBorder",
  "iconPath",
] as const satisfies readonly (keyof SkiaNodeData)[];
/** 자리 · 크기 — 프로그램을 가르지 않는다. */
const SKIPPED_KEYS = new Set(["x", "y", "width", "height"]);
/** 내용 문자열 — 길이와 값이 프로그램을 가르지 않는다. */
const OPAQUE_STRING_KEYS = new Set(["content", "locale", "d"]);

/** 크기가 그리기 방식을 가르는 숫자 — 구간으로 남긴다 (나머지 숫자는 0 · 양수 · 음수만). */
function magnitude(key: string, value: number): string | undefined {
  switch (key) {
    case "sigma":
    case "sigmaX":
    case "sigmaY":
    case "spread":
      return String(Math.min(64, Math.round(value)));
    case "fontSize":
      return value < 24 ? "s" : value < 96 ? "m" : "l";
    case "strokeWidth":
    case "outlineWidth":
      return value <= 0 ? "0" : value <= 1 ? "1" : "+";
    default:
      return undefined;
  }
}

function walk(value: unknown, key: string, depth: number, out: string[]): void {
  if (value === undefined || value === null) return;
  switch (typeof value) {
    case "number":
      out.push(
        key,
        ":",
        magnitude(key, value) ?? (value === 0 ? "0" : value > 0 ? "+" : "-"),
        ";",
      );
      return;
    case "boolean":
      out.push(key, ":", value ? "t" : "f", ";");
      return;
    case "string":
      out.push(
        key,
        ":",
        OPAQUE_STRING_KEYS.has(key) || value.length > 24 ? "s" : value,
        ";",
      );
      return;
    case "object":
      break;
    default:
      return;
  }
  // 색 (rgba) 은 반투명 여부만 — 불투명 칠과 blend 경로가 다르다.
  if (value instanceof Float32Array) {
    out.push(key, ":c", value.length === 4 && value[3] < 1 ? "a" : "", ";");
    return;
  }
  if (ArrayBuffer.isView(value)) {
    out.push(key, ":b;");
    return;
  }
  if (depth >= 6) return;
  if (Array.isArray(value)) {
    out.push(key, "[", String(Math.min(value.length, 9)), ":");
    for (let i = 0; i < value.length && i < 4; i += 1)
      walk(value[i], "", depth + 1, out);
    out.push("]");
    return;
  }
  // native handle (SkImage · Paragraph …) — 있다는 것만.
  if (Object.getPrototypeOf(value) !== Object.prototype) {
    out.push(key, ":o;");
    return;
  }
  out.push(key, "{");
  const record = value as Record<string, unknown>;
  for (const name of Object.keys(record).sort())
    if (!SKIPPED_KEYS.has(name)) walk(record[name], name, depth + 1, out);
  out.push("}");
}

/**
 * 노드의 그리기 특징 — 같은 값이면 같은 GPU 프로그램들을 쓴다고 본다 (자리 · 크기 · 색 · 글자 내용은
 * 빼고, 있는 필드 · 종류 문자열 · 반투명 여부 · blur 크기를 남긴다).
 */
export function prewarmSignature(node: SkiaNodeData): string {
  const out: string[] = [];
  for (const key of DRAWN_KEYS) walk(node[key], key, 1, out);
  return out.join("");
}

function hasBlur(node: SkiaNodeData): boolean {
  if (node.box?.shadows?.length || node.text?.textShadows?.length) return true;
  return node.effects?.some((effect) => effect.type !== "opacity") ?? false;
}

/** 이 노드를 미리 그릴 줌 배율들 (가까운 순서). */
export function prewarmZoomsOf(node: SkiaNodeData): readonly number[] {
  return hasBlur(node) ? BLUR_ZOOMS : BASE_ZOOMS;
}

/** 노드가 칠하는 영역 (노드 좌표) — 선 · 아이콘은 상자가 아니라 자기 기하로 그린다 (선은 크기 0 인 노드다). */
function paintBoundsOf(node: SkiaNodeData): {
  x: number;
  y: number;
  width: number;
  height: number;
} {
  if (node.type === "line" && node.line) {
    const { x1, y1, x2, y2, strokeWidth } = node.line;
    const half = Math.max(strokeWidth, 1) / 2;
    return {
      x: Math.min(x1, x2) - half,
      y: Math.min(y1, y2) - half,
      width: Math.abs(x2 - x1) + half * 2,
      height: Math.abs(y2 - y1) + half * 2,
    };
  }
  if (node.type === "icon_path" && node.iconPath) {
    const { cx, cy, size } = node.iconPath;
    return { x: cx - size / 2, y: cy - size / 2, width: size, height: size };
  }
  return {
    x: 0,
    y: 0,
    width: node.width,
    height: node.paintHeight ?? node.height,
  };
}

/**
 * 요소 하나가 그리는 노드들 — 자신과 내부 자식 (`children`: 실행기가 요소의 self draw 로 같이 그린다) 을
 * 그리는 순서로. 숨긴 노드는 그 아래까지 그려지지 않는다.
 */
function* drawnNodes(node: SkiaNodeData, root = true): Generator<SkiaNodeData> {
  // (요소의 BEGIN 은 `visible` 그대로, 내부 자식은 없으면 보이는 것으로 읽는다.)
  if (root ? !node.visible : node.visible === false) return;
  yield node;
  if (node.children)
    for (const child of node.children) yield* drawnNodes(child, false);
}

/** 그릴 것이 없거나 (빈 상자) 미리 그리면 안 되는 (이미지) 노드. */
function isPrewarmable(node: SkiaNodeData): boolean {
  if (node.type === "container" || node.type === "image") return false;
  const bounds = paintBoundsOf(node);
  if (!(bounds.width > 0) || !(bounds.height > 0)) return false;
  if (node.image || node.maskImage?.type === "image") return false;
  const box = node.box;
  if (box?.fill?.type === "image") return false;
  if (box?.fillUnderlays?.some((fill) => fill.type === "image")) return false;
  return true;
}

/**
 * 문서와 무관하게 먼저 그리는 견본 — 빈 프로젝트에 컴포넌트를 처음 놓는 프레임을 위한 것.
 * 2026-12-23 에 컴포넌트 30종을 놓은 장면의 노드 데이터 (그리기 특징 35종) 에서 프로그램을 많이 만드는
 * 것을 본떴다. 필드 구성이 실제 노드와 같아야 문서의 같은 종류 노드가 다시 그려지지 않는다.
 */
export function prewarmSpecimens(): SkiaNodeData[] {
  type Box = NonNullable<SkiaNodeData["box"]>;
  type Text = NonNullable<SkiaNodeData["text"]>;
  const rgba = (r: number, g: number, b: number, a = 1) =>
    new Float32Array([r, g, b, a]);
  const gray = (value: number) => rgba(value, value, value);
  const white = gray(1);
  const clear = rgba(0, 0, 0, 0);
  const node = (
    type: SkiaNodeData["type"],
    width: number,
    height: number,
    rest: Partial<SkiaNodeData>,
  ): SkiaNodeData => ({
    type,
    x: 0,
    y: 0,
    width,
    height,
    visible: true,
    ...rest,
  });
  const stroke = (
    value: number,
    strokeWidth = 1,
  ): Pick<Box, "strokeColor" | "strokeWidth" | "strokeStyle"> => ({
    strokeColor: gray(value),
    strokeWidth,
    strokeStyle: "solid",
  });
  const shadow = (dy: number, sigma: number, alpha: number) => ({
    type: "drop-shadow" as const,
    source: "box-shadow" as const,
    dx: 0,
    dy,
    sigmaX: sigma,
    sigmaY: sigma,
    color: rgba(0, 0, 0, alpha),
    inner: false,
    spread: 0,
  });
  const text = (
    fontSize: number,
    fontWeight: number,
    rest: Partial<Text> = {},
  ): Text => ({
    content: "Sample 가나다",
    fontFamilies: ["Pretendard"],
    locale: "ko-KR",
    fontSize,
    fontWeight,
    lineHeight: Math.round(fontSize * 1.3),
    color: gray(0.16),
    paddingLeft: 0,
    paddingTop: 0,
    maxWidth: 160,
    whiteSpace: "nowrap",
    ...rest,
  });
  return [
    // Card — 그림자 셋을 겹친 둥근 상자.
    node("box", 160, 96, {
      box: { fillColor: white, borderRadius: 10 },
      effects: [
        shadow(2, 3.4, 0.08),
        shadow(1, 1.7, 0.04),
        shadow(0, 0.42, 0.08),
      ],
    }),
    // Table 행 — 변 하나만 있는 테두리.
    node("box", 160, 32, {
      box: {
        fillColor: clear,
        borderRadius: 0,
        ...stroke(0.78),
        strokeWidths: [0, 0, 1, 0],
      },
    }),
    // 입력 칸 — 테두리 있는 둥근 상자.
    node("box", 160, 40, {
      box: { fillColor: white, borderRadius: 10, ...stroke(0.86) },
    }),
    // 굵은 테두리의 작은 상자.
    node("box", 24, 24, {
      box: { fillColor: clear, borderRadius: 4, ...stroke(0.3, 2) },
    }),
    // 점선 테두리.
    node("box", 120, 48, {
      box: {
        fillColor: clear,
        borderRadius: 6,
        ...stroke(0.5),
        strokeStyle: "dashed",
      },
    }),
    // Button — 채운 상자 위 글자.
    node("text", 96, 32, {
      box: { fillColor: rgba(0.1, 0.35, 0.85), borderRadius: 16 },
      text: text(14, 500, { color: white }),
    }),
    // 말줄임 글자.
    node("text", 64, 18, {
      box: { fillColor: clear, borderRadius: 0 },
      text: text(14, 400, {
        textOverflow: "ellipsis",
        clipText: true,
        maxWidth: 64,
        intrinsicWidth: 110,
      }),
    }),
    // 큰 글자 (제목).
    node("text", 200, 40, {
      box: { fillColor: clear, borderRadius: 0 },
      text: text(32, 700, { maxWidth: 200 }),
    }),
    // 선으로 그린 아이콘.
    node("icon_path", 16, 16, {
      iconPath: {
        paths: ["m6 9 6 6 6-6"],
        cx: 8,
        cy: 8,
        size: 16,
        strokeColor: gray(0.16),
        strokeWidth: 2,
      },
    }),
  ];
}

/**
 * 한 종류를 그릴 사본들. 등록소의 노드를 직접 그리지 않는다 — 그리며 붙는 글자 문단은 사본의 것이고, 그
 * 종류를 다 그린 뒤 놓는다 (`release`). 자식 · 식별자는 뗀다: 놓을 때 살아 있는 자식의 문단을 건드리지 않고,
 * 계측이 이 그리기를 화면의 요소로 세지 않는다.
 *
 * 효과 (그림자 · blur) 가 여럿이면 하나씩 나눈다 — 효과마다 프로그램이 따로라 나눠 그려도 같은 프로그램이
 * 만들어지고, 한 번의 그리기에 컴파일이 몰리지 않는다 (2026-12-23: 그림자 셋을 한 번에 그린 idle 조각이
 * 4배 감속에서 183 ms 였다).
 */
function prewarmParts(node: SkiaNodeData): SkiaNodeData[] {
  const own: SkiaNodeData = {
    ...node,
    elementId: undefined,
    children: undefined,
  };
  const effects = node.effects;
  if (!effects || effects.length < 2) return [own];
  return effects.map((effect) => ({ ...own, effects: [effect] }));
}

/**
 * 조상의 자식 clip (`overflow`) 과 그 안에서 노드가 놓인 자리. clip 변을 가로지르는 그리기는 clip 을 프로그램
 * 안에서 계산하고, 네모 clip 과 둥근 clip (둥근 상자의 안쪽 상자) 은 서로 다른 프로그램이다. 어디를
 * 가로지르는지도 프로그램을 가른다 (2026-12-25 실측 — `prewarmClipBox`):
 *
 * - `rect` · `rounded`: 조상의 왼쪽 위 구석에 붙고 오른쪽은 잘린다 (컨테이너의 첫 자식 · 머리행). 상자 밖에
 *   칠하는 것 (그림자) 이 clip 변에 걸리고, 채움은 clip 을 다 덮지 못한다.
 * - `covered`: 둥근 조상을 노드가 다 덮는다 (조상을 채운 바탕). Skia 는 clip 을 다 덮는 단색 채움을 clip
 *   모양의 둥근 사각형으로 바꿔 그린다 — 다른 프로그램이다.
 */
export type PrewarmClip = "none" | "rect" | "rounded" | "covered";
const PREWARM_CLIPS: readonly PrewarmClip[] = [
  "none",
  "rect",
  "rounded",
  "covered",
];

/** 지금 그릴 수 있는 대상 (scratch surface · 글꼴) — 조각 하나 동안 쓴다. */
export interface ShaderPrewarmTarget {
  /** 노드 하나를 `zoom` 배율로, 조상의 자식 clip `clip` 아래에서 그리고 flush 한다. */
  draw(node: SkiaNodeData, zoom: number, clip: PrewarmClip): void;
  /** 노드 데이터에 없는 그리기의 `index` 번째 (`ShaderPrewarmHost.chrome` 개) — context 마다 한 번씩. */
  drawChrome(index: number): void;
}

export interface ShaderPrewarmHost {
  /**
   * 노드 데이터에 없는 그리기의 수 — 끌기의 반투명 layer · 줌 중 스냅샷 보간, 선택 표시 (overlay) 의 견본
   * 장면들. 하나가 한 걸음이다 (한 번의 그리기에 컴파일이 몰리지 않는다).
   */
  chrome: number;
  /** 노드 등록소가 바뀔 때마다 달라지는 값. */
  version(): number;
  /** GPU context 세대 — 바뀌면 만들어 둔 프로그램이 사라졌으므로 처음부터 다시 한다. */
  generation(): number;
  /** 등록된 노드. 순회는 여러 조각에 걸치고, 그 사이 등록소가 바뀔 수 있다. */
  nodes(): Iterable<SkiaNodeData>;
  /** 그릴 수 없으면 (surface · 글꼴 준비 전) null — 이번 조각은 아무것도 하지 않는다. */
  begin(): ShaderPrewarmTarget | null;
  /** 다 그린 사본에 그리며 붙은 것 (글자 문단) 을 놓는다. */
  release(node: SkiaNodeData): void;
  now(): number;
}

export interface ShaderPrewarmStats {
  /** 미리 그린 노드 종류 수. */
  signatures: number;
  /** 그리기 호출 수 (노드 × 배율 × clip 자리, chrome 걸음). */
  draws: number;
  /** 그리기에 쓴 시간 합 (ms). */
  drawMs: number;
  /** 가장 길었던 그리기 한 번 (ms) — 컴파일이 든 그리기다. */
  maxDrawMs: number;
  stopped: boolean;
}

export interface ShaderPrewarm {
  /**
   * idle 조각 하나. `timeRemaining` 이 남아 있고 조각 상한 안인 동안 일한다.
   * true = 일이 남았다 (다음 idle 에 다시 부른다).
   */
  pump(timeRemaining: () => number): boolean;
  /** 할 일이 있는가 — 새 노드 · 새 context · 남은 그리기. */
  pending(): boolean;
  stats(): ShaderPrewarmStats;
  /** 그만둔다 — 그리던 사본을 놓는다. */
  dispose(): void;
}

/** 한 걸음 — 그리기 하나, 또는 그리지 않고 시간만 확인하는 자리 (`pause`). */
type Step =
  | { node: SkiaNodeData; zoom: number; clip: PrewarmClip }
  | { chrome: number }
  | "pause";

export function createShaderPrewarm(host: ShaderPrewarmHost): ShaderPrewarm {
  let stopped = false;
  let generation = host.generation();
  /** 마지막으로 훑기 시작한 등록소 version — undefined = 이 context 에서 아직 훑지 않았다. */
  let scannedVersion: number | undefined;
  let scanned = new WeakSet<SkiaNodeData>();
  const seen = new Set<string>();
  /** 진행 중인 훑기 — 등록소를 한 번 끝까지 본다. */
  let pass: Generator<Step, void> | null = null;
  const timing = { draws: 0, drawMs: 0, maxDrawMs: 0 };

  /**
   * 한 종류의 그리기들 — 끝나거나 중간에 그만두면 사본을 놓는다.
   *
   * blur 가 있는 종류도 clip 을 모든 배율에 건다. 그림자는 상자 모양의 clip 을 스스로 걸고 그 모양의
   * 프로그램이 배율에 따라 달라, 조상 clip 과의 조합이 배율마다 다르다 (2026-12-24 실측: clip 을 보통 배율에만
   * 걸었더니 idle 그리기 시간은 절반이 됐지만 확대 중 프로그램 2개와 100 ms 프레임이 돌아왔다).
   */
  function* draws(node: SkiaNodeData): Generator<Step, void> {
    const parts = prewarmParts(node);
    try {
      for (const zoom of prewarmZoomsOf(node))
        for (const part of parts)
          for (const clip of PREWARM_CLIPS) yield { node: part, zoom, clip };
    } finally {
      for (const part of parts) host.release(part);
    }
  }

  function* scan(first: boolean): Generator<Step, void> {
    if (first)
      for (let index = 0; index < host.chrome; index += 1)
        yield { chrome: index };
    let visited = 0;
    for (const root of host.nodes()) {
      if (seen.size >= MAX_SIGNATURES) return;
      visited += 1;
      if (visited % SCAN_BATCH === 0) yield "pause";
      if (scanned.has(root)) continue;
      scanned.add(root);
      for (const node of drawnNodes(root)) {
        if (node !== root) {
          visited += 1;
          if (visited % SCAN_BATCH === 0) yield "pause";
        }
        if (seen.size >= MAX_SIGNATURES) return;
        if (!isPrewarmable(node)) continue;
        const signature = prewarmSignature(node);
        if (seen.has(signature)) continue;
        seen.add(signature);
        yield* draws(node);
      }
    }
  }

  /** 진행 중인 훑기를 끝낸다 — 그리던 종류의 사본을 놓는다 (`scan` 의 finally). */
  const endPass = () => {
    pass?.return();
    pass = null;
  };

  const pending = (): boolean =>
    !stopped &&
    (host.generation() !== generation ||
      pass !== null ||
      (seen.size < MAX_SIGNATURES && host.version() !== scannedVersion));

  const run = (step: Exclude<Step, "pause">, target: ShaderPrewarmTarget) => {
    const start = host.now();
    try {
      if ("chrome" in step) target.drawChrome(step.chrome);
      else target.draw(step.node, step.zoom, step.clip);
    } catch {
      // 미리 그리기는 화면에 필요한 일이 아니다 — 한 번 실패하면 이 세션에서는 그만둔다.
      stopped = true;
      endPass();
      return;
    }
    const took = host.now() - start;
    timing.draws += 1;
    timing.drawMs += took;
    if (took > timing.maxDrawMs) timing.maxDrawMs = took;
  };

  return {
    pending,
    stats: () => ({ signatures: seen.size, ...timing, stopped }),
    dispose() {
      stopped = true;
      endPass();
    },
    pump(timeRemaining) {
      if (stopped) return false;
      const target = host.begin();
      if (!target) return false;
      if (host.generation() !== generation) {
        // 새 context — 프로그램이 사라졌다. 처음부터 다시.
        endPass();
        generation = host.generation();
        scannedVersion = undefined;
        scanned = new WeakSet();
        seen.clear();
      }
      const sliceStart = host.now();
      while (
        timeRemaining() > MIN_IDLE_MS &&
        host.now() - sliceStart < SLICE_BUDGET_MS
      ) {
        if (!pass) {
          if (!pending()) return false;
          const first = scannedVersion === undefined;
          scannedVersion = host.version();
          pass = scan(first);
        }
        const next = pass.next();
        if (next.done) pass = null;
        else if (next.value !== "pause") {
          run(next.value, target);
          if (stopped) return false;
        }
      }
      return pending();
    },
  };
}

// ── CanvasKit 쪽 ─────────────────────────────────────────────────────────────

/** scratch surface 한 변 (device px) — 프로그램은 크기와 무관하다. */
export const PREWARM_SCRATCH_PX = 256;
const SCRATCH_PX = PREWARM_SCRATCH_PX;
/** 노드를 놓는 자리 — 정수 화소에 맞지 않게 (화면의 노드 · clip 도 대개 소수 자리다). */
const ORIGIN = 8.3;
const TRANSPARENT = new Float32Array(4);

export interface SkiaShaderPrewarmSource {
  ck: CanvasKit;
  dpr: number;
  /** content surface 와 같은 context · 같은 규격의 작은 surface. context 가 없으면 null. */
  makeScratchSurface(px: number): Surface | null;
  generation(): number;
  fontMgr(): FontMgr | undefined;
  version(): number;
  nodes(): Iterable<SkiaNodeData>;
  /**
   * 노드 데이터 밖의 그리기 — 선택 표시 (overlay) 의 견본 장면 (`catalogOverlaySpecimenDraws`). 하나씩
   * 비운 scratch canvas 에 그리고 flush 한다.
   */
  chrome?: readonly ((canvas: Canvas) => void)[];
}

/** clip 변을 둘 수 있는 가장 먼 자리 (device px, 노드의 왼쪽 위에서) — surface 안에 둔다. */
const CLIP_REACH_PX = SCRATCH_PX - 6.6 - ORIGIN;

/**
 * `clip` 자리의 조상 상자 (노드 좌표 — `bounds` 는 노드가 칠하는 영역, `scale` 은 device px / 노드 px).
 * clip 변이 그려지는 영역을 가로질러야 clip 이 프로그램에 들어간다 (그림을 다 담는 clip 은 빠진다). 변은
 * surface 안에 둔다 (device px 로 잡아 노드 단위로 되돌린다 — surface 밖의 그리기는 프로그램을 만들지 않고,
 * surface 에 잘린 둥근 clip 은 다른 모양으로 계산된다).
 */
export function prewarmClipBox(
  bounds: { x: number; y: number; width: number; height: number },
  scale: number,
  clip: Exclude<PrewarmClip, "none">,
): { x: number; y: number; width: number; height: number; radius: number } {
  const cut = (extent: number) =>
    Math.min(extent * scale * 0.81, CLIP_REACH_PX) / scale;
  let box: { x: number; y: number; width: number; height: number };
  if (clip === "covered") {
    // 조상이 노드 안에 있다: 네 변 모두 그림을 가로지른다.
    const inset = (extent: number) =>
      Math.min(extent * scale * 0.19, 24.4) / scale;
    const left = inset(bounds.width);
    const top = inset(bounds.height);
    box = {
      x: bounds.x + left,
      y: bounds.y + top,
      width: cut(bounds.width) - left,
      height: cut(bounds.height) - top,
    };
  } else {
    // 조상의 왼쪽 위 구석: 왼쪽 · 위 변은 노드의 변 위에 (그 밖에 칠하는 그림자가 걸린다), 오른쪽은 노드를
    // 자르고, 아래는 노드보다 길다 (노드가 clip 을 다 덮지 않는다 — surface 가 모자라면 거기까지).
    box = {
      x: bounds.x,
      y: bounds.y,
      width: cut(bounds.width),
      height: Math.min(bounds.height * scale * 1.3 + 8, CLIP_REACH_PX) / scale,
    };
  }
  return {
    ...box,
    radius: clip === "rect" ? 0 : Math.min(box.width, box.height) * 0.3,
  };
}

/**
 * 노드 하나를 scratch canvas 에 실행기로 그린다 (`drawDetachedNode`). clip 이 있으면 그 clip 을 가진 조상
 * 상자를 세워 (`prewarmClipBox`) 그 자식으로 놓는다 — 자식 clip 은 실행기가 장면의 요소에 하는 대로 정해진다.
 */
function drawNode(
  ck: CanvasKit,
  canvas: Canvas,
  node: SkiaNodeData,
  fontMgr: FontMgr,
  scale: number,
  clip: PrewarmClip,
): void {
  const bounds = paintBoundsOf(node);
  canvas.clear(ck.TRANSPARENT);
  canvas.save();
  // 칠하는 영역의 왼쪽 위를 surface 안 (`ORIGIN`) 에 둔다 — 원점에서 먼 기하도 surface 에 걸린다.
  canvas.translate(ORIGIN, ORIGIN);
  canvas.scale(scale, scale);
  canvas.translate(-bounds.x, -bounds.y);
  if (clip === "none") drawDetachedNode(ck, canvas, node, fontMgr);
  else {
    const { radius, ...box } = prewarmClipBox(bounds, scale, clip);
    const parent: SkiaNodeData = {
      type: "container",
      ...box,
      visible: true,
      clipChildren: true,
      ...(radius > 0
        ? { box: { fillColor: TRANSPARENT, borderRadius: radius } }
        : {}),
    };
    drawDetachedNode(ck, canvas, node, fontMgr, {
      parent,
      x: -parent.x,
      y: -parent.y,
    });
  }
  canvas.restore();
}

/** 노드 데이터 밖의 그리기: 끌기의 반투명 layer, 줌 중 content 스냅샷의 보간 (`SkiaRenderer` blit). */
function drawChrome(ck: CanvasKit, surface: Surface, canvas: Canvas): void {
  canvas.clear(ck.TRANSPARENT);
  const paint = acquirePooledPaint(ck);
  try {
    paint.setColor(ck.Color4f(0.2, 0.4, 0.6, 1));
    canvas.drawRect(ck.LTRBRect(4.3, 4.3, 60.7, 40.7), paint);
    const layerPaint = acquirePooledPaint(ck);
    layerPaint.setAlphaf(DRAG_ELEMENT_ALPHA);
    canvas.saveLayer(layerPaint);
    releasePooledPaint(layerPaint);
    canvas.drawRect(ck.LTRBRect(20.3, 20.3, 90.7, 70.7), paint);
    canvas.restore();
  } finally {
    releasePooledPaint(paint);
  }
  surface.flush();
  const snapshot = surface.makeImageSnapshot();
  try {
    canvas.save();
    canvas.scale(1.37, 1.37);
    drawSnapshot(canvas, snapshot, 3.3, 3.3, false);
    drawSnapshot(canvas, snapshot, 5.3, 5.3, true);
    canvas.restore();
    surface.flush();
  } finally {
    snapshot.delete();
  }
}

/** `createShaderPrewarm` 을 CanvasKit scratch surface 에 묶는다. */
export function createSkiaShaderPrewarm(
  source: SkiaShaderPrewarmSource,
): ShaderPrewarm {
  const { ck } = source;
  let surface: Surface | null = null;
  let surfaceGeneration = -1;
  const scratch = (): Surface | null => {
    const generation = source.generation();
    if (surface && surfaceGeneration === generation) return surface;
    // 옛 context 의 surface 는 context 와 함께 무효다 — 지우고 새로 만든다.
    surface?.delete();
    surface = source.makeScratchSurface(SCRATCH_PX);
    surfaceGeneration = generation;
    return surface;
  };
  const specimens = prewarmSpecimens();
  const chrome = source.chrome ?? [];
  const prewarm = createShaderPrewarm({
    // (끌기 layer · 스냅샷 보간이 먼저, 이어 overlay 장면들.)
    chrome: 1 + chrome.length,
    version: source.version,
    generation: source.generation,
    now: () => performance.now(),
    // 견본 먼저 — 문서의 같은 종류 노드는 이미 본 것으로 걸러진다.
    *nodes() {
      yield* specimens;
      yield* source.nodes();
    },
    release: releaseParagraphsIn,
    begin() {
      const target = scratch();
      const fontMgr = source.fontMgr();
      if (!target || !fontMgr) return null;
      const canvas = target.getCanvas();
      return {
        draw(node, zoom, clip) {
          drawNode(ck, canvas, node, fontMgr, zoom * source.dpr, clip);
          target.flush();
        },
        drawChrome(index) {
          if (index === 0) return drawChrome(ck, target, canvas);
          canvas.clear(ck.TRANSPARENT);
          chrome[index - 1]!(canvas);
          target.flush();
        },
      };
    },
  });
  return {
    ...prewarm,
    dispose() {
      prewarm.dispose();
      surface?.delete();
      surface = null;
    },
  };
}
