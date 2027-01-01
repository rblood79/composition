/**
 * ADR-013 Quick Connect — the store-free part (ADR-248 4e-7): the precheck result, the Table column
 * plan and its mode, and the run input. The catalog host and the Creator read these; the old
 * store execution (`quickConnect.ts`) re-exports them.
 */
import type { DataOp } from "@composition/shared";
import type { ViewQuery } from "../../../../../../../packages/shared/src/catalog/document/types";
import type {
  DataField,
  DataTableCreate,
} from "../../../../types/builder/data.types";
import type { QuickConnectTarget } from "../types/editorTypes";

export type QuickConnectPrecheck =
  | { ok: true }
  | { ok: false; reason: "missing" | "context" | "binding-changed" };

export interface TableColumnPlan {
  tableId: string;
  /** plain Table 의 TableHeader id · ref instance 는 `<instance>/<origin 안 경로>` (ADR-241) */
  tableHeaderId: string;
  pageId: string | null;
  /** 기존 Column 자식 — 순서 그대로 (instance 는 자기 열 · 없으면 origin 열) */
  existing: { id: string; key: string; label: string }[];
  /** ADR-241 Phase 2 — ref instance Table: 열은 instance 자기 열 (`descendants` mode C) 로 쓴다 */
  instance?: boolean;
}

/** 기존 컬럼 중 새 schema 에 같은 key 가 없는 것 — 실행 전에 사용자에게 보인다 (§4 재연결). */
export function unmatchedColumnKeys(
  plan: TableColumnPlan,
  schema: readonly Pick<DataField, "key">[],
): string[] {
  const keys = new Set(schema.map((f) => f.key));
  return plan.existing.filter((c) => !keys.has(c.key)).map((c) => c.key);
}

export type QuickConnectColumnMode = "none" | "create" | "preserve" | "replace";

/**
 * How the Table's columns meet the new schema. ADR-277 Decision 2 (사용자 결정 3): a Table that
 * has no binding yet (its columns are the palette starter's — Name · Type · Status — or ones the
 * author drew) takes the schema's columns on its first connect (`replace`); a bound Table's
 * reconnect keeps its columns (`preserve`) unless the author asks for the replacement. `hasBinding`
 * is the Table's actual `DataBindingRef` (`target.binding.props` — the snapshot envelope is always
 * an object, Round 2 h1).
 */
export function resolveColumnMode(
  plan: TableColumnPlan | null,
  replaceColumns: boolean,
  hasBinding: boolean,
): QuickConnectColumnMode {
  if (!plan) return "none";
  if (plan.existing.length === 0) return "create";
  if (!hasBinding) return "replace";
  return replaceColumns ? "replace" : "preserve";
}

/** Whether a Quick Connect target already holds a data binding (its first connect is a replace). */
export function targetHasBinding(
  target: Pick<QuickConnectTarget, "binding">,
): boolean {
  return target.binding.props != null;
}

/** ADR-355 — tables to make (none = they are there) and how the target reads one of them. */
export interface QuickConnectMade {
  readonly ops: readonly DataOp[];
  readonly collectionId: string;
  /** Names the history entry of what is made. */
  readonly name: string;
  /** The connected table's fields (a Table's columns). */
  readonly schema: readonly DataField[];
  /** Role → field id. */
  readonly roles: Readonly<Record<string, string>>;
  readonly view?: ViewQuery;
  /** One row's key. */
  readonly itemKey?: string;
  /** A Chart's roles and settings, every one of its kind (`undefined` = none). */
  readonly chart?: Readonly<Record<string, string | string[] | undefined>>;
  /** The item's texts (`{#field}`); those not named let another table's fields go. */
  readonly texts?: Readonly<{ title?: string; description?: string }>;
}

export type ExecuteQuickConnectInput = {
  target: QuickConnectTarget;
  projectId: string;
  /** Table 재연결 — 기존 컬럼을 새 schema 로 전면 교체 (명시적 선택일 때만 true) */
  replaceColumns?: boolean;
} & (
  | { input: DataTableCreate }
  /** Made from the document as it is when called (again if it changed while the engine loaded). */
  | { make: () => QuickConnectMade }
);
