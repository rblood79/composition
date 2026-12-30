/**
 * CanvasKit 폰트 관리
 *
 * CanvasKit은 CSS @font-face를 사용할 수 없으므로
 * .woff2/.ttf 바이너리를 직접 로드하고 Typeface를 등록해야 한다.
 * IndexedDB에 폰트 바이너리를 캐싱하여 재방문 시 네트워크 요청을 줄인다.
 *
 * 동일 패밀리의 여러 weight/style 변형을 지원한다 (non-variable font).
 * 내부 키: "family::weight::style" 복합키로 각 변형을 구분한다.
 *
 * @see docs/RENDERING_ARCHITECTURE.md §5.7 폰트 관리
 */

import type {
  FontCollection,
  FontMgr,
  Typeface,
  TypefaceFontProvider,
} from "canvaskit-wasm";
import { getCanvasKit } from "./initCanvasKit";
import {
  FONT_CACHE_STORE as IDB_STORE,
  fontCacheKey as makeKey,
  isFontCacheHit,
  openFontCacheDb,
  type FontCacheEntry,
} from "./fontCache";
import { awaitWarmup } from "../../../../canvasWarmup/warmupRegistry";

/** 복합키에서 family 부분만 추출 */
function familyFromKey(key: string): string {
  return key.split("::")[0];
}

/**
 * CanvasKit용 폰트 매니저.
 *
 * 사용법:
 * ```ts
 * const fm = new SkiaFontManager();
 * await fm.loadFont('Pretendard', '/fonts/Pretendard-Regular.woff2');
 * fm.loadFontFromBuffer('Nanum Gothic', boldBuffer, '700');
 * const fontMgr = fm.getFontMgr();
 * ```
 */
export class SkiaFontManager {
  private fontMgr: FontMgr | null = null;
  /** 복합키 → Typeface */
  private typefaces: Map<string, Typeface> = new Map();
  /** 복합키 → ArrayBuffer */
  private buffers: Map<string, ArrayBuffer> = new Map();
  /** userFamily → CanvasKit 내부 폰트 이름 매핑 (바이너리 name 테이블 기준) */
  private nameMap: Map<string, string> = new Map();
  private fontsDirty = true;
  /** 글꼴 구성이 바뀔 때마다 오른다 — 어떤 글자가 있는지를 기억하는 곳이 본다. */
  private fontRevision = 0;
  /** 브라우저 글자로 만든 글꼴 (`systemGlyphFonts.ts`) — provider 를 다시 만들 때 함께 등록한다. */
  private readonly glyphFonts = new Map<string, ArrayBuffer>();
  /** 공유 FontCollection — paragraph 간 (typeface × fontVariations) 인스턴스 캐시 공유 */
  private fontCollection: FontCollection | null = null;
  private fontProvider: TypefaceFontProvider | null = null;
  private get dirty(): boolean {
    return this.fontsDirty;
  }
  private set dirty(dirty: boolean) {
    this.fontsDirty = dirty;
    if (dirty) this.fontRevision += 1;
  }
  get revision(): number {
    return this.fontRevision;
  }

  /** 이 fontMgr 인스턴스 기준으로 collection 이 구축됐는가 — mgr 교체 = collection 재구축 신호 */
  private fontCollectionForMgr: FontMgr | null = null;

  /**
   * 폰트를 로드하고 CanvasKit Typeface로 등록한다.
   *
   * 1. IndexedDB 캐시 확인
   * 2. 캐시 미스 시 네트워크 fetch
   * 3. Typeface 생성 + IndexedDB 저장
   */
  async loadFont(
    family: string,
    url: string,
    weight?: string,
    style?: string,
  ): Promise<void> {
    const key = makeKey(family, weight, style);
    if (this.typefaces.has(key)) return;

    let buffer = await this.getFromCache(key, url);

    if (!buffer) {
      // ADR-244 A: dashboard 가 이 폰트를 받는 중이면 끝난 뒤 HTTP 캐시에서 받는다 (IDB hit 면 보지 않는다).
      await awaitWarmup(url);
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(
          `Font fetch 실패: ${family} (${url}) — ${response.status}`,
        );
      }
      buffer = await response.arrayBuffer();
      await this.saveToCache(key, buffer, url);
    }

    const ck = getCanvasKit();
    const typeface = ck.Typeface.MakeFreeTypeFaceFromData(buffer);
    if (!typeface) {
      throw new Error(`Typeface 생성 실패: ${family}`);
    }

