import { ADAPTIVE_ACCENT_V1 } from "@composition/rendering/primitives/accentPresets";
/**
 * ThemesPanel - 인라인 테마 설정 패널 (ADR-021 Phase A+B · ADR-227 Phase 4)
 *
 * 테마 목록 (문서 컬렉션) + Tint 프리셋 선택 + Dark Mode 토글 + Neutral Tone + Radius Scale + 토큰 재정의
 * 기존 PropertySection/PanelHeader 패턴 준수. preset/서체 절은 활성 테마에 쓴다.
 */

import { memo, useCallback } from "react";
import { SwatchBook, Sun, Moon, Shuffle, LayoutGrid } from "lucide-react";
import { Button } from "react-aria-components/Button";
import { DialogTrigger } from "react-aria-components/Dialog";
import { isAdaptiveColorModel } from "@composition/shared";
import { Popover } from "@composition/shared/components/Popover";
import { ToggleButton as RAToggleButton } from "react-aria-components/ToggleButton";
import { parseColor } from "react-aria-components/ColorPicker";
import { PanelColorSwatch } from "../../components/property/PanelColorSwatch";
import { iconProps } from "../../../utils/ui/uiConstants";
import type { TintPreset } from "../../../utils/theme/tintToSkiaColors";
import { TINT_PRESETS } from "../../../utils/theme/tintToSkiaColors";
import {
  NEUTRAL_PRESETS,
  type NeutralPreset,
} from "../../../utils/theme/neutralToSkiaColors";
import { hexToOklch, oklchToHex } from "../../../utils/theme/oklchToHex";
import { PanelHeader } from "../../components/panel/PanelHeader";
import { Section as PropertySection } from "../../components/panel/Section";
import { PropertySelect } from "../../components/property/PropertySelect";
import { PanelContents } from "../../components/panel/PanelContents";
import { ActionTooltipTrigger } from "../../components/ui/ActionTooltip";
import { recommendTone } from "./recommendedTone";
import { useToneLadders } from "./useToneLadders";
import { ThemePaletteSuggestions } from "./ThemePaletteSuggestions";
import { ThemeListSection } from "./ThemeListSection";
import { ThemeDesignSystemsSection } from "./ThemeDesignSystemsSection";
import { ThemeTokensSection } from "./ThemeTokensSection";
import { useI18n, useLabelPhrase, useSemanticLabel } from "../../../i18n";
import { adaptiveAccentHex } from "../../../../../../packages/shared/src/catalog/runtime/accentPresets";
import { useThemesHost } from "./themesHost";
import { FontFamilyPicker } from "../fonts/FontFamilyPicker";
import { ColorPickerPanel } from "../styles/components/ColorPickerPanel";
import { ACTION_ICONS } from "../../config/actionIcons";
import { CatalogStylesHostProvider } from "../styles/catalog/CatalogStylesPanel";
import { hex6ToHex8, tryParseRacColor } from "../styles/utils/colorUtils";
import { ColorCellCheck } from "../../components/property/ColorCellCheck";
import "./ThemesPanel.css";

// ============================================================================
// TintGrid — 10색 ColorSwatch 프리셋 버튼
// ============================================================================

/** Tint 프리셋 표시 순서 */
const TINT_ORDER = Object.keys(ADAPTIVE_ACCENT_V1) as TintPreset[];

/** 프리셋별 미리보기 hex (55% lightness = highlight-background 기준) */
const TINT_HEX_MAP: Record<TintPreset, string> = Object.fromEntries(
  TINT_ORDER.map((key) => {
    const { h, c } = TINT_PRESETS[key];
    return [key, oklchToHex(0.55, c, h)];
  }),
) as Record<TintPreset, string>;

/** Tint 프리셋 한글 라벨 */
const TINT_LABELS = Object.fromEntries(
  TINT_ORDER.map((key) => [key, key.charAt(0).toUpperCase() + key.slice(1)]),
) as Record<TintPreset, string>;

interface TintSwatchProps {
  tint: TintPreset;
  /** 견본 색 — 기존 모델은 L 0.55 미리보기, `adaptive-v1` 은 승인된 원색 (ADR-344). */
  hex: string;
  /** 접근 이름 · 풍선 — `adaptive-v1` 은 색 이름과 HEX. */
  label: string;
  selected: boolean;
  onSelect: (tint: TintPreset) => void;
}

