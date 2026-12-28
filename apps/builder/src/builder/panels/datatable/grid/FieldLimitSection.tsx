/**
 * ADR-343 Decision 8 — a number field's 「한계」 (the column editor of an existing column): the
 * ceiling (and floor) its value is read against, the warn · action steps, and which way it runs
 * (accumulating toward the ceiling · what is left). A limit is a number written here or a number
 * field read from the row — this table's own, or the table a reference field points at. Meter ·
 * ProgressBar read it from the data; 「등급 필드 만들기」 adds the derived fields (grade · remaining ·
 * ratio) in one command. The field stays what it is (stored · computed · aggregated): only its
 * `limit` is written — one `update_field` (one undo), `null` to clear.
 */
import { useState } from "react";
import { Button } from "react-aria-components/Button";
import { Section } from "../../../components/panel/Section";
import { PropertyNumberInput } from "../../../components/property/PropertyNumberInput";
import { PropertySegment } from "../../../components/property/PropertySegment";
import { PropertySelect } from "../../../components/property/PropertySelect";
import { PropertySwitch } from "../../../components/property/PropertySwitch";
import {
  CATALOG_LIMIT_LEVELS,
  type CatalogFieldLimit,
  type CatalogLimitPart,
  type CatalogLimitStep,
  type CatalogLimitValue,
} from "../../../../../../../packages/shared/src/catalog/document/types";
import { useDataStore } from "../../../stores/data";
import type { DataField } from "../../../../types/builder/data.types";
import type { DataOp } from "@composition/shared";
import {
  DEFAULT_LIMIT,
  limitFieldPatch,
  limitPartOps,
  limitPartsOf,
  limitPathKey,
  limitPathOptions,
  type LimitPathOption,
} from "./fieldLimit";

type Dt = (key: string, params?: Record<string, string | number>) => string;

/** A limit value: a number typed here, or a number field of the row (a path). */
function LimitValueInput({
  label,
  value,
  options,
  allowField = true,
  onChange,
  dt,
}: {
  label: string;
  value: CatalogLimitValue | undefined;
  options: readonly LimitPathOption[];
  allowField?: boolean;
  onChange: (value: CatalogLimitValue | undefined) => void;
  dt: Dt;
}) {
  const isPath = Array.isArray(value);
  // (ADR-347 사용자 결정 6 — a field in another fixed unit is not offered; one already chosen stays
  //  shown with the reason, its row verdict 「unknown」 meanwhile.)
  const chosen = isPath ? limitPathKey(value) : undefined;
  const offered = options.filter(
    (option) => !option.unitConflict || limitPathKey(option.path) === chosen,
  );
  const refused = options.filter((option) => option.unitConflict);
  const named = (option: LimitPathOption) =>
    `${option.steps.join(" › ")}${option.fixedUnit ? ` (${option.fixedUnit})` : ""}`;
  return (
    <>
      <div className="fieldset-row" data-wide>
        {isPath || (allowField && offered.length) ? (
          <PropertySelect
            label={label}
            translateLabel={false}
            value={isPath ? limitPathKey(value) : "number"}
            optionValueMode="literal"
            translateOptions={false}
            options={[
              { value: "number", label: "#" },
              ...offered.map((option) => ({
                value: limitPathKey(option.path),
                label: named(option),
              })),
            ]}
            {...(refused.length
              ? {
                  afterControl: (
                    <span slot="description">
                      {dt("limit.unitRefused", {
                        fields: refused.map(named).join(", "),
                      })}
                    </span>
                  ),
                }
              : {})}
            onChange={(key) => {
              if (key === "number") onChange(0);
              else
                onChange(
                  options.find((option) => limitPathKey(option.path) === key)
                    ?.path,
                );
            }}
          />
        ) : null}
      </div>
      {!isPath ? (
        <div className="fieldset-row" data-wide>
          <PropertyNumberInput
            label={allowField && options.length ? undefined : label}
            value={typeof value === "number" ? value : undefined}
            onChange={(next) => onChange(next)}
          />
        </div>
      ) : null}
    </>
  );
}

