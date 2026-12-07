/**
 * Chart 칸 안 이름표 (treemap · sunburst) 의 바탕 — 칸 아래 **화면 색** (2026-11-30 판독).
 *
 * 이름표 글자색은 칸 칠을 이 바탕 위에 합성한 색에서 검정 · 흰색을 고른다 (`@composition/rendering`
 * `chart/ink.ts`). DOM 은 브라우저가 계산한 조상 바탕 사슬을 읽는다 (`useChartInks`). Canvas 는 그 사슬을
 * 알 수 없어, composition root 가 Chart record 의 파생 값 `_inkBase` 로 같은 사슬을 푼다:
 *
 * - Chart 자신: 작성 칠 (Fill 패널 — 켜진 층을 아래에서 위로 합성) 이 있으면 그것, 없으면 Styles 배경
 *   (`visual.backgroundColor`), 없으면 rule 의 휴지 바탕 층 (`catalogContainerLayerOf` — Chart 는 `layer-1`).
 * - 그 아래: 조상마다 같은 판정 (작성 칠 · 컨테이너 층) 을 불투명해질 때까지 겹치고, 끝은 페이지 바탕
 *   (`{color.page-background}`).
 *
 * 색 칠만 본다 — 그라데이션은 stop 평균, 이미지 층은 건너뛴다 (화면 색을 알 수 없다).
 */
import { chartInkGradientMean } from "@composition/rendering";
import { parseColor } from "react-aria-components/ColorPicker";
import type { CatalogFillLayer } from "../document/types";
import { catalogFillTokenRef } from "../resolution/resolver";
import type { CatalogConsumerNode } from "./compositionRoot";
import { catalogContainerLayerOf } from "./containerLayer";

type Rgba = readonly [number, number, number, number];
const CLEAR: Rgba = [0, 0, 0, 0];

function rgbaOf(value: unknown): Rgba | undefined {
  if (typeof value !== "string" || !value) return undefined;
  try {
    const rgb = parseColor(value).toFormat("rgb");
    return [
      rgb.getChannelValue("red") / 255,
      rgb.getChannelValue("green") / 255,
      rgb.getChannelValue("blue") / 255,
      rgb.getChannelValue("alpha"),
    ];
  } catch {
    return undefined;
  }
}

/** `top` 을 `under` 위에 (source-over). */
function over(top: Rgba, under: Rgba): Rgba {
  const alpha = top[3] + under[3] * (1 - top[3]);
  if (alpha === 0) return CLEAR;
  const channel = (i: 0 | 1 | 2) =>
    (top[i] * top[3] + under[i] * under[3] * (1 - top[3])) / alpha;
  return [channel(0), channel(1), channel(2), alpha];
}

type ThemeColor = (ref: string) => unknown;

function layerColor(
  layer: CatalogFillLayer<unknown>,
  themeColor: ThemeColor,
): Rgba | undefined {
  const colorOf = (color: unknown, ref: string | undefined) =>
    rgbaOf(ref ? themeColor(ref) : color);
  let color: Rgba | undefined;
  if (layer.kind === "color")
    color = colorOf(
      layer.color,
      catalogFillTokenRef(layer as CatalogFillLayer),
    );
  else if ("stops" in layer && layer.stops.length) {
    // (stop 위치로 가중한 평균 — DOM 과 같은 식, `chartInkGradientMean`)
    color = chartInkGradientMean(
      layer.stops.flatMap((stop) => {
        const c = colorOf(stop.color, undefined);
        return c ? [{ color: c, position: stop.position }] : [];
      }),
    );
  }
  return color && [color[0], color[1], color[2], color[3] * layer.opacity];
}

/**
 * 한 노드가 Canvas 에 그리는 바탕 — 켜진 작성 칠 (Fill 패널 — 층이 rule 바탕을 대신한다, `authoredPaintCanvas.ts`)
 * 을 합성한 색, 없으면 Styles 로 쓴 배경 (`visual.backgroundColor`), 없으면 rule 의 컨테이너 층 색, 다 없으면 투명.
 */
function paintOf(node: CatalogConsumerNode, themeColor: ThemeColor): Rgba {
  const layers = (node.fills ?? []).filter((layer) => layer.enabled !== false);
  if (layers.length) {
    let out = CLEAR;
    for (const layer of layers) {
      const color = layerColor(layer as CatalogFillLayer<unknown>, themeColor);
      if (color) out = over(color, out);
    }
    return out;
  }
  const authored = rgbaOf(node.visual.backgroundColor);
  if (authored) return authored;
  const layer = catalogContainerLayerOf(node);
  return (layer && rgbaOf(themeColor(`{color.${layer}}`))) ?? CLEAR;
}

const hex = (value: number) =>
  Math.round(Math.min(1, Math.max(0, value)) * 255)
    .toString(16)
    .padStart(2, "0");

/** `node` 가 그리는 바탕과 그 아래 조상 바탕을 합성한 불투명 화면 색 (`#rrggbb`). */
export function catalogChartInkBase(
  node: CatalogConsumerNode,
  get: (id: string) => CatalogConsumerNode | undefined,
  themeColor: ThemeColor,
): string {
  const stack: Rgba[] = [];
  for (
    let at: CatalogConsumerNode | undefined = node, depth = 0;
    at && depth < 256;
    at = get(at.parentId), depth++
  ) {
    const paint = paintOf(at, themeColor);
    if (paint[3] === 0) continue;
    stack.push(paint);
    if (paint[3] >= 1) break;
  }
  let base: Rgba = rgbaOf(themeColor("{color.page-background}")) ?? [
    1, 1, 1, 1,
  ];
  if (base[3] < 1) base = over(base, [1, 1, 1, 1]);
  for (let i = stack.length - 1; i >= 0; i--) base = over(stack[i]!, base);
  return `#${hex(base[0])}${hex(base[1])}${hex(base[2])}`;
}

const backdropKey = (node: CatalogConsumerNode | undefined) =>
  node
    ? JSON.stringify([
        node.fills ?? null,
        node.visual.backgroundColor ?? null,
        catalogContainerLayerOf(node) ?? null,
      ])
    : "";

/** 바탕이 바뀐 노드 (`after`) 아래의 Chart record — `_inkBase` 를 다시 파생한다. */
export function catalogChartInkDependents(
  after: CatalogConsumerNode,
  before: CatalogConsumerNode | undefined,
  get: (id: string) => CatalogConsumerNode | undefined,
  typeOf: (node: CatalogConsumerNode) => string,
): CatalogConsumerNode[] {
  if (!before || after.children.length === 0) return [];
  if (backdropKey(before) === backdropKey(after)) return [];
  const out: CatalogConsumerNode[] = [];
  const visit = (record: CatalogConsumerNode) => {
    for (const id of record.children) {
      const child = get(id);
      if (!child) continue;
      if (typeOf(child) === "Chart") out.push(child);
      visit(child);
    }
  };
  visit(after);
  return out;
}
