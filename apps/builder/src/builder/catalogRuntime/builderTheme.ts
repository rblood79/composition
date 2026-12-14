import type { CatalogGraph } from "../../../../../packages/shared/src/catalog/document/graph";
import {
  useThemeConfigStore,
  type DarkModePreference,
  type RadiusScale,
} from "../../stores/themeConfigStore";
import type { NeutralPreset } from "../../utils/theme/neutralToSkiaColors";
import type { ResolvedThemeSnapshot } from "../../utils/theme/resolveThemeSnapshot";
import type { TintPreset } from "../../utils/theme/tintToSkiaColors";
import { DesignSystemNotPreparedError } from "../../../../../packages/shared/src/catalog/runtime/designSystemInstall";
import type { ActiveDesignSystem } from "../../../../../packages/shared/src/catalog/designSystem/types";
import { catalogThemeState, type CatalogThemeState } from "./theme";
import { syncStoredDesignSystems } from "./designSystem";
import { notifyStoredDesignSystemFailed } from "./operationNotice";

/**
 * The installed theme as the Builder panels read it (ADR-248 4e-8): the theme config store's
 * preset · color mode · base typography, one set per install (`themeVersion` +1 — the color
 * picker's theme palette and the token swatches re-resolve). The document stays the source; the
 * store persists nothing.
 */
function publishThemeConfig(snapshot: ResolvedThemeSnapshot): void {
  useThemeConfigStore.getState().applyResolvedTheme({
    tint: snapshot.preset.tint as TintPreset,
    darkMode: snapshot.darkMode as DarkModePreference,
    neutral: snapshot.preset.neutral as NeutralPreset,
    radiusScale: snapshot.preset.radiusScale as RadiusScale,
    baseTypography: snapshot.base,
  });
}

/**
 * `catalogThemeState` for the Builder workspace: its install also updates the panels' theme. A
 * theme naming a design system set the Builder has not prepared (checks · library · CSS — ADR-345
 * 2c) is refused: the install throws, so the step that names it rolls back.
 */
export function catalogBuilderThemeState(
  graph: CatalogGraph,
  named?: ActiveDesignSystem,
): CatalogThemeState {
  // (ADR-345 Phase 4 — the project's stored sets are registered before the theme is read, so a
  //  theme naming one sees it; their checks · bundle · library run on, a set that fails is told.)
  void syncStoredDesignSystems(graph).then((failures) => {
    for (const failure of failures)
      notifyStoredDesignSystemFailed(failure.setId, failure.reason);
  });
  const state = catalogThemeState(graph, named);
  return {
    ...state,
    install: () => {
      const pending = state.designSystemPending;
      if (pending)
        throw new DesignSystemNotPreparedError(
          `${pending.id}@${pending.revision}`,
        );
      state.install();
      publishThemeConfig(state.snapshot());
    },
  };
}

/** Calls `listener` when the OS appearance changes (a `system` theme follows it). */
export { onSystemColorSchemeChange as subscribeSystemColorScheme } from "../../../../../packages/shared/src/catalog/runtime/theme";
