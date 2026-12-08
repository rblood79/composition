import { createContext } from "react";
import type {
  AppliedThemePalette,
  ThemePreset,
  ThemesCollection,
  TokensSnapshotEntry,
} from "@composition/shared";
import type { BaseTypography } from "../../fonts/customFonts";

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
