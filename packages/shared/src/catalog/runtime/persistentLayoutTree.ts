/**
 * PersistentLayoutTree
 *
 * 엔진 WASM 트리를 clear() 없이 유지하는 클래스 (구 `persistentTaffyTree.ts` — ADR-923 Phase 6 개명).
 *
 * 매번 clear() + buildTreeBatch() 로 다시 짓지 않고,
 * 변경된 노드만 updateStyleRaw() / setChildren()으로 갱신하여
 * 엔진 내부 dirty cache 를 최대한 활용한다.
 *
 * 변경 감지 전략:
 * - _lastJsonMap: style JSON 문자열 비교 — 같으면 WASM 호출 스킵
 * - childrenHashMap: childIds.join(',') 비교 → 동일하면 setChildren 스킵
 * 엔진은 dirty 플래그가 있는 서브트리만 재계산하므로 변경 없는 노드는 O(1) 스킵된다.
 *
 * 사용 흐름:
 * 1. buildFull() — 초기 전체 트리 구축 (buildTreeBatch 1회 WASM 호출)
 * 2. updateNodeStyle() / updateChildren() — 프레임 단위 증분 갱신
 * 3. addNode() / removeNode() — 요소 추가/제거
 * 4. computeLayout() — 레이아웃 재계산
 * 5. getLayoutsBatch() — 전체 결과 수집
 * 6. reset() — 페이지 전환 시 전체 초기화
 *
 * @see compositionRoot.ts — `styleOf` (style 직렬화기, 유일한 호출자)
 * @see engine.ts — EngineLayout.updateStyleRaw() / createNodeRaw()
 */

import type { LayoutEngineAPI } from "./layoutEngine";
import type {
  EngineTraceNode,
  LayoutResult,
  StickyConstraints,
} from "./engineTypes";
import type { EngineNodeHandle } from "./layoutTypes";
import { encodeBatchBinary } from "./binaryProtocol";
import { docCounters } from "../docCounters";

const EMPTY_STYLE: Readonly<Record<string, unknown>> = Object.freeze({});
import type { BinaryBatchInput } from "./binaryProtocol";

// ─── 타입 정의 ────────────────────────────────────────────────────────

/**
 * buildFull()에 전달되는 배치 노드 항목.
 *
 * `{style, children}` 에 elementId 가 추가되어 handleMap 구성에 사용된다.
 */
export interface PersistentBatchNode {
  /** `styleOf` 결과 — 이미 정규화된 Record (길이는 "Npx" 문자열, JSON 직렬화 가능) */
  style: Record<string, unknown>;
  /** batch 배열 내 자식 인덱스 참조 (post-order DFS 순서 보장) */
  children: number[];
  /** handleMap 구성 및 레이아웃 결과 역매핑에 사용 */
  elementId: string;
}

export interface PersistentLayoutEnvironment {
  readonly devicePixelRatio?: number;
  readonly definiteZeroHeight: boolean;
}

// A new root may inherit a settled tree, but an older reader cannot inherit it again after
// another tree wrote to that same engine. This tracks ownership without retaining old roots.
const engineOwners = new WeakMap<LayoutEngineAPI, PersistentLayoutTree>();

// ─── 클래스 ───────────────────────────────────────────────────────────

/**
 * 엔진 WASM 트리를 persistent하게 유지하는 래퍼 클래스.
 *
 * 매 프레임 clear() 대신 변경 감지 기반 증분 갱신으로
 * 엔진 내부 dirty cache 를 최대한 활용한다.
 */