export function FieldLimitSection({
  collectionId,
  field,
  dt,
  patchField,
  write,
}: {
  collectionId: string;
  field: DataField;
  dt: Dt;
  patchField: (patch: Record<string, unknown>) => Promise<unknown>;
  write: (ops: DataOp[], label?: string) => Promise<boolean>;
}) {
  const collections = useDataStore((state) => state.collections);
  const table = collections.get(collectionId);
  const [extras, setExtras] = useState<ReadonlySet<CatalogLimitPart>>(
    new Set(),
  );
  if (!table || !field.id || field.type !== "number" || field.limitPart)
    return null;
  const limit = field.limit;
  const options = limitPathOptions(table, collections, field);
  const set = (next: CatalogFieldLimit) =>
    void patchField(limitFieldPatch(next));
  const step = (
    key: "warn" | "action",
    value: CatalogLimitStep | undefined,
  ) => {
    const { [key]: _drop, ...rest } = limit!;
    set(value ? { ...rest, [key]: value } : rest);
  };
  const have = limitPartsOf(table, field);
  const asked: CatalogLimitPart[] = [
    "level",
    ...[...extras].filter((part) => part !== "level"),
  ];
  const labels = Object.fromEntries(
    CATALOG_LIMIT_LEVELS.map((level) => [level, dt(`limit.level.${level}`)]),
  );
  const toCreate = asked.filter((part) => !have.has(part));
  const stepRow = (key: "warn" | "action") => {
    const given = limit![key];
    return (
      <>
        <div className="fieldset-row" data-wide>
          <PropertySwitch
            label={dt(`limit.${key}`)}
            isSelected={!!given}
            onChange={(on) =>
              step(
                key,
                on
                  ? { at: key === "warn" ? 80 : 95, as: "percent" }
                  : undefined,
              )
            }
          />
        </div>
        {given ? (
          <>
            <LimitValueInput
              dt={dt}
              label={dt(`limit.${key}.at`)}
              value={given.at}
              options={options}
              allowField={given.as !== "percent"}
              onChange={(at) => at !== undefined && step(key, { ...given, at })}
            />
            <div className="fieldset-row" data-wide>
              <PropertySegment
                label={dt("limit.as")}
                value={given.as ?? "value"}
                options={[
                  { value: "value", label: dt("limit.as.value") },
                  { value: "percent", label: dt("limit.as.percent") },
                ]}
                onChange={(as) =>
                  step(key, {
                    at:
                      as === "percent" && typeof given.at !== "number"
                        ? 80
                        : given.at,
                    as: as as "value" | "percent",
                  })
                }
              />
            </div>
          </>
        ) : null}
      </>
    );
  };
  return (
    <Section
      id="datatable-field-limit"
      title={dt("limit.title")}
      collapsible={false}
      className="datatable-field-limit"
    >
      <div className="fieldset-row" data-wide>
        <PropertySwitch
          label={dt("limit.on")}
          isSelected={!!limit}
          onChange={(on) =>
            void patchField(limitFieldPatch(on ? DEFAULT_LIMIT : null))
          }
        />
      </div>
      {limit ? (
        <>
          <LimitValueInput
            dt={dt}
            label={dt("limit.max")}
            value={limit.max}
            options={options}
            onChange={(max) => max !== undefined && set({ ...limit, max })}
          />
          <LimitValueInput
            dt={dt}
            label={dt("limit.min")}
            value={limit.min ?? 0}
            options={options}
            onChange={(min) => {
              const { min: _drop, ...rest } = limit;
              set(min === undefined || min === 0 ? rest : { ...rest, min });
            }}
          />
          <div className="fieldset-row" data-wide>
            <PropertySegment
              label={dt("limit.direction")}
              value={limit.direction ?? "up"}
              options={[
                { value: "up", label: dt("limit.direction.up") },
                { value: "down", label: dt("limit.direction.down") },
              ]}
              onChange={(direction) =>
                set({ ...limit, direction: direction as "up" | "down" })
              }
            />
          </div>
          {stepRow("warn")}
          {stepRow("action")}
          <div className="fieldset-row" data-wide>
            <PropertySwitch
              label={dt("limit.part.remaining")}
              isSelected={extras.has("remaining") || have.has("remaining")}
              onChange={(on) =>
                setExtras((before) => {
                  const next = new Set(before);
                  if (on) next.add("remaining");
                  else next.delete("remaining");
                  return next;
                })
              }
            />
          </div>
          <div className="fieldset-row" data-wide>
            <PropertySwitch
              label={dt("limit.part.ratio")}
              isSelected={extras.has("ratio") || have.has("ratio")}
              onChange={(on) =>
                setExtras((before) => {
                  const next = new Set(before);
                  if (on) next.add("ratio");
                  else next.delete("ratio");
                  return next;
                })
              }
            />
          </div>
          <div className="fieldset-row" data-wide>
            <Button
              className="control-button"
              isDisabled={toCreate.length === 0}
              onPress={() => {
                const ops = limitPartOps(table, field, toCreate, labels);
                void write(ops, dt("limit.createdLabel")).then((ok) => {
                  if (ok) setExtras(new Set());
                });
              }}
            >
              {dt("limit.createParts")}
            </Button>
          </div>
          <p className="creator-form-hint" role="note">
            {dt("limit.hint")}
          </p>
        </>
      ) : null}
    </Section>
  );
}
