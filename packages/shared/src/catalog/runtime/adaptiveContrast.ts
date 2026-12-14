/** ADR-344 Decision 6 — 델타·focus·legacy 전파 뒤의 최종 맵을 진단한다. 값을 수리하거나 생성 모듈을 로드하지 않는다. */
import { relativeLuminance } from "./accentContrast";

const BACKGROUNDS = [
  "page-background",
  "base",
  "layer-1",
  "layer-2",
  "elevated",
] as const;

interface ContrastPair {
  role: string;
  against: string;
  min: number;
}

/** breakdown §3 역할 계약. disabled·static·이미지 및 기존 status/named 색 부채는 대상 밖이다. */
const PAIRS: readonly ContrastPair[] = [
  ...["accent-content", "accent-content-hover"].flatMap((role) =>
    BACKGROUNDS.map((against) => ({ role, against, min: 4.5 })),
  ),
  // selection의 base 쌍은 Checkbox 체크 (--checkmark-color) · Radio 안쪽 · Switch thumb도 검사한다.
  ...[
    "accent",
    "accent-fill",
    "selection-accent",
    "selection-accent-hover",
    "focus-ring",
  ].flatMap((role) =>
    BACKGROUNDS.map((against) => ({ role, against, min: 3 })),
  ),
  ...["accent", "accent-hover", "accent-pressed"].map((against) => ({
    role: "on-accent",
    against,
    min: 4.5,
  })),
  ...["accent-fill", "accent-fill-hover"].map((against) => ({
    role: "on-accent-fill",
    against,
    min: 4.5,
  })),
  // 추천 팔레트도 맡는 실제 면과 글자 (Button secondary · ActionButton · Badge subtle · TagGroup).
  ...["neutral-content", "neutral-content-hover"].flatMap((role) =>
    ["neutral-surface", "neutral-surface-hover"].map((against) => ({
      role,
      against,
      min: 4.5,
    })),
  ),
  ...["neutral", "gray-1000"].map((role) => ({
    role,
    against: "accent-subtle",
    min: 4.5,
  })),
  ...["neutral-fill", "neutral-fill-hover"].map((against) => ({
    role: "on-neutral",
    against,
    min: 4.5,
  })),
];

export function adaptiveContrastWarnings(
  colors: Readonly<Record<"light" | "dark", Readonly<Record<string, string>>>>,
  explicit: ReadonlySet<string>,
): string[] {
  const warnings: string[] = [];
  for (const mode of ["light", "dark"] as const) {
    const map = colors[mode];
    const luminances = new Map<string, number>();
    const luminance = (role: string): number => {
      let value = luminances.get(role);
      if (value === undefined) {
        // 불투명 3자리 HEX는 측정한다. 알파·CSS 식을 불투명 색으로 간주하지 않는다.
        const hex = map[role]
          ?.trim()
          .replace(/^#([\da-f])([\da-f])([\da-f])$/i, "#$1$1$2$2$3$3");
        value = hex ? relativeLuminance(hex) : Number.NaN;
        luminances.set(role, value);
      }
      return value;
    };
    for (const { role, against, min } of PAIRS) {
      const a = luminance(role),
        b = luminance(against);
      const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      const context = `ADR-344 adaptive-v1 ${mode} ${role} vs ${against}`;
      const values = `${role}=${map[role] ?? "미존재"}, ${against}=${map[against] ?? "미존재"}`;
      if (!Number.isFinite(ratio))
        warnings.push(
          `${context}: 판정 불가 — 불투명 HEX가 아닌 값 또는 누락 (${values})`,
        );
      else if (ratio < min) {
        const reason =
          explicit.has(role) || explicit.has(against)
            ? "명시값 충돌"
            : "자동 생성 대비 미달";
        warnings.push(
          `${context}: ${ratio.toFixed(2)} < ${min} — ${reason} (${values})`,
        );
      }
    }
  }
  return warnings;
}

/**
 * ADR-345 V5 — a design system set's (glyph · face) pairs (`ActiveDesignSystem.contrastPairs`) in the
 * final maps: text 4.5. An opaque 6-digit HEX is measured; any other value is reported, not assumed.
 */
export function designSystemContrastWarnings(
  pairs: readonly {
    type: string;
    state: string;
    foreground: string;
    background: string;
  }[],
  colors: Readonly<Record<"light" | "dark", Readonly<Record<string, string>>>>,
): string[] {
  const warnings: string[] = [];
  for (const mode of ["light", "dark"] as const)
    for (const pair of pairs) {
      const fg = colors[mode][pair.foreground];
      const bg = colors[mode][pair.background];
      const a = fg ? relativeLuminance(fg) : Number.NaN;
      const b = bg ? relativeLuminance(bg) : Number.NaN;
      const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      const context = `ADR-345 ${mode} ${pair.type} ${pair.state}: ${pair.foreground} on ${pair.background}`;
      if (!Number.isFinite(ratio))
        warnings.push(
          `${context} — 판정 불가 (${fg ?? "미존재"} · ${bg ?? "미존재"})`,
        );
      else if (ratio < 4.5)
        warnings.push(`${context} — ${ratio.toFixed(2)} < 4.5`);
    }
  return warnings;
}
