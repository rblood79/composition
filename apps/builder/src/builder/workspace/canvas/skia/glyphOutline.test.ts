import { describe, expect, it } from "vitest";
import { traceOutline } from "./glyphOutline";
import { glyphFontFile } from "./systemGlyphFontFile";

/** `rows` of 0 · 1 as a glyph's alpha. */
const picture = (rows: string[]) => ({
  alpha: Uint8Array.from(rows.join(""), (each) => Number(each) * 255),
  width: rows[0]!.length,
  height: rows.length,
});
const area = (points: readonly (readonly [number, number])[]) =>
  points.reduce((sum, [x, y], i) => {
    const [nx, ny] = points[(i + 1) % points.length]!;
    return sum + (x * ny - nx * y) / 2;
  }, 0);

describe("traceOutline", () => {
  it("nothing drawn → no contour", () => {
    const { alpha, width, height } = picture(["000", "000", "000"]);
    expect(traceOutline(alpha, width, height)).toEqual([]);
  });

  it("a hole turns the other way round its shape", () => {
    const { alpha, width, height } = picture([
      "0000000",
      "0111110",
      "0111110",
      "0110110",
      "0111110",
      "0111110",
      "0000000",
    ]);
    const contours = traceOutline(alpha, width, height);
    expect(contours).toHaveLength(2);
    const [outer, hole] = contours.map(area).sort((a, b) => b - a);
    expect(outer).toBeGreaterThan(20);
    expect(hole).toBeLessThan(0);
  });

  it("two shapes that meet at a corner stay two", () => {
    const { alpha, width, height } = picture([
      "000000",
      "011000",
      "011000",
      "000110",
      "000110",
      "000000",
    ]);
    expect(traceOutline(alpha, width, height)).toHaveLength(2);
  });
});

describe("glyphFontFile", () => {
  it("a file of tables on four bytes, `GSUB` only for a glyph of several characters", () => {
    const face = {
      family: "g",
      weight: 400,
      italic: false,
      ascent: 0.9,
      descent: 0.2,
    };
    const contours = [
      [
        { x: 0, y: 0 },
        { x: 0, y: 1 },
        { x: 1, y: 1 },
      ],
    ];
    const tagsOf = (text: string) => {
      const view = new DataView(
        glyphFontFile([{ text, advance: 1, contours }], face),
      );
      return Array.from({ length: view.getUint16(4) }, (_, i) => {
        const at = 12 + 16 * i;
        expect(view.getUint32(at + 8) % 4).toBe(0);
        expect(
          view.getUint32(at + 8) + view.getUint32(at + 12),
        ).toBeLessThanOrEqual(view.byteLength);
        return String.fromCharCode(
          ...[0, 1, 2, 3].map((k) => view.getUint8(at + k)),
        );
      });
    };
    expect(tagsOf("整")).toEqual(
      expect.arrayContaining(["cmap", "glyf", "head", "hmtx", "maxp"]),
    );
    expect(tagsOf("整")).not.toContain("GSUB");
    expect(tagsOf("🇰🇷")).toContain("GSUB");
  });
});
