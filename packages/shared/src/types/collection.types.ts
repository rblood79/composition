import type { ApiCredentials } from "../collections/apiServerAddress";
import type { FieldEncoding } from "../collections/intake/encoding";
import type { EndpointQuerySerialization } from "../collections/view/serialize";
/**
 * Collection Data Types
 *
 * useCollectionData 훅에서 사용하는 타입 정의
 * DI 패턴을 위한 서비스 인터페이스 포함
 *
 * @since 2025-01-02
 */

import type { DataBinding } from "./element.types";

// ============================================
// Schema Types
// ============================================

/**
 * DataTable 스키마 필드
 */
export interface SchemaField {
  /** v2.1 (ADR-152): 안정 참조 — rename 해도 불변. 구 문서는 없을 수 있다 (key fallback). */
  id?: string;
  key: string;
  type: string;
  label?: string;
  /** ADR-291 — a computed field: its json-formula expression over field ids. */
  formula?: string;
  /** ADR-313 — how the source carries the field in JSON. */
  encoding?: FieldEncoding;
}

// ============================================
// DataTable Types
// ============================================

/**
 * collection 실행 정책 (ADR-218) — API endpoint 가 언제 실행되는지.
 * - `auto`: 열 때 1회 — Builder 는 Preview 를 열 때, 게시된 앱은 세션이 열릴 때
 * - `manual`: 규칙의 다시 불러오기 (와 Builder 의 Send · 새로고침) 만 — 저장되는 선택이다
 * - `interval`: 열 때 + N초마다 (진행 중이면 skip/coalesce)
 * 정책 없음 = `auto` (사용자 결정 2026-11-26 — 그전에는 manual). 읽기는 `executionModeOf` 하나.
 */
export interface ExecutionPolicy {
  mode: "auto" | "manual" | "interval";
  /** `interval` 모드 전용 — 주기(초). 다른 모드에서는 무시. */
  intervalSec?: number;
}

/**
 * DataTable 정의
 */
export interface DataTableDefinition {
  status?: CollectionState["status"];
  error?: string | null;
  id: string;
  name: string;
  schema?: SchemaField[];
  mockData?: Record<string, unknown>[];
  runtimeData?: Record<string, unknown>[];
  useMockData?: boolean;
  /** ADR-218 — 실행 정책. 미설정 = auto (`executionModeOf`). */
  executionPolicy?: ExecutionPolicy;
  /** ADR-313 Decision 6 — the key field's id (an item's key). */
  keyField?: string;
}

/**
 * ADR-218 — `collection_runtime` store 레코드. runtimeData(API 응답) 캐시를
 * collections 정의 레코드와 분리 영속 (대안 B). `sourceRev` 는 hydration 유효성
 * 판정 지문 — 요청 정의·비민감 값·secret 참조 revision 을 담되 secret **원문은
 * 담지 않는다** (HC6). 미일치면 hydration 이 캐시를 폐기한다.
 */
export interface CollectionRuntimeRow {
  collectionId: string;
  project_id: string;
  runtimeData: Record<string, unknown>[];
  sourceRev: string;
  /**
   * ADR-218 — 영속 시점 field id → key 맵. `sourceRev` 는 field.id 기반이라 key rename 에
   * 안정(캐시 유효)하지만, 저장된 runtimeData 의 행 키는 옛 key 다. hydration 이 이 맵과
   * 현재 schema 를 대조해 rename 된 열만 새 key 로 옮긴다 (G1 "현재 key 표시, 옛 key 섞임 0").
   */
  fieldKeys?: Record<string, string>;
  /** ADR-350 Decision 7 — the rows were the endpoint's whole answer (none = not known). */
  complete?: boolean;
  /** ADR-351 Decision 7 — what they were read by; another one now makes `complete` not known. */
  basis?: string;
  updated_at: string;
}

/**
 * DataTable 상태
 */
export interface CollectionState {
  data: Record<string, unknown>[];
  status: "idle" | "loading" | "success" | "error";
  error?: string | null;
}

// ============================================
// API Endpoint Types
// ============================================

/**
 * API Endpoint 헤더
 */
export interface ApiEndpointHeader {
  key: string;
  value: string;
  enabled: boolean;
}

