/**
 * Font Registry v2 관리 모듈
 *
 * localStorage 기반 FontRegistryV2 CRUD + 레거시 마이그레이션.
 *
 * @since 2026-03-04 ADR-014 Phase A
 */

import type { CustomFontAsset } from "./font.utils";
import { CUSTOM_FONT_STORAGE_KEY } from "./font.utils";
import type {
  FontRegistryV2,
  FontFaceAsset,
  FontFormat,
} from "../types/font.types";
import { FONT_LIMITS } from "../types/font.types";
import type { CatalogDocument } from "../catalog/document/types";
import { BASE_TYPOGRAPHY_TOKEN_KEYS } from "../theme/themesCollection";

// ============================================
// Storage Key
// ============================================

export const FONT_REGISTRY_STORAGE_KEY = "composition.font-registry";

// ============================================
// Registry CRUD
// ============================================

function createEmptyRegistry(): FontRegistryV2 {
  return { version: 2, faces: [] };
}

export function loadFontRegistry(): FontRegistryV2 {
  if (typeof window === "undefined") return createEmptyRegistry();

  try {
    const raw = localStorage.getItem(FONT_REGISTRY_STORAGE_KEY);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (isValidRegistry(parsed)) return sanitizeFontRegistry(parsed);
    }
  } catch {
    // parse 실패 시 마이그레이션 시도
  }

  // v2 키 없음 → 레거시 마이그레이션 시도
  const migrated = migrateFromLegacy();
  if (migrated) {
    saveFontRegistry(migrated);
    return migrated;
  }

  return createEmptyRegistry();
}

export function saveFontRegistry(registry: FontRegistryV2): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(FONT_REGISTRY_STORAGE_KEY, JSON.stringify(registry));
}

export function addFontFace(
  registry: FontRegistryV2,
  face: FontFaceAsset,
): FontRegistryV2 {
  if (registry.faces.length >= FONT_LIMITS.MAX_FACES) {
    throw new Error(`폰트 수 제한 초과 (최대 ${FONT_LIMITS.MAX_FACES}개)`);
  }

  // 중복 검사: 같은 family + weight + style
  const duplicate = registry.faces.find(
    (f) =>
      f.family === face.family &&
      (f.weight ?? "400") === (face.weight ?? "400") &&
      (f.style ?? "normal") === (face.style ?? "normal"),
  );
  if (duplicate) {
    // 기존 항목 교체
    return {
      ...registry,
      faces: registry.faces.map((f) =>
        f.id === duplicate.id ? { ...face, id: duplicate.id } : f,
      ),
    };
  }

  return { ...registry, faces: [...registry.faces, face] };
}

export function removeFontFace(
  registry: FontRegistryV2,
  faceId: string,
): FontRegistryV2 {
  return {
    ...registry,
    faces: registry.faces.filter((f) => f.id !== faceId),
  };
}

// ============================================
// Validation
// ============================================

function isValidRegistry(value: unknown): value is FontRegistryV2 {
  if (typeof value !== "object" || value === null) return false;
  const obj = value as Record<string, unknown>;
  return obj.version === 2 && Array.isArray(obj.faces);
}

function isFontFace(value: unknown): value is FontFaceAsset {
  const face = value as Partial<FontFaceAsset> | null;
  return (
    typeof face?.family === "string" && typeof face.source?.url === "string"
  );
}

/** A registry from outside (a project file, storage): the faces shaped like one, within the limit. */
export function sanitizeFontRegistry(value: unknown): FontRegistryV2 {
  return isValidRegistry(value)
    ? {
        version: 2,
        faces: value.faces.filter(isFontFace).slice(0, FONT_LIMITS.MAX_FACES),
      }
    : createEmptyRegistry();
}

/**
 * The registry's faces by whether a published site can carry them (ADR-356 결정 4 · R20). The address
 * decides, not `source.type`: a face typed as an asset can name an outside address, and that one would
 * be asked for when the page opens.
 *
 * - `bundled` — its bytes go with the site: an `asset:` reference that has them (`hasAsset`), or a `data:`
 *   address, which holds them itself (a font uploaded while the asset store was not there)
 * - `missing` — an `asset:` reference without bytes
 * - `outside` — any other address (`http(s):` · `//` · `blob:` · a path)
 */
export function sortFontFacesForBundle(
  registry: FontRegistryV2,
  hasAsset: (ref: string) => boolean,
): {
  bundled: FontFaceAsset[];
  missing: FontFaceAsset[];
  outside: FontFaceAsset[];
} {
  const sorted = {
    bundled: [] as FontFaceAsset[],
    missing: [] as FontFaceAsset[],
    outside: [] as FontFaceAsset[],
  };
  for (const face of sanitizeFontRegistry(registry).faces) {
    const url = face.source.url.trim();
    if (/^data:/i.test(url)) sorted.bundled.push(face);
    else if (!url.startsWith("asset:")) sorted.outside.push(face);
    else if (hasAsset(url)) sorted.bundled.push(face);
    else sorted.missing.push(face);
  }
  return sorted;
}

