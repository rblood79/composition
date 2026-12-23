/**
 * dataCheck — 「데이터 점검」 화면의 줄을 만드는 순수 집계 (사용자 결정 2026-12-19, 시안 1).
 *
 * 한 줄 = 객체 (표 · 필드) · 문제 값 · 사유 · 고칠 자리. 판정은 새로 만들지 않고 이미 있는 읽기를
 * 한 곳에서 모은다 — 관계 제약 (`relationDiagnostics`), 선언한 key 의 빈 값 · 중복 (`keyCountsOf`),
 * 한계의 단위 · 참조 불일치 (`limitReaderOf`). 확정 판정은 받은 행이 일부여도 확정이고 (중복 ·
 * 단위 불일치는 본 행만으로 틀림), 없음 · 성공은 데이터 범위가 모자라면 「미확인」 이다.
 *
 * 한 번 계산해 화면 · 표 목록 배지가 같이 쓴다 (`useDataCheck`) — 줄마다 다시 계산하지 않는다.
 */
import type { DataTable } from "../../../../types/builder/data.types";
import { catalogRelationDiagnostics } from "../../../../../../../packages/shared/src/catalog/runtime/relationCheck";
import { relationRowsSnapshot } from "../../../../../../../packages/shared/src/collections/relationConstraints";
import { catalogLimitCheckInputs } from "../../../../../../../packages/shared/src/catalog/runtime/dataBinding";
import {
  computedRowSource,
  formulaCellErrors,
} from "../../../../../../../packages/shared/src/collections/formula/compute";
import { fieldReferenceOf } from "../../../../../../../packages/shared/src/collections/fieldReference";
import { keyCountsOf } from "../grid/DataGrid.runtime";

export type DataCheckCode =
  | "required"
  | "missing"
  | "ambiguous"
  | "minimum"
  | "maximum"
  | "overlap"
  | "period"
  | "complete"
  | "cycle"
  | "keyEmpty"
  | "keyShared"
  | "keyIncomplete"
  | "unit"
  | "limitAmbiguous"
  | "limitIncomplete";

/** The codes whose reason text is the relation's (`relation.code.*`); the rest are `dataCheck.code.*`. */
export const RELATION_CHECK_CODES: ReadonlySet<DataCheckCode> = new Set([
  "required",
  "missing",
  "ambiguous",
  "minimum",
  "maximum",
  "overlap",
  "period",
  "complete",
  "cycle",
]);

export interface DataCheckPlace {
  readonly collectionId: string;
  /** The field to open (its id). */
  readonly fieldId?: string;
  /** The row to show — its key value in `collectionId` (the declared key, else `id`). */
  readonly rowKey?: string;
  /** An address in the sample grid, backed by the exact row that was checked. */
  readonly rowIndex?: number;
  readonly row?: Readonly<Record<string, unknown>>;
}

export interface DataCheckItem {
  readonly id: string;
  readonly status: "violation" | "unknown";
  readonly code: DataCheckCode;
  /** The table the line is filed under — the owner of the rule. */
  readonly collectionId: string;
  readonly fieldId?: string;
  /** The value that is wrong, as text. `undefined` = no one value; `""` = an empty cell. */
  readonly value?: string;
  /** How many rows the line stands for (a key shared by N rows · N rows with an empty key). */
  readonly count?: number;
  /** Where the fix is made. */
  readonly place: DataCheckPlace;
}

export interface DataCheckCounts {
  violation: number;
  unknown: number;
}

export interface DataCheckResult {
  readonly items: readonly DataCheckItem[];
  /** Checks that passed — a rule whose whole data was read and found nothing. */
  readonly valid: number;
  readonly counts: ReadonlyMap<string, DataCheckCounts>;
  readonly violation: number;
  readonly unknown: number;
}

/** Rows read per table for the per-row limit check (an API's received rows can be many). */
const LIMIT_ROW_CAP = 5000;

const raw = (id: string) =>
  id.replace(/^data:collection:/, "").replace(/^data:field:/, "");

const text = (value: unknown): string =>
  value === undefined || value === null ? "" : String(value);

type CheckSnapshot = ReturnType<typeof relationRowsSnapshot>;
type CheckField = DataTable["schema"][number];

