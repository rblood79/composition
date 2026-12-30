import { describe, expect, it } from "vitest";

import { getSkiaPrimitive, getSkiaPrimitiveMode } from "./catalogPaintFixture";
import type { FixtureVisual as ComponentVisualRule } from "./fixtureVisual";
import type { Shape, SizeSpec } from "../../types";

/**
 * `avatar` escape — circle bg + (image | initials text) 회귀 게이트.
 *
 * **이니셜 가로 정렬 회귀 (2026-07-14)**: 이니셜이 원 중앙이 아니라 **우측 가장자리**에 그려지던 버그.
 *   root cause 는 specShapeConverter 의 text `x` 계약을 avatar 가 잘못 해석한 것:
 *
 *     converter (specShapeConverter.ts:759-767) — x 는 "중심 좌표"가 아니라 **좌측 오프셋 padding**:
 *       align:center + x>0  → paddingLeft = x,  maxWidth = containerWidth - x*2
 *       align:center + x=0  → paddingLeft = 0,  maxWidth = containerWidth   (컨테이너 전체 중앙)
 *
 *   avatar 가 `x: radius`(md=16) 를 넘기면 maxWidth = 32-32 = 0 → clamp(=containerWidth 32) 되어
 *   정렬 기준 구간이 [16, 48] 로 밀린다 → 그 중앙 x=32 = 지름 32 원의 **우측 끝**.
 *   DOM(Avatar.tsx 의 flex justifyContent:center)은 원 정중앙 → CSS↔Skia 시각 발산.
 *
 *   ⇒ 컨테이너 전체 기준 중앙을 원하는 다른 primitive(stepper/illustrated_message 등)와 동일하게
 *     **x=0 / y=0 + align:center + baseline:middle** 관용구를 쓴다.
 */

// COMPONENT_RULES_TABLE.Avatar sizes 미러 (지름 = height).
const sizeMd: SizeSpec = {
  height: 32,
  paddingX: 0,
  paddingY: 0,
  fontSize: "{typography.text-sm}" as never,
  borderRadius: "{radius.full}" as never,
};
const sizeXl: SizeSpec = {
  height: 48,
  paddingX: 0,
  paddingY: 0,
  fontSize: "{typography.text-lg}" as never,
  borderRadius: "{radius.full}" as never,
};

// COMPONENT_RULES_TABLE.Avatar variants.default 미러.
const visual: ComponentVisualRule = {
  fill: {
    default: {
      base: "{color.neutral-subtle}" as never,
    },
  },
  text: "{color.neutral}" as never,
} as ComponentVisualRule;

const draw = getSkiaPrimitive("avatar")!;

type TextShape = Extract<Shape, { type: "text" }>;
type BoxShape = Extract<Shape, { type: "roundRect" }>;

function textOf(shapes: Shape[]): TextShape {
  const t = shapes.find((s) => s.type === "text");
  if (!t) throw new Error("text shape 없음");
  return t as TextShape;
}
/** A box of the avatar by id — `bg` (the first shape: the node's own box takes its corner) or the `ring`. */
function boxOf(shapes: Shape[], id = "bg"): BoxShape {
  const box = shapes.find((s) => s.type === "roundRect" && s.id === id);
  if (!box) throw new Error(`${id} 없음`);
  return box as BoxShape;
}

