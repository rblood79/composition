/**
 * ADR-341 Phase 1 — the Data panel's editors for a field's meaning: its choices (value · label ·
 * grade · color · inactive · order · 「값에서 만들기」 · 「참조 표로 만들기」), its number format ·
 * unit · default aggregate, its role · where it shows · filter candidate, and the title fields (the
 * table's · an object field's). Every edit is one `DataChange`; the document validation is the judge
 * (`fieldMeaningProblem`), and the panel says the overlap rule where it is typed (사용자 결정 13).
 */
import { Fragment, useMemo, useState } from "react";
import { Button } from "react-aria-components/Button";
import type { DataOp } from "@composition/shared";
import { Section } from "../../../components/panel/Section";
import { PropertyInput } from "../../../components/property/PropertyInput";
import { PropertySelect } from "../../../components/property/PropertySelect";
import { PropertySwitch } from "../../../components/property/PropertySwitch";
import { PropertyRowMenu } from "../../../components/property/PropertyRowMenu";
import { NumberFormatField } from "../../properties/generic/NumberFormatField";
import { useI18n } from "@/i18n";
import {
  FIELD_AGGREGATES,
  FIELD_NUMERIC_AGGREGATES,
  FIELD_OPTION_COLORS,
  FIELD_OPTION_LIMIT,
  FIELD_OPTION_TONES,
  fieldOptionsAmbiguity,
} from "../../../../../../../packages/shared/src/catalog/document/fieldMeaningValues";
import { colorNames } from "../../../../../../../packages/shared/src/catalog/document/ganttDialogLabels";
import type {
  FieldAggregate,
  FieldOption,
  FieldOptionColor,
  FieldOptionTone,
  FieldRole,
  FieldVisibility,
} from "../../../../../../../packages/shared/src/catalog/document/types";
import { fieldVisibilityOf } from "../../../../../../../packages/shared/src/collections/fieldMeaning";
import { suggestOptionTone } from "../../../../../../../packages/shared/src/collections/optionToneWords";
import type { DataField } from "../../../../types/builder/data.types";

type Dt = (key: string, params?: Record<string, string | number>) => string;
type Write = (ops: DataOp[], label?: string) => Promise<boolean>;

/** The value type a field's choices hold (a list's — its existing choices' — else text). */
function choiceValueType(field: DataField): "string" | "number" {
  if (field.type === "number") return "number";
  if (field.type === "array" && typeof field.options?.[0]?.value === "number")
    return "number";
  return "string";
}

/**
 * 「값에서 만들기」 — the distinct values the rows hold (each element of a list), in first-seen
 * order, of the choices' value type. Undefined = more than the limit (a reference table fits).
 */
export function choicesFromRows(
  field: DataField,
  rows: readonly Record<string, unknown>[],
  valueType: "string" | "number" = choiceValueType(field),
  limit: number = FIELD_OPTION_LIMIT,
): FieldOption[] | undefined {
  const seen = new Set<string | number>();
  for (const row of rows) {
    const cell = row[field.key];
    for (const value of Array.isArray(cell) ? cell : [cell]) {
      if (typeof value !== valueType) continue;
      if (valueType === "string" && (value as string).trim() === "") continue;
      seen.add(value as string | number);
      if (seen.size > limit) return undefined;
    }
  }
  return [...seen].map((value) => ({ value }));
}

const colorName = (locale: string, name: string) =>
  locale.startsWith("ko")
    ? (colorNames.ko[name] ?? name)
    : name.charAt(0).toUpperCase() + name.slice(1);

// ── choices ────────────────────────────────────────────────────────────────

