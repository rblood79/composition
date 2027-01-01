/**
 * DataTableEditorPanel 타입 정의
 *
 * DataTablePanel과 함께 사용되는 에디터 패널의 모드 및 상태 타입
 */

/**
 * 에디터 모드 타입
 * - table: DataTable 생성/편집
 * - api: API Endpoint 생성/편집
 * - variable: Variable 생성/편집
 */
export type DataTableEditorMode =
  | { type: "table-create"; projectId: string; connect?: QuickConnectTarget }
  | { type: "table-edit"; tableId: string }
  | { type: "api-create"; projectId: string }
  | { type: "api-edit"; endpointId: string; initialTab?: ApiEditorTab }
  | { type: "variable-create"; projectId: string }
  /**
   * ADR-288 — a variable group's table (edits happen in its rows). `group` = the list column's
   * row: the project's own variables (default) or a page (its page and element variables, read
   * only — edited at their owner).
   */
  | { type: "variables"; projectId: string; group?: VariableGroupId }
  /** 「데이터 점검」 — 프로젝트의 모든 표를 한 화면에서 점검한 결과 (Tables 탭의 본문). */
  | { type: "checks"; projectId: string }
  | null;

/** The Variables list column's rows: `"project"` or a page id. */
export type VariableGroupId = "project" | (string & {});

/**
 * ADR-013 — Properties Data 행에서 연 Creator 의 연결 대상. 직렬화 가능한 식별 정보만 둔다
 * (선택 요소 객체 · onChange 콜백 보관 금지 — 오래된 참조가 새 상태를 덮는다). `binding` 은
 * 진입 시점 스냅샷 (`readCanonicalDataBindingSnapshot`) — 실행 직전과 commit 경계에서 현재
 * 값과 대조해 그 사이 바뀌었으면 무변경 중단한다.
 */
export interface QuickConnectTarget {
  elementId: string;
  pageId: string | null;
  elementType: string;
  /** 표시용 — customId 우선, 없으면 type */
  elementLabel: string;
  /** A Chart's kind (ADR-355 — the sample tables that fit it). */
  chartType?: string;
  binding: { props?: unknown; extension?: unknown };
}

/**
 * 에디터 탭 타입들
 */
/** API 편집기 탭 — 탭 UI · AI `data.openEndpoint` 의 tab 값 집합이 함께 읽는다. */
export const API_EDITOR_TABS = [
  "params",
  "headers",
  "body",
  "auth",
  "response",
] as const;
export type ApiEditorTab = (typeof API_EDITOR_TABS)[number];

/**
 * 에디터 상태 인터페이스 — ADR-288: 본문이 무엇을 그리는지 (편집 패널 · 필드 패널은 없다 —
 * 열 편집은 머리글 팝오버, `ColumnEditorPopover`).
 */
export interface DataTableEditorState {
  /** 현재 에디터 모드 */
  mode: DataTableEditorMode;
  /**
   * 열린 표에서 가리킬 자리 (「데이터 점검」 의 줄) — 격자가 한 번 읽고 `clearLocate` 로 지운다.
   * `rowKey` 가 있으면 그 행의 칸, 필드뿐이면 그 열의 편집기.
   */
  locate: TableLocate | null;
}

export interface TableLocatePlace {
  fieldId?: string;
  rowKey?: string;
  /** 점검한 샘플 스냅샷 안의 실제 행 순서. */
  rowIndex?: number;
  /** 행의 순서가 바뀌어도 같은 샘플 행을 찾도록 원본 객체를 보존한다. */
  row?: Readonly<Record<string, unknown>>;
}
export interface TableLocate extends TableLocatePlace {
  tableId: string;
  /** 같은 자리를 다시 가리켜도 격자가 다시 읽도록 */
  nonce: number;
}

/**
 * 에디터 액션 인터페이스
 */
export interface DataTableEditorActions {
  /** 일반 활성화 경로 (ADR-212 UI-8) — 아래 open* 은 이것의 얇은 wrapper */
  open: (mode: NonNullable<DataTableEditorMode>) => void;

  // Table
  openTableCreator: (projectId: string, connect?: QuickConnectTarget) => void;
  openTableEditor: (tableId: string, place?: TableLocatePlace) => void;
  /** 「데이터 점검」 — 모든 표의 점검 결과를 본문에 연다. */
  openChecks: (projectId: string) => void;
  /** 격자가 `locate` 를 읽은 뒤 지운다. */
  clearLocate: (nonce?: number) => void;

  // API
  openApiCreator: (projectId: string) => void;
  openApiEditor: (endpointId: string, initialTab?: ApiEditorTab) => void;

  // Variable
  openVariableCreator: (projectId: string) => void;
  /** ADR-288 — a variable group's table in the Data body (default: the project's own). */
  openVariables: (projectId: string, group?: VariableGroupId) => void;

  // Common
  close: () => void;
}

/**
 * 에디터 Store 전체 타입
 */
export type DataTableEditorStore = DataTableEditorState &
  DataTableEditorActions;