    this.typefaces.set(key, typeface);
    this.buffers.set(key, buffer);
    this.extractAndMapName(family, typeface);
    this.dirty = true;
  }

  /**
   * ArrayBuffer로부터 직접 폰트를 로드한다.
   * data-url-temp 소스에서 base64 디코딩 후 사용.
   */
  loadFontFromBuffer(
    family: string,
    buffer: ArrayBuffer,
    weight?: string,
    style?: string,
    options: { replace?: boolean; persist?: boolean } = {},
  ): void {
    const key = makeKey(family, weight, style);
    if (this.typefaces.has(key) && !options.replace) return;

    const ck = getCanvasKit();
    const typeface = ck.Typeface.MakeFreeTypeFaceFromData(buffer);
    if (!typeface) {
      throw new Error(`Typeface 생성 실패: ${family}`);
    }

    this.typefaces.get(key)?.delete();
    this.typefaces.set(key, typeface);
    this.buffers.set(key, buffer);
    this.extractAndMapName(family, typeface);
    this.dirty = true;

    // IndexedDB 캐싱 (fire-and-forget)
    if (options.persist !== false)
      this.saveToCache(key, buffer).catch(() => {});
  }

  /** family 이름으로 시작하는 모든 복합키를 반환 */
  private keysForFamily(family: string): string[] {
    const prefix = family + "::";
    const keys: string[] = [];
    for (const key of this.typefaces.keys()) {
      if (key.startsWith(prefix)) keys.push(key);
    }
    return keys;
  }

  /**
   * 특정 폰트 패밀리의 모든 변형을 언로드한다.
   * Typeface 메모리 해제 + FontMgr 재구성 트리거.
   */
  unloadFont(family: string): void {
    const keys = this.keysForFamily(family);
    for (const key of keys) {
      this.typefaces.get(key)!.delete();
      this.typefaces.delete(key);
      this.buffers.delete(key);
    }
    if (keys.length > 0) {
      this.nameMap.delete(family);
      this.dirty = true;
    }
  }

  /**
   * 등록된 모든 폰트로 구성된 FontMgr을 반환한다.
   * ParagraphBuilder에서 사용한다.
   */
  getFontMgr(): FontMgr {
    if (this.fontMgr && !this.dirty) return this.fontMgr;

    const ck = getCanvasKit();
    const bufferArray = Array.from(this.buffers.values());

    // 이전 FontMgr 해제
    if (this.fontMgr) {
      this.fontMgr.delete();
    }

    if (bufferArray.length === 0) {
      this.fontMgr = null;
      this.dirty = false;
      throw new Error(
        "폰트가 로드되지 않았습니다. loadFont()를 먼저 호출하세요.",
      );
    }

    const mgr = ck.FontMgr.FromData(...bufferArray);
    if (!mgr) {
      throw new Error("FontMgr 생성 실패");
    }
    this.fontMgr = mgr;
    this.dirty = false;

    return this.fontMgr;
  }

  /**
   * 등록된 모든 폰트로 구성된 **공유 FontCollection** 을 반환한다.
   *
   * `ParagraphBuilder.Make(style, fontMgr)` 는 호출마다 새 FontCollection 을
   * 만들어, `fontVariations` (variable font weight 적용) 가 걸린 paragraph 는
   * **개당 ~5.78 MB 의 variable font 인스턴스를 각자 보유**하게 된다 —
   * paragraph 가 사는 동안 함께 산다 (2026-07-31 처녀 힙 실측: per-call
   * builder 5.78 MB/paragraph vs 공유 collection 0. 실문서 22페이지에서
   * WASM 힙 1,090 MB 의 지배 성분이었고, ADR-174 Phase 2 의 retained 보유
   * 확대와 결합해 wasm32 2 GiB 상한 도달 → 텍스트 소실·렌더 정지의 원인).
   *
   * 공유 collection 은 (typeface × variation) 인스턴스를 내부 캐시로
   * 공유하므로 paragraph 수와 무관하게 인스턴스는 weight 당 1개다.
   * 수명은 fontMgr 과 동일 — mgr 인스턴스가 교체되면 (폰트 로드/언로드)
   * collection 도 재구축한다. 소비자는 `ParagraphBuilder.MakeFromFontCollection`
   * 으로 이 collection 을 사용한다 (renderText — 정적 가드:
   * `nodeRendererText.static.test.ts`).
   */
  getFontCollection(): FontCollection {
    const mgr = this.getFontMgr();
    if (this.fontCollection && this.fontCollectionForMgr === mgr) {
      return this.fontCollection;
    }

    const ck = getCanvasKit();
    this.fontCollection?.delete();
    this.fontProvider?.delete();

    const provider = ck.TypefaceFontProvider.Make();
    for (const [key, buffer] of this.buffers) {
      // FromData 는 바이너리 name 테이블 이름을 쓰므로 provider 등록도
      // resolveFamily 로 같은 이름 공간을 유지한다 (fontFamilies 는 이미
      // resolveFamily 경유로 전달됨 — renderText resolvedFamilies).
      provider.registerFont(buffer, this.resolveFamily(familyFromKey(key)));
    }
    for (const [name, bytes] of this.glyphFonts)
      provider.registerFont(bytes, name);
    const collection = ck.FontCollection.Make();
    collection.setDefaultFontManager(provider);
    collection.enableFontFallback();

    this.fontProvider = provider;
    this.fontCollection = collection;
    this.fontCollectionForMgr = mgr;
    return collection;
  }

  /**
   * dirty 상태면 FontMgr을 즉시 재구축한다 — rAF 프레임 밖 선재구축용.
   *
   * getFontMgr()의 lazy 재구축(FromData 전체 재파싱)은 수백 ms 급이라
   * 렌더 루프의 프레임 안에서 지불되면 draw 비용과 한 프레임에 겹친다.
   * 폰트 배치 로드가 끝나는 지점(loadAllCustomFontsToSkia /
   * syncCustomFontsWithSkia)에서 이 메서드를 호출해 재구축을 프레임 밖
   * 태스크로 옮긴다. getFontMgr()의 lazy 경로는 안전망으로 유지된다.
   */
  warmFontMgr(): void {
    if (!this.dirty || this.buffers.size === 0) return;
    try {
      this.getFontMgr();
    } catch {
      // 재구축 실패 시 렌더 루프의 lazy 경로가 재시도한다
    }
  }

  /**
   * 사용자 폰트 이름 → CanvasKit FontMgr이 인식하는 내부 이름으로 변환.
   * 폰트 바이너리 내장 이름과 사용자가 지정한 이름이 다를 수 있으므로
   * ParagraphBuilder의 fontFamilies에 이 메서드를 통해 변환된 이름을 전달해야 한다.
   */
  resolveFamily(family: string): string {
    return this.nameMap.get(family) ?? family;
  }

  /**
   * 특정 폰트 변형이 로드되었는지 확인.
   * weight/style 미지정 시 해당 패밀리의 아무 변형이라도 있으면 true.
   */
  hasFont(family: string, weight?: string, style?: string): boolean {
    if (weight !== undefined || style !== undefined) {
      return this.typefaces.has(makeKey(family, weight, style));
    }
    // family-only: 아무 변형이라도 존재하는지 확인
    return this.keysForFamily(family).length > 0;
  }

  /** 패밀리의 어느 변형이든 이 글자를 갖고 있는가. */
  hasGlyph(family: string, char: string): boolean {
    return this.keysForFamily(family).some((key) => {
      const [glyph] = this.typefaces.get(key)!.getGlyphIDs(char);
      return glyph !== undefined && glyph !== 0;
    });
  }

  /**
   * 브라우저 글자로 만든 글꼴 하나를 더한다. 이름이 늘 새것이라 지금 쓰는 collection 에 바로
   * 등록한다 — FontMgr 재구축 (모든 글꼴 재파싱) 도, 보유한 paragraph 의 무효화도 없다.
   */
  addGlyphFont(name: string, bytes: ArrayBuffer): void {
    this.glyphFonts.set(name, bytes);
    if (this.fontProvider) this.fontProvider.registerFont(bytes, name);
  }

  /** 로드된 고유 폰트 패밀리 목록 (중복 제거) */
  getFamilies(): string[] {
    const families = new Set<string>();
    for (const key of this.typefaces.keys()) {
      families.add(familyFromKey(key));
    }
    return Array.from(families);
  }

  /**
   * 특정 폰트 패밀리의 Typeface를 반환한다.
   * weight/style 미지정 시 해당 패밀리의 첫 번째 변형 반환.
   */
  getTypeface(
    family: string,
    weight?: string,
    style?: string,
  ): Typeface | undefined {
    if (weight !== undefined || style !== undefined) {
      return this.typefaces.get(makeKey(family, weight, style));
    }
    const key = this.keysForFamily(family)[0];
    return key !== undefined ? this.typefaces.get(key) : undefined;
  }

  /** 모든 리소스 해제 */
  dispose(): void {
    for (const typeface of this.typefaces.values()) {
      typeface.delete();
    }
    this.typefaces.clear();
    this.buffers.clear();
    this.nameMap.clear();

    if (this.fontMgr) {
      this.fontMgr.delete();
      this.fontMgr = null;
    }
    if (this.fontCollection) {
      this.fontCollection.delete();
      this.fontCollection = null;
    }
    if (this.fontProvider) {
      this.fontProvider.delete();
      this.fontProvider = null;
    }
    this.fontCollectionForMgr = null;
    this.dirty = true;
  }

  /** 이미 파싱한 Typeface의 이름을 사용해 별도 FontMgr 재파싱을 피한다. */
  private extractAndMapName(family: string, typeface: Typeface): void {
    if (this.nameMap.has(family)) return;
    const embeddedName = typeface.getFamilyName();
    this.nameMap.set(family, embeddedName || family);
  }

  // ============================================
  // IndexedDB 캐싱
  // ============================================

  /** 캐시된 IDB 연결 (매 호출마다 새로 열지 않음) */
  private dbInstance: IDBDatabase | null = null;
  private dbPromise: Promise<IDBDatabase> | null = null;

  private async openDB(): Promise<IDBDatabase> {
    // 기존 연결 재사용
    if (this.dbInstance) return this.dbInstance;
    // 열기 진행 중이면 대기
    if (this.dbPromise) return this.dbPromise;

    this.dbPromise = openFontCacheDb().then(
      (db) => {
        this.dbInstance = db;
        // 연결 끊김 시 캐시 무효화
        db.onclose = () => {
          this.dbInstance = null;
          this.dbPromise = null;
        };
        return db;
      },
      (error: unknown) => {
        this.dbPromise = null;
        throw error;
      },
    );

    return this.dbPromise;
  }

  private async getFromCache(
    key: string,
    expectedUrl?: string,
  ): Promise<ArrayBuffer | null> {
    try {
      const db = await this.openDB();
      return new Promise((resolve) => {
        const tx = db.transaction(IDB_STORE, "readonly");
        const store = tx.objectStore(IDB_STORE);
        const req = store.get(key);

        req.onsuccess = () => {
          const entry = req.result as FontCacheEntry | undefined;
          // URL이 변경되었으면 캐시 무효화 (이전 CDN 소스의 잘못된 데이터 방지)
          resolve(isFontCacheHit(entry, expectedUrl) ? entry.buffer : null);
        };
        req.onerror = () => resolve(null);
      });
    } catch {
      // IndexedDB 사용 불가 시 캐시 스킵
      return null;
    }
  }

  private async saveToCache(
    key: string,
    buffer: ArrayBuffer,
    url?: string,
  ): Promise<void> {
    try {
      const db = await this.openDB();
      const tx = db.transaction(IDB_STORE, "readwrite");
      const store = tx.objectStore(IDB_STORE);
      const entry: FontCacheEntry = {
        family: key,
        url,
        buffer,
        timestamp: Date.now(),
      };
      store.put(entry);
    } catch {
      // IndexedDB 쓰기 실패 무시
    }
  }
}

// ============================================
// HMR 안전 싱글톤 (initCanvasKit.ts 패턴)
// ============================================

const FM_GLOBAL_KEY = "__composition_SKIA_FONT_MANAGER__";

declare global {
  interface Window {
    [FM_GLOBAL_KEY]?: SkiaFontManager;
  }
}

function getOrCreateFontManager(): SkiaFontManager {
  // node 환경 (vitest `@vitest-environment node` 에서 selectionRenderer 를 거쳐 실리는
  // 경우) 에는 window 가 없다 — HMR 재사용 없이 인스턴스만 만든다.
  if (typeof window === "undefined") return new SkiaFontManager();
  // HMR 시 이전 인스턴스 재사용 (Typeface 누수 방지)
  const existing = window[FM_GLOBAL_KEY];
  if (existing) return existing;

  const fm = new SkiaFontManager();
  window[FM_GLOBAL_KEY] = fm;
  return fm;
}

/** 싱글톤 인스턴스 */
export const skiaFontManager = getOrCreateFontManager();