describe("skiaPrimitive 'avatar'", () => {
  it.each([
    [64, 24, 2],
    [24, 180, 1],
    ["2lh", 128, 1],
    ["1lh", 65, 2],
  ])(
    "size %s outline uses its size API instead of authored diameter %s",
    (size, diameter, outline) => {
      const shapes = draw({
        props: {
          size,
          isOverBackground: true,
          _avatarLineHeight: size === "1lh" ? 65 : 64,
          _containerWidth: diameter,
          _containerHeight: diameter,
        },
        size: sizeMd,
        visual,
        style: undefined,
      })!;
      const ring = boxOf(shapes, "ring");
      const line = shapes.find(
        (shape) => shape.type === "border" && shape.target === "ring",
      ) as Extract<Shape, { type: "border" }>;
      expect(line.borderWidth).toBe(outline);
      // A box border lies inside its edge, so the ring's box is the avatar's plus the outline: the
      // DOM's `outline` starts at the avatar's edge and goes out.
      expect(ring).toMatchObject({
        x: -outline,
        y: -outline,
        width: diameter + outline * 2,
        radius: diameter / 2 + outline,
      });
    },
  );
  it("registry 에 replace 모드로 등록 (circle 이 전체 외형 → base box 무의미)", () => {
    expect(draw).toBeDefined();
    expect(getSkiaPrimitiveMode("avatar")).toBe("replace");
  });

  it("bg 는 지름(size.height) 상자 · 반경 r — 노드 상자가 되어 그림자도 둥글다", () => {
    const shapes = draw({
      props: { initials: "A" },
      size: sizeMd,
      visual,
      style: undefined,
    })!;
    expect(boxOf(shapes)).toMatchObject({
      x: 0,
      y: 0,
      width: 32,
      height: 32,
      radius: 16,
    });
  });

  describe("이니셜 정렬 — 원 정중앙 (CSS justifyContent:center 대칭)", () => {
    it("x=0 (중심 좌표 아님) — converter 가 containerWidth 전체를 정렬 기준으로 삼도록", () => {
      const shapes = draw({
        props: { initials: "AB" },
        size: sizeMd,
        visual,
        style: undefined,
      })!;
      const text = textOf(shapes);

      // ❌ 회귀: x=radius(16) 를 넘기면 converter 가 paddingLeft=16 / maxWidth=32-32=0(→clamp 32)
      //    로 해석해 정렬 구간이 [16,48] → 이니셜이 원 우측 끝에 그려진다.
      expect(text.x).toBe(0);
      expect(text.align).toBe("center");
    });

    it("y=0 + baseline:middle — 컨테이너 전체 기준 세로 중앙", () => {
      const shapes = draw({
        props: { initials: "AB" },
        size: sizeMd,
        visual,
        style: undefined,
      })!;
      const text = textOf(shapes);
      expect(text.y).toBe(0);
      expect(text.baseline).toBe("middle");
    });

    it("size 가 바뀌어도 x/y 는 0 유지 (지름에 비례한 오프셋 금지)", () => {
      const shapes = draw({
        props: { initials: "AB" },
        size: sizeXl,
        visual,
        style: undefined,
      })!;
      const text = textOf(shapes);
      expect(text.x).toBe(0);
      expect(text.y).toBe(0);
      // 원 자체는 지름(48)을 따른다 — 텍스트만 컨테이너 상대 정렬.
      expect(boxOf(shapes).radius).toBe(24);
    });
  });

  describe("이니셜 텍스트 내용 fallback", () => {
    it("initials 우선", () => {
      const shapes = draw({
        props: { initials: "AB", alt: "Zed Zulu" },
        size: sizeMd,
        visual,
        style: undefined,
      })!;
      expect(textOf(shapes).text).toBe("AB");
    });

    it("initials 없으면 alt 첫 2글자 대문자", () => {
      const shapes = draw({
        props: { alt: "zed" },
        size: sizeMd,
        visual,
        style: undefined,
      })!;
      expect(textOf(shapes).text).toBe("ZE");
    });

    it("둘 다 없으면 '?'", () => {
      const shapes = draw({
        props: {},
        size: sizeMd,
        visual,
        style: undefined,
      })!;
      expect(textOf(shapes).text).toBe("?");
    });
  });

  it("src 가 있으면 image shape (이니셜 text 미생성)", () => {
    const shapes = draw({
      props: { src: "https://example.com/a.png", initials: "AB" },
      size: sizeMd,
      visual,
      style: undefined,
    })!;
    expect(shapes.some((s) => s.type === "image")).toBe(true);
    expect(shapes.some((s) => s.type === "text")).toBe(false);
  });

  it("작성한 정렬 (`_wordsAt`) 이 이니셜을 그 변에 붙인다 — 없으면 가운데", () => {
    const at = (x: number, y: number) =>
      textOf(
        draw({
          props: { initials: "A", _wordsAt: { x, y } },
          size: sizeMd,
          visual,
          style: undefined,
        })!,
      );
    expect(at(0, 0)).toMatchObject({ align: "left", baseline: "top" });
    expect(at(1, 1)).toMatchObject({ align: "right", verticalAlign: "bottom" });
    expect(at(0.5, 0.5)).toMatchObject({ align: "center", baseline: "middle" });
  });

  it("한쪽만 늘린 상자는 상자 전체를 짧은 변 반경으로 (rule `full` = 알약)", () => {
    const shapes = draw({
      props: { initials: "AB", _containerWidth: 160, _containerHeight: 32 },
      size: sizeMd,
      visual,
      style: undefined,
    })!;
    expect(shapes[0]).toMatchObject({
      type: "roundRect",
      width: 160,
      height: 32,
      radius: 16,
    });
  });
});
