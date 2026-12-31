/**
 * ADR-311 — how light a resolved color is in the default theme. A project's accent may be any color;
 * its drawings keep the gray the same token has in the built-in ones, so cards stand side by side.
 */
import { luminance } from "@composition/rendering/illustrations/exportSvg";
import type { SceneColor } from "@composition/rendering/illustrations/scene";

type ColorTable = Readonly<Record<string, unknown>>;
const HEX = /^#[0-9a-f]{6}/i;

const channelsOf = (hex: string) =>
  [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
const keyOf = (channels: readonly number[]) => channels.join(",");

/**
 * `installed` = the colors the scene was resolved with, `base` = the same tokens in the default
 * theme (`resolveThemeSnapshot(…).colors.light` — nothing is installed for it). Two tokens of one
 * color take the first's tone; a color no token has keeps its own.
 */
export function toneTable(
  installed: ColorTable,
  base: ColorTable,
): (color: SceneColor) => number {
  const tones = new Map<string, readonly number[]>();
  for (const name of Object.keys(installed).sort()) {
    const [color, own] = [installed[name], base[name]];
    if (typeof color !== "string" || !HEX.test(color)) continue;
    if (typeof own !== "string" || !HEX.test(own)) continue;
    const key = keyOf(channelsOf(color));
    if (!tones.has(key)) tones.set(key, channelsOf(own));
  }
  return (color) => {
    const [r, g, b, a] = color;
    const own = tones.get(
      keyOf([r, g, b].map((channel) => Math.round(channel * 255))),
    );
    return luminance(
      own ? [own[0]! / 255, own[1]! / 255, own[2]! / 255, a] : color,
    );
  };
}
