/**
 * FontRegistryV2 ↔ SkiaFontManager 브릿지 모듈
 *
 * Phase A+B에서 구축한 FontRegistryV2 데이터를
 * Skia Canvas 렌더링에 반영하는 Phase C 핵심 로직.
 *
 * 동일 패밀리의 여러 weight/style 변형을 개별 로드한다.
 */

import {
  isAssetRef,
  loadFontRegistry,
  resolveAssetUrlAsync,
  type FontFaceAsset,
} from "@composition/shared";
import { skiaFontManager } from "../workspace/canvas/skia/fontManager";
import { builtinSkiaFonts } from "../../canvasWarmup/canvasAssetUrls";
import { DEFAULT_FONT_FAMILY } from "./customFonts";
import {
  CODE_FONT_FACE,
  CODE_FONT_FAMILY,
  usesCodeFont,
} from "@composition/rendering";

/** 빌트인 폰트 — unloadFont 대상에서 제외 */
const PROTECTED_FAMILIES = new Set([
  DEFAULT_FONT_FAMILY,
  "Pretendard",
  "Inter",
  CODE_FONT_FAMILY,
]);

/**
 * Canvas 2D 측정 경로(USE_CANVAS2D_MEASURE)를 위해 올린 서체를 document.fonts에도 등록한다.
 * CanvasKit은 CSS @font-face를 사용하지 않으므로 두 경로가 별도로 로드해야 한다.
 * 기본 제공 서체는 문서의 시트가 이미 선언한다 — `loadDeclaredFont`.
 *
 * weight/style descriptor를 전달하여 브라우저가 올바른 face를 매핑하도록 한다.
 * 미전달 시 font-weight: 700 요청에도 400 face가 매핑되어 fake-bold 처리됨.
 */
async function registerFontInBrowser(
  family: string,
  url: string,
  weight?: string,
  style?: string,
): Promise<void> {
  if (typeof document === "undefined" || !document.fonts) return;
  // weight/style 포함한 특정 face가 이미 로드되어 있으면 스킵
  // FontFace descriptor는 범위를 받지만 FontFaceSet.check의 CSS shorthand는 단일 굵기만 받는다.
  const checkWeight = weight?.includes(" ") ? "400" : (weight ?? "400");
  const checkStr = `${style === "italic" ? "italic " : ""}${checkWeight} 12px "${family}"`;
  if (document.fonts.check(checkStr)) return;
  try {
    const descriptors: FontFaceDescriptors = {};
    if (weight) descriptors.weight = weight;
    if (style) descriptors.style = style;
    const face = new FontFace(family, `url(${url})`, descriptors);
    await face.load();
    document.fonts.add(face);
  } catch (e) {
    console.warn(`[registerFontInBrowser] ${family} CSS 등록 실패:`, e);
  }
}

/**
 * 문서의 시트 (`catalogFontCss`) 가 선언한 기본 제공 서체의 파일을 받는다 — Canvas 2D 측정이 그 서체로
 * 잰다. 새 face 를 등록하지 않는다: 한 family 의 선언은 하나다 (ADR-356 결정 6).
 */
async function loadDeclaredFont(family: string): Promise<void> {
  if (typeof document === "undefined" || !document.fonts) return;
  try {
    await document.fonts.load(`400 12px "${family}"`);
  } catch (e) {
    console.warn(`[loadDeclaredFont] ${family} 로드 실패:`, e);
  }
}

/**
 * 빌트인 Variable 폰트를 Skia에 로드한다.
 *
 * Variable font = 모든 weight(100~900) + OpenType features 단일 파일.
 * - Pretendard Variable: cv02/cv03/cv04/cv11 (single-story a) 지원
 * - Inter Variable: cv01~cv11, ss01~ss08 지원
 *
 * CanvasKit에는 압축 해제한 TTF를 공급한다. WOFF2는 native 폰트 스캔과
 * variation 생성 때 반복 디코딩 비용이 크다. 브라우저는 기존 WOFF2를 유지한다.
 */
export async function loadBuiltinFontsToSkia(): Promise<void> {
  for (const { family, url } of builtinSkiaFonts()) {
    if (skiaFontManager.hasFont(family)) continue;
    try {
      await skiaFontManager.loadFont(family, url);
      await loadDeclaredFont(family);
    } catch (e) {
      console.warn(`[loadBuiltinFontsToSkia] ${family} Variable 로드 실패:`, e);
    }
  }
}

let pendingCodeFont: Promise<void> | undefined;

/**
 * 문서가 코드 서체를 그리면 (`usesCodeFont`) 그 face 하나를 Canvas 에 싣는다 — 부팅 서체가 아니다. 굵기 ·
 * 기울임과 무관하게 파일 하나다. The Canvas reads the uncompressed file: every font change parses each
 * buffer again, and a woff2 is decoded each time. (Vite's `BASE_URL` ends in `/`.)
 * @returns 새로 실었는가
 */
