/**
 * 팔레트 번호 배정 — 시리즈 · 범주 · 레이어가 같이 쓰는 규칙 하나.
 *
 * 사용자가 정한 색은 그대로 두고, 그 색을 **기본값으로** 쓰던 항목이 아무도 쓰지 않는 가장 앞 번호로 비켜난다
 * (사용자 지적 2026-12-10 — B 에 A 의 색을 고르면 둘이 같은 색이었다). 겹치지 않는 항목의 색은 바뀌지 않는다.
 * 빈 번호가 없으면 (항목이 팔레트보다 많다) 기본색 그대로 — 그때는 겹침을 피할 수 없다.
 */
import { CHART_LAYER_OPEN_BASES } from "./layerModel";
import { chartToneColor } from "./budget";
import {
  isChartCategoryIdentity,
  seriesTokenIndex,
  seriesTokenName,
} from "./presentation";
import type { ChartSeriesConfig } from "./types";

const NONE: ReadonlySet<number> = new Set();

/** 팔레트 밖의 뜻 있는 색 — 항목의 `colorToken` 에 쓸 수 있다 (레이어는 `--chart-neutral` 만). */
export const CHART_TONE_TOKENS = [
  "--chart-neutral",
  "--chart-positive",
  "--chart-negative",
] as const;
export const isChartToneToken = (token: unknown): boolean =>
  (CHART_TONE_TOKENS as readonly unknown[]).includes(token);

type ColorOwners = {
  chartType?: unknown;
  layers?: unknown;
  seriesConfig?: unknown;
};
type ColorLayer = { id?: unknown; colorToken?: unknown };

const layersOf = (props: ColorOwners): ColorLayer[] =>
  Array.isArray(props.layers) &&
  CHART_LAYER_OPEN_BASES.has(props.chartType as string)
    ? props.layers.filter(
        (layer) => layer !== null && typeof layer === "object",
      )
    : [];

/** 레이어가 정한 번호 — base 의 기본색이 비켜난다. */
export function layerColorClaims(
  props: ColorOwners,
  palette: number,
): ReadonlySet<number> {
  const layers = layersOf(props);
  if (layers.length === 0) return NONE;
  return new Set(
    layers.flatMap(
      (layer) => seriesTokenIndex(layer.colorToken, palette) ?? [],
    ),
  );
}

/**
 * 패널이 한 항목의 색을 정할 때 그 색을 **정해 둔** 다른 항목을 「기본」 으로 되돌리는 patch (그 항목은
 * `assignColorSlots` 가 남는 색을 준다). 항목이 팔레트보다 많으면 겹침을 피할 수 없으니 남의 색을 지우지 않는다.
 */
export function releaseChartColor(
  props: ColorOwners,
  token: string,
  /** 색을 정하는 항목 — 시리즈 · 범주 identity 또는 레이어 id */
  owner: string,
  /** 지금 그려지는 시리즈 · 범주 — 데이터에 없는 항목의 설정은 건드리지 않는다 */
  shown: ReadonlySet<string>,
  palette: number,
): { seriesConfig?: ChartSeriesConfig[]; layers?: ColorLayer[] } {
  const layers = layersOf(props);
  // (뜻 있는 색은 팔레트 밖이다 — 여러 항목이 같이 쓴다.)
  if (!token || isChartToneToken(token) || shown.size + layers.length > palette)
    return {};
  const config = (
    Array.isArray(props.seriesConfig) ? props.seriesConfig : []
  ) as ChartSeriesConfig[];
  const held = (entry: ChartSeriesConfig) =>
    entry.key !== owner && shown.has(entry.key) && entry.colorToken === token;
  const heldLayer = (layer: ColorLayer) =>
    layer.id !== owner && layer.colorToken === token;
  return {
    ...(config.some(held)
      ? {
          seriesConfig: config.flatMap((entry) => {
            if (!held(entry)) return [entry];
            const { colorToken: _drop, ...rest } = entry;
            // 색뿐이던 범주 항목은 통째로 지운다. 무늬 · 두 색이 남으면 그것은 남긴다. 시리즈 항목은 이름 · 순서를 남긴다.
            return isChartCategoryIdentity(entry.key) &&
              Object.keys(rest).length === 1
              ? []
              : [rest];
          }),
        }
      : {}),
    ...(layers.some(heldLayer)
      ? {
          layers: layers.map((layer) => {
            if (!heldLayer(layer)) return layer;
            const { colorToken: _drop, ...rest } = layer;
            return rest;
          }),
        }
      : {}),
  };
}