const TintSwatch = memo(
  function TintSwatch({
    tint,
    hex,
    label,
    selected,
    onSelect,
  }: TintSwatchProps) {
    const handlePress = useCallback(() => onSelect(tint), [tint, onSelect]);
    const color = parseColor(hex);

    const swatch = (
      <Button
        className="color-cell tint-swatch"
        aria-label={label}
        data-selected={selected || undefined}
        onPress={handlePress}
      >
        <PanelColorSwatch color={color} />
        {selected && <ColorCellCheck />}
      </Button>
    );
    // `adaptive-v1` 은 색 이름과 HEX 를 풍선으로 보인다 (기존 모델은 풍선 없음 — 변경 없음)
    return label === TINT_LABELS[tint] ? (
      swatch
    ) : (
      <ActionTooltipTrigger tooltip={label}>{swatch}</ActionTooltipTrigger>
    );
  },
  (prev, next) =>
    prev.tint === next.tint &&
    prev.hex === next.hex &&
    prev.label === next.label &&
    prev.selected === next.selected &&
    prev.onSelect === next.onSelect,
);

// ============================================================================
// CustomAccentSwatch — 프리셋 밖 accent 색 (ADR-302 `color.accent` hex — tint 대체)
// ============================================================================

const AddIcon = ACTION_ICONS.add;

/**
 * 프리셋 10 뒤의 한 칸 — 사용자 색이 없으면 「+」, 있으면 그 색 견본 (선택 ✓). 누르면 색 고르기 (Fill 과
 * 같은 `ColorPickerPanel`) 가 열리고 손을 놓을 때 한 번 저장한다. 프리셋을 고르면 사용자 색은 지워진다.
 * (2026-11-10 사용자 요청 — 모델은 이미 hex 를 받았지만 패널에 넣는 자리가 없었다.)
 */
const CustomAccentSwatch = memo(function CustomAccentSwatch({
  hex,
  fallbackHex,
  onCommit,
}: {
  /** 지금 사용자 accent (`#RRGGBB`) — 없으면 「+」 */
  hex: string | undefined;
  /** 고르기를 처음 열 때의 색 (지금 tint 견본) */
  fallbackHex: string;
  onCommit: (hex: string) => void;
}) {
  const textLabel = useSemanticLabel();
  const phrase = useLabelPhrase();
  const commit = useCallback(
    (color: string) => {
      const parsed = tryParseRacColor(color);
      if (parsed) onCommit(parsed.toString("hex"));
    },
    [onCommit],
  );
  const label = hex
    ? phrase("customAccent", hex, true)
    : textLabel("Add custom accent color");
  const pickerHex = hex ?? fallbackHex;
  return (
    <DialogTrigger>
      <Button
        className="color-cell tint-swatch tint-swatch--custom"
        aria-label={label}
        data-selected={hex ? true : undefined}
      >
        {hex ? (
          <>
            <PanelColorSwatch color={parseColor(hex)} />
            <ColorCellCheck />
          </>
        ) : (
          <span className="tint-swatch-add" aria-hidden="true">
            <AddIcon
              size={iconProps.size}
              strokeWidth={iconProps.strokeWidth}
            />
          </span>
        )}
      </Button>
      <Popover
        placement="bottom start"
        className="property-color-popover"
        hideArrow
      >
        {/* 피커는 Styles host 를 읽는다 (문서 색 팔레트 · 입력 칸 선택 비교) — Site 패널의 색 칸과 같은 감싸기 */}
        <CatalogStylesHostProvider>
          <ColorPickerPanel
            alpha={false}
            tokens={false}
            value={hex6ToHex8(pickerHex)}
            resetKey={pickerHex}
            onChangeEnd={commit}
          />
        </CatalogStylesHostProvider>
      </Popover>
    </DialogTrigger>
  );
});

// ============================================================================
// NeutralGrid — Tone 프리셋 스와치
// ============================================================================

/** 견본 = 그 Tone 사다리의 500 단 (ADR-302 — 역할 색과 같은 생성 사다리). 로드 전은 투명. */
const NEUTRAL_SWATCH_STEP = 500;

