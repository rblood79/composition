import { describe, expect, it } from "vitest";
import { exportIllustration, luminance } from "../exportSvg";
import { roundedRectPath, sceneBounds, svgNumber } from "../geometry";
import type { SceneGroup, SceneItem, SceneShape, SceneText } from "../scene";
import { sceneToSvg, textBars } from "../svg";

const rect = (given: Partial<SceneShape> = {}): SceneShape => ({
  kind: "shape",
  role: "surface",
  geometry: { kind: "rect", x: 0, y: 0, width: 80, height: 32 },
  fill: { kind: "solid", color: [0, 0, 1, 1] },
  ...given,
});
const group = (
  children: SceneItem[],
  given: Partial<SceneGroup> = {},
): SceneGroup => ({ kind: "group", children, ...given });
const words: SceneText = {
  kind: "text",
  fontSize: 14,
  color: [0, 0, 0, 1],
  lines: [{ x: 10, width: 40, top: 6, height: 20, baseline: 21 }],
};
const svg = (items: SceneItem[], idPrefix = "a") =>
  sceneToSvg(items, {
    viewBox: [0, 0, 100, 50],
    width: 100,
    height: 50,
    idPrefix,
  });

describe("sceneToSvg", () => {
  it("prefixes every id and every reference to one", () => {
    const item = group([rect()], {
      clip: { kind: "circle", cx: 10, cy: 10, r: 10 },
      effects: [{ kind: "blur", sigma: 2 }],
      mask: {
        width: 80,
        height: 32,
        luminance: false,
        paint: {
          kind: "linear",
          from: [0, 0],
          to: [80, 0],
          stops: [
            { at: 0, color: [0, 0, 0, 1] },
            { at: 1, color: [0, 0, 0, 0] },
          ],
        },
      },
    });
    const [one, two] = [svg([item], "one-"), svg([item], "two-")];
    const ids = [...one.matchAll(/id="([^"]+)"/g)].map((match) => match[1]!);
    expect(ids.length).toBeGreaterThanOrEqual(4);
    expect(new Set(ids).size).toBe(ids.length);
    for (const [, target] of one.matchAll(/url\(#([^)]+)\)/g))
      expect(ids).toContain(target);
    expect(ids.every((id) => id.startsWith("one-"))).toBe(true);
    expect(two).toBe(one.replaceAll("one-", "two-"));
  });

  it("shares no id with a drawing whose prefix goes on in digits", () => {
    const clips = Array.from({ length: 11 }, (_, index) =>
      group([rect()], { clip: { kind: "circle", cx: index, cy: 0, r: 9 } }),
    );
    const ids = ["card-1", "card-11"].flatMap((prefix) =>
      [...svg(clips, prefix).matchAll(/id="([^"]+)"/g)].map(
        (match) => match[1],
      ),
    );
    expect(ids).toHaveLength(22);
    expect(new Set(ids).size).toBe(22);
  });

  it("writes one definition for the same content", () => {
    const clip = { kind: "circle", cx: 5, cy: 5, r: 5 } as const;
    const out = svg([group([rect()], { clip }), group([rect()], { clip })]);
    expect(out.match(/<clipPath/g)).toHaveLength(1);
    expect(out.match(/clip-path=/g)).toHaveLength(2);
  });

  it("mixes a gradient to clear as CSS does: the clear end takes the other's color", () => {
    const paint = {
      kind: "linear",
      from: [0, 0],
      to: [80, 0],
      stops: [
        { at: 0, color: [1, 0, 0, 1] },
        { at: 1, color: [0, 0, 0, 0] },
      ],
    } as const;
    expect(svg([rect({ fill: { ...paint, premultiplied: true } })])).toContain(
      '<stop offset="1" stop-color="#ff0000" stop-opacity="0"/>',
    );
    // (A chart's stops mix apart: left as they are.)
    expect(svg([rect({ fill: paint })])).not.toContain(
      'stop-color="#ff0000" stop-opacity="0"',
    );
  });

  it("draws nothing for words: they are bars first", () => {
    expect(svg([words])).not.toContain("<rect");
    expect(svg(textBars(words)).match(/<rect/g)).toHaveLength(1);
    expect(svg([words])).not.toContain("<text");
  });

  it("refuses what it does not know", () => {
    expect(() => svg([{ kind: "image" } as never])).toThrow(
      "ILLUSTRATION_ITEM_UNKNOWN:image",
    );
    expect(() => svg([group([rect()], { blend: "plus-lighter" })])).toThrow(
      "ILLUSTRATION_BLEND_UNKNOWN",
    );
    expect(() =>
      svg([
        rect({
          geometry: {
            kind: "path",
            d: 'M0 0"/><script>',
            bounds: [0, 0, 1, 1],
          },
        }),
      ]),
    ).toThrow("ILLUSTRATION_PATH_DATA_UNKNOWN");
    expect(() =>
      svg([
        rect({
          geometry: { kind: "rect", x: NaN, y: 0, width: 1, height: 1 },
        }),
      ]),
    ).toThrow("ILLUSTRATION_NUMBER_NOT_FINITE");
    expect(() => svg([rect()], '"><script>')).toThrow(
      "ILLUSTRATION_ID_PREFIX_INVALID",
    );
  });
});

describe("scene geometry", () => {
  it("writes numbers short and without an exponent", () => {
    expect([1, 0.30000001, -0.00001, 1e-7, 12.34567].map(svgNumber)).toEqual([
      "1",
      "0.3",
      "0",
      "0",
      "12.3457",
    ]);
  });

  it("starts a rounded rect after its first corner and skips square ones", () => {
    expect(roundedRectPath(0, 0, 10, 10, [2, 0, 0, 0])).toBe(
      "M2 0H10V10H0V2A2 2 0 0 1 2 0Z",
    );
  });

  it("measures strokes, blurs and moves, cut by clips and without the scrim", () => {
    const stroked = rect({
      fill: undefined,
      stroke: {
        paint: { kind: "solid", color: [0, 0, 0, 1] },
        width: 4,
      },
    });
    expect(
      sceneBounds([group([stroked], { matrix: [2, 0, 0, 2, 10, 10] })]),
    ).toEqual([6, 6, 174, 78]);
    expect(sceneBounds([rect({ blur: [2, 1] })])).toEqual([-6, -3, 86, 35]);
    expect(
      sceneBounds([
        group([rect()], {
          clip: { kind: "rect", x: 10, y: 0, width: 20, height: 99 },
        }),
        rect({
          part: "scrim",
          geometry: { kind: "rect", x: 0, y: 0, width: 999, height: 999 },
        }),
      ]),
    ).toEqual([10, 0, 30, 32]);
  });
});

describe("exportIllustration", () => {
  const edge = rect({
    role: "edge",
    fill: undefined,
    geometry: { kind: "rect", x: 0.5, y: 0.5, width: 79, height: 31 },
    stroke: { paint: { kind: "solid", color: [1, 0, 0, 1] }, width: 1 },
  });
  const file = (items: SceneItem[]) =>
    exportIllustration(items, { idPrefix: "x", title: "Button <a>" });

  it("is 300 × 300, gray, clear behind and named", () => {
    const out = file([rect(), edge, words]);
    expect(out).toContain('width="300" height="300" viewBox="0 0 300 300"');
    expect(out).toContain('<title id="xtitle">Button &lt;a&gt;</title>');
    for (const [, r, g, b] of out.matchAll(
      /#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/g,
    ))
      expect([g, b]).toEqual([r, r]);
    expect(out).not.toMatch(/<(image|text|foreignObject|script|style)|href=/);
  });

  it("draws the body in lines: a fill and the border on it are one", () => {
    const out = file([rect(), edge]);
    expect(out.match(/<rect/g)).toHaveLength(1);
    expect(out).toContain('fill="none"');
  });

  it("keeps two lines that cross in one box, and draws the same line once", () => {
    const line = (from: [number, number], to: [number, number]) =>
      rect({
        role: "mark",
        fill: undefined,
        geometry: { kind: "line", from, to },
        stroke: { paint: { kind: "solid", color: [0, 0, 0, 1] }, width: 1 },
      });
    const out = file([
      line([0, 0], [100, 60]),
      line([0, 60], [100, 0]),
      line([100, 60], [0, 0]),
    ]);
    expect(out.match(/<line/g)).toHaveLength(2);
    // (The same outline turned over is another one.)
    const path = rect({
      geometry: { kind: "path", d: "M0 0L80 32", bounds: [0, 0, 80, 32] },
    });
    const turned = file([
      path,
      group([path], { matrix: [-1, 0, 0, 1, 80, 0] }),
    ]);
    expect(turned.match(/<path/g)).toHaveLength(2);
  });

  it("leaves out what is not seen: a group faded to nothing", () => {
    const hidden = group([rect(), words], {
      effects: [{ kind: "opacity", value: 0 }],
    });
    expect(file([edge, hidden])).toBe(file([edge]));
  });

  it("draws a fill cut to a form as the form, with what stands in it", () => {
    const out = file([
      group([rect(), words], {
        clip: { kind: "circle", cx: 30, cy: 16, r: 14 },
      }),
    ]);
    // (The circle's line and the cut; the bar of the words; no box.)
    expect(out.match(/<circle/g)).toHaveLength(2);
    expect(out.match(/<rect/g)).toHaveLength(1);
    expect(out).toMatch(/<circle[^>]+stroke=/);
  });

  it("keeps the drawing 12px clear of the frame, its lines 1.25px wide", () => {
    const out = file([rect()]);
    const scale = Number(out.match(/matrix\(([\d.]+)/)![1]);
    const width = Number(out.match(/stroke-width="([\d.]+)"/)![1]) * scale;
    expect(width).toBeCloseTo(1.25, 1);
    expect(80 * scale + width).toBeLessThanOrEqual(276.01);
    expect(80 * scale).toBeGreaterThan(270);
  });

  it("draws its lines at 3:1 or more on white and on black", () => {
    const line = file([rect()]).match(/stroke="#([0-9a-f]{2})/)![1]!;
    const level = parseInt(line, 16) / 255;
    const light = luminance([level, level, level, 1]);
    expect(1.05 / (light + 0.05)).toBeGreaterThanOrEqual(3);
    expect((light + 0.05) / 0.05).toBeGreaterThanOrEqual(3);
  });

  it("does not change the scene, and refuses one with nothing in it", () => {
    const items = [group([rect(), words], { matrix: [1, 0, 0, 1, 3, 3] })];
    const before = JSON.stringify(items);
    expect(file(items)).toBe(file(items));
    expect(JSON.stringify(items)).toBe(before);
    expect(() => file([])).toThrow("ILLUSTRATION_EMPTY");
    expect(() => file([rect({ role: "shadow" })])).toThrow(
      "ILLUSTRATION_EMPTY",
    );
  });
});
