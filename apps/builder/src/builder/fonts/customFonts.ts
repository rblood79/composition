import { localizeSemanticLabel, translateKey } from "../../i18n";
import type { FontFormat } from "@composition/shared";
import {
  addFontFace,
  buildRegistryFontFaceCss,
  FONT_REGISTRY_STORAGE_KEY,
  type FontFaceAsset,
  type FontRegistryV2,
  loadFontRegistry,
  removeFontFace,
  saveFontRegistry,
} from "@composition/shared";
import {
  inferFontFormatFromName,
  resolveAssetUrl,
  stripExtension,
} from "@composition/shared/utils";
import { assetStorageEnabled } from "../config/assetStorage";

const STYLE_ID = "composition-custom-fonts";

// ============================================
// Registry-based API (v2)
// ============================================

/**
 * 레지스트리 저장 + DOM CSS 주입 + 이벤트 발생
 */
export function saveRegistryAndNotify(registry: FontRegistryV2): void {
  if (typeof window === "undefined") return;

  saveFontRegistry(registry);
  injectRegistryFontStyle();
  window.dispatchEvent(new CustomEvent(CUSTOM_FONTS_UPDATED_EVENT));
}

/**
 * File → FontFaceAsset 변환 (v2 타입)
 *
 * family 이름 결정 우선순위:
 * 1. 호출자가 명시적으로 지정한 family
 * 2. 폰트 바이너리 내부 이름 (CanvasKit name 테이블 추출)
 * 3. 파일명에서 확장자 제거
 */