export class PersistentLayoutTree {
  /**
   * 레이아웃 엔진 (ADR-916 Phase 0-A seam).
   *
   * `createLayoutEngine()` factory 경유로 주입된다. ADR-916 Taffy 완전 제거
   * (2026-07-06) 후 factory 는 자체 엔진(engine)을 단독 반환하며,
   * 이 클래스는 factory 만 교체하면 수정 없이 꽂힌다.
   */
  private engine: LayoutEngineAPI;
  private rootHandle: EngineNodeHandle | null = null;
  /** Bumped by every call that can change a layout result (see `generation`). */
  private _generation = 0;
  private computedGeneration = -1;
  private viewport: { width: number; height: number } | undefined;
  private computedSize: { width: number; height: number } | undefined;
  private geometryReadGuard: { error: Error; read: boolean } | undefined;
  private readonly environment: PersistentLayoutEnvironment | undefined;

  /**
   * elementId → 엔진 node handle 매핑.
   * O(1) handle 조회 및 레이아웃 결과 매핑에 사용.
   */
  private handleMap = new Map<string, EngineNodeHandle>();

  /**
   * elementId → 마지막으로 WASM에 전달한 JSON.
   * JSON 문자열 비교를 수행하며, 동일하면 WASM 호출을 스킵한다.
   */
  private _lastJsonMap = new Map<string, string>();
  /**
   * ADR-319 Phase 2 — `_lastJsonMap` 의 값을 읽은 객체 (`getAppliedStyleObject`). JSON 이 바뀌거나
   * 지워지는 자리에서 같이 지운다 — 같은 입력이면 다시 parse 하지 않는다.
   */
  private _appliedStyleObjects = new Map<
    string,
    Readonly<Record<string, unknown>>
  >();

  /**
   * elementId → childIds.join(',') 해시.
   * 자식 구조 변경 여부를 O(1)로 감지한다.
   */
  private childrenHashMap = new Map<string, string>();
  /** Actual engine children, including incremental edits; comma-joined hashes are not exact. */
  private appliedChildren = new Map<string, readonly string[]>();

  /**
   * ADR-267 — the elements whose applied style is `position: sticky`: the only ones whose
   * constraints are read (`getStickyConstraints`), so a document without one asks the engine for
   * none.
   */
  private stickyIds = new Set<string>();
  /** handle → elementId for the sticky boxes' scroll containers (kept with `handleMap`). */
  private elementIdByHandle = new Map<EngineNodeHandle, string>();
  private sharedStyles = false;
  private sharedStructure = false;

  private detachStyleIndexes(): void {
    if (!this.sharedStyles) return;
    this._lastJsonMap = new Map(this._lastJsonMap);
    this._appliedStyleObjects = new Map(this._appliedStyleObjects);
    this.stickyIds = new Set(this.stickyIds);
    this.sharedStyles = false;
  }
  private detachStructureIndexes(): void {
    if (!this.sharedStructure) return;
    this.handleMap = new Map(this.handleMap);
    this.elementIdByHandle = new Map(this.elementIdByHandle);
    this.childrenHashMap = new Map(this.childrenHashMap);
    this.appliedChildren = new Map(this.appliedChildren);
    this.sharedStructure = false;
  }
  private replaceIndexes(): void {
    this.handleMap = new Map();
    this.elementIdByHandle = new Map();
    this.childrenHashMap = new Map();
    this.appliedChildren = new Map();
    this._lastJsonMap = new Map();
    this._appliedStyleObjects = new Map();
    this.stickyIds = new Set();
    this.sharedStyles = false;
    this.sharedStructure = false;
  }
  /** A sticky box with an inset (one with none does not stick — the engine gives no constraints). */
  private trackSticky(elementId: string, style: Record<string, unknown>) {
    if (
      style.position === "sticky" &&
      (style.insetTop !== undefined ||
        style.insetRight !== undefined ||
        style.insetBottom !== undefined ||
        style.insetLeft !== undefined)
    )
      this.stickyIds.add(elementId);
    else this.stickyIds.delete(elementId);
  }