function placeAt(
  table: DataTable,
  field: CheckField,
  snapshot: CheckSnapshot,
  index?: number,
): DataCheckPlace {
  const base = { collectionId: table.id, fieldId: field.id ?? field.key };
  if (
    index === undefined ||
    !table.useMockData ||
    snapshot.rows !== table.mockData
  )
    return base;
  const row = table.mockData[index];
  return row === undefined ? base : { ...base, rowIndex: index, row };
}

/**
 * ADR-350 Decision 7 — the API tables whose rows the Builder knows are the whole answer (one run's
 * end, or 「Read all」 — `runtimeReads`): their rows as a whole snapshot (`referenceRows` with no
 * `partial`), which the relation · key · limit readers judge as they judge a sample table's.
 */
export function withWholeRows(
  tables: readonly DataTable[],
  whole: ReadonlySet<string>,
): DataTable[] {
  return tables.map((table) =>
    !table.useMockData && table.runtimeData && whole.has(table.id)
      ? ({
          ...table,
          referenceRows: { rows: table.runtimeData, partial: false },
        } as DataTable)
      : table,
  );
}

export function dataCheck(
  tables: readonly DataTable[],
  timeZone: string,
  lineCap = 200,
): DataCheckResult {
  const steps = dataCheckSteps(tables, timeZone, lineCap);
  let next = steps.next();
  while (!next.done) next = steps.next();
  return next.value;
}