/**
 * API Endpoint 정의
 */
export interface ApiEndpointDefinition {
  id: string;
  name: string;
  /** The endpoint's API server resolved: the document's address, or the environment file's. */
  baseUrl: string;
  /** The server's cookies rule (absent = `same-origin`). */
  credentials?: ApiCredentials;
  /**
   * ADR-356 §6.3 — the names of the header · query entries left out: they name a stored secret
   * and this screen has no vault. Never sent; the upload refuses instead of sending without them.
   */
  vaultEntries?: readonly string[];
  path: string;
  method?: string;
  headers?: ApiEndpointHeader[] | Record<string, string>;
  queryParams?: Array<{ key: string; value: string }>;
  bodyType?: string;
  bodyTemplate?: string;
  responseMapping?: {
    dataPath: string;
    /**
     * `useAsyncList` pagination — where the response holds the next `cursor` (`next` ·
     * `meta.nextPage`); none / empty = the last page. A URL cursor is fetched as is.
     */
    cursorPath?: string;
    /**
     * `useAsyncList` load `selectedKeys` — where the response holds the keys to select (an array,
     * or `"all"`); none = the selection stays (a `loadMore`'s join it).
     */
    selectedKeysPath?: string;
    /**
     * ADR-284 Decision 3 — where the response holds the total of the items the query matches
     * (`meta.total`): the whole count for that query; none = the total is not known.
     */
    totalPath?: string;
    /**
     * S2 `Form` `validationErrors` (S2 체크리스트 부록 D.3 2단계) — where a submit's response holds
     * its field errors (`errors` · `fieldErrors`): each field `name` → a message or messages. Read
     * on a refused response (400 · 422) and an ok one; none = a refused submit is a toast only.
     */
    errorsPath?: string;
    /**
     * ADR-322 Phase 6 (사용자 결정 4) — the endpoint declares an item's key unique across the whole
     * hierarchy: only then does a Cascader ask its levels one by one (`{{ parentKey }}`) — the items
     * a level brings cannot tell it (A's `01` alone while B's `01` is still to come).
     */
    keysUnique?: boolean;
    /**
     * ADR-342 Decision 6 — `suffix` paging by number: where the response says this is the last page
     * (Spring `Page` · `Slice` `last`, `true` = no next page) · where it says there is a next one
     * (`false` = none). Neither: a full page means a next one.
     */
    lastPath?: string;
    hasNextPath?: string;
    /** ADR-342 Decision 5 — a totals row the response carries with the rows (by Column key). */
    totalsPath?: string;
    /** ADR-342 Decision 7 — the server's own clock in the response (the 「as of」 time of its answer). */
    serverTimePath?: string;
    /** ADR-342 Decision 4 — the collection's whole row count (every level) in a hierarchy's top answer. */
    treeCountPath?: string;
  };
  /**
   * ADR-284 Decision 6 — how the views reading this endpoint's collection go into its request
   * (`suffix` query parameters · `body` JSON · `none` = local only); absent = `none`.
   */
  querySerialization?: EndpointQuerySerialization;
  executionMode?: "client" | "server";
  timeout?: number;
  /**
   * ADR-201 Phase 4 — preview 에서 이 endpoint 로의 FileUpload 전송. `false` 면 preview 가 실제 바이트를
   * 보낸다 (Data 패널 `useMockData` 동형 토글). 미지정/true = dry-run (진행률 시뮬레이션). publish 는 항상 실전송.
   */
  uploadDryRun?: boolean;
  /**
   * ADR-218 — the collection a query endpoint fills, by name: project files only (the export
   * writes it, the import re-points it at the imported collection's id). Runtime envelopes omit it.
   */
  targetCollection?: string;
  /**
   * The collection a query endpoint fills, by id, where the envelope carries the collections it
   * names (the Builder's Preview, a project file). A reader matches it first and the name only when
   * it is absent (`targetCollection` — two collections can share a name).
   */
  targetCollectionId?: string;
}

// ============================================
// useCollectionData Options
// ============================================

/**
 * useCollectionData 옵션
 */