export async function loadCodeFontToSkia(
  families: Iterable<string>,
): Promise<boolean> {
  const { family, keyWeight, style, canvasFile } = CODE_FONT_FACE;
  if (![...families].some(usesCodeFont)) return false;
  if (skiaFontManager.hasFont(family, keyWeight, style)) return false;
  if (pendingCodeFont) {
    await pendingCodeFont;
    return false;
  }
  pendingCodeFont = (async () => {
    await skiaFontManager.loadFont(
      family,
      `${import.meta.env.BASE_URL}${canvasFile}`,
      keyWeight,
      style,
    );
    await loadDeclaredFont(family);
  })();
  try {
    await pendingCodeFont;
  } finally {
    pendingCodeFont = undefined;
  }
  skiaFontManager.warmFontMgr();
  return true;
}

/**
 * data URL → ArrayBuffer 변환.
 * 브라우저 fetch API가 data: URI를 지원한다.
 */
async function dataUrlToArrayBuffer(dataUrl: string): Promise<ArrayBuffer> {
  const response = await fetch(dataUrl);
  return response.arrayBuffer();
}

/**
 * 단일 FontFaceAsset을 SkiaFontManager에 로드.
 * weight/style 정보를 포함하여 같은 family의 여러 변형을 개별 등록한다.
 * @returns 로드 성공 여부
 */
async function loadSingleFontToSkia(face: FontFaceAsset): Promise<boolean> {
  const family = face.family.trim();
  if (!family) return false;

  const weight = face.weight;
  const style = face.style;

  // 같은 family+weight+style 변형이 이미 있으면 스킵
  if (skiaFontManager.hasFont(family, weight, style)) return true;

  try {
    if (isAssetRef(face.source.url)) {
      // ADR-235 — 자산 저장소 바이트 (IndexedDB) → Skia · document.fonts
      const url = await resolveAssetUrlAsync(face.source.url);
      if (!url) return false;
      const buffer = await dataUrlToArrayBuffer(url);
      skiaFontManager.loadFontFromBuffer(family, buffer, weight, style);
      await registerFontInBrowser(family, url, weight, style);
    } else if (face.source.type === "data-url-temp") {
      const buffer = await dataUrlToArrayBuffer(face.source.url);
      skiaFontManager.loadFontFromBuffer(family, buffer, weight, style);
      // Canvas 2D 측정 경로를 위해 document.fonts에도 등록 (weight/style descriptor 포함)
      await registerFontInBrowser(family, face.source.url, weight, style);
    } else {
      // project-asset, remote-url
      await skiaFontManager.loadFont(family, face.source.url, weight, style);
      await registerFontInBrowser(family, face.source.url, weight, style);
    }
    return true;
  } catch (e) {
    console.warn(`[loadCustomFontsToSkia] 폰트 로드 실패 (${family}):`, e);
    return false;
  }
}

/**
 * FontRegistryV2의 모든 커스텀 폰트를 SkiaFontManager에 로드.
 * 이미 로드된 변형은 hasFont(family, weight, style) 체크로 스킵.
 * @returns 로드된 폰트 수
 */
export async function loadAllCustomFontsToSkia(): Promise<number> {
  const registry = loadFontRegistry();

  let loaded = 0;
  for (const face of registry.faces) {
    const ok = await loadSingleFontToSkia(face);
    if (ok) loaded++;
  }

  // 부트 폰트 배치(빌트인 → 커스텀)의 종료 지점 — FromData 전체 재파싱을
  // 첫 rAF 프레임의 lazy getFontMgr() 경로에서 분리해 여기서 선지불한다.
  // (커스텀 폰트 0개여도 빌트인 로드가 dirty 를 세팅한 상태라 warm 필요)
  skiaFontManager.warmFontMgr();
  return loaded;
}

/**
 * 레지스트리와 SkiaFontManager를 동기화한다.
 * - 레지스트리에 없는 폰트 → Skia에서 제거 (빌트인 제외)
 * - 레지스트리에 있지만 Skia에 없는 폰트 → 로드
 * @returns 새로 로드된 폰트 수
 */
export async function syncCustomFontsWithSkia(): Promise<number> {
  const registry = loadFontRegistry();
  const registryFamilies = new Set(registry.faces.map((f) => f.family.trim()));

  // Skia에 있지만 레지스트리에 없는 폰트 제거
  for (const family of skiaFontManager.getFamilies()) {
    if (PROTECTED_FAMILIES.has(family)) continue;
    if (!registryFamilies.has(family)) {
      skiaFontManager.unloadFont(family);
    }
  }

  // 레지스트리에 있지만 Skia에 없는 변형 로드
  let loaded = 0;
  for (const face of registry.faces) {
    const ok = await loadSingleFontToSkia(face);
    if (ok) loaded++;
  }

  // 동기화 배치 종료 지점 — notifyLayoutChange 이후 프레임이 dirty 재구축을
  // 프레임 안에서 지불하지 않도록 여기서 선재구축한다.
  skiaFontManager.warmFontMgr();
  return loaded;
}
