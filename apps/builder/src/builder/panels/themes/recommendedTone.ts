import type { NeutralPreset } from "../../../utils/theme/neutralToSkiaColors";
import type { TONE_PRESET_HUES } from "../../../../../../packages/shared/src/catalog/runtime/ladderGenerate";

/** 현재 Accent와 OKLCH 색상각이 가장 가까운 Tone. 무채색에 가까우면 색상각을 쓰지 않는다. */
export function recommendTone(
  accent: { c: number; h: number },
  hues: typeof TONE_PRESET_HUES,
): NeutralPreset {
  if (accent.c < 0.005) return "neutral";

  let nearest: NeutralPreset = "neutral";
  let shortest = Infinity;
  for (const tone of Object.keys(hues) as (keyof typeof hues)[]) {
    const difference = Math.abs(accent.h - hues[tone].h);
    const distance = Math.min(difference, 360 - difference);
    if (distance < shortest) {
      nearest = tone;
      shortest = distance;
    }
  }
  return nearest;
}
