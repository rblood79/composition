import { createHash } from "node:crypto";
import { SPECTRUM_LADDERS } from "@composition/rendering";
import { describe, expect, it, vi } from "vitest";
import { NEUTRAL_PRESETS } from "../document/types";
import * as colorMath from "../runtime/oklchToHex";
import {
  buildThemeColors,
  generateLadder,
  toneLadder,
  TONE_PRESET_HUES,
} from "../runtime/ladderGenerate";

const MODES = ["light", "dark"] as const;

describe("ADR-344 사다리 계산 재사용", () => {
  it("변하는 기준 사다리에서도 같은 모드의 Spectrum blue 모양은 한 번만 읽는다", () => {
    const read = vi.spyOn(colorMath, "hexToOklch");
    try {
      for (const mode of MODES) {
        const input = {
          mode,
          ref: { 50: "#fcfcfa", 750: "#223344" },
          refBg: "#fafafa",
          bg: "#ccddaa",
          c: 0.2,
          h: 36,
        };
        const initial = generateLadder(input);
        read.mockClear();
        input.ref[750] = "#555555";
        expect(generateLadder(input)).not.toEqual(initial);
        expect(read.mock.calls.map(([hex]) => hex)).not.toContain(
          SPECTRUM_LADDERS.blue[mode][100],
        );
      }
    } finally {
      read.mockRestore();
    }
  });

  it("같은 preset·모드의 Tone 견본은 재계산을 생략하고 호출자가 쓸 수 있는 사본을 반환한다", () => {
    const project = vi.spyOn(colorMath, "oklchToHexInGamut");
    try {
      for (const mode of MODES) {
        const first = toneLadder("slate", mode);
        const original = { ...first };
        (first as Record<number, string>)[25] = "#ff00ff";
        project.mockClear();
        expect(toneLadder("slate", mode)).toEqual(original);
        expect(project).not.toHaveBeenCalled();
        const generated = buildThemeColors({
          tone: { ...TONE_PRESET_HUES.slate },
        });
        expect(generated.ladders.tone[mode]).toEqual(original);
        (generated.ladders.tone[mode] as Record<number, string>)[50] =
          "#00ff00";
        expect(toneLadder("slate", mode)).toEqual(original);
      }
    } finally {
      project.mockRestore();
    }
  });

  it("각 Tone·모드와 직접 바꾼 두 축·경계 입력의 출력이 원본과 같다", () => {
    const digest = createHash("sha256");
    for (const preset of NEUTRAL_PRESETS)
      for (const mode of MODES)
        digest.update(JSON.stringify(toneLadder(preset, mode)));

    const tone = { ...TONE_PRESET_HUES.slate };
    for (const [c, h] of [
      [tone.c, tone.h + 1],
      [tone.c * 2, tone.h],
      [0, -0],
      [0.7, 720],
    ] as const) {
      tone.c = c;
      tone.h = h;
      for (const accent of [undefined, { c, h: h + 31 }])
        digest.update(JSON.stringify(buildThemeColors({ tone, accent })));
    }
    for (const mode of MODES) {
      const input = {
        ref: { 12: "#123", 70: "#ccc" },
        refBg: "#abc",
        bg: "#def",
        mode,
      };
      for (const [c, h] of [
        [NaN, 29],
        [-1, -1],
        [Infinity, 0],
        [0, Infinity],
      ] as const)
        digest.update(JSON.stringify(generateLadder({ ...input, c, h })));
    }
    // (2026-12-17 `5fefcf2d01`: the chart categorical colors follow the theme Accent palette — the only
    //  keys of this digest that changed. 2026-12-28: `chart-muted` is new — without it the digest is unchanged.)
    expect(digest.digest("hex")).toBe(
      "03f20a2065fb2325a8e7e98b57ec8813515e760ea131bb60db8860f8ec526895",
    );
  });
});