  /**
   * @param engine - (테스트용) 주입할 레이아웃 엔진. 생략 시
   *   `createLayoutEngine()` factory 로 자체 엔진(engine)을 획득한다.
   */
  constructor(
    engine: LayoutEngineAPI,
    environment?: PersistentLayoutEnvironment,
  ) {
    this.engine = engine;
    this.environment = environment ? { ...environment } : undefined;
  }

  /** Abort a speculative root if an external callback reads the previous root's geometry. */
  guardGeometryReads(): {
    release(): void;
    wasRead(): boolean;
  } {
    const previous = this.geometryReadGuard;
    const guard = {
      error: new Error("LAYOUT_READ_DURING_CANDIDATE"),
      read: false,
    };
    this.geometryReadGuard = guard;
    return {
      release: () => {
        if (this.geometryReadGuard === guard) this.geometryReadGuard = previous;
      },
      wasRead: () => guard.read,
    };
  }

  /**
   * Inherit only the currently owned, successfully computed JSON engine inputs. Every style field
   * participates: no paint/typography exceptions, stale constructor batch or hash-only matches.
   */
  tryAdoptCurrentInputs(
    source: PersistentLayoutTree,
    rootElementId: string,
    batch: readonly PersistentBatchNode[],
    childIds: ReadonlyMap<string, readonly string[]>,
    viewport: { width: number; height: number },
  ): boolean {
    if (
      source === this ||
      source.engine !== this.engine ||
      !this.engine.isAvailable() ||
      this.engine.hasBinaryProtocol() ||
      engineOwners.get(this.engine) !== source ||
      !this.environment ||
      !source.environment ||
      this.environment.devicePixelRatio !==
        source.environment.devicePixelRatio ||
      this.environment.definiteZeroHeight !==
        source.environment.definiteZeroHeight ||
      source.computedGeneration !== source._generation ||
      source.computedSize?.width !== viewport.width ||
      source.computedSize?.height !== viewport.height ||
      source.viewport?.width !== viewport.width ||
      source.viewport?.height !== viewport.height ||
      source.rootHandle === null ||
      source.handleMap.get(rootElementId) !== source.rootHandle ||
      batch.at(-1)?.elementId !== rootElementId ||
      batch.length !== source.handleMap.size ||
      this.engine.nodeCount() !== source.handleMap.size
    )
      return false;
    const seen = new Set<string>();
    for (const node of batch) {
      if (
        seen.has(node.elementId) ||
        !source.handleMap.has(node.elementId) ||
        JSON.stringify(node.style) !== source._lastJsonMap.get(node.elementId)
      )
        return false;
      seen.add(node.elementId);
      const requested = childIds.get(node.elementId);
      const current = source.appliedChildren.get(node.elementId);
      if (
        !requested ||
        !current ||
        requested.length !== current.length ||
        node.children.length !== requested.length
      )
        return false;
      for (let i = 0; i < requested.length; i++)
        if (
          requested[i] !== current[i] ||
          batch[node.children[i]]?.elementId !== requested[i] ||
          !source.handleMap.has(requested[i])
        )
          return false;
    }
    this.rootHandle = source.rootHandle;
    // The inputs are identical. Both roots keep this snapshot until either writes.
    this.handleMap = source.handleMap;
    this.elementIdByHandle = source.elementIdByHandle;
    this.childrenHashMap = source.childrenHashMap;
    this.appliedChildren = source.appliedChildren;
    this._lastJsonMap = source._lastJsonMap;
    this._appliedStyleObjects = source._appliedStyleObjects;
    this.stickyIds = source.stickyIds;
    this.sharedStyles = source.sharedStyles = true;
    this.sharedStructure = source.sharedStructure = true;
    this.viewport = { ...viewport };
    this.computedSize = { ...viewport };
    this._generation = source._generation + 1;
    this.computedGeneration = this._generation;
    engineOwners.set(this.engine, this);
    return true;
  }

  // ─── 상태 조회 ──────────────────────────────────────────────────────