export interface UseCollectionDataOptions {
  /** 데이터 바인딩 설정 */
  dataBinding?: DataBinding;
  /** 컴포넌트 이름 (디버깅용) */
  componentName: string;
  /** Mock API 실패 시 사용할 기본 데이터 */
  fallbackData?: Record<string, unknown>[];
  // `datatableId` / `elementId` (legacy DataTable store consumer 등록) 는 ADR-152 Phase 5 에서
  //   제거 — 소비처 0 (G0). collection 참조는 dataBinding (v2 collectionId) 하나.
}

/**
 * useCollectionData 반환값
 */
export interface UseCollectionDataResult {
  /** 가져온 데이터 배열 */
  data: Record<string, unknown>[];
  /** 로딩 상태 */
  loading: boolean;
  /** 에러 메시지 (없으면 null) */
  error: string | null;
  /** 데이터 재로드 */
  reload: () => void;
  /** 캐시 삭제 (이 바인딩의 캐시만 삭제) */
  clearCache: () => void;
  /** DataTable 스키마 정보 (Field 자동 생성용) */
  schema?: SchemaField[];
  /** ADR-313 — the collection's key field id (the items' key). */
  keyField?: string;
  /** 정렬 함수 */
  sort?: (descriptor: {
    column: string;
    direction: "ascending" | "descending";
  }) => void;
  /** 필터 텍스트 */
  filterText?: string;
  /** 필터 텍스트 설정 */
  setFilterText?: (text: string) => void;
  /** 더 많은 데이터 로드 (페이지네이션) */
  loadMore?: () => void;
  /** 더 로드할 데이터가 있는지 여부 */
  hasMore?: boolean;
}

// ============================================
// Service Interfaces (for DI)
// ============================================

/**
 * DataTable 서비스 인터페이스
 */
export interface DataTableService {
  /** DataTable 상태 조회 (id · name) */
  getDataTableState: (datatableId: string) => CollectionState | undefined;
  /** DataTable 목록 조회 */
  getDataTables: () => DataTableDefinition[];
  // addConsumer / removeConsumer / loadDataTable (legacy DataTable store 소비자 등록) 는
  //   ADR-152 Phase 5 에서 제거 — 호출처 0.
}

/**
 * API Endpoint 서비스 인터페이스
 */
export interface ApiEndpointService {
  /** API Endpoint 목록 조회 */
  getApiEndpoints: () => ApiEndpointDefinition[];
  /** API Endpoint 실행 */
  executeApiEndpoint?: (
    endpointId: string,
    signal?: AbortSignal,
  ) => Promise<unknown>;
  /**
   * ADR-281 Decision 5 — a Form's submit: one request per call with the body (no sharing), success
   * = `response.ok` (`submitCollectionEndpoint`).
   */
  submitApiEndpoint?: (
    endpointId: string,
    body: unknown,
    signal?: AbortSignal,
  ) => Promise<unknown>;
}

/**
 * Mock API 서비스 인터페이스
 */
export interface MockApiService {
  /** Mock API 함수 */
  mockFetch?: (
    endpoint: string,
    params?: Record<string, unknown>,
  ) => Promise<unknown>;
}

/**
 * Collection Data 서비스 컨텍스트
 */
export interface CollectionDataServices {
  /** DataTable 서비스 */
  dataTableService?: DataTableService;
  /** API Endpoint 서비스 */
  apiEndpointService?: ApiEndpointService;
  /** Mock API 서비스 */
  mockApiService?: MockApiService;
}

// ============================================
// AsyncListLoadOptions (from react-stately)
// ============================================

/**
 * React Stately의 AsyncListLoadOptions 대체 타입
 */
export interface AsyncListLoadOptions {
  signal: AbortSignal;
  cursor?: string;
  filterText?: string;
}

// ============================================
// PropertyDataBinding (for Builder components)
// ============================================