/** Neutral 프리셋 라벨 */
const NEUTRAL_LABELS: Record<NeutralPreset, string> = {
  slate: "Slate",
  gray: "Gray",
  zinc: "Zinc",
  neutral: "Neutral",
  stone: "Stone",
  mauve: "Mauve",
  olive: "Olive",
  mist: "Mist",
  taupe: "Taupe",
};

interface NeutralSwatchProps {
  preset: NeutralPreset;
  /** 그 Tone 사다리의 견본 단 — 생성 chunk 로드 전이면 없다. */
  hex: string | undefined;
  selected: boolean;
  recommendation?: { label: string; accentHex: string };
  onSelect: (preset: NeutralPreset) => void;
}

const NeutralSwatch = memo(function NeutralSwatch({
  preset,
  hex,
  selected,
  recommendation,
  onSelect,
}: NeutralSwatchProps) {
  const handlePress = useCallback(() => onSelect(preset), [preset, onSelect]);
  const label = NEUTRAL_LABELS[preset];
  return (
    <ActionTooltipTrigger tooltip={recommendation?.label ?? label}>
      <Button
        className="color-cell tint-swatch"
        aria-label={label}
        aria-pressed={selected}
        data-selected={selected || undefined}
        data-recommended={recommendation ? true : undefined}
        onPress={handlePress}
      >
        <PanelColorSwatch color={parseColor(hex ?? "#00000000")} />
        {selected && <ColorCellCheck />}
        {recommendation && (
          <span
            className="tone-recommendation-mark"
            aria-hidden="true"
            style={{ backgroundColor: recommendation.accentHex }}
          />
        )}
      </Button>
    </ActionTooltipTrigger>
  );
});

// ============================================================================
// Select 옵션
// ============================================================================

const RADIUS_OPTIONS = [
  { value: "none", label: "None" },
  { value: "sm", label: "Small" },
  { value: "md", label: "Medium" },
  { value: "lg", label: "Large" },
  { value: "xl", label: "Extra large" },
];

const BASE_FONT_SIZE_OPTIONS = [
  { value: "14", label: "14px (Small)" },
  { value: "16", label: "16px (Default)" },
  { value: "18", label: "18px (Large)" },
];

const LINE_HEIGHT_OPTIONS = [
  { value: "1.4", label: "1.4 (Compact)" },
  { value: "1.5", label: "1.5 (Default)" },
  { value: "1.6", label: "1.6 (Relaxed)" },
  { value: "1.75", label: "1.75 (Spacious)" },
];

// ============================================================================
// ThemesContent
// ============================================================================

