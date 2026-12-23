import { scheduleToday } from "../../../../../../../packages/shared/src/collections/scheduleTimeZone";
/**
 * ADR-343 Decision 6 — a field's 「관련 행 집계」 (the column editor of an existing column): the rows of
 * another collection that point at this one, folded to one value — a count · a sum · a mean … over
 * a field of theirs, kept by 「valid now」 when that collection declares a period. The column becomes
 * derived (read-only, a 「참고」 value computed here — never stored); off clears it. One edit = one
 * `update_field` (one undo). The form carries the common case: one 「field = value」 condition and the
 * order of a first · last; a longer `where` is authored in the document (Code view · AI) and shown
 * as such. A grade · ratio · remaining of a limit (ADR-343 Phase 5) is folded by its closed list only,
 * and a grade's fold carries the grade's choices (so the parent's cell is ordered like them).
 */
import { Button } from "react-aria-components/Button";
import { Section } from "../../../components/panel/Section";
import { PropertySelect } from "../../../components/property/PropertySelect";
import { PropertySwitch } from "../../../components/property/PropertySwitch";
import { relatedCollectionsOf } from "../../../../../../../packages/shared/src/collections/relatedCollections";
import { fieldReferenceOf } from "../../../../../../../packages/shared/src/collections/fieldReference";
import {
  CATALOG_ROLLUP_FNS,
  type CatalogFieldRollup,
  type CatalogRollupFn,
} from "../../../../../../../packages/shared/src/catalog/document/types";
import type { ViewConditionGroup } from "../../../../../../../packages/shared/src/catalog/document/types";
import { PropertyInput } from "../../../components/property/PropertyInput";
import { PropertySegment } from "../../../components/property/PropertySegment";
import { rollupFnLabelKey, rollupFnsFor } from "./fieldLimit";
import { useDataStore } from "../../../stores/data";
import type { DataField } from "../../../../types/builder/data.types";

/** The one condition the form writes: `field = value` (the rows whose field holds that value). */
const ONE_WHERE_ID = "rollup-where";
const oneWhere = (field: string, value: unknown): ViewConditionGroup => ({
  id: ONE_WHERE_ID,
  op: "and",
  items: [
    {
      id: "rollup-where-1",
      fields: [[`data:field:${field}`]],
      op: "equals",
      value: value as never,
    },
  ],
});
/** The `field = value` the form wrote (or shows) — undefined = a longer or other condition. */
function readOneWhere(
  where: ViewConditionGroup | undefined,
): { field: string; value: unknown } | undefined {
  const item = where?.items.length === 1 ? where.items[0] : undefined;
  if (!item || !("fields" in item) || item.op !== "equals") return undefined;
  const path = item.fields[0];
  if (item.fields.length !== 1 || path?.length !== 1) return undefined;
  return {
    field: String(path[0]).replace(/^data:field:/, ""),
    value: item.value,
  };
}

const NUMBER_FNS = new Set<CatalogRollupFn>([
  "count",
  "sum",
  "mean",
  "median",
  "uniqueCount",
]);