  /**
   * buildFull()이 성공적으로 호출되어 rootHandle이 설정된 상태인지 확인.
   */
  /**
   * Changes whenever a layout result can change: every engine write (style · children · node add or
   * remove · viewport · build · reset), ownership adoption and every `computeLayout`. A reader may keep results it read
   * at one generation for as long as the generation is the same (CANVAS_PERF_SCALING_2026-11 B2).
   */
  get generation(): number {
    return this._generation;
  }

  get isInitialized(): boolean {
    return this.rootHandle !== null;
  }

  /**
   * WASM 엔진이 초기화되어 사용 가능한 상태인지 확인.
   */
  get isAvailable(): boolean {
    return this.engine.isAvailable();
  }

  /** Immutable snapshot of the input last sent to the engine; no remeasurement. */
  getAppliedStyle(elementId: string): string | undefined {
    return this._lastJsonMap.get(elementId);
  }

  /**
   * The applied input (`getAppliedStyle`) read as an object — parsed once per applied input, kept
   * until the node's input changes (ADR-319 Phase 2: the text re-wrap read it per leaf per frame).
   * Read-only: the same object is handed to every caller.
   */
  getAppliedStyleObject(elementId: string): Readonly<Record<string, unknown>> {
    const held = this._appliedStyleObjects.get(elementId);
    if (held) return held;
    const json = this._lastJsonMap.get(elementId);
    if (json === undefined) return EMPTY_STYLE;
    if (process.env.NODE_ENV === "development")
      docCounters.appliedStyleParses += 1;
    const style = JSON.parse(json) as Record<string, unknown>;
    // Readers of the same JSON snapshot may share its read-only parsed value.
    this._appliedStyleObjects.set(elementId, style);
    return style;
  }

  // ─── 초기 트리 구축 ─────────────────────────────────────────────────

  /**
   * 전체 트리 초기 구축.
   *
   * post-order 순회 결과(batch)를 받아서
   * buildTreeBatch() 1회 WASM 호출로 전체 트리를 구축하고
   * handleMap / childrenHashMap / _lastJsonMap을 초기화한다.
   *
   * post-order 배열의 마지막 요소가 루트이므로 rootHandle = handles[last].
   *
   * @param rootElementId  - 루트 요소 ID (handles[last] 검증용)
   * @param batch          - DFS post-order BatchNode 배열 (리프 먼저, 루트 마지막)
   * @param filteredChildIds - elementId → 필터링된 자식 ID 배열
   *   (implicit style 적용 후 실제 렌더링 대상 자식만 포함)
   * @returns WASM에서 반환된 handle 배열 (batch와 동일 순서)
   */
  buildFull(
    rootElementId: string,
    batch: PersistentBatchNode[],
    filteredChildIds: Map<string, string[]>,
  ): EngineNodeHandle[] {
    this._generation++;
    engineOwners.set(this.engine, this);
    // 1. WASM 호출 — binary protocol 사용 가능 시 TypedArray, 아니면 JSON fallback
    let handles: number[];
    if (this.engine.hasBinaryProtocol()) {
      const binaryInput: BinaryBatchInput[] = batch.map((n) => ({
        style: n.style,
        children: n.children,
      }));
      const binaryData = encodeBatchBinary(binaryInput);
      handles = this.engine.buildTreeBatchBinary(binaryData);
    } else {
      const batchPayload = batch.map((n) => ({
        style: n.style,
        children: n.children,
      }));
      handles = this.engine.buildTreeBatch(JSON.stringify(batchPayload));
    }

    // 1.5. handles 길이 검증 — WASM 반환값이 batch와 불일치하면 데이터 손상 방지
    if (handles.length !== batch.length) {
      console.error(
        `[PersistentLayoutTree] buildFull: handles 길이 불일치 (expected=${batch.length}, actual=${handles.length}). 트리 초기화 스킵.`,
      );
      return [];
    }

    // 2. 내부 맵 초기화 후 새 상태로 구성
    this.replaceIndexes();

    for (let i = 0; i < batch.length; i++) {
      const node = batch[i];
      this.handleMap.set(node.elementId, handles[i]);
      this.elementIdByHandle.set(handles[i], node.elementId);
      this._lastJsonMap.set(node.elementId, JSON.stringify(node.style));
      this._appliedStyleObjects.delete(node.elementId);
      this.trackSticky(node.elementId, node.style);

      // childrenHashMap: filteredChildIds 기준 (implicit style 적용 후 실제 자식)
      const childIds = filteredChildIds.get(node.elementId);
      const childHash =
        childIds && childIds.length > 0 ? childIds.join(",") : "";
      this.childrenHashMap.set(node.elementId, childHash);
      this.appliedChildren.set(
        node.elementId,
        node.children.map((index) => batch[index]?.elementId),
      );
    }

    // post-order에서 루트는 항상 배열의 마지막 항목
    this.rootHandle = handles[handles.length - 1];

    if ((import.meta as ImportMeta & { env?: { DEV?: boolean } }).env?.DEV) {
      const rootNode = batch[batch.length - 1];
      if (rootNode && rootNode.elementId !== rootElementId) {
        console.warn(
          "[PersistentLayoutTree] buildFull: batch 마지막 요소가 rootElementId와 불일치.",
          { expected: rootElementId, actual: rootNode.elementId },
        );
      }
    }

    return handles;
  }