export async function createFontFaceFromFile(
  file: File,
  family?: string,
  /** 읽기 실패 문구 — 순수 모듈이라 호출부가 해소해 넘긴다 (ADR-200 후속). */
  unreadableMessage = "Could not read the font file.",
): Promise<FontFaceAsset> {
  // ADR-235 writer — 폰트 바이트는 자산 저장소, 레지스트리 (localStorage) 엔 참조만. 참조는 수십
  //   바이트라 localStorage 한도 (~5MB) 에 걸리지 않는다. 저장 실패 시 종전 dataURL.
  let buffer: ArrayBuffer;
  let sourceRef: { type: "project-asset" | "data-url-temp"; url: string };
  const stored = assetStorageEnabled()
    ? await import("../../lib/assets/assetWriter")
        .then(({ storeUploadedFile }) => storeUploadedFile(file))
        .catch((error: unknown) => {
          console.warn("[assets] 폰트 자산 저장 실패 — dataURL 로 저장", error);
          return null;
        })
    : null;
  if (stored) {
    buffer = await stored.blob.arrayBuffer();
    sourceRef = { type: "project-asset", url: stored.ref };
  } else {
    const dataUrl = await readFileAsDataUrl(file, unreadableMessage);
    buffer = await (await fetch(dataUrl)).arrayBuffer();
    sourceRef = { type: "data-url-temp", url: dataUrl };
  }
  const legacyFormat = inferFontFormatFromName(file.name);
  const format: FontFormat | undefined =
    legacyFormat === "embedded-opentype" || legacyFormat === "svg"
      ? undefined
      : legacyFormat;
  const now = new Date().toISOString();

  // 폰트 바이너리에서 family/weight/style 추출
  const meta = await extractFontMetadata(buffer);
  const resolvedFamily = family || meta.family || stripExtension(file.name);

  // 바이너리 메타 우선, fallback으로 파일명 추론
  const fileNameHints = inferWeightStyleFromFileName(file.name);
  const weight = meta.weight ?? fileNameHints.weight;
  const style = meta.style ?? fileNameHints.style;

  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    family: resolvedFamily.trim(),
    weight,
    style,
    format,
    display: "swap",
    source: {
      ...sourceRef,
      originalFileName: file.name,
      mimeType: file.type || undefined,
      byteSize: file.size,
    },
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * v2 레지스트리 기반 @font-face CSS를 DOM에 주입
 */
export function injectRegistryFontStyle(targetDoc: Document = document): void {
  const registry = loadFontRegistry();
  const css = buildRegistryFontFaceCss(registry, resolveAssetUrl);

  const existing = targetDoc.getElementById(STYLE_ID);
  if (!css) {
    existing?.remove();
    return;
  }

  const styleEl = existing ?? targetDoc.createElement("style");
  styleEl.id = STYLE_ID;
  styleEl.textContent = css;

  if (!existing) {
    targetDoc.head.appendChild(styleEl);
  }
}

// ============================================
// Internal helpers
// ============================================

interface FontMetadata {
  family: string | null;
  weight?: string;
  style?: "normal" | "italic";
}

/**
 * 폰트 바이너리에서 family/weight/style 메타데이터를 추출한다.
 *
 * - family: CanvasKit FontMgr name 테이블에서 추출
 * - weight: OS/2 테이블 usWeightClass (100~900)
 * - style: OS/2 테이블 fsSelection bit 0 (italic)
 *
 * CanvasKit 미초기화 시 family=null → 파일명 fallback.
 * OS/2 테이블 파싱 실패 시 weight/style=undefined → 파일명 추론 fallback.
 */
async function extractFontMetadata(buffer: ArrayBuffer): Promise<FontMetadata> {
  const result: FontMetadata = { family: null };

  try {
    // 1) OS/2 테이블에서 weight/style 추출 (CanvasKit 불필요)
    const os2 = parseOS2Table(buffer);
    if (os2) {
      // usWeightClass → 가장 가까운 100 단위로 정규화
      const rounded = Math.round(os2.usWeightClass / 100) * 100;
      const clamped = Math.max(100, Math.min(900, rounded));
      result.weight = String(clamped);

      // fsSelection bit 0 = italic
      if (os2.fsSelection & 0x0001) {
        result.style = "italic";
      }
    }

    // 2) CanvasKit으로 family 이름 추출
    const { isCanvasKitInitialized, getCanvasKit } =
      await import("../workspace/canvas/skia/initCanvasKit");
    if (isCanvasKitInitialized()) {
      const ck = getCanvasKit();
      const tempMgr = ck.FontMgr.FromData(buffer);
      if (tempMgr && tempMgr.countFamilies() > 0) {
        result.family = tempMgr.getFamilyName(0) || null;
      }
      tempMgr?.delete();
    }
  } catch {
    // 파싱 실패 시 빈 결과 반환 → 파일명 fallback
  }

  return result;
}

/**
 * OpenType/TrueType 바이너리에서 OS/2 테이블을 파싱한다.
 * usWeightClass + fsSelection만 추출.
 *
 * @see https://learn.microsoft.com/en-us/typography/opentype/spec/os2
 */
function parseOS2Table(
  buffer: ArrayBuffer,
): { usWeightClass: number; fsSelection: number } | null {
  try {
    const view = new DataView(buffer);

    // sfVersion (0x00010000=TrueType, 0x4F54544F='OTTO'=CFF)
    // numTables at offset 4
    const numTables = view.getUint16(4);

    // Table directory starts at offset 12
    for (let i = 0; i < numTables; i++) {
      const offset = 12 + i * 16;
      // type: 4 bytes ASCII
      const type =
        String.fromCharCode(view.getUint8(offset)) +
        String.fromCharCode(view.getUint8(offset + 1)) +
        String.fromCharCode(view.getUint8(offset + 2)) +
        String.fromCharCode(view.getUint8(offset + 3));

      if (type === "OS/2") {
        const tableOffset = view.getUint32(offset + 8);
        // usWeightClass: OS/2 offset +4 (UInt16)
        const usWeightClass = view.getUint16(tableOffset + 4);
        // fsSelection: OS/2 offset +62 (UInt16)
        const fsSelection = view.getUint16(tableOffset + 62);
        return { usWeightClass, fsSelection };
      }
    }
  } catch {
    // 파싱 실패
  }
  return null;
}

/**
 * 파일명에서 font-weight / font-style 추론.
 * 예: "NanumGothic-Bold.woff2" → weight: "700"
 *     "Roboto-LightItalic.ttf" → weight: "300", style: "italic"
 */
function inferWeightStyleFromFileName(fileName: string): {
  weight?: string;
  style?: "normal" | "italic";
} {
  const base = stripExtension(fileName).toLowerCase();

  const weightMap: Record<string, string> = {
    thin: "100",
    hairline: "100",
    extralight: "200",
    ultralight: "200",
    light: "300",
    regular: "400",
    normal: "400",
    medium: "500",
    semibold: "600",
    demibold: "600",
    bold: "700",
    extrabold: "800",
    ultrabold: "800",
    black: "900",
    heavy: "900",
  };

  let weight: string | undefined;
  let style: "normal" | "italic" | undefined;

  // italic 검출
  if (base.includes("italic")) {
    style = "italic";
  }

  // weight 검출 (가장 긴 매치 우선)
  const sortedKeys = Object.keys(weightMap).sort((a, b) => b.length - a.length);
  for (const keyword of sortedKeys) {
    if (base.includes(keyword)) {
      weight = weightMap[keyword];
      break;
    }
  }

  return { weight, style };
}

function readFileAsDataUrl(
  file: File,
  /** 순수 모듈이라 훅을 못 쓴다 — 호출부가 해소한 문구를 넘긴다. */
  unreadableMessage: string,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error(unreadableMessage));
    reader.readAsDataURL(file);
  });
}

// ============================================
// Re-exports (소비자 변경 최소화)
// ============================================

export {
  addFontFace,
  FONT_REGISTRY_STORAGE_KEY,
  loadFontRegistry,
  removeFontFace,
};
export type { FontFaceAsset, FontRegistryV2 };