export function FieldChoicesSection({
  collectionId,
  tableName,
  field,
  dt,
  write,
}: {
  collectionId: string;
  tableName: string;
  field: DataField;
  dt: Dt;
  write: Write;
}) {
  const { locale } = useI18n();
  const options = field.options ?? [];
  const fieldId = field.id ?? field.key;
  const valueType = choiceValueType(field);
  const [note, setNoteState] = useState<string | null>(null);
  // (A refused value · label remounts the inputs back to the stored choice — the key input's way.)
  const [inputNonce, setInputNonce] = useState(0);
  const setNote = (next: string | null) => {
    setNoteState(next);
    if (next) setInputNonce((n) => n + 1);
  };

  const commit = async (
    next: readonly FieldOption[],
    renames?: { from: string | number; to: string | number }[],
  ) => {
    if (next.length > FIELD_OPTION_LIMIT) {
      setNote(dt("fieldChoiceLimit", { limit: FIELD_OPTION_LIMIT }));
      return;
    }
    if (fieldOptionsAmbiguity(next) !== undefined) {
      setNote(dt("fieldChoiceAmbiguous"));
      return;
    }
    setNote(null);
    await write([
      {
        op: "update_field",
        collectionId,
        fieldId,
        patch: { options: next as FieldOption[] },
        ...(renames?.length ? { renameOptionValues: renames } : {}),
      },
    ]);
  };
  const setAt = (index: number, option: FieldOption) =>
    options.map((item, at) => (at === index ? option : item));
  const without = (option: FieldOption, key: keyof FieldOption) => {
    const next = { ...option };
    delete next[key];
    return next;
  };

  const commitValue = (index: number, text: string) => {
    const option = options[index]!;
    const value = valueType === "number" ? Number(text) : text;
    if (
      valueType === "number" &&
      (text.trim() === "" || !Number.isFinite(value))
    ) {
      setNote(dt("fieldChoiceNotNumber"));
      return;
    }
    if (value === option.value) return;
    if (valueType === "string" && text === "") return;
    if (options.some((item, at) => at !== index && item.value === value)) {
      setNote(dt("fieldChoiceDuplicate"));
      return;
    }
    // (Decision 4 — the mock rows holding the old value follow it in the same command.)
    void commit(setAt(index, { ...option, value }), [
      { from: option.value, to: value },
    ]);
  };
  const commitLabel = (index: number, text: string) => {
    const option = options[index]!;
    const label =
      text === "" || text === String(option.value) ? undefined : text;
    if (label === option.label) return;
    void commit(
      setAt(
        index,
        label === undefined ? without(option, "label") : { ...option, label },
      ),
    );
  };
  const commitTone = (index: number, tone: string) => {
    const option = options[index]!;
    void commit(
      setAt(
        index,
        tone
          ? { ...option, tone: tone as FieldOptionTone }
          : without(option, "tone"),
      ),
    );
  };
  const commitColor = (index: number, color: string) => {
    const option = options[index]!;
    void commit(
      setAt(
        index,
        color
          ? { ...option, color: color as FieldOptionColor }
          : without(option, "color"),
      ),
    );
  };
  const rowAction = (index: number, action: string) => {
    const option = options[index]!;
    if (action === "up" || action === "down") {
      const to = action === "up" ? index - 1 : index + 1;
      const next = [...options];
      [next[index], next[to]] = [next[to]!, next[index]!];
      void commit(next);
    } else if (action === "inactive")
      void commit(
        setAt(
          index,
          option.inactive
            ? without(option, "inactive")
            : { ...option, inactive: true },
        ),
      );
    else if (action === "remove") {
      if (options.length === 1) {
        // (The last choice removed — the field is a plain one again.)
        void write([
          {
            op: "update_field",
            collectionId,
            fieldId,
            patch: { options: null },
          },
        ]);
        return;
      }
      void commit(options.filter((_, at) => at !== index));
    }
  };
  const addChoice = () => {
    let n = options.length + 1;
    const taken = new Set(options.map((item) => String(item.value)));
    const label = () =>
      valueType === "number" ? String(n) : dt("fieldChoiceDefault", { n });
    while (taken.has(label())) n += 1;
    void commit([...options, { value: valueType === "number" ? n : label() }]);
  };

  const toneOptions = useMemo(
    () => [
      { value: "", label: dt("fieldChoiceToneNone") },
      ...FIELD_OPTION_TONES.map((tone) => ({
        value: tone,
        label: colorName(locale, tone),
      })),
    ],
    [dt, locale],
  );
  const colorOptions = useMemo(
    () => [
      { value: "", label: dt("fieldChoiceColorNone") },
      ...FIELD_OPTION_COLORS.map((color) => ({
        value: color,
        label: colorName(locale, color),
      })),
    ],
    [dt, locale],
  );

  return (
    <Section
      id="datatable-column-choices"
      title={dt("fieldSectionChoices")}
      collapsible={false}
    >
      {options.map((option, index) => {
        const name = option.label ?? String(option.value);
        const suggested = option.tone ? undefined : suggestOptionTone(option);
        return (
          <Fragment key={`${index}-${String(option.value)}-${inputNonce}`}>
            <div
              className="fieldset-row datatable-field-choice"
              data-inactive={option.inactive ? "" : undefined}
            >
              <PropertyInput
                className="datatable-field-choice-value"
                label={dt("fieldChoiceValue")}
                value={String(option.value)}
                onChange={(text) => commitValue(index, text)}
              />
              <PropertyInput
                className="datatable-field-choice-label"
                label={dt("fieldChoiceLabel")}
                value={option.label ?? ""}
                placeholder={String(option.value)}
                onChange={(text) => commitLabel(index, text)}
              />
              <div className="fieldset-actions actions-choice">
                <PropertyRowMenu
                  label={dt("fieldChoiceActions", { label: name })}
                  items={[
                    {
                      id: "up",
                      label: dt("fieldChoiceMoveUp"),
                      isDisabled: index === 0,
                    },
                    {
                      id: "down",
                      label: dt("fieldChoiceMoveDown"),
                      isDisabled: index === options.length - 1,
                    },
                    {
                      id: "inactive",
                      label: option.inactive
                        ? dt("fieldChoiceActivate")
                        : dt("fieldChoiceDeactivate"),
                    },
                    { id: "remove", label: dt("fieldChoiceRemove") },
                  ]}
                  onAction={(id) => rowAction(index, id)}
                />
              </div>
            </div>
            <div
              className="fieldset-row datatable-field-choice-grade"
              data-inactive={option.inactive ? "" : undefined}
            >
              <PropertySelect
                className="datatable-field-choice-tone"
                label={dt("fieldChoiceTone")}
                value={option.tone ?? ""}
                optionValueMode="literal"
                translateOptions={false}
                options={toneOptions}
                onChange={(tone) => commitTone(index, tone)}
                afterControl={
                  suggested ? (
                    <span slot="description" className="datatable-field-note">
                      {dt("fieldChoiceToneSuggested", {
                        tone: colorName(locale, suggested),
                      })}
                    </span>
                  ) : undefined
                }
              />
              <PropertySelect
                className="datatable-field-choice-color"
                label={dt("fieldChoiceColor")}
                value={option.color ?? ""}
                optionValueMode="literal"
                translateOptions={false}
                options={colorOptions}
                onChange={(color) => commitColor(index, color)}
              />
            </div>
          </Fragment>
        );
      })}
      {note ? (
        <p className="datatable-field-note" role="alert" data-choice-note="">
          {note}
        </p>
      ) : null}
      <Button
        className="control-button"
        data-variant="add"
        isDisabled={options.length >= FIELD_OPTION_LIMIT}
        onPress={addChoice}
      >
        {dt("fieldChoiceAdd")}
      </Button>
      {field.type === "array" ? null : (
        <Button
          className="control-button datatable-field-to-reference"
          onPress={() =>
            void write(
              referenceTableOps({ collectionId, tableName, field, dt }),
              dt("fieldChoiceToReference"),
            )
          }
        >
          {dt("fieldChoiceToReference")}
        </Button>
      )}
    </Section>
  );
}