export function FieldRollupSection({
  collectionId,
  field,
  dt,
  patchField,
}: {
  collectionId: string;
  field: DataField;
  dt: (key: string) => string;
  patchField: (patch: Record<string, unknown>) => Promise<unknown>;
}) {
  const collections = useDataStore((state) => state.collections);
  const table = collections.get(collectionId);
  const related = table
    ? relatedCollectionsOf([...collections.values()], table, (kind) =>
        dt(`hierarchy.child.${kind}`),
      )
    : [];
  const rollup = field.rollup;
  if (!rollup && !related.length) return null;
  const fromKey = (item: { collectionId: string; field: { id: string } }) =>
    `${item.collectionId}|${item.field.id}`;
  const current = rollup
    ? related.find(
        (item) =>
          item.collectionId ===
            rollup.from.collectionId.replace(/^data:collection:/, "") &&
          item.field.id === rollup.from.field.replace(/^data:field:/, ""),
      )
    : undefined;
  const child = current ? collections.get(current.collectionId) : undefined;
  const childFields = (child?.schema ?? []).filter(
    (item) => item.id && !item.rollup && !fieldReferenceOf(item),
  );
  const inputOf = (id: string | undefined) =>
    childFields.find((item) => item.id === id);
  const write = (next: CatalogFieldRollup, inputType?: string) => {
    const input = inputOf(next.field);
    const result = NUMBER_FNS.has(next.fn)
      ? "number"
      : (input?.type ?? inputType ?? "string");
    // (A grade's least · most · first · last is a grade: it carries the grade's choices, so the
    //  parent's cell is a choice field — ordered, coloured like the child's. Folded to a number or
    //  a count it does not; leaving a grade input takes them off.)
    const grade =
      input?.limitPart?.part === "level" &&
      (next.fn === "min" ||
        next.fn === "max" ||
        next.fn === "first" ||
        next.fn === "last");
    const wasGrade = inputOf(rollup?.field)?.limitPart?.part === "level";
    return patchField({
      rollup: next,
      type: result,
      ...(grade && input?.options
        ? { options: input.options }
        : wasGrade
          ? { options: null }
          : {}),
    });
  };
  const start = (): CatalogFieldRollup | undefined => {
    const first = related[0];
    return first
      ? {
          from: { collectionId: first.collectionId, field: first.field.id },
          fn: "count",
        }
      : undefined;
  };
  const periods = child?.periods ?? [];
  return (
    <Section
      id="datatable-field-rollup"
      title={dt("rollup.title")}
      collapsible={false}
      className="datatable-field-rollup"
    >
      <div className="fieldset-row" data-wide>
        <PropertySwitch
          label={dt("rollup.on")}
          isSelected={!!rollup}
          onChange={(on) => {
            if (!on) void patchField({ rollup: null });
            else {
              const first = start();
              if (first) void write(first);
            }
          }}
        />
      </div>
      {rollup && current ? (
        <>
          <div className="fieldset-row" data-wide>
            <PropertySelect
              label={dt("rollup.from")}
              value={fromKey({ ...current, field: current.field })}
              optionValueMode="literal"
              translateOptions={false}
              options={related.map((item) => ({
                value: fromKey(item),
                label: `${item.name} · ${item.collectionName}.${item.field.key}`,
              }))}
              onChange={(value) => {
                const [collection, fieldId] = value.split("|");
                void write({
                  from: { collectionId: collection!, field: fieldId! },
                  fn: "count",
                });
              }}
            />
          </div>
          <div className="fieldset-row" data-wide>
            <PropertySelect
              label={dt("rollup.fn")}
              value={rollup.fn}
              optionValueMode="literal"
              translateOptions={false}
              options={(inputOf(rollup.field)
                ? rollupFnsFor(inputOf(rollup.field))
                : CATALOG_ROLLUP_FNS
              ).map((fn) => ({
                value: fn,
                label: dt(rollupFnLabelKey(fn, inputOf(rollup.field))),
              }))}
              onChange={(fn) => {
                const next = fn as CatalogRollupFn;
                // (A fold other than a count needs an input the fold may read: the first that does.)
                const input =
                  next === "count"
                    ? undefined
                    : inputOf(rollup.field) &&
                        rollupFnsFor(inputOf(rollup.field)).includes(next)
                      ? rollup.field
                      : childFields.find((item) =>
                          rollupFnsFor(item).includes(next),
                        )?.id;
                void write({
                  ...rollup,
                  fn: next,
                  ...(input ? { field: input } : {}),
                  ...(next === "count" ? { field: undefined } : {}),
                } as CatalogFieldRollup);
              }}
            />
          </div>
          {rollup.fn !== "count" ? (
            <div className="fieldset-row" data-wide>
              <PropertySelect
                label={dt("rollup.field")}
                value={rollup.field ?? ""}
                optionValueMode="literal"
                translateOptions={false}
                options={childFields.map((item) => ({
                  value: item.id!,
                  label: item.key,
                }))}
                onChange={(input) => {
                  // (A fold the new input does not take — a sum of a grade — falls to its first.)
                  const allowed = rollupFnsFor(inputOf(input));
                  void write({
                    ...rollup,
                    field: input,
                    fn: allowed.includes(rollup.fn) ? rollup.fn : allowed[0]!,
                  });
                }}
              />
            </div>
          ) : null}
          {rollup.fn === "first" || rollup.fn === "last" ? (
            <>
              <div className="fieldset-row" data-wide>
                <PropertySelect
                  label={dt("rollup.orderBy")}
                  value={rollup.orderBy?.field ?? ""}
                  optionValueMode="literal"
                  translateOptions={false}
                  options={[
                    { value: "", label: dt("rollup.orderBy.none") },
                    ...childFields.map((item) => ({
                      value: item.id!,
                      label: item.key,
                    })),
                  ]}
                  onChange={(order) => {
                    const { orderBy: _drop, ...rest } = rollup;
                    void write(
                      order
                        ? {
                            ...rest,
                            orderBy: {
                              field: order,
                              direction:
                                rollup.orderBy?.direction ?? "descending",
                            },
                          }
                        : rest,
                    );
                  }}
                />
              </div>
              {rollup.orderBy ? (
                <div className="fieldset-row" data-wide>
                  <PropertySegment
                    label={dt("rollup.orderDirection")}
                    value={rollup.orderBy.direction}
                    options={[
                      { value: "ascending", label: dt("rollup.ascending") },
                      { value: "descending", label: dt("rollup.descending") },
                    ]}
                    onChange={(direction) =>
                      void write({
                        ...rollup,
                        orderBy: {
                          field: rollup.orderBy!.field,
                          direction: direction as "ascending" | "descending",
                        },
                      })
                    }
                  />
                </div>
              ) : null}
            </>
          ) : null}
          {rollup.where && !readOneWhere(rollup.where) ? (
            <div className="fieldset-row" data-wide>
              <p className="creator-form-hint" role="note">
                {dt("rollup.whereAuthored")}
              </p>
              <Button
                className="control-button"
                onPress={() => {
                  const { where: _drop, ...rest } = rollup;
                  void write(rest);
                }}
              >
                {dt("rollup.whereClear")}
              </Button>
            </div>
          ) : (
            <>
              <div className="fieldset-row" data-wide>
                <PropertySelect
                  label={dt("rollup.where")}
                  value={readOneWhere(rollup.where)?.field ?? ""}
                  optionValueMode="literal"
                  translateOptions={false}
                  options={[
                    { value: "", label: dt("rollup.where.none") },
                    ...childFields.map((item) => ({
                      value: item.id!,
                      label: item.key,
                    })),
                  ]}
                  onChange={(id) => {
                    const { where: _drop, ...rest } = rollup;
                    void write(
                      id ? { ...rest, where: oneWhere(id, "") } : rest,
                    );
                  }}
                />
              </div>
              {readOneWhere(rollup.where) ? (
                <div className="fieldset-row" data-wide>
                  <PropertyInput
                    label={dt("rollup.where.value")}
                    value={String(readOneWhere(rollup.where)!.value ?? "")}
                    onChange={(text) => {
                      const one = readOneWhere(rollup.where)!;
                      const type = inputOf(one.field)?.type;
                      const value =
                        type === "number" &&
                        text.trim() !== "" &&
                        Number.isFinite(Number(text))
                          ? Number(text)
                          : text;
                      void write({
                        ...rollup,
                        where: oneWhere(one.field, value),
                      });
                    }}
                  />
                </div>
              ) : null}
            </>
          )}
          {rollup.period ? (
            <>
              {periods.length > 1 && (
                <PropertySelect
                  label={dt("rollup.period")}
                  value={rollup.period}
                  optionValueMode="literal"
                  translateOptions={false}
                  options={periods.map((period) => ({
                    value: period.id,
                    label: period.label ?? period.id,
                  }))}
                  onChange={(period) => void write({ ...rollup, period })}
                />
              )}
              <div className="fieldset-row" data-wide>
                <PropertySelect
                  label={dt("rollup.asOf")}
                  optionValueMode="literal"
                  translateOptions={false}
                  value={
                    typeof rollup.asOf === "object"
                      ? rollup.asOf.field
                      : typeof rollup.asOf === "string"
                        ? "@date"
                        : ""
                  }
                  options={[
                    { value: "", label: dt("rollup.now") },
                    { value: "@date", label: dt("rollup.specificDate") },
                    ...(table?.schema ?? [])
                      .filter(
                        (f) =>
                          f.type === "date" &&
                          f.id &&
                          !f.rollup &&
                          !f.limitPart,
                      )
                      .map((f) => ({ value: f.id!, label: f.label ?? f.key })),
                  ]}
                  onChange={(value) => {
                    const { asOf: _old, ...rest } = rollup;
                    void _old;
                    void write(
                      value
                        ? {
                            ...rest,
                            asOf:
                              value === "@date"
                                ? scheduleToday(undefined)
                                : { field: value },
                          }
                        : rest,
                    );
                  }}
                />
              </div>
              {typeof rollup.asOf === "string" ? (
                <div className="fieldset-row" data-wide>
                  <PropertyInput
                    label={dt("rollup.referenceDate")}
                    value={rollup.asOf}
                    onChange={(value) => {
                      if (
                        /^\d{4}-\d{2}-\d{2}$/.test(value) &&
                        Number.isFinite(Date.parse(value))
                      )
                        void write({ ...rollup, asOf: value });
                    }}
                  />
                </div>
              ) : null}
              <p className="datatable-field-hint">{dt("rollup.dateHint")}</p>
            </>
          ) : null}
          {periods.length ? (
            <div className="fieldset-row" data-wide>
              <PropertySwitch
                label={
                  rollup.asOf ? dt("rollup.validAt") : dt("rollup.validOnly")
                }
                isSelected={!!rollup.period}
                onChange={(on) => {
                  const { period: _off, asOf: _asOf, ...rest } = rollup;
                  void _asOf;
                  void write(on ? { ...rest, period: periods[0]!.id } : rest);
                }}
              />
            </div>
          ) : null}
        </>
      ) : null}
    </Section>
  );
}
