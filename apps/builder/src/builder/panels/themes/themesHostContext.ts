import { createContext } from "react";
import type {
  AppliedThemePalette,
  ThemePreset,
  ThemesCollection,
  TokensSnapshotEntry,
} from "@composition/shared";
import type { StoredDesignSystemSource } from "../../catalogRuntime/storedDesignSystemOps";
import type { BaseTypography } from "../../fonts/customFonts";
import type { DesignSystemTokens } from "../../../../../../packages/shared/src/catalog/designSystem/types";
import type { DesignSystemTokenPath } from "../../catalogRuntime/storedDesignSystems";

/** ADR-345 Phase 4 — a project-stored design system set as the panel lists it. */
export interface StoredDesignSystemView {
  /** The document entry's id (commands name it). */
  readonly entryId: string;
  /** The set's id — what a theme's `designSystem` names. */
  readonly setId: string;
  readonly name: string;
  readonly tokens: DesignSystemTokens;
}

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
   * Shuffle the active theme's Style · Accent · Tone · Radius to a new combination — the set is prepared
   * first, then everything is written as one history step (one Undo). Resolves `false` when nothing was
   * written (the set could not be prepared, or the theme changed meanwhile). `random` is for tests.
   */
  shuffleActiveTheme(random?: () => number): Promise<boolean>;
  /**
   * Open the Components page (the Library — every built-in component's original on one page, drawn
   * with the active theme and Style) — the same view as the Navigator's Components entry. It is the
   * sample screen to look at while picking a Style or shuffling.
   */
  openComponentsPage(): void;
  /** ADR-345 Phase 4 — the sets this project stores (name · token values). */
  useStoredDesignSystems(): readonly StoredDesignSystemView[];
  /**
   * Add a stored set that starts as a copy of `source` — prepared first (the Builder's checks), then
   * one history step. Resolves `false` when it was refused (the notice says why).
   */
  addStoredDesignSystem(source: StoredDesignSystemSource): Promise<boolean>;
  /** Add a set from a JSON file's text (checked like any set before it is stored). */
  importStoredDesignSystem(text: string): Promise<boolean>;
  renameStoredDesignSystem(entryId: string, name: string): Promise<boolean>;
  /** Change one token value of a stored set — prepared first, then one history step. */
  setStoredDesignSystemToken(
    entryId: string,
    path: DesignSystemTokenPath,
    value: number,
  ): Promise<boolean>;
  /** Delete a stored set; the themes that named it go back to the default set (one step). */
  removeStoredDesignSystem(entryId: string): boolean;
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