  // ─── 증분 갱신 ──────────────────────────────────────────────────────

  /**
   * 노드 스타일 증분 갱신.
   *
   * JSON 문자열 비교로 실제 변경 여부를 판단한다.
   * DFS 순회 중 계산되는 스타일은 부모/형제/자식 컨텍스트에 의존하므로,
   * Store 레벨 dirty tracking만으로는 모든 변경을 포착할 수 없다.
   * JSON 비교는 직렬화된 입력 전체를 비교하므로 의존 경로와 무관하게 정확하다.
   *
   * 엔진은 내부적으로 mark_dirty()를 호출하므로 다음 computeLayout()에서
   * 해당 노드와 조상 노드만 재계산된다.
   *
   * styleRecord는 `styleOf` 로 이미 정규화된 상태여야 한다.
   * (숫자 dimension이 "Npx" 문자열로 변환된 상태)
   *
   * @param elementId   - 업데이트할 요소 ID
   * @param styleRecord - `styleOf` 결과 (이미 정규화된 Record)
   * @returns true if 실제로 스타일이 변경되어 WASM 호출이 발생한 경우
   */
  updateNodeStyle(
    elementId: string,
    styleRecord: Record<string, unknown>,
  ): boolean {
    const handle = this.handleMap.get(elementId);
    if (handle === undefined) return false;

    // JSON 직렬화 + 비교 — 같으면 WASM 호출 스킵
    const json = JSON.stringify(styleRecord);
    const existingJson = this._lastJsonMap.get(elementId);

    if (existingJson === json) {
      return false;
    }

    // `styleOf` 결과는 이미 "Npx" 형식으로 정규화되어 있으므로
    // normalizeStyle() 이중 변환을 방지하기 위해 updateStyleRaw() 사용
    this._generation++;
    engineOwners.set(this.engine, this);
    this.engine.updateStyleRaw(handle, json);
    this.detachStyleIndexes();
    this._lastJsonMap.set(elementId, json);
    this._appliedStyleObjects.delete(elementId);
    this.trackSticky(elementId, styleRecord);
    return true;
  }

  /**
   * 노드와 조상을 명시적으로 dirty 마킹.
   * 자식 height 변경 시 부모 auto height 재계산을 강제한다.
   */
  markDirty(elementId: string): boolean {
    const handle = this.handleMap.get(elementId);
    if (handle === undefined) return false;
    this._generation++;
    engineOwners.set(this.engine, this);
    this.engine.markDirty(handle);
    return true;
  }

