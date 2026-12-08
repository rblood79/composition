import { TAILWIND_PALETTE } from "@composition/rendering";
import type { AppliedThemePalette } from "@composition/shared";
import { hexToOklch, oklchToHex } from "../../../utils/theme/oklchToHex";

type Oklch = NonNullable<ReturnType<typeof hexToOklch>>;

// Accent 다음에 놓을 네 가지 추천색의 [색상각 회전, 명도 차이].
const HARMONIES = [
  {
    name: "Neighboring",
    steps: [
      [-35, -0.08],
      [0, 0.16],
      [35, 0.04],
      [18, -0.18],
    ],
  },
  {
    name: "Counterpoint",
    steps: [
      [0, 0.16],
      [180, 0.1],
      [180, -0.12],
      [0, -0.16],
    ],
  },
  {
    name: "Split Signal",
    steps: [
      [0, -0.1],
      [150, 0.12],
      [210, 0.06],
      [150, -0.18],
    ],
  },
  {
    name: "One Material",
    steps: [
      [0, -0.2],
      [0, -0.1],
      [0, 0.1],
      [0, 0.24],
    ],
  },
] as const;

function toLab({ l, c, h }: Oklch) {
  const radians = (h * Math.PI) / 180;
  return { l, a: c * Math.cos(radians), b: c * Math.sin(radians) };
}

const catalog = Object.values(TAILWIND_PALETTE).flatMap((family) =>
  Object.values(family).map((hex) => ({
    hex,
    ...toLab(hexToOklch(hex)!),
  })),
);

function nearestUnused(
  { l, a, b }: ReturnType<typeof toLab>,
  used: ReadonlySet<string>,
): string {
  let nearest = "";
  let shortest = Infinity;
  for (const swatch of catalog) {
    if (used.has(swatch.hex)) continue;
    const distance =
      (swatch.l - l) ** 2 + (swatch.a - a) ** 2 + (swatch.b - b) ** 2;
    if (distance < shortest) {
      nearest = swatch.hex;
      shortest = distance;
    }
  }
  return nearest;
}

export function suggestedPalettes(
  accent: string,
  tone: string,
): AppliedThemePalette[] {
  const ink = hexToOklch(accent);
  const surface = hexToOklch(tone);
  if (!ink || !surface) return [];

  // 무채 Accent는 Tone의 색온도를 따른다. 둘 다 무채면 명도만으로 추천한다.
  const chromatic = ink.c < 0.005 ? surface : ink;
  const chroma = chromatic.c < 0.005 ? 0 : chromatic.c;
  const lightness = Math.max(
    0.3,
    Math.min(0.74, ink.l * 0.75 + surface.l * 0.25),
  );
  const accentHex = oklchToHex(ink.l, ink.c, ink.h);
  const undertone = toLab(surface);

  return HARMONIES.map(({ name, steps }) => {
    const used = new Set([accentHex]);
    const pick = ([rotation, offset]: readonly [number, number]) => {
      const target = toLab({
        l: lightness + offset,
        c: chroma,
        h: chromatic.h + rotation,
      });
      // 유채 Accent의 조화색에 선택한 Tone의 색온도를 반영한다.
      if (ink.c >= 0.005) {
        target.a += undertone.a;
        target.b += undertone.b;
      }
      const hex = nearestUnused(target, used);
      used.add(hex);
      return hex;
    };
    const [first, second, third, fourth] = steps;
    return {
      name,
      colors: [accent, pick(first), pick(second), pick(third), pick(fourth)],
    };
  });
}
