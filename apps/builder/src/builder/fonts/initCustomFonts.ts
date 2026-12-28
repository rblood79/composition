import { subscribeAssetUrls } from "@composition/shared/utils";
import {
  FONT_REGISTRY_STORAGE_KEY,
  injectRegistryFontStyle,
  loadFontRegistry,
  saveRegistryAndNotify,
} from "./customFonts";
import {
  CUSTOM_FONTS_UPDATED_EVENT,
  FONT_REGISTRY_BACKUP_REF_KEY,
} from "../../lib/fontRegistryKeys";
import { assetStorageEnabled } from "../config/assetStorage";

if (typeof window !== "undefined" && typeof document !== "undefined") {
  injectRegistryFontStyle();

  // Another tab changed the registry: the same notice as a change here (the listener below
  // re-injects the CSS, the Builder syncs Skia) — CSS alone left the Canvas without the font
  // while Preview had it (2026-10-05 audit L4).
  window.addEventListener("storage", (event) => {
    if (event.key !== FONT_REGISTRY_STORAGE_KEY) return;
    window.dispatchEvent(new CustomEvent(CUSTOM_FONTS_UPDATED_EVENT));
  });

  window.addEventListener(CUSTOM_FONTS_UPDATED_EVENT, () => {
    injectRegistryFontStyle();
  });

  // ADR-235 — 준비 전 `asset:` face 는 CSS 에서 빠진다. 준비되면 다시 주입한다.
  subscribeAssetUrls(() => injectRegistryFontStyle());

  // ADR-235 Phase 2 — 레지스트리의 base64 폰트를 자산 저장소로 (1회 · 멱등, 원본은 자산으로 백업).
  if (
    assetStorageEnabled() &&
    localStorage.getItem(FONT_REGISTRY_STORAGE_KEY)?.includes("data:")
  ) {
    void import("../../lib/assets/assetMigration").then(
      ({ migrateFontRegistry }) =>
        migrateFontRegistry({
          load: loadFontRegistry,
          save: saveRegistryAndNotify,
          readRaw: () => localStorage.getItem(FONT_REGISTRY_STORAGE_KEY),
          writeBackupRef: (ref) =>
            localStorage.setItem(FONT_REGISTRY_BACKUP_REF_KEY, ref),
        }),
    );
  }
}