  /**
   * 자식 구조 증분 갱신.
   *
   * childIds.join(',') 비교로 자식 추가/제거/순서 변경을 감지하고,
   * 변경된 경우에만 setChildren()을 호출한다.
   *
   * childIds에 포함된 elementId 중 handleMap에 없는 항목은 무시한다.
   * (addNode()로 먼저 노드를 생성해야 함)
   *
   * @param parentId  - 부모 요소 ID
   * @param childIds  - 필터링된 자식 ID 배열 (실제 렌더링 순서)
   * @returns true if 실제로 자식 구조가 변경되어 WASM 호출이 발생한 경우
   */
  updateChildren(parentId: string, childIds: string[]): boolean {
    const parentHandle = this.handleMap.get(parentId);
    if (parentHandle === undefined) return false;

    const hash = childIds.join(",");
    if (this.childrenHashMap.get(parentId) === hash) return false; // 변경 없음 → 스킵

    // handleMap에 존재하는 자식만 포함 (미등록 ID 방어)
    const childHandles = childIds
      .map((id) => this.handleMap.get(id))
      .filter((h): h is EngineNodeHandle => h !== undefined);

    this._generation++;
    engineOwners.set(this.engine, this);
    this.engine.setChildren(parentHandle, childHandles);
    this.detachStructureIndexes();
    this.childrenHashMap.set(parentId, hash);
    this.appliedChildren.set(
      parentId,
      childIds.filter((id) => this.handleMap.has(id)),
    );
    return true;
  }

  // ─── 노드 추가/제거 ─────────────────────────────────────────────────

  /**
   * 새 노드를 트리에 추가.
   *
   * addNode() 후 반드시 부모의 updateChildren()을 호출하여
   * 트리 구조에 연결해야 한다.
   *
   * styleRecord는 `styleOf` 로 이미 정규화된 상태여야 한다.
   *
   * @param elementId   - 새 요소 ID
   * @param styleRecord - `styleOf` 결과 (이미 정규화된 Record)
   * @returns 생성된 엔진 node handle
   */
  addNode(
    elementId: string,
    styleRecord: Record<string, unknown>,
  ): EngineNodeHandle {
    const json = JSON.stringify(styleRecord);
    // normalizeStyle() 이중 변환 방지를 위해 createNodeRaw() 사용
    this._generation++;
    engineOwners.set(this.engine, this);
    const handle = this.engine.createNodeRaw(json);
    this.detachStructureIndexes();
    this.detachStyleIndexes();
    this.handleMap.set(elementId, handle);
    this.elementIdByHandle.set(handle, elementId);
    this._lastJsonMap.set(elementId, json);
    this._appliedStyleObjects.delete(elementId);
    this.appliedChildren.set(elementId, []);
    this.trackSticky(elementId, styleRecord);
    // childrenHashMap은 updateChildren() 호출 시 설정
    return handle;
  }

  /**
   * 노드를 트리에서 제거.
   *
   * WASM 엔진에서 handle을 해제하고 내부 맵에서 모두 삭제한다.
   * 부모의 updateChildren()은 별도로 호출하여 참조를 제거해야 한다.
   *
   * 존재하지 않는 elementId는 무시된다.
   */
  removeNode(elementId: string): void {
    const handle = this.handleMap.get(elementId);
    if (handle === undefined) return;
    this._generation++;
    engineOwners.set(this.engine, this);

    try {
      this.engine.removeNode(handle);
    } finally {
      // WASM 예외 시에도 내부 맵 정리 보장 — stale handle 방지
      this.detachStructureIndexes();
      this.detachStyleIndexes();
      this.handleMap.delete(elementId);
      this._lastJsonMap.delete(elementId);
      this._appliedStyleObjects.delete(elementId);
      this.childrenHashMap.delete(elementId);
      this.appliedChildren.delete(elementId);
      this.stickyIds.delete(elementId);
      if (this.elementIdByHandle.get(handle) === elementId)
        this.elementIdByHandle.delete(handle);
    }
  }