/** Families the font list once offered that only Adobe's server has (ADR-356 사용자 결정 2). */
const REMOVED_FAMILIES = new Set([
  "adobe-clean-spectrum-vf",
  "adobe-clean-spectrum-srf-vf",
]);

// The family tokens read by resolveThemeSnapshot. Other string tokens matter only when
// a fontFamily write refers to them.
const FAMILY_TOKENS = new Set([
  BASE_TYPOGRAPHY_TOKEN_KEYS.fontFamily,
  "typography.sans",
  "typography.mono",
]);

/**
 * The fonts a site is published with, and what to tell its author. The registry is the browser's, shared
 * by every project. Read family declarations (including breakpoints, state rules, overrides and the
 * theme) for both inclusion and warnings. Ordinary text and data can also spell an installed family.
 *
 * - `registry` — the faces to send (one whose bytes are missing stays in: publishing reports it)
 * - `outside` — families left out: their file is at an outside address
 * - `removed` — how many places name a family the product no longer has (drawn with the default font)
 */
export function publishedFontRegistry(
  registry: FontRegistryV2,
  content: unknown,
): { registry: FontRegistryV2; outside: string[]; removed: number } {
  const faces = sanitizeFontRegistry(registry).faces;
  const nameOf = (family: string) =>
    family
      .trim()
      .replace(/^["']|["']$/g, "")
      .toLowerCase();
  const entries = (content as { document?: CatalogDocument } | null)?.document
    ?.entries;
  const used = new Set<string>();
  let removed = 0;
  const family = (value: unknown): void => {
    if (typeof value === "string") {
      const names = value.split(",").map(nameOf);
      for (const name of names) used.add(name);
      if (names.some((name) => REMOVED_FAMILIES.has(name))) removed += 1;
    } else if (Array.isArray(value)) value.forEach(family);
    else if (value && typeof value === "object") {
      const write = value as Record<string, unknown>;
      if (write.kind === "token" && typeof write.tokenId === "string") {
        const token = entries?.[write.tokenId];
        if (token?.kind === "token") family(token.value);
      } else family(write.value);
    }
  };
  const visit = (value: unknown): void => {
    if (!value || typeof value !== "object") return;
    const record = value as Record<string, unknown>;
    if (record.kind === "token") {
      if (typeof record.name === "string" && FAMILY_TOKENS.has(record.name))
        family(record.value);
      return;
    }
    for (const [key, item] of Object.entries(record)) {
      if (
        key === "fontFamily" ||
        key === "font-family" ||
        FAMILY_TOKENS.has(key) ||
        (key === "typography" && Array.isArray(item))
      )
        family(item);
      else if (key !== "mockData" && key !== "defaultValue") visit(item);
    }
  };
  visit(content);
  const kept = faces.filter((face) => used.has(nameOf(face.family)));
  const sorted = sortFontFacesForBundle(
    { version: 2, faces: kept },
    () => true,
  );
  return {
    registry: { version: 2, faces: sorted.bundled },
    outside: [...new Set(sorted.outside.map((face) => face.family.trim()))],
    removed,
  };
}

/** What a face covers in CSS matching: its family, style and weight range (an omitted one is 400). */
function cssSlot(face: FontFaceAsset) {
  const weight = FONT_WEIGHT.test(face.weight ?? "") ? face.weight! : "400";
  const [low, high = low] = weight
    .replace("normal", "400")
    .replace("bold", "700")
    .split(" ")
    .map(Number);
  const style = FONT_STYLE.test(face.style ?? "")
    ? face.style!.split(" ")[0]
    : "normal";
  return { key: `${style} ${face.family.trim().toLowerCase()}`, low, high };
}

/**
 * A project file's faces added to this browser's (the registry is shared by every project). A face
 * already installed (the same id) stays. A new one under an installed family · weight · style would
 * take that font over in every project, so it is left out. `skipped`: the faces left out for that
 * or for the limit.
 */
export function mergeFontRegistry(
  current: FontRegistryV2,
  imported: unknown,
): { registry: FontRegistryV2; skipped: number } {
  const ids = new Set(current.faces.map((face) => face.id));
  const installed = current.faces.map(cssSlot);
  const takesOver = (face: FontFaceAsset) => {
    const next = cssSlot(face);
    return installed.some(
      (slot) =>
        slot.key === next.key && slot.low <= next.high && next.low <= slot.high,
    );
  };
  // (Not through `sanitizeFontRegistry`: it cuts at the limit before the overlap is known.)
  const fresh = isValidRegistry(imported)
    ? imported.faces.filter(isFontFace).filter((face) => !ids.has(face.id))
    : [];
  const added = fresh
    .filter((face) => !takesOver(face))
    .slice(0, Math.max(0, FONT_LIMITS.MAX_FACES - current.faces.length));
  return {
    registry: { version: 2, faces: [...current.faces, ...added] },
    skipped: fresh.length - added.length,
  };
}

export function validateFontFile(file: File): string | null {
  const ext = "." + file.name.split(".").pop()?.toLowerCase();
  if (
    !FONT_LIMITS.ALLOWED_EXTENSIONS.includes(
      ext as (typeof FONT_LIMITS.ALLOWED_EXTENSIONS)[number],
    )
  ) {
    return `허용되지 않은 확장자: ${ext} (허용: ${FONT_LIMITS.ALLOWED_EXTENSIONS.join(", ")})`;
  }

  if (file.size > FONT_LIMITS.MAX_FILE_SIZE) {
    const maxMB = FONT_LIMITS.MAX_FILE_SIZE / (1024 * 1024);
    return `파일 크기 초과: ${(file.size / (1024 * 1024)).toFixed(1)}MB (최대 ${maxMB}MB)`;
  }

  return null;
}

// ============================================
// Legacy Migration
// ============================================

/**
 * 레거시 format → v2 FontFormat 변환
 * .eot/.svg는 v2에서 지원하지 않으므로 undefined 반환
 */
function convertLegacyFormat(
  format: CustomFontAsset["format"],
): FontFormat | undefined {
  if (!format) return undefined;
  if (format === "embedded-opentype" || format === "svg") return undefined;
  return format;
}

export function migrateLegacyFace(legacy: CustomFontAsset): FontFaceAsset {
  const now = new Date().toISOString();
  const isDataUrl = legacy.source.startsWith("data:");

  return {
    id: legacy.id,
    family: legacy.family,
    format: convertLegacyFormat(legacy.format),
    display: "swap",
    source: {
      type: isDataUrl ? "data-url-temp" : "remote-url",
      url: legacy.source,
    },
    createdAt: now,
    updatedAt: now,
  };
}

function migrateFromLegacy(): FontRegistryV2 | null {
  try {
    const raw = localStorage.getItem(CUSTOM_FONT_STORAGE_KEY);
    if (!raw) return null;

    const legacyFonts: unknown = JSON.parse(raw);
    if (!Array.isArray(legacyFonts)) return null;

    const faces = (legacyFonts as CustomFontAsset[]).map(migrateLegacyFace);
    return { version: 2, faces };
  } catch {
    return null;
  }
}

// ============================================
// CSS Generation (v2 compatible)
// ============================================

/** Inside a CSS string. A raw newline would end the string and let the rest be read as CSS. */
function escapeCssString(value: string): string {
  return value
    .replace(/[\\"]/g, "\\$&")
    .replace(/[\n\r\f]/g, (c) => `\\${c.charCodeAt(0).toString(16)} `);
}

// The values written outside a string: anything else is left out.
const FONT_FORMATS = new Set(["woff2", "woff", "truetype", "opentype"]);
const FONT_DISPLAYS = new Set(["swap", "fallback", "block", "optional"]);
const FONT_WEIGHT = /^(?:normal|bold|\d{1,4}(?: \d{1,4})?)$/;
const FONT_STYLE = /^(?:italic|oblique(?: -?\d{1,3}deg){0,2})$/;

/**
 * @param resolveUrl ADR-235 — face URL 해석 (실행 문맥의 `resolveAssetUrl`). `null` 이면 그 face 를
 *   건너뛴다 (준비 전 `asset:` — 요청 0). 기본값은 `asset:` 만 건너뛴다. 해석 함수를 인자로 받는
 *   이유: 이 모듈이 `assetRef` 를 import 하면 폰트 모듈이 별도 chunk 로 갈라져 initial 이 커진다 (HC2).
 */
export function buildRegistryFontFaceCss(
  registry: FontRegistryV2,
  resolveUrl: (url: string) => string | null = (url) =>
    url.startsWith("asset:") ? null : url,
): string {
  return sanitizeFontRegistry(registry)
    .faces.filter((face) => face.family.trim() && face.source.url.trim())
    .flatMap((face) => {
      // ADR-235 — `asset:` 은 실행 문맥 해석기로. 준비 전이면 이 face 는 건너뛴다 (요청 0);
      // 호출자가 준비 후 다시 주입한다.
      const src = resolveUrl(face.source.url.trim());
      if (!src) return [];
      const family = escapeCssString(face.family.trim());
      const format = FONT_FORMATS.has(face.format!)
        ? ` format('${face.format}')`
        : "";
      const weight = FONT_WEIGHT.test(face.weight ?? "")
        ? `\n  font-weight: ${face.weight};`
        : "";
      const style = FONT_STYLE.test(face.style ?? "")
        ? `\n  font-style: ${face.style};`
        : "";
      const display = FONT_DISPLAYS.has(face.display!) ? face.display : "swap";

      return [
        `@font-face {\n  font-family: "${family}";\n  src: url("${escapeCssString(src)}")${format};${weight}${style}\n  font-display: ${display};\n}`,
      ];
    })
    .join("\n\n");
}

/**
 * FontRegistryV2 → CustomFontAsset[] 역변환
 * 레거시 API와의 호환을 위해 제공
 */
export function registryToLegacyFonts(
  registry: FontRegistryV2,
): CustomFontAsset[] {
  return registry.faces.map((face) => ({
    id: face.id,
    family: face.family,
    source: face.source.url,
    format: face.format,
  }));
}
