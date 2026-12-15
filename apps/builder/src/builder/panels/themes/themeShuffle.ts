/**
 * Themes 패널 Shuffle — 한 번에 섞는 축과 고르는 규칙.
 *
 * 섞는 축 넷: Style (내장 + 프로젝트 저장형) · Accent (프리셋 tint) · Tone · Radius.
 * 다크 모드 · 서체 · 토큰 델타는 건드리지 않는다. 지금과 같은 조합은 내지 않는다 (눌렀는데 변화 없음 방지).
 */

/** 테마 Radius 배율 값 (패널 Radius 선택지와 같은 다섯). */
export const THEME_RADIUS_SCALES = ["none", "sm", "md", "lg", "xl"] as const;

export interface ShuffleAxes {
  readonly designSystem: string;
  readonly tint: string;
  readonly neutral: string;
  readonly radiusScale: string;
}

export interface ShufflePools {
  readonly designSystems: readonly string[];
  readonly tints: readonly string[];
  readonly neutrals: readonly string[];
  readonly radii: readonly string[];
}

const AXES = ["designSystem", "tint", "neutral", "radiusScale"] as const;
const POOL_OF: Record<(typeof AXES)[number], keyof ShufflePools> = {
  designSystem: "designSystems",
  tint: "tints",
  neutral: "neutrals",
  radiusScale: "radii",
};

const pick = <T>(items: readonly T[], random: () => number): T =>
  items[Math.min(items.length - 1, Math.floor(random() * items.length))]!;

/**
 * 네 축을 각각 무작위로 고른다. 결과가 `current` 와 모든 축에서 같으면 선택지가 둘 이상인 한 축을 골라
 * 다른 값으로 바꾼다. `random` 은 [0, 1) 값을 내는 함수 (테스트에서 고정한다).
 */
export function pickShuffle(
  current: ShuffleAxes,
  pools: ShufflePools,
  random: () => number = Math.random,
): ShuffleAxes {
  const next: Record<(typeof AXES)[number], string> = { ...current };
  for (const axis of AXES) {
    const pool = pools[POOL_OF[axis]];
    if (pool.length) next[axis] = pick(pool, random);
  }
  if (AXES.every((axis) => next[axis] === current[axis])) {
    const movable = AXES.filter((axis) => pools[POOL_OF[axis]].length > 1);
    if (movable.length) {
      const axis = pick(movable, random);
      const others = pools[POOL_OF[axis]].filter(
        (value) => value !== current[axis],
      );
      next[axis] = pick(others, random);
    }
  }
  return next;
}
