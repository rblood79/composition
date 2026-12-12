/**
 * ThemeTokensSection — 활성 테마의 토큰 재정의 (ADR-227 Phase 4).
 *
 * 현재 델타 (`theme.tokens`) 를 다른 속성과 같은 `.fieldset-row` (키 legend · 값 입력 · 재설정 −) 로 나열하고, 아래 "재정의 추가" 격자
 * (분류 | 키 | 값 + 추가 28) 로 새 키를 넣는다. 값 검증은 `themeTokenEditor.parseThemeTokenInput` (seed 와
 * 같으면 델타 삭제 · 무효는 안내 — `adaptive-v1` 테마의 색은 자동값과 같아도 저장한다, ADR-344). 쓰기는 Themes
 * host `setThemeToken` (history 1 · 런타임 1회).
 */

import type {
  ThemesCollection,
  TokensSnapshotEntry,
} from "@composition/shared";
import { getActiveTheme, isAdaptiveColorModel } from "@composition/shared";
import { Minus } from "lucide-react";
import { memo, useCallback, useMemo, useState } from "react";
import { useI18n } from "../../../i18n";
import { iconProps } from "../../../utils/ui/uiConstants";
import { Section as PropertySection } from "../../components/panel/Section";
import { PropertyColor } from "../../components/property/PropertyColor";
import { PropertyInput } from "../../components/property/PropertyInput";
import { PropertySelect } from "../../components/property/PropertySelect";
import { SwatchIconButton } from "../../components/ui";
import { ACTION_ICONS } from "../../config/actionIcons";
import { CatalogStylesHostProvider } from "../styles/catalog/CatalogStylesPanel";
import { useThemesHost } from "./themesHost";
import {
  THEME_TOKEN_CATEGORIES,
  formatThemeTokenValue,
  joinThemeTokenKey,
  parseThemeTokenInput,
  splitThemeTokenKey,
  themeTokenKeys,
  themeTokenSeedValue,
  themeTokenValueType,
  type ThemeTokenCategory,
} from "./themeTokenEditor";

const CATEGORY_LABEL_KEY: Record<ThemeTokenCategory, string> = {
  color: "themes.catColor",
  typography: "themes.catTypography",
  radius: "themes.catRadius",
  border: "themes.catBorder",
  shadow: "themes.catShadow",
  focus: "themes.catFocus",
};

interface OverrideRowProps {
  themeId: string;
  tokenKey: string;
  entry: TokensSnapshotEntry;
  /** ADR-344 `adaptive-v1` 테마 — 색 입력은 자동값과 같아도 저장한다. */
  adaptive: boolean;
}

const OverrideRow = memo(function OverrideRow({
  themeId,
  tokenKey,
  entry,
  adaptive,
}: OverrideRowProps) {
  const { t } = useI18n();
  const host = useThemesHost();
  const reset = useCallback(
    () => host.setThemeToken(themeId, tokenKey, null),
    [host, themeId, tokenKey],
  );
  const parts = splitThemeTokenKey(tokenKey);
  const edit = useCallback(
    (raw: string) => {
      if (!parts) return;
      const result = parseThemeTokenInput(parts.category, parts.key, raw, {
        adaptive,
      });
      if ("entry" in result)
        host.setThemeToken(themeId, tokenKey, result.entry);
    },
    [adaptive, host, parts, themeId, tokenKey],
  );
  const value = formatThemeTokenValue(entry);
  return (
    <div
      className="fieldset-row theme-token-row"
      data-wide="true"
      data-token-key={tokenKey}
    >
      {parts && themeTokenValueType(parts.category, parts.key) === "color" ? (
        <PropertyColor
          label={tokenKey}
          showValue
          alpha={false}
          tokens={false}
          value={value}
          onChange={edit}
        />
      ) : (
        <PropertyInput label={tokenKey} value={value} onChange={edit} />
      )}
      <div className="fieldset-actions actions-remove">
        <SwatchIconButton
          className="theme-token-reset"
          aria-label={`${t("themes.reset")}: ${tokenKey}`}
          onPress={reset}
        >
          <Minus
            color={iconProps.color}
            size={iconProps.size}
            strokeWidth={iconProps.strokeWidth}
          />
        </SwatchIconButton>
      </div>
    </div>
  );
});