  // ─── 레이아웃 계산 / 결과 수집 ──────────────────────────────────────

  /**
   * 레이아웃 재계산.
   *
   * 엔진 내부 dirty cache 덕분에 변경되지 않은 서브트리는 자동으로 스킵된다.
   * updateNodeStyle() / updateChildren() / addNode() 로 dirty된 노드와
   * 그 조상 노드만 재계산하므로, 전체 트리 재계산 대비 O(변경된 노드 수)로 동작한다.
   *
   * @throws buildFull()이 아직 호출되지 않은 경우 Error
   */
  computeLayout(availableWidth: number, availableHeight: number): void {
    if (this.rootHandle === null) {
      throw new Error(
        "[PersistentLayoutTree] computeLayout: 트리가 초기화되지 않았습니다. buildFull()을 먼저 호출하세요.",
      );
    }
    this._generation++;
    engineOwners.set(this.engine, this);
    this.engine.computeLayout(this.rootHandle, availableWidth, availableHeight);
    this.computedGeneration = this._generation;
    this.computedSize = { width: availableWidth, height: availableHeight };
  }

  /**
   * vw/vh 기준 viewport (border-box page 크기 = breakpoint). 엔진이 값 변화를 감지해
   * 다음 computeLayout 의 증분 skip 을 무효화한다.
   */
  setViewport(width: number, height: number): void {
    this._generation++;
    engineOwners.set(this.engine, this);
    this.engine.setViewport(width, height);
    this.viewport = { width, height };
  }

  /**
   * 전체 노드 레이아웃 결과를 일괄 수집.
   *
   * handleMap의 모든 handle에 대해 getLayoutsBatch()를 호출한다.
   * Float32Array 기반 배치 호출이므로 N번의 get_layout() 개별 호출보다 효율적이다.
   *
   * @returns handle → LayoutResult 매핑 (x, y, width, height)
   */
  getLayoutsBatch(): Map<EngineNodeHandle, LayoutResult> {
    if (this.geometryReadGuard) {
      this.geometryReadGuard.read = true;
      throw this.geometryReadGuard.error;
    }
    const handles = Array.from(this.handleMap.values());
    return this.engine.getLayoutsBatch(handles);
  }

  /**
   * 요청된 elementId의 레이아웃 결과만 수집한다.
   *
   * `computeLayout()`은 여전히 persistent root에서 수행되어야 한다. 부모 used-size
   * 전파와 엔진 dirty-cache 경계를 이 메서드가 임의로 잘라서는 안 되기 때문이다.
   * 이 메서드는 계산 이후의 결과 전달만 O(k)로 제한하는 seam이며, 전체 문서
   * `getLayoutsBatch()`를 targeted publish 경로에서 호출하는 것을 금지하는 계약이다.
   * 등록되지 않은 ID는 fail-closed로 건너뛰고 중복 ID는 한 번만 요청한다.
   *
   * @param elementIds - 결과가 필요한 semantic element ID iterable
   * @returns elementId → LayoutResult 매핑
   */
  getLayoutsForIds(elementIds: Iterable<string>): Map<string, LayoutResult> {
    if (this.geometryReadGuard) {
      this.geometryReadGuard.read = true;
      throw this.geometryReadGuard.error;
    }
    const requestedHandles: EngineNodeHandle[] = [];
    const elementIdsByHandle = new Map<EngineNodeHandle, string>();
    const seenElementIds = new Set<string>();

    for (const elementId of elementIds) {
      if (seenElementIds.has(elementId)) continue;
      seenElementIds.add(elementId);
      const handle = this.handleMap.get(elementId);
      if (handle === undefined || elementIdsByHandle.has(handle)) continue;
      requestedHandles.push(handle);
      elementIdsByHandle.set(handle, elementId);
    }

    if (requestedHandles.length === 0) return new Map();
    if (process.env.NODE_ENV === "development") {
      docCounters.layoutQueryCalls += 1;
      docCounters.layoutQueryHandles += requestedHandles.length;
    }

    const layouts = this.engine.getLayoutsBatch(requestedHandles);
    const result = new Map<string, LayoutResult>();
    for (const [handle, layout] of layouts) {
      const elementId = elementIdsByHandle.get(handle);
      if (elementId !== undefined) result.set(elementId, layout);
    }
    return result;
  }