/**
 * Decision 4 — 「참조 표로 만들기」: a collection of the choices (value · label · tone · color
 * columns, the value the key field) and the field turned into a reference to it, in one change —
 * for a value set past the limit or one the server keeps (alternative B's place).
 */
export function referenceTableOps({
  collectionId,
  tableName,
  field,
  dt,
  rows,
}: {
  collectionId: string;
  tableName: string;
  field: DataField;
  dt: Dt;
  rows?: readonly Record<string, unknown>[];
}): DataOp[] {
  const id = globalThis.crypto.randomUUID();
  const valueType = choiceValueType(field);
  // (Past the choice limit the table takes every distinct value — that is what it is for.)
  const options =
    field.options ??
    (rows
      ? (choicesFromRows(field, rows, valueType, Number.POSITIVE_INFINITY) ??
        [])
      : []);
  const ids = {
    value: `f-${globalThis.crypto.randomUUID()}`,
    label: `f-${globalThis.crypto.randomUUID()}`,
    tone: `f-${globalThis.crypto.randomUUID()}`,
    color: `f-${globalThis.crypto.randomUUID()}`,
  };
  return [
    {
      op: "create_collection",
      id,
      name: dt("fieldChoiceTableName", { table: tableName, field: field.key }),
      schema: [
        { id: ids.value, key: "value", type: valueType },
        { id: ids.label, key: "label", type: "string" },
        { id: ids.tone, key: "tone", type: "string" },
        { id: ids.color, key: "color", type: "string" },
      ],
      rows: options.map((option) => ({
        value: option.value,
        label: option.label ?? String(option.value),
        ...(option.tone ? { tone: option.tone } : {}),
        ...(option.color ? { color: option.color } : {}),
      })),
      keyField: ids.value,
      titleField: ids.label,
    },
    {
      op: "update_field",
      collectionId,
      fieldId: field.id ?? field.key,
      patch: {
        type: "reference",
        reference: { collectionId: id, keyField: ids.value },
        options: null,
      },
    },
  ];
}

