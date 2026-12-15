import { describe, expect, it } from "vitest";
import {
  THEME_RADIUS_SCALES,
  pickShuffle,
  type ShuffleAxes,
  type ShufflePools,
} from "../themeShuffle";

const pools: ShufflePools = {
  designSystems: ["spectrum2", "shadcn", "custom"],
  tints: ["red", "blue", "green"],
  neutrals: ["slate", "zinc"],
  radii: THEME_RADIUS_SCALES,
};

/** 정해진 수열을 돌려주는 random. */
const sequence = (values: number[]) => {
  let index = 0;
  return () => values[index++ % values.length]!;
};

describe("Themes Shuffle — pickShuffle", () => {
  const current: ShuffleAxes = {
    designSystem: "spectrum2",
    tint: "blue",
    neutral: "slate",
    radiusScale: "md",
  };

  it("네 축을 각각 풀에서 고른다 (random 순서 = Style · Accent · Tone · Radius)", () => {
    const next = pickShuffle(current, pools, sequence([0.5, 0.99, 0.99, 0]));
    expect(next).toEqual({
      designSystem: "shadcn",
      tint: "green",
      neutral: "zinc",
      radiusScale: "none",
    });
  });

  it("지금과 같은 조합이 나오면 한 축을 다른 값으로 바꾼다", () => {
    // 모든 축이 현재 값 위치를 가리키는 수열 — spectrum2(0) · blue(1) · slate(0) · md(2)
    const next = pickShuffle(current, pools, sequence([0, 0.4, 0, 0.5, 0, 0]));
    expect(next).not.toEqual(current);
    const changed = (Object.keys(current) as (keyof ShuffleAxes)[]).filter(
      (axis) => next[axis] !== current[axis],
    );
    expect(changed).toHaveLength(1);
  });

  it("선택지가 하나뿐인 축은 움직이지 않는다", () => {
    const single: ShufflePools = {
      ...pools,
      designSystems: ["spectrum2"],
      tints: ["blue"],
      neutrals: ["slate"],
    };
    for (let seed = 0; seed < 20; seed++) {
      const next = pickShuffle(current, single, () => (seed % 10) / 10);
      expect(next.designSystem).toBe("spectrum2");
      expect(next.tint).toBe("blue");
      expect(next.neutral).toBe("slate");
      expect(next).not.toEqual(current);
    }
  });

  it("random 이 어떤 값이어도 항상 현재와 다르고 풀 안의 값이다", () => {
    for (let step = 0; step < 100; step++) {
      const value = step / 100;
      const next = pickShuffle(current, pools, () => value);
      expect(next).not.toEqual(current);
      expect(pools.designSystems).toContain(next.designSystem);
      expect(pools.tints).toContain(next.tint);
      expect(pools.neutrals).toContain(next.neutral);
      expect(pools.radii).toContain(next.radiusScale);
    }
  });
});