function AddOverrideRow({
  themes,
  adaptive,
}: {
  themes: ThemesCollection;
  adaptive: boolean;
}) {
  const { t } = useI18n();
  const host = useThemesHost();
  // ADR-344 — 새 모델에서 보이는 기본값은 정적 seed 가 아니라 이 테마의 해석된 자동값 (지금 모드의 것)
  const resolved = host.useActiveThemeResolved();
  const darkMode = themes.items[themes.active]?.preset.darkMode;
  const [category, setCategory] = useState<ThemeTokenCategory>("color");
  const keys = useMemo(() => themeTokenKeys(category), [category]);
  const [key, setKey] = useState<string>(keys[0] ?? "");
  const [value, setValue] = useState("");
  const [invalid, setInvalid] = useState(false);
  // 분류가 바뀌면 키 목록도 바뀐다 — 첫 키로

  const categoryOptions = useMemo(
    () =>
      THEME_TOKEN_CATEGORIES.map((c) => ({
        value: c,
        label: t(CATEGORY_LABEL_KEY[c]),
      })),
    [t],
  );
  const keyOptions = useMemo(
    () => keys.map((k) => ({ value: k, label: k })),
    [keys],
  );
  const seed =
    adaptive && category === "color" && resolved
      ? ((darkMode === "dark" ? resolved.dark : resolved.light)[key] ??
        themeTokenSeedValue(category, key))
      : themeTokenSeedValue(category, key);

  const add = useCallback(() => {
    const result = parseThemeTokenInput(category, key, value, { adaptive });
    if ("error" in result) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    host.setThemeToken(
      themes.active,
      joinThemeTokenKey(category, key),
      result.entry,
    );
    setValue("");
  }, [adaptive, category, host, key, themes.active, value]);

  return (
    <div className="theme-token-add">
      <div className="fieldset-row">
        <PropertySelect
          label={t("themes.category")}
          value={category}
          onChange={(v) => {
            const next = v as ThemeTokenCategory;
            if (next === category) return;
            setCategory(next);
            setKey(themeTokenKeys(next)[0] ?? "");
            setInvalid(false);
          }}
          options={categoryOptions}
          translateOptions={false}
        />
        <PropertySelect
          label={t("themes.key")}
          value={key}
          onChange={setKey}
          options={keyOptions}
          translateOptions={false}
          optionValueMode="literal"
        />
      </div>
      <div className="fieldset-row" data-wide="true">
        {themeTokenValueType(category, key) === "color" ? (
          // `#rrggbb` 만 받는다 (`parseThemeTokenInput`) — Site 의 Theme color 와 같은 색 입력
          <PropertyColor
            label={t("themes.value")}
            showValue
            alpha={false}
            tokens={false}
            value={value}
            placeholder={seed === undefined ? undefined : String(seed)}
            onChange={setValue}
            className="theme-token-add-value"
          />
        ) : (
          <PropertyInput
            label={t("themes.value")}
            value={value}
            onChange={setValue}
            placeholder={seed === undefined ? undefined : String(seed)}
            className="theme-token-add-value"
          />
        )}
        <div className="fieldset-actions">
          <SwatchIconButton
            onPress={add}
            aria-label={t("themes.addOverride")}
            className="theme-token-add-button"
          >
            <ACTION_ICONS.add
              color={iconProps.color}
              size={iconProps.size}
              strokeWidth={iconProps.strokeWidth}
            />
          </SwatchIconButton>
        </div>
      </div>
      {invalid && (
        <p className="theme-token-invalid" role="alert">
          {t("themes.invalidValue")}
        </p>
      )}
    </div>
  );
}

export function ThemeTokensSection() {
  const { t } = useI18n();
  const themes = useThemesHost().useThemes();
  const active = themes ? getActiveTheme({ themes }) : null;
  if (!themes || !active) return null;
  const entries = Object.entries(active.tokens ?? {});
  const adaptive = isAdaptiveColorModel(active.preset);
  return (
    <PropertySection title={t("themes.tokens")} id="theme-tokens">
      {/* 피커는 Styles host 를 읽는다 (문서 색 팔레트) */}
      <CatalogStylesHostProvider>
        <div className="theme-token-list">
          {entries.length === 0 ? (
            <p className="theme-token-empty">{t("themes.tokensEmpty")}</p>
          ) : (
            entries.map(([tokenKey, entry]) => (
              <OverrideRow
                key={`${active.id}:${tokenKey}`}
                themeId={active.id}
                tokenKey={tokenKey}
                entry={entry}
                adaptive={adaptive}
              />
            ))
          )}
        </div>
        <AddOverrideRow themes={themes} adaptive={adaptive} />
      </CatalogStylesHostProvider>
    </PropertySection>
  );
}