  /**
   * ADR-267 — the sticky elements' constraints after `computeLayout` (element id → constraints,
   * the scroll container mapped to its element id; null owner = none — the page root). Elements
   * whose insets are all `auto` are absent (they do not stick).
   */
  getStickyConstraints(): Map<string, StickyConstraints<string | null>> {
    if (this.geometryReadGuard) {
      this.geometryReadGuard.read = true;
      throw this.geometryReadGuard.error;
    }
    const out = new Map<string, StickyConstraints<string | null>>();
    if (this.stickyIds.size === 0 || !this.engine.getStickyConstraints)
      return out;
    for (const elementId of this.stickyIds) {
      const handle = this.handleMap.get(elementId);
      if (handle === undefined) continue;
      const constraints = this.engine.getStickyConstraints(handle);
      if (!constraints) continue;
      const owner =
        constraints.owner === null
          ? null
          : (this.elementIdByHandle.get(constraints.owner) ?? null);
      out.set(elementId, { ...constraints, owner });
    }
    return out;
  }

  // ─── 조회 유틸리티 ──────────────────────────────────────────────────

  /**
   * WASM 엔진에서 관리 중인 활성 노드 수.
   */
  nodeCount(): number {
    return this.engine.nodeCount();
  }

  // ─── 판정 트레이스 (ADR-183 — 디버그 채널) ──────────────────────────

  /**
   * 엔진 판정 트레이스 게이트 토글. 성공 시 true, 엔진 미준비/채널 미지원이면
   * false. **살아 있는 트리에 켜는 것이 채널의 존재 이유다** — 문제 노드를
   * fresh 트리로 다시 풀면 skip 게이트·측정 캐시를 타지 않아 캐시 계열 오진이
   * 사각이 된다 (ADR-183 Decision 1).
   */
  enableLayoutTrace(enabled: boolean): boolean {
    return this.engine.enableLayoutTrace?.(enabled) ?? false;
  }

  /**
   * elementId 의 판정 트레이스 조회 (handleMap 경유 element id → handle 변환).
   * 미등록 element / 게이트 미지원이면 null. 판독 포맷은 Phase 3 헬퍼 소관 —
   * 여기는 wire 스키마(`EngineTraceNode`) 그대로 돌려준다.
   */
  getLayoutTraceForElement(elementId: string): EngineTraceNode | null {
    if (this.geometryReadGuard) {
      this.geometryReadGuard.read = true;
      throw this.geometryReadGuard.error;
    }
    const handle = this.handleMap.get(elementId);
    if (handle === undefined) return null;
    return this.engine.getLayoutTrace?.(handle) ?? null;
  }

  // ─── 초기화 / 정리 ──────────────────────────────────────────────────

  /**
   * 전체 트리 초기화.
   *
   * 페이지 전환 등 완전히 새로운 트리가 필요한 경우 호출한다.
   * WASM 엔진의 clear()와 내부 맵을 모두 초기화한다.
   * 이후 buildFull()을 다시 호출해야 한다.
   */
  reset(): void {
    this._generation++;
    engineOwners.set(this.engine, this);
    this.computedGeneration = -1;
    this.computedSize = undefined;
    if (this.engine.isAvailable()) {
      this.engine.clear();
    }
    this.rootHandle = null;
    this.replaceIndexes();
  }
}
