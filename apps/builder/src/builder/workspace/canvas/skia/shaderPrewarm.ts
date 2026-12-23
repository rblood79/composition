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
 * - 등록된 노드 (`useSkiaNode` registry) 를 그리기 특징으로 묶어 (`prewarmSignature`) 종류마다 하나만,
 *   Builder 의 줌 범위를 훑는 배율들로 (`prewarmZoomsOf`), 조상 clip 이 걸린 경우와 아닌 경우로 그린다.
 * - 프레임이 쓰는 leaf 렌더러 (`renderBox` · `renderText` …) 와 효과 layer (`beginRenderEffects`) 를 그대로
 *   부른다 — 같은 Skia 호출이라 같은 프로그램이 만들어진다. 화면은 바뀌지 않는다 (scratch surface).
 * - 일은 idle 조각으로 나눈다 (`pump`). 프로그램 하나의 컴파일은 쪼갤 수 없으므로 조각마다 시간 상한을 둔다.
 *
 * - 문서에 아직 없는 종류는 처음 놓는 프레임에서 걸린다 (빈 프로젝트의 Card 96 ms · Table 108 ms @4x) —
 *   흔한 종류는 견본 (`prewarmSpecimens`) 으로 먼저 그린다. 견본은 실제 컴포넌트의 노드 데이터를 본뜬 것이다.
 *
 * 덮지 않는 것: 이미지를 쓰는 노드 (미리 그리면 화면 밖 이미지의 디코드 · 업로드를 앞당긴다) · overlay
 * (선택 · hover 표시) · 견본에도 문서에도 없는 종류의 노드.
 */
import type { Canvas, CanvasKit, FontMgr, Surface } from "canvaskit-wasm";

import { toSkiaBlendMode } from "./blendModes";
import { beginRenderEffects, endRenderEffects } from "./effects";
import {
  renderBox,
  renderIconPath,
  renderLine,
  renderPartialBorder,
  renderPath,
  renderText,
  getEditingElementId,
} from "./nodeRenderers";
import type { SkiaNodeData } from "./nodeRendererTypes";
import { acquirePooledPaint, releasePooledPaint } from "./paints";

/** 조각 하나가 쓰는 시간 상한 — 입력 지연을 한 프레임 안에 둔다 (컴파일 한 번은 이보다 길 수 있다). */
const SLICE_BUDGET_MS = 6;
/** idle 남은 시간이 이보다 적으면 조각을 끝낸다. */
const MIN_IDLE_MS = 2;
/** 한 번에 특징을 계산하는 노드 수 (조각 안의 한 걸음). */
const CLASSIFY_BATCH = 64;
/** 미리 그리는 노드 종류의 상한 — 문서가 아무리 다양해도 일이 끝난다. */
const MAX_SIGNATURES = 400;

const MIN_ZOOM = 0.1;
const MAX_ZOOM = 5;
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

/** 자리 · 크기 · 식별자 — 프로그램을 가르지 않는다. */
const SKIPPED_KEYS = new Set([
  "x",
  "y",
  "width",
  "height",
  "paintHeight",
  "elementId",
]);
/** 내용 문자열 — 길이와 값이 프로그램을 가르지 않는다. */
const OPAQUE_STRING_KEYS = new Set([
  "content",
  "imageUrl",
  "src",
  "url",
  "locale",
  "path",
  "d",
]);

