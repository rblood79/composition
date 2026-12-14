import { createContext } from "react";
import type {
  AppliedThemePalette,
  ThemePreset,
  ThemesCollection,
  TokensSnapshotEntry,
} from "@composition/shared";
import type { BaseTypography } from "../../fonts/customFonts";

/** `useActiveThemeResolved` 의 값 — 해석된 역할 색 두 벌과 snapshot 경고. */
export interface ResolvedThemeColors {
  light: Readonly<Record<string, string>>;
  dark: Readonly<Record<string, string>>;
  warnings: readonly string[];
}

/**
 * ADR-248 Phase 4e-4d-4: what the Themes panel reads and writes — the catalog workspace
 * (`createCatalogThemesHost`).
 * Reads are hooks; every write is one history step and returns whether it changed anything.
 */
export interface ThemesHost {
  /** The project's themes (the old collection shape); `null` = none to list yet. */
  useThemes(): ThemesCollection | null;
  /** The active theme's preset the Colors · Appearance sections show. */
  useActivePreset(): ThemePreset;
  useEffectiveAccentHex(): string | undefined;
  /**
   * ADR-344 — `adaptive-v1` 테마만: 그 테마가 해석한 최종 색 (두 모드) 과 경고. 패널의 색 입력 기본값 (정적 seed 가
   * 아니라 이 테마의 자동값) 과 대비 진단이 읽는다. 기존 모델 · 생성 모듈 로드 전은 `null`.
   */
  useActiveThemeResolved(): ResolvedThemeColors | null;
  /** The base typography the Typography section shows. */
  useBaseTypography(): BaseTypography;
  /** A copy of the active theme becomes active; its id. */
  addThemeFromActive(name?: string): string | null;
  removeTheme(id: string): boolean;
  renameTheme(id: string, name: string): boolean;
  setActiveTheme(id: string): boolean;
  setActiveThemePalette(palette: AppliedThemePalette | null): boolean;
  setActiveThemePreset(patch: Partial<ThemePreset>): boolean;
  /**
   * ADR-345 Phase 3 — the active theme's design system set (`spectrum2` = the default). Reads the
   * theme's id; a missing or refused set shows as the default.
   */
  useActiveDesignSystem(): string;
  /**
   * Prepare the set (built-in sets register on first use) and name it in the active theme — one history
   * step. Resolves `false` when nothing changed or the set could not be prepared.
   */
  setActiveThemeDesignSystem(id: string): Promise<boolean>;
  /**
   * The active theme's accent — a tint preset or a custom color (`color.accent` hex, which replaces
   * the tint — ADR-302). Picking a preset drops the custom color; one history step either way.
   */
  setActiveThemeAccent(accent: { tint: string } | { hex: string }): boolean;
  /** A theme's token override; `null` drops it (the seed value shows again). */
  setThemeToken(
    id: string,
    key: string,
    entry: TokensSnapshotEntry | null,
  ): boolean;
  setActiveThemeBaseTypography(patch: Partial<BaseTypography>): boolean;
}

/** Provided by the catalog Themes panel; `useThemesHost` throws without it. */
export const ThemesHostContext = createContext<ThemesHost | null>(null);
