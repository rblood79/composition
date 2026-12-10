import { useMemo } from "react";
import {
  resolveChartPalette,
  seriesTokenName,
  type TokenRef,
} from "@composition/rendering";
import { resolveComponentRule } from "@composition/shared";
import { useI18n } from "@/i18n";
import {
  useResolvedSkiaTheme,
  useThemeConfigVersion,
} from "../../../stores/themeConfigStore";
import { readThemeTokenValue } from "../../../../../../packages/shared/src/catalog/document/themedToken";
import { catalogFillColorOf } from "../../../../../../packages/shared/src/catalog/resolution/resolver";

/** 색 Select 의 선택지 — Series 표 · 범주 색 · 레이어가 같이 쓴다. 참조는 팔레트 · 테마가 바뀔 때만 바뀐다. */
export interface ChartPaletteChoices {
  /** 「기본」 + 팔레트 순번 — 값은 저장 토큰 (`--chart-series-N`) */
  options: ReadonlyArray<{ value: string; label: string }>;
  /** 격자 구획 — 「기본」 한 줄, 팔레트 칸 */
  gridSections: ReadonlyArray<readonly string[]>;
  /** 저장 토큰 → 색 견본. 「기본」 은 견본이 없다 (기본색을 모르는 자리). */
  swatches: Readonly<Record<string, string>>;
  /** 팔레트 번호 → 「기본」 이 그 번호의 색인 견본 */
  swatchesWithDefault: ReadonlyArray<Readonly<Record<string, string>>>;
}

/**
 * Chart 팔레트의 선택지와 색 견본. `--chart-series-N` 은 Chart 상자 안에서만 정의되고 패널의 accent 는 빌더
 * 것이므로, 견본은 문서 테마의 값 (Canvas 가 그리는 값 — `readThemeTokenValue`) 으로 푼다.
 */
export function useChartPaletteChoices(
  palette: string | undefined,
  length: number,
): ChartPaletteChoices {
  const { t } = useI18n();
  const themeVersion = useThemeConfigVersion();
  const mode = useResolvedSkiaTheme();
  return useMemo(() => {
    // 토큰 값은 제자리에서 바뀌는 테마 맵에 있다 — 설치 신호로 다시 읽는다 (`ColorPickerPalettes` 와 같다).
    void themeVersion;
    const tokens = resolveChartPalette(
      resolveComponentRule("Chart")?.chart,
      palette,
    );
    const numbers = Array.from({ length }, (_, i) => i);
    const colors = numbers.map((i) =>
      tokens[i]
        ? catalogFillColorOf(
            readThemeTokenValue(tokens[i] as TokenRef, "color", mode),
          )
        : undefined,
    );
    const swatches = Object.fromEntries(
      numbers.flatMap((i) =>
        colors[i] ? [[seriesTokenName(i), colors[i]]] : [],
      ),
    );
    return {
      options: [
        // 기본 항목은 PropertySelect legacy 규약의 `"reset"` — `value ""` 를 그 항목으로 표시하고 선택 시
        //   `onChange("")` 로 돌려준다.
        { value: "reset", label: t("chart.defaultColor") },
        ...numbers.map((i) => ({
          value: seriesTokenName(i),
          label: `${t("chart.seriesColor")} ${i + 1}`,
        })),
      ],
      gridSections: [["reset"], numbers.map(seriesTokenName)],
      swatches,
      swatchesWithDefault: colors.map((color) =>
        color ? { ...swatches, reset: color } : swatches,
      ),
    };
  }, [palette, length, themeVersion, mode, t]);
}