// ── number format · unit · aggregate ──────────────────────────────────────

export function FieldFormatSection({
  collectionId,
  field,
  schema,
  dt,
  write,
}: {
  collectionId: string;
  field: DataField;
  schema: readonly DataField[];
  dt: Dt;
  write: Write;
}) {
  const fieldId = field.id ?? field.key;
  const patch = (next: Record<string, unknown>) =>
    void write([{ op: "update_field", collectionId, fieldId, patch: next }]);
  const unitFields = schema.filter(
    (item) => item.type === "string" && item.id && item.id !== field.id,
  );
  const unit = field.unit;
  const unitValue = !unit
    ? ""
    : "text" in unit
      ? "text"
      : `field:${unit.fieldId}`;
  const isNumber = field.type === "number";
  const aggregateOptions = [
    { value: "", label: dt("fieldAggregateUnset") },
    ...FIELD_AGGREGATES.filter(
      (fn) => isNumber || !FIELD_NUMERIC_AGGREGATES.has(fn),
    ).map((fn) => ({ value: fn, label: dt(`fieldAggregate.${fn}`) })),
  ];
  return (
    <Section
      id="datatable-column-format"
      title={dt("fieldSectionFormat")}
      collapsible={false}
    >
      {isNumber ? (
        <NumberFormatField
          field={
            {
              key: "numberFormat",
              label: dt("fieldNumberFormat"),
              kind: "numberFormat",
            } as never
          }
          value={field.numberFormat}
          onChange={(value) => patch({ numberFormat: value ?? null })}
        />
      ) : null}
      {isNumber ? (
        <div className="fieldset-row" data-wide>
          <PropertySelect
            className="datatable-field-unit"
            label={dt("fieldUnit")}
            value={unitValue}
            optionValueMode="literal"
            translateOptions={false}
            options={[
              { value: "", label: dt("fieldUnitNone") },
              { value: "text", label: dt("fieldUnitText") },
              ...unitFields.map((item) => ({
                value: `field:${item.id}`,
                label: dt("fieldUnitField", { key: item.key }),
              })),
            ]}
            onChange={(value) =>
              patch({
                unit:
                  value === ""
                    ? null
                    : value === "text"
                      ? { text: unit && "text" in unit ? unit.text : "EA" }
                      : { fieldId: value.slice("field:".length) },
              })
            }
          />
        </div>
      ) : null}
      {isNumber && unit && "text" in unit ? (
        <div className="fieldset-row" data-wide>
          <PropertyInput
            className="datatable-field-unit-text"
            label={dt("fieldUnitTextValue")}
            value={unit.text}
            onChange={(text) => {
              if (text.trim() && text !== unit.text) patch({ unit: { text } });
            }}
          />
        </div>
      ) : null}
      <div className="fieldset-row" data-wide>
        <PropertySelect
          className="datatable-field-aggregate"
          label={dt("fieldAggregate")}
          value={field.aggregate ?? ""}
          optionValueMode="literal"
          translateOptions={false}
          options={aggregateOptions}
          onChange={(value) =>
            patch({
              aggregate: value === "" ? null : (value as FieldAggregate),
            })
          }
        />
      </div>
    </Section>
  );
}

// ── role · where it shows · title ─────────────────────────────────────────

