const PALETTE_NAMES = [
  "Neighboring",
  "Counterpoint",
  "Split Signal",
  "One Material",
] as const;

/** 추천 목록이 바뀌어도 선택 당시의 다섯 색을 문서에 보존한다. */
export interface AppliedThemePalette {
  readonly name: (typeof PALETTE_NAMES)[number];
  readonly colors: readonly [string, string, string, string, string];
}

export function isAppliedThemePalette(
  value: unknown,
): value is AppliedThemePalette {
  if (typeof value !== "object" || value === null) return false;
  if (!("name" in value) || !("colors" in value)) return false;
  const { name, colors } = value;
  return (
    Object.keys(value).length === 2 &&
    PALETTE_NAMES.some((preset) => preset === name) &&
    Array.isArray(colors) &&
    colors.length === 5 &&
    Array.from(colors).every(
      (hex) =>
        typeof hex === "string" &&
        /^#(?:[\da-f]{3}|[\da-f]{6}|[\da-f]{8})$/i.test(hex),
    )
  );
}

export function sameAppliedThemePalette(
  a: AppliedThemePalette | null | undefined,
  b: AppliedThemePalette | null | undefined,
): boolean {
  if (!a || !b) return !a && !b;
  return (
    a.name === b.name && a.colors.every((hex, index) => hex === b.colors[index])
  );
}
