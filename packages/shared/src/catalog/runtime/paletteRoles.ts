import { CHART_CATEGORICAL_COUNT } from "@composition/rendering";
import type { AppliedThemePalette } from "../document/types";
import { contrastRatio } from "./accentContrast";
import type { Ladder } from "./ladderGenerate";
import { hexToOklch, oklchToHexInGamut } from "./oklchToHex";

type Oklch = NonNullable<ReturnType<typeof hexToOklch>>;

/** 같은 hue의 가장 가까운 명도에서 모든 상대색과의 대비를 충족한다. */
function fitLightness(
  color: Oklch,
  limit: number,
  against: readonly string[],
  minimum: number,
): string {
  const at = (l: number) => oklchToHexInGamut(l, color.c, color.h);
  const passes = (hex: string) =>
    against.every((other) => contrastRatio(hex, other) >= minimum);
  let best = at(color.l);
  if (passes(best)) return best;
  let near = color.l;
  let far = limit;
  best = at(far);
  for (let i = 0; i < 12; i++) {
    const mid = (near + far) / 2;
    const hex = at(mid);
    if (passes(hex)) {
      far = mid;
      best = hex;
    } else {
      near = mid;
    }
  }
  return best;
}

/** 0 ~ 1 에서 이미 쓴 단계들과 가장 먼 단계. */
function farthest(used: readonly number[]): number {
  let best = 0;
  let gap = -1;
  for (let step = 0; step <= 20; step++) {
    const at = step / 20;
    const near = Math.min(...used.map((other) => Math.abs(other - at)));
    if (near > gap) {
      gap = near;
      best = at;
    }
  }
  return best;
}

/** 기존 모델이 팔레트 역할을 맞추는 바탕 — `layer-2` · `elevated` 는 뺀 채 ADR-302 값으로 고정돼 있다. */
const LEGACY_PALETTE_BACKDROPS = [
  "page-background",
  "base",
  "layer-1",
] as const;

/**
 * 선택 팔레트의 차트·컨트롤 역할. 사용자가 덮어쓴 개별 토큰은 resolver가 마지막에 적용한다.
 *
 * `backdrops` (ADR-344 `adaptive-v1`): 표식 · 차트 · 외곽선이 맞출 바탕. 기본 (기존 모델) 은 세 층뿐이라 Dark 에서
 * 더 밝은 `layer-2` 위의 선택 표식이 3 아래로 남았다 (One Material 의 `selection-accent` 2.79) — 새 모델은 기본 배경
 * 다섯 모두를 넘긴다. 기존 모델의 출력은 기준선 fixture 로 고정돼 있어 바꾸지 않는다.
 */
export function applyPaletteRoles(
  roles: Record<string, string>,
  colors: AppliedThemePalette["colors"],
  tone: Ladder,
  backdropRoles: readonly string[] = LEGACY_PALETTE_BACKDROPS,
): void {
  const swatches = colors.map((hex) => hexToOklch(hex)!);
  const quiet = hexToOklch(tone[500]!)!.l;
  const strong = hexToOklch(tone[900]!)!.l;
  const lightMode = strong < quiet;
  const backdrops = backdropRoles.map((role) => roles[role]!);
  const amounts = swatches.map((): number[] => []);
  for (let i = 0; i < CHART_CATEGORICAL_COUNT; i++) {
    const swatch = swatches[i % swatches.length]!;
    const own = amounts[i % swatches.length]!;
    // 원래의 명도 차이(특히 One Material)를 새 Tone의 범위 안에서도 보존한다.
    const weight = lightMode ? 1 - swatch.l : swatch.l;
    // 둘째 바퀴는 진한 쪽의 별도 단계, 그 뒤는 같은 견본이 쓴 단계에서 가장 먼 단계로 반복한다.
    const amount =
      own.length === 0
        ? weight
        : own.length === 1
          ? 0.68 + 0.32 * weight
          : farthest(own);
    own.push(amount);
    const l = quiet + (strong - quiet) * amount;
    roles[`chart-categorical-${i + 1}`] = fitLightness(
      { ...swatch, l },
      lightMode ? 0 : 1,
      backdrops,
      3,
    );
  }
  // 견본 2~5 각각에 실제로 그려지는 역할을 맡긴다. L까지 섞어 단색 팔레트의 단계 차이를 보존한다.
  const picker = swatches[1]!;
  const surface = swatches[2]!;
  const fill = swatches[3]!;
  const outline = swatches[4]!;
  const paper = hexToOklch(roles.base!)!.l;
  const edge = lightMode ? 0 : 1;
  const face = (swatch: Oklch, amount: number, text: string[]) =>
    fitLightness(
      {
        ...swatch,
        l: paper + (swatch.l - paper) * amount,
        c: swatch.c * amount,
      },
      1 - edge,
      text,
      4.5,
    );
  const control = (
    swatch: Oklch,
    l: number,
    against: string[],
    minimum: number,
  ) => fitLightness({ ...swatch, l }, edge, against, minimum);

  // 기본 Button은 on-neutral(밝은 테마의 흰색 · 어두운 테마의 짙은 회색)과 한 쌍이다.
  const fillL = lightMode ? 0.24 + 0.42 * fill.l : 0.48 + 0.42 * fill.l;
  const direction = lightMode ? -1 : 1;
  const fillText = [roles["on-neutral"]!];
  roles["neutral-fill"] = control(fill, fillL, fillText, 4.5);
  roles["neutral-fill-hover"] = control(
    fill,
    fillL + direction * 0.07,
    fillText,
    4.5,
  );
  roles["neutral-fill-pressed"] = control(
    fill,
    fillL + direction * 0.1,
    fillText,
    4.5,
  );

  const pickerText = [roles["picker-content"]!, roles["picker-content-hover"]!];
  roles["picker-background"] = face(picker, 0.4, pickerText);
  roles["picker-background-hover"] = face(picker, 0.52, pickerText);
  const buttonText = [
    roles["neutral-content"]!,
    roles["neutral-content-hover"]!,
    roles["accent-content-hover"]!,
    roles["negative-hover"]!,
  ];
  roles["neutral-surface"] = face(fill, 0.42, buttonText);
  roles["neutral-surface-hover"] = face(fill, 0.54, buttonText);
  roles["accent-subtle"] = face(fill, 0.42, [
    roles.neutral!,
    roles["accent-content"]!,
  ]);

  // 필드 외곽선은 페이지·기본 바탕에서 식별되는 3:1을 유지한다.
  const outlineL = lightMode ? 0.34 + 0.38 * outline.l : 0.4 + 0.42 * outline.l;
  roles["neutral-outline"] = control(outline, outlineL, backdrops, 3);
  roles["neutral-outline-hover"] = control(
    outline,
    outlineL + direction * 0.09,
    backdrops,
    3,
  );

  // 선택된 Checkbox·Radio의 흰 표식과 주위 바탕 양쪽에 대비가 필요하다.
  const indicator = (offset: number) => {
    const visible = control(
      surface,
      0.29 + 0.43 * surface.l + offset,
      backdrops,
      3,
    );
    return fitLightness(hexToOklch(visible)!, 0, [roles["on-accent"]!], 3);
  };
  roles["selection-accent"] = indicator(0);
  roles["selection-accent-hover"] = indicator(-0.07);
}