import {
  CODE_FONT_FACE,
  SPECTRUM_FONT_FACES,
  SPECTRUM_SANS_FAMILY,
} from "@composition/rendering";
import { DEFAULT_FONT_FAMILY } from "../../../../../packages/shared/src/catalog/runtime/fontDefaults";
import { CUSTOM_FONTS_UPDATED_EVENT } from "../../lib/fontRegistryKeys";
export {
  CANVAS_FONT_FALLBACK_FAMILIES,
  DEFAULT_BASE_TYPOGRAPHY,
  DEFAULT_FONT_FAMILY,
} from "../../../../../packages/shared/src/catalog/runtime/fontDefaults";
export type { BaseTypography } from "../../../../../packages/shared/src/catalog/runtime/fontDefaults";

/** CSS font-family 체인에서 첫 번째 패밀리 이름만 추출 */
export function extractFirstFontFamily(raw: string): string {
  return (
    raw
      .split(",")[0]
      .trim()
      .replace(/^["']|["']$/g, "") || DEFAULT_FONT_FAMILY
  );
}

/** CSS font-weight 문자열 → 숫자 문자열 정규화 ("normal"→"400", "bold"→"700") */
export function normalizeFontWeight(raw: string): string {
  if (raw === "normal") return "400";
  if (raw === "bold") return "700";
  return raw;
}

export const DEFAULT_FONT_OPTIONS = [
  { value: "reset", label: "Reset" },
  { value: DEFAULT_FONT_FAMILY, label: DEFAULT_FONT_FAMILY },
  { value: SPECTRUM_SANS_FAMILY, label: "Adobe Clean Spectrum" },
  { value: "Inter", label: "Inter" },
  {
    value:
      "-apple-system, BlinkMacSystemFont, system-ui, 'Segoe UI', Roboto, sans-serif",
    label: "System Sans",
  },
  {
    // (The code font in both consumers — `withCodeFontFamily`; an OS font by name is the DOM's alone.)
    value: "monospace",
    label: "Monospace",
  },
].filter(
  (option, index, options) =>
    options.findIndex((candidate) => candidate.value === option.value) ===
    index,
);

// ============================================
// Font Weight 정보
// ============================================

const WEIGHT_LABELS: Record<string, string> = {
  "100": "Thin",
  "200": "Extra Light",
  "300": "Light",
  "400": "Regular",
  "500": "Medium",
  "600": "Semi Bold",
  "700": "Bold",
  "800": "Extra Bold",
  "900": "Black",
};

/** 굵기 이름 — 번역은 `fonts.weight<값>`. 표에 없는 굵기는 값 그대로. */
export function fontWeightLabel(
  weight: string,
  t?: Parameters<typeof translateKey>[0],
): string {
  const name = WEIGHT_LABELS[weight];
  if (!name) return weight;
  return t ? translateKey(t, `fonts.weight${weight}`, name) : name;
}

/** 기본 제공 서체의 face 굵기 (`@font-face` 의 `font-weight` — 범위면 가변 서체). */
const BUILTIN_FONT_FACES: readonly { family: string; weight: string }[] = [
  { family: "Pretendard", weight: "100 900" },
  { family: "Inter", weight: "100 900" },
  ...SPECTRUM_FONT_FACES,
  // (The code font's one Regular face — its `@font-face` answers every weight so neither consumer
  //  synthesizes a bold; the weight it has is this one.)
  { family: CODE_FONT_FACE.family, weight: CODE_FONT_FACE.keyWeight },
];

/** face 하나가 그리는 굵기 — 가변 서체의 범위 (`100 900`) 는 이름이 있는 단계 전부. */
function faceWeights(weight = "400"): string[] {
  const [from, to] = weight.trim().split(/\s+/).map(normalizeFontWeight);
  if (to === undefined) return [from!];
  return Object.keys(WEIGHT_LABELS).filter(
    (step) => Number(step) >= Number(from) && Number(step) <= Number(to),
  );
}

/**
 * 특정 폰트 패밀리의 가용 weight 옵션을 반환한다.
 *
 * 그 서체의 face (기본 제공 `BUILTIN_FONT_FACES` · 올린 서체 registry) 가 가진 굵기를 모은다. `family` 는
 * font-family 값 그대로다 — 목록이면 첫 서체를 본다. face 를 모르는 서체는 400 하나.
 */
export function getFontWeightOptions(
  family: string,
  registryFaces: ReadonlyArray<{ family: string; weight?: string }>,
  t?: Parameters<typeof translateKey>[0],
): Array<{ value: string; label: string }> {
  const name = extractFirstFontFamily(family);
  const found = new Set(
    [...BUILTIN_FONT_FACES, ...registryFaces]
      .filter((face) => face.family === name)
      .flatMap((face) => faceWeights(face.weight)),
  );
  const weights = found.size
    ? [...found].sort((a, b) => Number(a) - Number(b))
    : ["400"];

  return [
    {
      value: "reset",
      label: localizeSemanticLabel(t ? { t } : null, "Reset"),
    },
    ...weights.map((w) => ({ value: w, label: fontWeightLabel(w, t) })),
  ];
}