/**
 * 데이터 갱신 모드 — **read 호환 전용 (오소링 UI 제거됨, 2026-07-24)**.
 *
 * **Why 제거**: (1) RAC/RSP 어느 collection 레퍼런스에도 "갱신 주기" 개념이 없다
 * (RAC 비동기 표면은 `useAsyncList` 의 load/loadMore/reload/sort + loadingState/
 * onLoadMore 뿐) → D2 기준 RSP 미규정 prop. (2) 유일한 소비처인 `useCollectionData`
 * auto-refresh effect 가 `if (!isApiBinding) return` 로 시작하는데, ADR-159 P4b 로
 * 오소링이 `source:"dataTable"` 고정이라 신규 바인딩은 항상 실행 0. (3) `"onMount"`
 * 는 api 바인딩에서조차 소비처 0건 (effect 가 `"interval"` 만 분기).
 *
 * 기존 저장 문서의 값은 편집 시에도 보존한다 (builder `PropertyDataBinding` 의
 * `handleNameChange` 가 `value?.refreshMode` 를 그대로 재기록). 타입·필드·소비
 * effect 물리 제거는 api 바인딩 잔존 문서 실측이 필요하므로 ADR-159 P4c 의 G4
 * 게이트와 함께 처리.
 */
export type RefreshMode = "manual" | "onMount" | "interval";

/**
 * Property Data Binding 값 — 인스펙터 `kind:"binding"` 필드의 wire 형상.
 *
 * `DataBinding`(canonical collection 바인딩)과 다른, 더 단순한 표현이다.
 * 이 shape 의 **정본은 여기 하나**다 — builder 의
 * `components/property/CollectionBinding.tsx` 는 이것을 `DataBindingValue`
 * 로 재수출하기만 한다 (종전에는 같은 shape 를 양쪽에 각각 선언했고, ADR-159
 * 의 read-호환 근거 주석이 builder 쪽에만 실려 있어 shared 사본을 보는 쪽은
 * 그 계약을 알 수 없었다).
 */