/** 크기가 그리기 방식을 가르는 숫자 — 구간으로 남긴다 (나머지 숫자는 0 · 양수 · 음수만). */
function magnitude(key: string, value: number): string | undefined {
  switch (key) {
    case "sigma":
    case "sigmaX":
    case "sigmaY":
    case "spread":
    case "blur":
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
  for (const name of Object.keys(record).sort()) {
    if (SKIPPED_KEYS.has(name) || name.startsWith("presentation")) continue;
    walk(record[name], name, depth + 1, out);
  }
  out.push("}");
}

/**
 * 노드의 그리기 특징 — 같은 값이면 같은 GPU 프로그램들을 쓴다고 본다 (자리 · 크기 · 색 · 글자 내용은
 * 빼고, 있는 필드 · 종류 문자열 · 반투명 여부 · blur 크기를 남긴다). 새 필드는 손대지 않아도 반영된다.
 */
export function prewarmSignature(node: SkiaNodeData): string {
  const out: string[] = [];
  walk(node, "", 0, out);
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

/** 그릴 것이 없거나 (숨김 · 빈 상자) 미리 그리면 안 되는 (이미지) 노드. */
function isPrewarmable(node: SkiaNodeData): boolean {
  if (!node.visible || node.type === "container" || node.type === "image")
    return false;
  if (!(node.width > 0) || !(node.height > 0)) return false;
  if (node.image || node.maskImage) return false;
  const box = node.box;
  if (box?.fill?.type === "image") return false;
  if (box?.fillUnderlays?.some((fill) => fill.type === "image")) return false;
  return true;
}

/**
 * 문서와 무관하게 먼저 그리는 견본 — 빈 프로젝트에 컴포넌트를 처음 놓는 프레임을 위한 것.
 * 2026-12-23 에 컴포넌트 30종을 놓은 장면의 노드 데이터 (그리기 특징 35종) 에서 프로그램을 많이 만드는
 * 것을 본떴다: 그림자 셋을 겹친 상자 (Card) · 변 하나만 있는 테두리 (Table 행) · 테두리 있는 둥근 상자
 * (입력 칸) · 점선 테두리 · 채운 상자 위 글자 (Button) · 말줄임 글자 · 선으로 그린 아이콘.
 */
export function prewarmSpecimens(): SkiaNodeData[] {
  const rgba = (r: number, g: number, b: number, a = 1) =>
    new Float32Array([r, g, b, a]);
  const base = { x: 0, y: 0, visible: true } as const;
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
    extra: Record<string, unknown> = {},
  ) =>
    ({
      content: "Sample 가나다",
      fontFamilies: ["Pretendard"],
      locale: "ko-KR",
      fontSize,
      fontWeight,
      lineHeight: Math.round(fontSize * 1.3),
      color: rgba(0.16, 0.16, 0.16),
      paddingLeft: 0,
      paddingTop: 0,
      maxWidth: 160,
      whiteSpace: "nowrap",
      ...extra,
    }) as unknown as NonNullable<SkiaNodeData["text"]>;
  const clear = rgba(0, 0, 0, 0);
  return [
    {
      ...base,
      type: "box",
      width: 160,
      height: 96,
      box: { fillColor: rgba(1, 1, 1), borderRadius: 10 },
      effects: [
        shadow(2, 3.4, 0.08),
        shadow(1, 1.7, 0.04),
        shadow(0, 0.42, 0.08),
      ],
      clipChildren: true,
    },
    {
      ...base,
      type: "box",
      width: 160,
      height: 32,
      box: {
        fillColor: clear,
        borderRadius: 0,
        strokeColor: rgba(0.78, 0.78, 0.78),
        strokeWidth: 1,
        strokeStyle: "solid",
        strokeWidths: [0, 0, 1, 0],
      },
      clipChildren: true,
    },
    {
      ...base,
      type: "box",
      width: 160,
      height: 40,
      box: {
        fillColor: rgba(1, 1, 1),
        borderRadius: 10,
        strokeColor: rgba(0.86, 0.86, 0.86),
        strokeWidth: 1,
        strokeStyle: "solid",
      },
      clipChildren: true,
    },
    {
      ...base,
      type: "box",
      width: 24,
      height: 24,
      box: {
        fillColor: clear,
        borderRadius: 4,
        strokeColor: rgba(0.3, 0.3, 0.3),
        strokeWidth: 2,
        strokeStyle: "solid",
      },
    },
    {
      ...base,
      type: "box",
      width: 120,
      height: 48,
      box: {
        fillColor: clear,
        borderRadius: 6,
        strokeColor: rgba(0.5, 0.5, 0.5),
        strokeWidth: 1,
        strokeStyle: "dashed",
      },
    },
    {
      ...base,
      type: "text",
      width: 96,
      height: 32,
      box: { fillColor: rgba(0.1, 0.35, 0.85), borderRadius: 16 },
      text: text(14, 500, { color: rgba(1, 1, 1) }),
      clipChildren: true,
    },
    {
      ...base,
      type: "text",
      width: 64,
      height: 18,
      box: { fillColor: clear, borderRadius: 0 },
      text: text(14, 400, {
        textOverflow: "ellipsis",
        clipText: true,
        maxWidth: 64,
        intrinsicWidth: 110,
      }),
      clipChildren: true,
    },
    {
      ...base,
      type: "text",
      width: 200,
      height: 40,
      box: { fillColor: clear, borderRadius: 0 },
      text: text(32, 700, { maxWidth: 200 }),
      clipChildren: true,
    },
    {
      ...base,
      type: "icon_path",
      width: 16,
      height: 16,
      iconPath: {
        paths: ["m6 9 6 6 6-6"],
        cx: 8,
        cy: 8,
        size: 16,
        strokeColor: rgba(0.16, 0.16, 0.16),
        strokeWidth: 2,
      },
    },
  ] as SkiaNodeData[];
}

/**
 * 한 번에 그릴 단위. 효과 (그림자 · blur) 가 여럿이면 하나씩 나눈다 — 효과마다 프로그램이 따로라
 * 나눠 그려도 같은 프로그램이 만들어지고, 한 번의 그리기에 컴파일이 몰리지 않는다 (2026-12-23: 그림자 셋을
 * 한 번에 그린 idle 조각이 4배 감속에서 183 ms 였다).
 */
function prewarmParts(node: SkiaNodeData): SkiaNodeData[] {
  const effects = node.effects;
  if (!effects || effects.length < 2) return [node];
  return effects.map((effect) => ({ ...node, effects: [effect] }));
}

export interface ShaderPrewarmHost {
  /** 노드 등록소가 바뀔 때마다 달라지는 값. */
  version(): number;
  /** GPU context 세대 — 바뀌면 만들어 둔 프로그램이 사라졌으므로 처음부터 다시 한다. */
  generation(): number;
  /** 그릴 수 있는가 (surface · 글꼴). false 면 이번 조각은 아무것도 하지 않는다. */
  ready(): boolean;
  forEachNode(visit: (node: SkiaNodeData) => void): void;
  /** 노드 하나를 `zoom` 배율로, `clipped` 면 조상 clip 이 걸린 상태로 그리고 flush 한다. */
  draw(node: SkiaNodeData, zoom: number, clipped: boolean): void;
  /** 노드 데이터에 없는 그리기 (끌기의 반투명 layer · 줌 중 스냅샷 보간) — context 마다 한 번. */
  drawChrome?(): void;
  now(): number;
}

export interface ShaderPrewarmStats {
  /** 미리 그린 노드 종류 수. */
  signatures: number;
  /** 그리기 호출 수 (노드 × 배율 × clip). */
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
}

interface Job {
  node: SkiaNodeData;
  zoom: number;
  clipped: boolean;
}

export function createShaderPrewarm(host: ShaderPrewarmHost): ShaderPrewarm {
  let stopped = false;
  let generation = host.generation();
  let scannedVersion: number | undefined;
  let chromeDone = false;
  let scanned = new WeakSet<SkiaNodeData>();
  const seen = new Set<string>();
  const unclassified: SkiaNodeData[] = [];
  let unclassifiedAt = 0;
  const jobs: Job[] = [];
  let jobAt = 0;
  const stats: ShaderPrewarmStats = {
    signatures: 0,
    draws: 0,
    drawMs: 0,
    maxDrawMs: 0,
    stopped: false,
  };

  const restartIfContextChanged = () => {
    const current = host.generation();
    if (current === generation) return;
    generation = current;
    scannedVersion = undefined;
    chromeDone = false;
    scanned = new WeakSet();
    seen.clear();
    stats.signatures = 0;
    unclassified.length = 0;
    unclassifiedAt = 0;
    jobs.length = 0;
    jobAt = 0;
  };

  const timed = (draw: () => void): boolean => {
    const start = host.now();
    try {
      draw();
    } catch {
      // 미리 그리기는 화면에 필요한 일이 아니다 — 한 번 실패하면 이 세션에서는 그만둔다.
      stopped = true;
      stats.stopped = true;
      return false;
    }
    const took = host.now() - start;
    stats.draws += 1;
    stats.drawMs += took;
    if (took > stats.maxDrawMs) stats.maxDrawMs = took;
    return true;
  };

  const classify = () => {
    const end = Math.min(unclassified.length, unclassifiedAt + CLASSIFY_BATCH);
    for (; unclassifiedAt < end; unclassifiedAt += 1) {
      const node = unclassified[unclassifiedAt];
      if (!isPrewarmable(node) || seen.size >= MAX_SIGNATURES) continue;
      const signature = prewarmSignature(node);
      if (seen.has(signature)) continue;
      seen.add(signature);
      stats.signatures += 1;
      const parts = prewarmParts(node);
      for (const zoom of prewarmZoomsOf(node))
        for (const part of parts) {
          jobs.push({ node: part, zoom, clipped: false });
          jobs.push({ node: part, zoom, clipped: true });
        }
    }
    if (unclassifiedAt >= unclassified.length) {
      unclassified.length = 0;
      unclassifiedAt = 0;
    }
  };

  const pending = (): boolean =>
    !stopped &&
    (host.generation() !== generation ||
      !chromeDone ||
      jobAt < jobs.length ||
      unclassifiedAt < unclassified.length ||
      host.version() !== scannedVersion);

  return {
    pending,
    stats: () => ({ ...stats }),
    pump(timeRemaining) {
      if (stopped || !host.ready()) return false;
      restartIfContextChanged();
      const sliceStart = host.now();
      while (
        timeRemaining() > MIN_IDLE_MS &&
        host.now() - sliceStart < SLICE_BUDGET_MS
      ) {
        if (!chromeDone) {
          chromeDone = true;
          if (host.drawChrome && !timed(() => host.drawChrome?.()))
            return false;
          continue;
        }
        if (jobAt < jobs.length) {
          const job = jobs[jobAt];
          jobAt += 1;
          if (!timed(() => host.draw(job.node, job.zoom, job.clipped)))
            return false;
          continue;
        }
        jobs.length = 0;
        jobAt = 0;
        if (unclassifiedAt < unclassified.length) {
          classify();
          continue;
        }
        const version = host.version();
        if (version === scannedVersion) return false;
        scannedVersion = version;
        host.forEachNode((node) => {
          if (scanned.has(node)) return;
          scanned.add(node);
          unclassified.push(node);
        });
        if (unclassified.length === 0) return false;
      }
      return pending();
    },
  };
}

// ── CanvasKit 쪽 ─────────────────────────────────────────────────────────────

/** scratch surface 한 변 (device px) — 프로그램은 크기와 무관하다. */
const SCRATCH_PX = 256;
/** 노드를 놓는 자리 — 정수 화소에 맞지 않게 (화면의 노드 · clip 도 대개 소수 자리다). */
const ORIGIN = 8.3;

export interface SkiaShaderPrewarmSource {
  ck: CanvasKit;
  dpr: number;
  /** content surface 와 같은 context · 같은 규격의 작은 surface. context 가 없으면 null. */
  makeScratchSurface(px: number): Surface | null;
  generation(): number;
  fontMgr(): FontMgr | undefined;
  version(): number;
  forEachNode(visit: (node: SkiaNodeData) => void): void;
}

export interface SkiaShaderPrewarm extends ShaderPrewarm {
  dispose(): void;
}

/**
 * 실행기 (`renderCommands.ts` `executeCommandRange`) 가 요소 하나에 하는 일을 scratch canvas 에 옮긴다:
 * 조상의 자식 clip (`clipRect` AA) → blend layer → 효과 layer → 종류별 leaf 렌더러.
 */
function drawNode(
  ck: CanvasKit,
  canvas: Canvas,
  node: SkiaNodeData,
  fontMgr: FontMgr,
  scale: number,
  clipped: boolean,
): void {
  const width = node.width * scale;
  const height = (node.paintHeight ?? node.height) * scale;
  canvas.clear(ck.TRANSPARENT);
  canvas.save();
  if (clipped) {
    // clip 변이 그려지는 영역을 가로질러야 clip 이 프로그램에 들어간다 (그림을 다 담는 clip 은 빠진다).
    const right = Math.min(ORIGIN + width * 0.81, SCRATCH_PX - 6.6);
    const bottom = Math.min(ORIGIN + height * 0.81, SCRATCH_PX - 6.6);
    canvas.clipRect(
      ck.LTRBRect(
        ORIGIN + Math.min(width * 0.19, 24.4),
        ORIGIN + Math.min(height * 0.19, 24.4),
        right,
        bottom,
      ),
      ck.ClipOp.Intersect,
      true,
    );
  }
  canvas.translate(ORIGIN, ORIGIN);
  canvas.scale(scale, scale);
  if (node.blendMode && node.blendMode !== "normal") {
    const blendPaint = acquirePooledPaint(ck);
    blendPaint.setBlendMode(
      toSkiaBlendMode(ck, node.blendMode) as Parameters<
        typeof blendPaint.setBlendMode
      >[0],
    );
    canvas.saveLayer(blendPaint);
    releasePooledPaint(blendPaint);
  }
  const layers = node.effects?.length
    ? beginRenderEffects(ck, canvas, node.effects)
    : 0;
  switch (node.type) {
    case "box":
      renderBox(ck, canvas, node);
      break;
    case "text":
      if (node.box) renderBox(ck, canvas, node);
      if (
        node.elementId === undefined ||
        node.elementId !== getEditingElementId()
      )
        renderText(ck, canvas, node, fontMgr);
      break;
    case "line":
      renderLine(ck, canvas, node);
      break;
    case "icon_path":
      renderIconPath(ck, canvas, node);
      break;
    case "path":
      renderPath(ck, canvas, node);
      break;
    case "partial_border":
      renderPartialBorder(ck, canvas, node);
      break;
    default:
      break;
  }
  if (layers) endRenderEffects(canvas, layers);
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
    layerPaint.setAlphaf(0.5);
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
    canvas.drawImage(snapshot, 3.3, 3.3);
    const cubic = canvas as unknown as {
      drawImageCubic?: (
        image: unknown,
        x: number,
        y: number,
        b: number,
        c: number,
        paint: unknown,
      ) => void;
    };
    cubic.drawImageCubic?.(snapshot, 5.3, 5.3, 1 / 3, 1 / 3, null);
    canvas.restore();
    surface.flush();
  } finally {
    snapshot.delete();
  }
}

/** `createShaderPrewarm` 을 CanvasKit scratch surface 에 묶는다. */
export function createSkiaShaderPrewarm(
  source: SkiaShaderPrewarmSource,
): SkiaShaderPrewarm {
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
  const prewarm = createShaderPrewarm({
    version: source.version,
    generation: source.generation,
    ready: () => source.fontMgr() !== undefined && scratch() !== null,
    // 견본 먼저 — 문서의 같은 종류 노드는 이미 본 것으로 걸러진다.
    forEachNode(visit) {
      for (const specimen of specimens) visit(specimen);
      source.forEachNode(visit);
    },
    now: () => performance.now(),
    draw(node, zoom, clipped) {
      const target = scratch();
      const fontMgr = source.fontMgr();
      if (!target || !fontMgr) return;
      drawNode(
        ck,
        target.getCanvas(),
        node,
        fontMgr,
        zoom * source.dpr,
        clipped,
      );
      target.flush();
    },
    drawChrome() {
      const target = scratch();
      if (target) drawChrome(ck, target, target.getCanvas());
    },
  });
  return {
    ...prewarm,
    dispose() {
      surface?.delete();
      surface = null;
    },
  };
}