/** The same aggregation as the synchronous entry point, yielding at table boundaries. */
export function* dataCheckSteps(
  tables: readonly DataTable[],
  timeZone: string,
  lineCap = 200,
): Generator<void, DataCheckResult> {
  const items: DataCheckItem[] = [];
  const counts = new Map<string, DataCheckCounts>();
  const totals = { violation: 0, unknown: 0 };
  let valid = 0;
  const byId = new Map(tables.map((table) => [raw(table.id), table]));
  const snapshots = new Map(
    tables.map((table) => [table, relationRowsSnapshot(table)]),
  );
  const indexes = new WeakMap<
    readonly unknown[],
    Map<string, Map<string, number>>
  >();
  const add = (
    collectionId: string,
    status: DataCheckItem["status"],
    detail: () => Omit<DataCheckItem, "id" | "collectionId" | "status">,
  ) => {
    const held = counts.get(collectionId) ?? { violation: 0, unknown: 0 };
    held[status] += 1;
    counts.set(collectionId, held);
    if (totals[status]++ < lineCap)
      items.push({
        id: String(items.length),
        status,
        collectionId,
        ...detail(),
      });
  };
  const firstIndexes = (snapshot: CheckSnapshot, field: CheckField) => {
    let fields = indexes.get(snapshot.rows);
    if (!fields) {
      fields = new Map();
      indexes.set(snapshot.rows, fields);
    }
    let index = fields.get(field.key);
    if (!index) {
      index = new Map();
      for (const [at, row] of snapshot.rows.entries()) {
        const key = text((row as Record<string, unknown>)[field.key]);
        if (!index.has(key)) index.set(key, at);
      }
      fields.set(field.key, index);
    }
    return index;
  };

  // The shared input resolver sees the same observed API rows and retains their partial status.
  let limitSources: Parameters<typeof catalogLimitCheckInputs>[1] | undefined;
  for (const table of tables) {
    if (table.system === "pages") continue;
    const snapshot = snapshots.get(table)!;
    const { rows } = snapshot;
    const rowAt = (index: number) =>
      rows[index] as Record<string, unknown> | undefined;
    const fieldOf = (id: string) =>
      table.schema.find((field) => raw(field.id ?? field.key) === raw(id));

    for (const diagnostic of catalogRelationDiagnostics(
      table,
      tables,
      timeZone,
    )) {
      if (diagnostic.status === "valid") {
        valid += 1;
        continue;
      }
      add(table.id, diagnostic.status, () => {
        const field = fieldOf(diagnostic.field);
        const reference = field && fieldReferenceOf(field);
        const target = reference && byId.get(reference.collectionId);
        const targetKey = target?.schema.find(
          (field) => (field.id ?? field.key) === diagnostic.targetField,
        );
        const targetSnapshot = target && snapshots.get(target);
        const onTarget = diagnostic.at === "target" && diagnostic.row !== "";
        const sourceIndex =
          diagnostic.at === "source" ? diagnostic.index : undefined;
        const sourceRow =
          sourceIndex !== undefined ? rowAt(sourceIndex) : undefined;
        const value = diagnostic.path
          ? diagnostic.path.join(" → ")
          : sourceRow
            ? text(sourceRow[field?.key ?? ""])
            : onTarget
              ? diagnostic.row
              : undefined;

        let place = field
          ? placeAt(table, field, snapshot, sourceIndex)
          : { collectionId: table.id, fieldId: diagnostic.field };
        if (
          onTarget &&
          target &&
          targetKey &&
          targetSnapshot &&
          target.system !== "pages" &&
          target.useMockData &&
          targetSnapshot.rows === target.mockData
        ) {
          const index = diagnostic.index;
          if (index !== undefined)
            place = placeAt(target, targetKey, targetSnapshot, index);
        }
        return {
          code: diagnostic.code,
          fieldId: field?.id ?? diagnostic.field,
          ...(value !== undefined ? { value } : {}),
          ...(diagnostic.count !== undefined
            ? { count: diagnostic.count }
            : {}),
          place,
        };
      });
    }

    const keyField = table.keyField ? fieldOf(table.keyField) : undefined;
    if (keyField) {
      const { empty, counts: held } = keyCountsOf(
        rows as readonly Record<string, unknown>[],
        keyField.key,
      );
      let shared = false;
      for (const [value, count] of held) {
        if (count < 2) continue;
        shared = true;
        add(table.id, "violation", () => ({
          code: "keyShared",
          fieldId: keyField.id,
          value,
          count,
          place: placeAt(
            table,
            keyField,
            snapshot,
            firstIndexes(snapshot, keyField).get(value),
          ),
        }));
      }
      if (empty > 0) {
        add(table.id, "violation", () => ({
          code: "keyEmpty",
          fieldId: keyField.id,
          value: "",
          count: empty,
          place: placeAt(
            table,
            keyField,
            snapshot,
            firstIndexes(snapshot, keyField).get(""),
          ),
        }));
      }
      if (!snapshot.complete) {
        add(table.id, "unknown", () => ({
          code: "keyIncomplete",
          fieldId: keyField.id,
          place: placeAt(table, keyField, snapshot),
        }));
      } else if (empty === 0 && !shared) valid += 1;
    }

    const limited = table.schema.filter((field) => field.limit);
    if (limited.length > 0) {
      limitSources ??= tables.map((source) => {
        if (source.useMockData) return source;
        const { rows, complete } = snapshots.get(source)!;
        const withReferences: Parameters<typeof catalogLimitCheckInputs>[0] =
          source;
        const loaded =
          source.runtimeData === rows ||
          withReferences.referenceRows?.rows === rows;
        return {
          ...source,
          runtimeData: rows as DataTable["runtimeData"],
          referenceRows: {
            ...(loaded ? { rows } : {}),
            partial: !complete,
          },
        };
      });
      const {
        rows: prepared,
        schema,
        read,
      } = catalogLimitCheckInputs(table, limitSources, LIMIT_ROW_CAP);
      const ownIndexes = new Map(
        rows.slice(0, LIMIT_ROW_CAP).map((row, index) => [row, index]),
      );
      const checked = prepared.flatMap((row) => {
        if (row === null || typeof row !== "object") return [];
        const index = ownIndexes.get(computedRowSource(row));
        return index === undefined ? [] : [{ row, index }];
      });
      for (const field of limited) {
        const value = schema.find(
          (item) => item.id === raw(field.id ?? field.key),
        );
        if (!value) continue;
        let bad = false;
        let incomplete =
          !snapshot.complete ||
          rows.length > LIMIT_ROW_CAP ||
          checked.length !== rows.length;
        for (const { row, index } of checked) {
          const reading = read(row, value);
          const reason = reading?.outcome.reason;
          if (reading?.pending || formulaCellErrors(row)) incomplete = true;
          if (reason !== "unit" && reason !== "ambiguous") continue;
          bad = true;
          add(table.id, "violation", () => {
            const units = reading?.outcome.units;
            return {
              code: reason === "unit" ? "unit" : "limitAmbiguous",
              fieldId: field.id,
              value:
                reason === "unit" && units
                  ? `${units[0] || "—"} ≠ ${units[1] || "—"}`
                  : text((row as Record<string, unknown>)[field.key]),
              place: placeAt(table, field, snapshot, index),
            };
          });
        }
        if (incomplete) {
          add(table.id, "unknown", () => ({
            code: "limitIncomplete",
            fieldId: field.id,
            place: placeAt(table, field, snapshot),
          }));
        } else if (!bad) valid += 1;
      }
    }
    yield;
  }

  return { items, valid, counts, ...totals };
}
