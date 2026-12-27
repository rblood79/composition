// record 에서 보이는 상태 변수 목록 — stateTemplate.ts 와 inputVariable.ts 가 같이 읽는다.
// stateTemplate.ts 에 두면 두 파일이 서로를 import 한다.
import { type RuntimeScope } from "../../state/runtimeState";
import {
  type VariableDef,
  type VariableDefType,
} from "../../state/variable.types";
import type { CatalogGraph } from "../document/graph";
import type { EntryId, StateVariableEntry, ValueType } from "../document/types";

/** A project variable's reference in the catalog document (`data:variable:<id>`). */
export const PROJECT_VARIABLE = "data:variable:";

/** One variable a record sees, with the scope its value lives in. */
export interface CatalogVisibleState {
  /** The `stateVariable` record id, or a project variable's `data:variable:<id>`. */
  id: string;
  name: string;
  type: VariableDefType;
  defaultValue?: unknown;
  scope: RuntimeScope;
  /**
   * ADR-294 — a component's input variable read where it sits (the instance's value): wins over
   * the runtime value and the default.
   */
  derived?: () => { value: unknown } | undefined;
}

/** The part of a record the chain reads. */
export interface CatalogStateRecord {
  readonly id: string;
  readonly sourceId: string;
  readonly parentId: string;
  readonly collapsedSourceIds?: readonly string[];
}

export function ownedVariables(
  graph: CatalogGraph,
  ownerId: string,
): StateVariableEntry[] {
  const out: StateVariableEntry[] = [];
  for (const id of graph.referrersOf(ownerId)) {
    const entry = graph.getEntry(id);
    if (entry?.kind === "stateVariable" && entry.ownerId === ownerId)
      out.push(entry);
  }
  return out;
}

/** A catalog value type in the shared variable model (structured values are arrays). */
/** A document variable's default: a structured one's `""` is nothing yet (`null`). */
export function documentDefault(variable: {
  valueType: ValueType | "object" | "array" | "date";
  defaultValue: unknown;
}): unknown {
  return (variable.valueType === "object" || variable.valueType === "array") &&
    variable.defaultValue === ""
    ? null
    : variable.defaultValue;
}

export function variableType(
  type: ValueType | "object" | "array" | "date",
): VariableDefType {
  if (
    type === "numberRange" ||
    type === "labeledValue" ||
    type === "labeledFormat"
  )
    return "object";
  if (
    type === "selectionCount" ||
    type === "avatarSize" ||
    type === "avatarGroupSize"
  )
    return "number";
  if (type === "selectionKeys" || type === "autoFocus") return type;
  if (type === "object" || type === "array" || type === "date") return type;
  // (ADR-309: a Calendar's value is a date variable's ISO text; a range is an object of two.)
  if (type === "calendarValue") return "date";
  if (type === "dateRange") return "object";
  // (S2 체크리스트 부록 D.3 — a field's validation rules: a list of its own.)
  if (type === "validationRules") return "array";
  // (S2 체크리스트 부록 D.3 — a date component's unavailable weekdays · dates.)
  if (type === "unavailableDates") return "object";
  // (ADR-320 — a filter bar's start tree · its named sets.)
  if (type === "filterQuery") return "object";
  if (type === "filterPresets") return "array";
  // (ADR-328 — a Chart's mark layers.)
  if (type === "chartLayers" || type === "chartTooltipFields") return "array";
  return type === "string[]" || type === "items"
    ? "array"
    : type === "slot"
      ? "string"
      : // (ADR-257 Column widths are no variable type: a state variable is a scalar of its own.)
        type === "columnSize" ||
          type === "columnStaticSize" ||
          // (ADR-258: nor a RAC color — a state variable of its own is a string.)
          type === "racColor" ||
          // (ADR-308: nor a Picker value — a single Select's is its key, a string.)
          type === "selectionValue" ||
          // (ADR-352: nor a stored file's reference — it is not a variable's to hold.)
          type === "assetRef"
        ? "string"
        : // (ADR-256 Phase 9: nor a calendar duration · number format — objects of their own.)
          type === "calendarDuration" || type === "numberFormat"
          ? "object"
          : type;
}

/**
 * The variables a record sees, nearest first: the element variables of every node on its record
 * chain (each owner's value lives under the record that draws it — two instances keep their own
 * values), its page's, then the project's.
 */
export function catalogRecordVariables(
  graph: CatalogGraph,
  record: CatalogStateRecord,
  get: (id: string) => CatalogStateRecord | undefined,
  pageId: EntryId<"page"> | undefined,
  projectVariables: readonly VariableDef[],
): CatalogVisibleState[] {
  const out: CatalogVisibleState[] = [];
  const seen = new Set<string>();
  for (
    let cursor: CatalogStateRecord | undefined = record;
    cursor && !seen.has(cursor.id);
    cursor = get(cursor.parentId)
  ) {
    seen.add(cursor.id);
    const instanceKey = cursor.id;
    for (const sourceId of [
      cursor.sourceId,
      ...(cursor.collapsedSourceIds ?? []),
    ])
      for (const variable of ownedVariables(graph, sourceId))
        out.push({
          id: variable.id,
          name: variable.name,
          type: variableType(variable.valueType),
          defaultValue: documentDefault(variable),
          scope: { kind: "element", instanceKey },
        });
  }
  if (pageId)
    for (const variable of ownedVariables(graph, pageId))
      out.push({
        id: variable.id,
        name: variable.name,
        type: variableType(variable.valueType),
        defaultValue: documentDefault(variable),
        scope: { kind: "page", pageId },
      });
  for (const variable of projectVariables)
    out.push({
      id: `${PROJECT_VARIABLE}${variable.id}`,
      name: variable.name,
      type: variable.type,
      defaultValue: variable.defaultValue,
      scope: { kind: "project" },
    });
  return out;
}