export function FieldMeaningRules({
  collectionId,
  field,
  titleField,
  autoTitleField,
  dt,
  write,
}: {
  collectionId: string;
  field: DataField;
  /** The table's title field id. */
  titleField?: string;
  /** The field the guess names rows by when none is declared (사용자 결정 2). */
  autoTitleField?: string;
  dt: Dt;
  write: Write;
}) {
  const fieldId = field.id ?? field.key;
  const patch = (next: Record<string, unknown>) =>
    void write([{ op: "update_field", collectionId, fieldId, patch: next }]);
  const shown = fieldVisibilityOf(field);
  const canName = !["array", "object", "reference", "page"].includes(
    field.type,
  );
  const roleOptions = [
    { value: "", label: dt("fieldRoleNone") },
    ...(field.type === "string" && !field.options?.length
      ? [{ value: "identifier", label: dt("fieldRoleIdentifier") }]
      : []),
    ...(field.required
      ? []
      : [{ value: "audit", label: dt("fieldRoleAudit") }]),
  ];
  const objectChildren = (field.children ?? []).filter(
    (child) => child.id && (child.type === "string" || child.type === "number"),
  );
  return (
    <>
      {canName && field.id ? (
        <div className="fieldset-row" data-wide>
          {/* Decision 3 — the field that names a row (reference cells · pickers · page titles). */}
          <PropertySwitch
            className="datatable-field-titlefield"
            label={
              !titleField && autoTitleField === field.id
                ? dt("fieldTitleFieldAuto")
                : dt("fieldTitleField")
            }
            isSelected={titleField === field.id}
            onChange={(checked) =>
              void write([
                {
                  op: "update_collection",
                  collectionId,
                  patch: { titleField: checked ? field.id! : null },
                },
              ])
            }
          />
        </div>
      ) : null}
      {(field.type === "object" || field.type === "array") &&
      objectChildren.length ? (
        <div className="fieldset-row" data-wide>
          <PropertySelect
            className="datatable-field-object-title"
            label={dt("fieldObjectTitle")}
            value={field.titleField ?? ""}
            optionValueMode="literal"
            translateOptions={false}
            options={[
              { value: "", label: dt("fieldObjectTitleAuto") },
              ...objectChildren.map((child) => ({
                value: child.id!,
                label: child.key,
              })),
            ]}
            onChange={(value) =>
              patch({ titleField: value === "" ? null : value })
            }
          />
        </div>
      ) : null}
      {roleOptions.length > 1 ? (
        <div className="fieldset-row" data-wide>
          <PropertySelect
            className="datatable-field-role"
            label={dt("fieldRole")}
            value={field.role ?? ""}
            optionValueMode="literal"
            translateOptions={false}
            options={roleOptions}
            onChange={(value) =>
              patch({ role: value === "" ? null : (value as FieldRole) })
            }
          />
        </div>
      ) : null}
      <div className="fieldset-row" data-wide>
        <PropertySelect
          className="datatable-field-visibility"
          label={dt("fieldVisibility")}
          value={field.visibility ?? ""}
          optionValueMode="literal"
          translateOptions={false}
          options={[
            {
              value: "",
              label: dt("fieldVisibilityAuto", {
                value: dt(`fieldVisibility.${shown.visibility}`),
              }),
            },
            ...(["list", "detail", "hidden"] as FieldVisibility[]).map(
              (value) => ({
                value,
                label: dt(`fieldVisibility.${value}`),
              }),
            ),
          ]}
          onChange={(value) =>
            patch({
              visibility: value === "" ? null : (value as FieldVisibility),
            })
          }
          afterControl={
            shown.visibility === "hidden" ? (
              <span slot="description" className="datatable-field-note">
                {dt("fieldVisibilityNote")}
              </span>
            ) : undefined
          }
        />
      </div>
      <div className="fieldset-row" data-wide>
        <PropertySelect
          className="datatable-field-filterable"
          label={dt("fieldFilterable")}
          value={
            field.filterable === undefined
              ? ""
              : field.filterable
                ? "on"
                : "off"
          }
          optionValueMode="literal"
          translateOptions={false}
          options={[
            {
              value: "",
              label: dt("fieldFilterableAuto", {
                value: dt(
                  shown.filterable ? "fieldFilterableOn" : "fieldFilterableOff",
                ),
              }),
            },
            { value: "on", label: dt("fieldFilterableOn") },
            { value: "off", label: dt("fieldFilterableOff") },
          ]}
          onChange={(value) =>
            patch({ filterable: value === "" ? null : value === "on" })
          }
        />
      </div>
    </>
  );
}