function ThemesContent() {
  const textLabel = useSemanticLabel();
  const { t } = useI18n();
  const host = useThemesHost();
  const preset = host.useActivePreset();
  const currentTint = preset.tint as TintPreset;
  const darkMode = preset.darkMode;
  const neutral = preset.neutral as NeutralPreset;
  const { swatches: toneLadders, hues } = useToneLadders();
  const toneHex = toneLadders[neutral]?.[NEUTRAL_SWATCH_STEP];
  const radiusScale = preset.radiusScale;
  const baseTypography = host.useBaseTypography();
  const handleOpenComponentsPage = useCallback(() => {
    host.openComponentsPage();
  }, [host]);
  const handleShuffle = useCallback(() => {
    void host.shuffleActiveTheme();
  }, [host]);

  const isDark = darkMode === "dark";

  // ADR-227 Phase 1 · ADR-248 4e-4d-4 — 쓰기는 host 하나: 구 앱은 문서 우선 (`themeActions`, 컬렉션
  //   부재면 store), catalog 는 command 1개 (history 1 · theme 설치 · root 재생성은 workspace).
  const handleDarkModeToggle = useCallback(
    (isSelected: boolean) => {
      host.setActiveThemePreset({ darkMode: isSelected ? "dark" : "light" });
    },
    [host],
  );

  const handleTintSelect = useCallback(
    (tint: TintPreset) => {
      host.setActiveThemeAccent({ tint });
    },
    [host],
  );
  const customAccent = host.useEffectiveAccentHex();
  // ADR-344 — `adaptive-v1` 테마의 견본 · 추천은 승인된 원색에서 시작한다 (기존 모델은 L 0.55 미리보기 그대로).
  const adaptive = isAdaptiveColorModel(preset);
  const resolved = host.useActiveThemeResolved();
  const tintHex = useCallback(
    (tint: TintPreset) =>
      adaptive ? adaptiveAccentHex(tint) : TINT_HEX_MAP[tint],
    [adaptive],
  );
  const tintLabel = useCallback(
    (tint: TintPreset) =>
      adaptive
        ? `${TINT_LABELS[tint]} ${adaptiveAccentHex(tint)}`
        : TINT_LABELS[tint],
    [adaptive],
  );
  // 사용자 색이 어느 프리셋의 원색과 같으면 (루트 Accent 위의 프리셋 클릭 포함) 그 프리셋이 선택된 것이다
  const customIsPreset =
    adaptive && customAccent
      ? TINT_ORDER.find(
          (tint) =>
            adaptiveAccentHex(tint).toLowerCase() ===
            customAccent.toLowerCase(),
        )
      : undefined;
  const accentHex = customAccent ?? tintHex(currentTint);
  const accent =
    (customAccent && hexToOklch(customAccent)) ||
    (adaptive && hexToOklch(adaptiveAccentHex(currentTint))) ||
    TINT_PRESETS[currentTint];
  const contrastWarnings = (resolved?.warnings ?? []).filter((warning) =>
    warning.startsWith("ADR-344"),
  );
  const recommended = hues && recommendTone(accent, hues);
  const recommendation = recommended && {
    accentHex,
    label: t("themes.recommendedTone", {
      tone: NEUTRAL_LABELS[recommended],
      accent: customAccent ?? TINT_LABELS[currentTint],
    }),
  };
  const handleCustomAccent = useCallback(
    (hex: string) => {
      host.setActiveThemeAccent({ hex });
    },
    [host],
  );

  const handleNeutralSelect = useCallback(
    (preset: NeutralPreset) => {
      host.setActiveThemePreset({ neutral: preset });
    },
    [host],
  );

  const handleRadiusChange = useCallback(
    (value: string) => {
      host.setActiveThemePreset({ radiusScale: value });
    },
    [host],
  );

  // 서체 변경은 테마 명령과 기존 catalog Preview 채널을 통해 반영한다.
  const applyTypography = useCallback(
    (patch: Partial<typeof baseTypography>) => {
      host.setActiveThemeBaseTypography(patch);
    },
    [host],
  );
  const handleFontFamilyChange = useCallback(
    (value: string) => applyTypography({ fontFamily: value }),
    [applyTypography],
  );
  const handleBaseFontSizeChange = useCallback(
    (value: string) => applyTypography({ fontSize: Number(value) }),
    [applyTypography],
  );
  const handleLineHeightChange = useCallback(
    (value: string) => applyTypography({ lineHeight: Number(value) }),
    [applyTypography],
  );

  return (
    <div className="panel themes-panel">
      <PanelHeader
        icon={<SwatchBook size={iconProps.size} />}
        title={t("themes.title")}
        panelId="theme"
        actions={
          <>
            <ActionTooltipTrigger tooltip={t("themes.openComponentsPage")}>
              <Button
                className="iconButton"
                aria-label={t("themes.openComponentsPage")}
                onPress={handleOpenComponentsPage}
              >
                <LayoutGrid
                  size={iconProps.size}
                  strokeWidth={iconProps.strokeWidth}
                />
              </Button>
            </ActionTooltipTrigger>
            <ActionTooltipTrigger tooltip={t("themes.shuffle")}>
              <Button
                className="iconButton"
                aria-label={t("themes.shuffle")}
                onPress={handleShuffle}
              >
                <Shuffle
                  size={iconProps.size}
                  strokeWidth={iconProps.strokeWidth}
                />
              </Button>
            </ActionTooltipTrigger>
            <RAToggleButton
              className="iconButton"
              aria-label={
                isDark ? t("themes.switchToLight") : t("themes.switchToDark")
              }
              isSelected={isDark}
              onChange={handleDarkModeToggle}
            >
              {isDark ? (
                <Sun
                  size={iconProps.size}
                  strokeWidth={iconProps.strokeWidth}
                />
              ) : (
                <Moon
                  size={iconProps.size}
                  strokeWidth={iconProps.strokeWidth}
                />
              )}
            </RAToggleButton>
          </>
        }
      />

      <PanelContents>
        {/* ADR-227 Phase 4 — 문서 테마 컬렉션 목록 (추가 = 활성 복제 · 활성 · 이름 · 삭제) */}
        <ThemeListSection />

        {/* ADR-345 — 한 벌 고르기 + 프로젝트 저장형 관리는 한 「Style」 절 (테마를 만드는 한 축) */}
        <ThemeDesignSystemsSection />

        <PropertySection title="Colors" id="theme-colors">
          {/* 프리셋은 필드 너비에 맞춰 배치하고 사용자 색은 행 끝 액션 칸 (28) — Font Family 옆 색 칸과 같은 자리
              (2026-11-10 사용자 지적: 처음엔 격자 11번째 칸이었다) */}
          <div className="fieldset-row theme-accent-row" data-wide="true">
            <fieldset className="properties-aria">
              <legend className="fieldset-legend">{textLabel("Accent")}</legend>
              <div className="tint-grid">
                {TINT_ORDER.map((tint) => (
                  <TintSwatch
                    key={tint}
                    tint={tint}
                    hex={tintHex(tint)}
                    label={tintLabel(tint)}
                    selected={
                      customIsPreset
                        ? customIsPreset === tint
                        : !customAccent && currentTint === tint
                    }
                    onSelect={handleTintSelect}
                  />
                ))}
              </div>
            </fieldset>
            <div className="fieldset-actions">
              <CustomAccentSwatch
                hex={customIsPreset ? undefined : customAccent}
                fallbackHex={tintHex(currentTint)}
                onCommit={handleCustomAccent}
              />
            </div>
          </div>

          <fieldset className="properties-aria">
            <legend className="fieldset-legend">{textLabel("Tone")}</legend>
            <div className="tint-grid">
              {NEUTRAL_PRESETS.map((preset) => (
                <NeutralSwatch
                  key={preset}
                  preset={preset}
                  hex={toneLadders[preset]?.[NEUTRAL_SWATCH_STEP]}
                  selected={neutral === preset}
                  recommendation={
                    recommended === preset ? recommendation : undefined
                  }
                  onSelect={handleNeutralSelect}
                />
              ))}
            </div>
          </fieldset>
          {contrastWarnings.length > 0 && (
            <fieldset className="properties-aria theme-contrast-warnings">
              <legend className="fieldset-legend">
                {t("themes.contrastWarnings")}
              </legend>
              <ul role="status">
                {contrastWarnings.map((warning) => (
                  <li key={warning}>{warning.replace(/^ADR-344 /, "")}</li>
                ))}
              </ul>
            </fieldset>
          )}
          {toneHex && (
            <ThemePaletteSuggestions
              accent={accentHex}
              tone={toneHex}
              applied={preset.suggestedPalette}
              onChange={host.setActiveThemePalette}
            />
          )}
        </PropertySection>

        <PropertySection title="Appearance" id="theme-appearance">
          <PropertySelect
            label="Radius"
            value={radiusScale}
            onChange={handleRadiusChange}
            options={RADIUS_OPTIONS}
          />
        </PropertySection>

        <PropertySection title="Typography" id="theme-typography">
          <FontFamilyPicker
            label="Font"
            scope="theme"
            value={baseTypography.fontFamily}
            onChange={handleFontFamilyChange}
          />
          <PropertySelect
            label="Size"
            value={String(baseTypography.fontSize)}
            onChange={handleBaseFontSizeChange}
            options={BASE_FONT_SIZE_OPTIONS}
          />
          <PropertySelect
            label="Line Height"
            value={String(baseTypography.lineHeight)}
            onChange={handleLineHeightChange}
            options={LINE_HEIGHT_OPTIONS}
          />
        </PropertySection>

        {/* ADR-227 Phase 4 — 활성 테마 토큰 재정의 (color · typography · radius · border · shadow · focus) */}
        <ThemeTokensSection />
      </PanelContents>
    </div>
  );
}

// ============================================================================
// ThemesPanel — 비활성 gating 은 PanelWorkspace 의 <Activity mode="hidden"> 이 담당 (ADR-922)
// ============================================================================

export function ThemesPanel() {
  return <ThemesContent />;
}