export interface PropertyDataBinding {
  /**
   * 바인딩 소스 타입.
   *
   * **ADR-159 P4b (2026-07-24)**: 오소링(신규 기록)은 `"dataTable"` 단일 —
   * composition 의 데이터 방향은 모든 동적·정적 데이터를 collection 방식
   * (ADR-132 계보)으로 처리한다. `"api" | "variable" | "route"` 는 기존 저장
   * 문서 read 호환용 잔존 타입 (runtime dispatch 는 P4c 에서 소비처 0 확증 후
   * 정리 — G4 게이트).
   */
  source: "dataTable" | "api" | "variable" | "route";
  /**
   * v2 (ADR-152): 안정 참조 — `DataTable.id` / `ApiEndpoint.id`. resolve 는
   * `resolveBoundCollection` 이 id 우선 · `name` fallback 으로 한다. 기존 문서는
   * 로드만으로 재직렬화하지 않고 (HC4) Inspector 편집 commit 시 채워진다.
   */
  collectionId?: string;
  /** 소스 이름 — v1 잔존 참조 · 표시용. `collectionId` 부재 시에만 resolve 에 쓴다. */
  /**
   * ADR-310 Decision 2 — the panel's choice for a list that already holds items when it is first
   * bound: `template` (default) keeps its first item as the rows' template and removes the rest,
   * `keep` keeps them all static and repeats a copy after them. A command input only — the
   * document's binding never stores it (`catalogBindingRef`).
   */
  rowTemplateMode?: "template" | "keep";
  /**
   * ADR-343 Decision 2 — a command input like `rowTemplateMode`: connect as the related list of the
   * item around the list — the referencing collection's reference field `fieldId` equals the outer
   * item's field `rowFieldId` (`!row.<rowFieldId>`). The binding stores the condition as its view,
   * never this.
   */
  related?: { fieldId: string; rowFieldId: string };
  name: string;
  /**
   * v2 (ADR-152): 역할별 컬럼 매핑 — 값은 `fieldId` (v2.1, `resolveField` 가 key
   * fallback). 미지정 시 기존 휴리스틱. 텍스트 표시 (label/description) 는 ADR-159
   * `{field}` 템플릿이 정본이라 신규 오소링은 `value` / `icon` 만 노출한다 — 두 텍스트
   * 필드는 legacy 판독 호환용.
   */
  fieldMap?: {
    label?: string;
    value?: string;
    description?: string;
    icon?: string;
    /** `useTreeData.getChildren` — the field holding an item's child items (a bound Tree). */
    children?: string;
    /** Flat Tree rows: the hierarchy's field (ADR-351 — a reference to the same table). */
    parentId?: string;
    /**
     * ADR-322 Phase 4 (사용자 결정 5) — a Cascader level item's own table: the field holding the key
     * of the level above's item (its rows stand under that item).
     */
    levelParent?: string;
    /**
     * S2 `disabledKeys` by a data field (부록 D.3 2단계, 2026-11-23): a boolean field — `true`
     * disables the row's item (`CATALOG_DATA_DISABLED_TYPES`).
     */
    disabled?: string;
    /**
     * S2 `isDateUnavailable` from data (부록 D.3 2단계, 2026-11-23): a date component's 「Unavailable
     * date」 field — each row's date (`unavailableEnd`: to the period's end) can't be picked.
     */
    unavailable?: string;
    unavailableEnd?: string;
    /**
     * ADR-323 — the date-axis roles (`collections/dateAxisRoles.ts` — one table for Timeline ·
     * EventCalendar · Gantt): the start · end (exclusive) · all-day · title · color / status ·
     * resource · progress · predecessors fields.
     */
    start?: string;
    end?: string;
    allDay?: string;
    title?: string;
    color?: string;
    resource?: string;
    progress?: string;
    predecessors?: string;
    baselineStart?: string;
    baselineEnd?: string;
    readOnly?: string;
    draggable?: string;
    resizable?: string;
    recurrence?: string;
    recurringEventId?: string;
    originalStart?: string;
  };
  /**
   * 데이터 경로 — **read 호환 전용 (오소링 UI 제거됨, 2026-07-24)**.
   *
   * **Why 제거**: 실제 해석기는 `preview/hooks/useDataSource.ts` 의
   * `useDataBinding` 하나뿐인데 그 모듈이 import 0건(dead)이다. 살아있는
   * 소비처는 `useCollectionDataCache.createCacheKey` 의 캐시 키 문자열뿐 —
   * 값을 바꿔도 캐시만 무효화되고 로드 데이터는 불변. 실제 행 read 경로
   * (`readDataBindingRows`, Skia projection + DOM 공통)와 `useCollectionData`
   * 는 `source`/`name` 만 읽는다.
   *
   * 계약상으로도 어긋난다: `kind:"binding"` 은 collection 컴포넌트 전용이라
   * 결과가 항상 **행 배열**인데 `items[0].name` 은 단일 값 드릴다운 문법이다.
   * 행 안에서 필드를 고르는 일은 ADR-159 `{field}` 템플릿(경로 접근 + 포맷)이
   * 담당한다.
   *
   * 필드는 캐시 키 호환을 위해 유지하고, 기존 값은 컬렉션 변경 시에도 보존한다.
   */
  path?: string;
  /**
   * ADR-341 Decision 4 — 「rows are the choices of this field」 (a field id without its prefix): a Select ·
   * ComboBox · RadioGroup · ListBox · TagGroup lists the field's active choices. Never with `key`.
   */
  options?: string;
  /**
   * `useListData.getItem(key)` — 한 항목만: 리터럴 key 또는 `{{ }}` 템플릿 (`{{ params.id }}` · 변수).
   * 없으면 항목 전부. 컨테이너의 자손은 그 항목의 필드 (`{name}`) 를 읽는다.
   */
  key?: string;
  /** 기본값 */
  defaultValue?: unknown;
  /** 갱신 모드 (기본: manual) */
  refreshMode?: RefreshMode;
  /** 갱신 간격 (ms, interval 모드에서 사용) */
  refreshInterval?: number;
}

/**
 * `PropertyDataBinding` 의 별칭.
 *
 * @deprecated 로 표시하지 않는다 — 실측상 collection 컴포넌트 13종
 * (`ListBox`/`Select`/`Menu`/`Table`/`Tabs`/`TagGroup`/`GridList`/`ComboBox`/
 * `Breadcrumbs`/`RadioGroup`/`CheckboxGroup`/`ToggleButtonGroup`/`Tree`)의
 * `dataBinding` prop 과 builder 인스펙터가 **이 이름으로만** 소비한다. builder
 * 인스펙터는 이 별칭으로 import 한다 (편집 UI 컴포넌트는 `CollectionBinding`).
 */
export type DataBindingValue = PropertyDataBinding;