export function assignColorSlots(
  /** 항목마다 정하지 않았을 때의 번호 */
  defaults: readonly number[],
  /** 항목마다 정한 번호 */
  fixed: readonly (number | undefined)[],
  palette: number,
  /** 이 목록 밖 (레이어) 에서 정한 번호 */
  claimed: ReadonlySet<number> = NONE,
): number[] {
  const taken = new Set(claimed);
  for (const slot of fixed) if (slot !== undefined) taken.add(slot);
  const used = new Set(taken);
  defaults.forEach((slot, i) => {
    if (fixed[i] === undefined && !taken.has(slot)) used.add(slot);
  });
  let free = 0;
  return defaults.map((slot, i) => {
    const own = fixed[i];
    if (own !== undefined) return own;
    if (!taken.has(slot)) return slot;
    while (free < palette && used.has(free)) free++;
    if (free >= palette) return slot;
    used.add(free);
    return free;
  });
}

/** 항목마다 「기본」 을 고르면 될 번호 — 정한 항목은 자기 색을 뺀 배정에서 읽는다 (패널의 「기본」 견본). */
export function defaultColorSlots(
  defaults: readonly number[],
  fixed: readonly (number | undefined)[],
  palette: number,
  claimed: ReadonlySet<number> = NONE,
): number[] {
  const assigned = assignColorSlots(defaults, fixed, palette, claimed);
  return assigned.map((slot, i) => {
    if (fixed[i] === undefined) return slot;
    const without = fixed.slice();
    without[i] = undefined;
    return assignColorSlots(defaults, without, palette, claimed)[i]!;
  });
}

/**
 * 레이어의 번호 — 정한 색, 없으면 base 다음 자리부터 (`start` + 순서) base 와 다른 레이어가 쓰지 않는 번호.
 */
export function layerColorSlots(
  fixed: readonly (number | undefined)[],
  start: number,
  used: readonly number[],
  palette: number,
): number[] {
  const taken = new Set(used);
  for (const slot of fixed) if (slot !== undefined) taken.add(slot);
  return fixed.map((own, at) => {
    if (own !== undefined) return own;
    const first = (start + at) % palette;
    let slot = first;
    for (let i = 0; i < palette && taken.has(slot); i++)
      slot = (slot + 1) % palette;
    if (taken.has(slot)) return first;
    taken.add(slot);
    return slot;
  });
}

/** 색을 쓰는 항목 — 시리즈 · 범주 identity 또는 레이어 id 와 지금 번호. */
export interface ChartColorUser {
  id: string;
  seriesIndex: number;
}

/** base 항목 뒤에 레이어를 붙인 목록 — 그림과 같은 레이어 번호 (`layerColorSlots`). */
export function chartColorUsers(
  props: ColorOwners,
  base: readonly ChartColorUser[],
  palette: number,
): ChartColorUser[] {
  const layers = layersOf(props);
  const slots = layerColorSlots(
    layers.map((layer, at) =>
      layer.colorToken === "--chart-neutral"
        ? chartToneColor("neutral", 100 + at)
        : (seriesTokenIndex(layer.colorToken, palette) ?? undefined),
    ),
    base.length,
    base.map((item) => item.seriesIndex),
    palette,
  );
  return [
    ...base,
    ...layers.map((layer, at) => ({
      id: String(layer.id),
      seriesIndex: slots[at]!,
    })),
  ];
}

/**
 * 그 항목의 색 목록에서 막을 토큰 — 다른 항목이 쓰는 색 (사용자 결정 2026-12-10). 남는 색이 하나도 없으면 막지
 * 않는다: 전부 막히면 색을 바꿀 길이 없다 — 그때 고르면 쓰던 항목과 맞바뀐다 (`releaseChartColor`).
 */
export function usedColorTokens(
  users: readonly ChartColorUser[],
  owner: string,
  palette: number,
): string[] {
  const own = users.find((user) => user.id === owner)?.seriesIndex;
  const used = new Set(
    users.flatMap((user) =>
      user.id === owner || user.seriesIndex === own ? [] : [user.seriesIndex],
    ),
  );
  const open = Array.from({ length: palette }, (_, i) => i).filter(
    (slot) => slot !== own && !used.has(slot),
  );
  return open.length === 0 ? [] : [...used].map(seriesTokenName);
}
