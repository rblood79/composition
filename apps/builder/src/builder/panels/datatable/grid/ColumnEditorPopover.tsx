import { resolveScheduleTimeZone } from "../../../../../../../packages/shared/src/collections/scheduleSpan";
import { catalogRelationDiagnostics } from "../../../../../../../packages/shared/src/catalog/runtime/relationCheck";
import { FieldSharedDefinitionSection } from "./FieldSharedDefinitionSection";
/**
 * ColumnEditorPopover — ADR-288 Decision 2: a column's editor opens under its header (the old
 * `DataTableFieldPanel` body, ADR-212 Phase 3, moved as is). The header's label · chevron open it,
 * the type icon opens it with the type select focused. Esc · a click outside close it (RAC).
 *
 * ADR-289 Decision 3 — the body is four panel sections (Supabase's Insert / Update column panel):
 * **Name** (key · label) · **Type** (the type select — every option with a one-line hint,
 * `datatable.typeHints.*` — and the default, a `FieldValueInput` of the column's type) · **Rules**
 * (required · the reference target) · **Usage** ("used by N" · delete). The default is stored in
 * the column's type (`coerceCellValue` on commit — a boolean · a number · a parsed array / object,
 * `""` = `null`); a text that is not a value of the type is refused with a message. A type change
 * re-reads the default through `resolveFieldDefault` and clears it (with a note) when it does not
 * fit the new type — all in the same `update_field`.
 *
 * `ColumnCreatePopover` (ADR-289 — `Insert ▾ → Insert column…`) is the same part in **create**
 * mode, anchored to the header's `+` slot: name · type · default · required · reference ·
 * 「Create more」 → one `add_field`. The `+` slot's inline name input (string · Enter) stays as the
 * quick path.
 *
 * Every write is `applyDataChange` (HC1); a rename is `update_field { key }` (the reducer moves the
 * rows). A type change previews (UX-5) and asks "clear / keep", writing `update_field` + `set_cell`
 * as one DataChange.
 *
 * ADR-291 (사용자 결정 5 · 7) — 「계산 열」 in the Type section: the switch opens the formula input
 * (over field keys — `names.ts` stores it over ids), the Type select is then the result type
 * (number · string · boolean · date), the default is gone (the cells are the formula's). A formula
 * that does not read as a sound definition (`storeFormulaDraft`) shows its error under the input
 * and writes nothing; switching the column back writes `formula: null`.
 */
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from "react";
import { type DataOp } from "@composition/shared";
import { Button } from "react-aria-components/Button";
import { Dialog } from "react-aria-components/Dialog";
import { Popover } from "react-aria-components/Popover";
import { useDataTableI18n } from "../useDataTableI18n";
import { useI18n } from "../../../../i18n";
import type {
  DataField,
  DataFieldType,
  DataTable,
} from "../../../../types/builder/data.types";
import { iconSmall } from "../../../../utils/ui/uiConstants";
import { ACTION_ICONS } from "../../../config/actionIcons";
import { Section } from "../../../components/panel/Section";
import {
  FieldChoicesSection,
  FieldFormatSection,
  FieldMeaningRules,
  choicesFromRows,
  referenceTableOps,
} from "./FieldMeaningSections";
import { FIELD_OPTION_LIMIT } from "../../../../../../../packages/shared/src/catalog/document/fieldMeaningValues";
import { collectionTitleFieldOf } from "../../../../../../../packages/shared/src/collections/fieldMeaning";
import { FieldRollupSection } from "./FieldRollupSection";
import { FieldLimitSection } from "./FieldLimitSection";
import { notifyKnownRefusal } from "../../../catalogRuntime/operationNotice";
import { PropertyFieldset } from "../../../components/property/PropertyFieldset";
import { PropertyInput } from "../../../components/property/PropertyInput";
import { PropertySelect } from "../../../components/property/PropertySelect";
import { PropertySwitch } from "../../../components/property/PropertySwitch";
import { ConfirmDialog } from "../../../components/overlay/ConfirmDialog";
import { useDataStore } from "../../../stores/data";
import { globalToast } from "../../../stores/toast";
import { withWholeRows } from "../utils/dataCheck";
import { wholeRuntimeTables } from "../utils/runtimeReadBasis";
import {
  declareHierarchy,
  hierarchyKeyOf,
} from "../utils/hierarchyDeclaration";
import {
  HIERARCHY_KINDS,
  type HierarchyKind,
} from "../../../../../../../packages/shared/src/collections/fieldReference";
import type { FormulaEngine } from "../../../../../../../packages/shared/src/collections/formula/engine";
import { formulaShown } from "../../../../../../../packages/shared/src/collections/formula/names";
import {
  schemaHasFormula,
  useFormulaEngine,
} from "../../../catalogRuntime/formulaEngine";
import { announceDataPanelStatus } from "../stores/dataPanelStatusStore";
import { planFieldRename } from "../utils/fieldRename";
import {
  ENCODING_PRESETS,
  choiceId,
  choiceLabel,
  type ColumnChoice,
} from "../utils/encodingChoices";
import {
  encodingChangeToOps,
  previewEncodingChange,
  type EncodingChangePreview,
} from "../utils/encodingChange";
import {
  COMPUTED_FIELD_GLYPH,
  FIELD_FORMATS,
  CHOICE_FIELD_TYPE,
  FIELD_TYPES,
  resolveFieldGlyph,
  shownFieldType,
} from "../utils/fieldTypes";
import { useDataUsageSource } from "../usage/dataUsageSource";
import type { FieldUsageRef } from "../utils/fieldUsage";
import { previewTypeChange, typeChangeToOps } from "../utils/typeChangePreview";
import {
  FORMULA_COLUMN_TYPES,
  formulaColumnType,
  storeFormulaDraft,
} from "../utils/formulaDraft";
import { coerceCellValue, formatCellValue } from "./cellValue";
import { FieldValueInput } from "./FieldValueInput";
import { resolveFieldDefault } from "./fieldDefault";
import { referenceKeyChoices, referenceKeyInitial } from "./DataGrid.runtime";
import { TextArea } from "react-aria-components/TextArea";
import "./ColumnEditorPopover.css";

const DeleteIcon = ACTION_ICONS.delete;

type Dt = (
  key: string,
  params?: Record<string, string | number | boolean>,
) => string;

interface PendingTypeChange {
  newType: DataFieldType;
  total: number;
  invalidRowIndexes: number[];
}

export interface ColumnEditorPopoverProps {
  table: DataTable;
  field: DataField;
  /** The column head — the popover anchors under it. */
  triggerRef: RefObject<Element | null>;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  /** Opened from the type icon: the type select takes focus. */
  focus?: "type";
}

export function ColumnEditorPopover({
  table,
  field,
  triggerRef,
  isOpen,
  onOpenChange,
  focus,
}: ColumnEditorPopoverProps) {
  return (
    <Popover
      triggerRef={triggerRef}
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      placement="bottom start"
      className="react-aria-Popover datatable-field-popover"
    >
      <Dialog
        className="react-aria-Dialog datatable-field-dialog"
        aria-label={field.key}
      >
        <ColumnEditor
          table={table}
          field={field}
          focus={focus}
          onClose={() => onOpenChange(false)}
        />
      </Dialog>
    </Popover>
  );
}

export interface ColumnCreatePopoverProps {
  table: DataTable;
  /** The header's `+` slot — the popover anchors under it. */
  triggerRef: RefObject<Element | null>;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
}

/** ADR-289 — `Insert ▾ → Insert column…`: the editor in create mode. */
export function ColumnCreatePopover({
  table,
  triggerRef,
  isOpen,
  onOpenChange,
}: ColumnCreatePopoverProps) {
  const { t } = useI18n();
  return (
    <Popover
      triggerRef={triggerRef}
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      placement="bottom end"
      className="react-aria-Popover datatable-field-popover"
    >
      <Dialog
        className="react-aria-Dialog datatable-field-dialog"
        aria-label={t("datatable.fieldCreateTitle")}
      >
        <ColumnCreator table={table} onClose={() => onOpenChange(false)} />
      </Dialog>
    </Popover>
  );
}

function useWrite() {
  const applyDataChange = useDataStore((state) => state.applyDataChange);
  return useCallback(
    async (ops: DataOp[], label?: string) => {
      if (ops.length === 0) return false;
      try {
        await applyDataChange({
          ops,
          origin: "user",
          ...(label ? { label } : {}),
        });
        return true;
      } catch (error) {
        // (A rule the edit met — a limit not above its floor · a loop of derived fields — says why.)
        if (notifyKnownRefusal(error)) return false;
        globalToast.error(
          error instanceof Error ? error.message : String(error),
        );
        return false;
      }
    },
    [applyDataChange],
  );
}

/**
 * A text column's kind (2026-10-29 — email · URL · image were types; now `string` + a format):
 * the Format select under the type, 「Text」 = none.
 */
function FormatSelect({
  value,
  dt,
  onChange,
}: {
  value: DataField["format"];
  dt: Dt;
  onChange: (format: DataField["format"] | undefined) => void;
}) {
  return (
    <div className="fieldset-row" data-wide>
      <PropertySelect
        className="datatable-field-format"
        label={dt("fieldFormat")}
        value={value ?? ""}
        optionValueMode="literal"
        options={[
          { value: "", label: dt("fieldFormatNone") },
          ...FIELD_FORMATS.map((format) => ({
            value: format.value,
            label: dt(format.i18n),
          })),
        ]}
        descriptions={Object.fromEntries(
          FIELD_FORMATS.map((format) => [
            format.value,
            dt(format.i18n.replace(/^types\./, "typeHints.")),
          ]),
        )}
        onChange={(next) =>
          onChange(next === "" ? undefined : (next as DataField["format"]))
        }
      />
    </div>
  );
}

/**
 * The type options — label + the one-line hint (사용자 결정 3). A computed column's are the
 * result types only (ADR-291 사용자 결정 7).
 */
function useTypeOptions(dt: Dt, computed = false, choices = false) {
  return useMemo(() => {
    const types = computed
      ? FIELD_TYPES.filter((ft) => FORMULA_COLUMN_TYPES.includes(ft.value))
      : FIELD_TYPES;
    // (ADR-341 사용자 결정 1 — 「선택지」 after text: a field with choices, not a type.)
    const entries: { value: string; i18n: string }[] = types.map((ft) => ({
      value: ft.value,
      i18n: ft.i18n,
    }));
    if (choices && !computed)
      entries.splice(1, 0, { value: "choice", i18n: CHOICE_FIELD_TYPE.i18n });
    return {
      options: entries.map((ft) => ({
        value: ft.value,
        label: dt(ft.i18n),
      })),
      descriptions: Object.fromEntries(
        entries.map((ft) => [
          ft.value,
          dt(ft.i18n.replace(/^types\./, "typeHints.")),
        ]),
      ) as Record<string, string>,
    };
  }, [choices, computed, dt]);
}

/** ADR-291 — the formula input (over field keys), its hint · loading note and the error line. */
/** The typed formula stored over ids (`storeFormulaDraft`), else the message under the input. */
function readFormula(
  dt: Dt,
  engine: FormulaEngine,
  text: string,
  field: Parameters<typeof storeFormulaDraft>[2],
  schema: Parameters<typeof storeFormulaDraft>[3],
): { stored: string } | { error: string } {
  const typed = text.trim();
  if (typed === "") return { error: dt("fieldFormulaEmpty") };
  const result = storeFormulaDraft(engine, typed, field, schema);
  return "code" in result
    ? { error: dt(`fieldFormulaError${result.code}`) }
    : result;
}

function FormulaInput({
  dt,
  text,
  error,
  loading,
  onChange,
  onCommit,
}: {
  dt: Dt;
  text: string;
  error: string | null;
  loading: boolean;
  onChange: (text: string) => void;
  onCommit?: () => void;
}) {
  return (
    <div className="fieldset-row" data-wide>
      <PropertyFieldset
        legend={dt("fieldFormula")}
        className="datatable-field-formula"
        afterControl={
          <>
            <span slot="description" className="datatable-field-note">
              {loading ? dt("fieldFormulaLoading") : dt("fieldComputedHint")}
            </span>
            {error ? (
              <span role="alert" className="datatable-value-error">
                {error}
              </span>
            ) : null}
          </>
        }
      >
        <TextArea
          className="react-aria-TextArea datatable-field-formula-input"
          rows={2}
          spellCheck={false}
          value={text}
          placeholder={dt("fieldFormulaPlaceholder")}
          disabled={loading}
          aria-invalid={error ? true : undefined}
          data-shortcut-local="undo redo"
          onChange={(e) => onChange(e.target.value)}
          onBlur={onCommit}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
              e.preventDefault();
              e.stopPropagation();
              onCommit?.();
            }
          }}
        />
      </PropertyFieldset>
    </div>
  );
}

/** The column ⌄ menu's 「Delete column」 — always confirms (Supabase 어법); the message names the
 *  references that break when the column is used. One `remove_field` (one Undo). */
export function ColumnDeleteDialog({
  table,
  field,
  onClose,
}: {
  table: DataTable;
  field: DataField;
  onClose: () => void;
}) {
  const { t: dt } = useDataTableI18n();
  const usage = useDataUsageSource().useFieldUsage(table, field);
  const write = useWrite();
  const fieldId = field.id ?? field.key;
  return (
    <ConfirmDialog
      isOpen
      title={dt("fieldDeleteConfirmTitle", { key: field.key })}
      message={
        usage.length > 0
          ? dt("fieldDeleteConfirmUsed", {
              key: field.key,
              count: usage.length,
            })
          : dt("fieldDeleteConfirm", { key: field.key })
      }
      tone="danger"
      onConfirm={() =>
        void write([
          { op: "remove_field", collectionId: table.id, fieldId },
        ]).then((ok) => {
          if (ok) {
            announceDataPanelStatus(dt("fieldDeleted", { key: field.key }), {
              tone: "success",
            });
          }
          onClose();
        })
      }
      onCancel={onClose}
    />
  );
}

/** The editor's body with its data (the usage source · the store) — the popover's content. */
export function ColumnEditor({
  table,
  field,
  focus,
  onClose,
}: {
  table: DataTable;
  field: DataField;
  focus?: "type";
  onClose: () => void;
}) {
  const { t: dt } = useDataTableI18n();
  const usage = useDataUsageSource().useFieldUsage(table, field);
  const write = useWrite();
  return (
    <FieldForm
      key={field.id ?? field.key}
      collectionId={table.id}
      schema={table.schema}
      existingKeys={table.schema.map((f) => f.key)}
      rows={table.mockData}
      field={field}
      keyField={table.keyField}
      titleField={table.titleField}
      tableName={table.name}
      usage={usage}
      dt={dt}
      write={write}
      onClose={onClose}
      focus={focus}
    />
  );
}

interface FieldFormProps {
  collectionId: string;
  /** The table's columns (a formula names them by key, stores them by id). */
  schema: readonly DataField[];
  existingKeys: string[];
  rows: readonly Record<string, unknown>[];
  field: DataField;
  /** ADR-313 — the table's key field id. */
  keyField?: string;
  /** ADR-341 — the table's title field id and its name (a reference table's name). */
  titleField?: string;
  tableName: string;
  usage: readonly FieldUsageRef[];
  dt: Dt;
  write: (ops: DataOp[], label?: string) => Promise<boolean>;
  onClose: () => void;
  focus?: "type";
}

/**
 * The default the column will keep after a type change — the current default re-read as the new
 * type (`resolveFieldDefault`); `cleared` when it does not fit.
 */
function remapDefault(
  field: DataField,
  newType: DataFieldType,
): { patch: Record<string, unknown>; cleared: boolean } {
  if (field.defaultValue === null || field.defaultValue === undefined)
    return { patch: {}, cleared: false };
  const next = resolveFieldDefault({ ...field, type: newType });
  return next.ok
    ? { patch: { defaultValue: next.value }, cleared: false }
    : { patch: { defaultValue: null }, cleared: true };
}

function FieldForm({
  collectionId,
  schema,
  existingKeys,
  rows,
  field,
  keyField,
  titleField,
  tableName,
  usage,
  dt,
  write,
  onClose,
  focus,
}: FieldFormProps) {
  // A rejected rename (empty · duplicate) remounts the key input back to the stored key.
  const [keyNonce, setKeyNonce] = useState(0);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [pendingType, setPendingType] = useState<PendingTypeChange | null>(
    null,
  );
  // ADR-291 — the computed switch: on before a formula is written shows the input (nothing
  // written yet); off on a computed column writes `formula: null`.
  const computed = !!field.formula;
  const [computedDraft, setComputedDraft] = useState(computed);
  // (The stored values replace the drafts in the render they change in — not an effect's second.)
  const [shownComputed, setShownComputed] = useState(computed);
  if (shownComputed !== computed) {
    setShownComputed(computed);
    setComputedDraft(computed);
  }
  const formulaEngine = useFormulaEngine(computedDraft);
  const shownFormula = useMemo(
    () =>
      field.formula ? formulaShown(formulaEngine, field.formula, schema) : "",
    [field.formula, formulaEngine, schema],
  );
  const [formulaText, setFormulaText] = useState(shownFormula);
  const [formulaError, setFormulaError] = useState<string | null>(null);
  const [formulaOf, setFormulaOf] = useState(shownFormula);
  if (formulaOf !== shownFormula) {
    setFormulaOf(shownFormula);
    setFormulaText(shownFormula);
    setFormulaError(null);
  }
  // (ADR-341 — 「Choice」 is offered where choices fit: a text · number · list field.)
  const choiceFits = ["string", "number", "array"].includes(field.type);
  const { options: typeOptions, descriptions: typeHints } = useTypeOptions(
    dt,
    computedDraft,
    choiceFits,
  );
  // (Past the choice limit, 「Choice」 offers the reference table instead — Decision 4.)
  const [overChoiceLimit, setOverChoiceLimit] = useState(false);

  const fieldId = field.id ?? field.key;
  const type = field.type;

  // ADR-313 Decision 2 · 사용자 결정 6 — the value notation: a closed list (Y/N · a number text · a
  // compact date …), picking one may change the type; the authored rows that read are rewritten, the
  // rest asks clear / keep (the type change's rule).
  const [pendingEncoding, setPendingEncoding] = useState<{
    choice: ColumnChoice;
    preview: EncodingChangePreview;
  } | null>(null);
  const storedChoice = useMemo<ColumnChoice | undefined>(
    () =>
      field.encoding
        ? { type: field.type, encoding: field.encoding }
        : undefined,
    [field.type, field.encoding],
  );
  const notationOptions = useMemo(() => {
    const presets = [...ENCODING_PRESETS];
    if (
      storedChoice &&
      !presets.some((c) => choiceId(c) === choiceId(storedChoice))
    )
      presets.push(storedChoice);
    return [
      { value: "", label: dt("fieldNotationNone") },
      ...presets.map((choice) => ({
        value: choiceId(choice),
        label: choiceLabel(choice, dt),
      })),
    ];
  }, [dt, storedChoice]);
  const notationChoice = (id: string): ColumnChoice | undefined =>
    id === ""
      ? { type: field.type }
      : (ENCODING_PRESETS.find((c) => choiceId(c) === id) ??
        (storedChoice && choiceId(storedChoice) === id
          ? storedChoice
          : undefined));
  const requestNotation = (id: string) => {
    const choice = notationChoice(id);
    if (!choice || id === (storedChoice ? choiceId(storedChoice) : "")) return;
    const remap =
      choice.type !== field.type ? remapDefault(field, choice.type).patch : {};
    const preview = previewEncodingChange(field, choice, rows);
    if (preview.invalidRowIndexes.length === 0) {
      void write(
        encodingChangeToOps(
          collectionId,
          field,
          choice,
          preview,
          "keep",
          remap,
        ),
      );
      return;
    }
    setPendingEncoding({ choice, preview });
  };
  const applyNotation = async (mode: "keep" | "clear") => {
    if (!pendingEncoding) return;
    const { choice, preview } = pendingEncoding;
    const remap =
      choice.type !== field.type ? remapDefault(field, choice.type).patch : {};
    setPendingEncoding(null);
    await write(
      encodingChangeToOps(collectionId, field, choice, preview, mode, remap),
    );
  };

  // The default as text — committed on blur · Enter (`coerceCellValue`), the stored value re-read
  // through `resolveFieldDefault` (a legacy text default shows coerced; a mismatch shows a note).
  const storedDefault = useMemo(() => resolveFieldDefault(field), [field]);
  const [defaultText, setDefaultText] = useState(() =>
    storedDefault.ok ? formatCellValue(storedDefault.value) : "",
  );
  const [defaultError, setDefaultError] = useState<string | null>(() =>
    storedDefault.ok ? null : dt("fieldDefaultInvalid"),
  );
  const [defaultNote, setDefaultNote] = useState<string | null>(null);
  const [defaultOf, setDefaultOf] = useState({ storedDefault, dt });
  if (defaultOf.storedDefault !== storedDefault || defaultOf.dt !== dt) {
    setDefaultOf({ storedDefault, dt });
    setDefaultText(
      storedDefault.ok ? formatCellValue(storedDefault.value) : "",
    );
    setDefaultError(storedDefault.ok ? null : dt("fieldDefaultInvalid"));
  }

  const commitKey = async (draft: string) => {
    const plan = planFieldRename(collectionId, field, existingKeys, draft);
    if (plan.kind === "noop") return;
    if (plan.kind === "empty") {
      globalToast.warning(dt("fieldKeyEmpty"));
      setKeyNonce((n) => n + 1);
      return;
    }
    if (plan.kind === "dup") {
      globalToast.warning(dt("fieldKeyDup", { key: plan.key }));
      setKeyNonce((n) => n + 1);
      return;
    }
    const label = dt("fieldRenamed", { from: field.key, to: plan.key });
    const ok = await write([plan.op], label);
    if (ok) announceDataPanelStatus(label);
  };

  // Opened from the type icon — the type select's trigger takes focus (after the dialog's own
  // autofocus).
  const typeRowRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (focus === "type")
      typeRowRef.current
        ?.querySelector<HTMLElement>(".react-aria-Select .react-aria-Button")
        ?.focus();
  }, [focus]);

  // (The write's answer: `false` = refused — an input that sent it puts its text back.)
  const patchField = (patch: Record<string, unknown>) =>
    write([{ op: "update_field", collectionId, fieldId, patch }]);

  const commitFormula = () => {
    if (!formulaEngine) return;
    const resultType = formulaColumnType(type);
    const result = readFormula(
      dt,
      formulaEngine,
      formulaText,
      {
        ...(field.id ? { id: field.id } : {}),
        key: field.key,
        type: resultType,
      },
      schema,
    );
    if ("error" in result) {
      setFormulaError(result.error);
      return;
    }
    setFormulaError(null);
    if (result.stored === field.formula && resultType === type) return;
    void patchField({
      formula: result.stored,
      ...(resultType !== type ? { type: resultType } : {}),
      // (A computed column has no default — its cells are the formula's.)
      ...(field.defaultValue !== undefined ? { defaultValue: null } : {}),
    });
  };
  const toggleComputed = (on: boolean) => {
    setComputedDraft(on);
    setFormulaError(null);
    if (!on && computed) void patchField({ formula: null });
    if (on) setFormulaText(shownFormula);
  };

  const commitDefault = () => {
    const coerced = coerceCellValue(type, defaultText);
    if (!coerced.ok) {
      setDefaultError(dt("fieldDefaultInvalid"));
      return;
    }
    setDefaultError(null);
    const current = storedDefault.ok ? storedDefault.value : null;
    if (formatCellValue(coerced.value) === formatCellValue(current)) return;
    void patchField({ defaultValue: coerced.value });
  };

  // (ADR-341 — leaving 「Choice」 for another type drops the choices: a list field keeps text
  //  choices the document would accept, and would still show as 「Choice」.)
  const dropChoices = field.options?.length ? { options: null } : {};
  const requestTypeChange = (picked: DataFieldType | "choice") => {
    // ADR-341 사용자 결정 1 — 「선택지」 is a text (or number · list) field with choices: picking
    //   it makes them from the rows' values (「값에서 만들기」); leaving it drops them.
    const hasChoices = !!field.options?.length;
    if (picked === "choice") {
      if (hasChoices || !choiceFits) return;
      const base =
        field.type === "number" || field.type === "array"
          ? field.type
          : "string";
      const made = choicesFromRows({ ...field, type: base }, rows);
      if (!made) {
        setDefaultNote(dt("fieldChoiceLimit", { limit: FIELD_OPTION_LIMIT }));
        setOverChoiceLimit(field.type !== "array");
        return;
      }
      const options = made.length
        ? made
        : [
            {
              value: base === "number" ? 1 : dt("fieldChoiceDefault", { n: 1 }),
            },
          ];
      void patchField({
        options,
        ...(base !== field.type ? { type: base } : {}),
        // (A closed value set is not an identifier — the document refuses both.)
        ...(field.role === "identifier" ? { role: null } : {}),
      });
      return;
    }
    const newType = picked;
    setOverChoiceLimit(false);
    // (The choice limit's note goes with its offer — a type change writes its own note.)
    setDefaultNote(null);
    if (hasChoices && newType === shownFieldType(field.type)) {
      void patchField({ options: null });
      return;
    }
    // (JSON is one choice — an `array` column picking it again changes nothing.)
    if (newType === shownFieldType(field.type)) return;
    // (A computed column's type is its result type — no stored cells to preview.)
    if (computed) {
      void patchField({ type: newType, ...dropChoices });
      return;
    }
    const remap = remapDefault(field, newType);
    setDefaultNote(remap.cleared ? dt("fieldDefaultCleared") : null);
    const preview = previewTypeChange(field, newType, rows);
    if (preview.invalidCount === 0) {
      void patchField({ type: newType, ...remap.patch, ...dropChoices });
      return;
    }
    setPendingType({
      newType,
      total: preview.total,
      invalidRowIndexes: preview.invalidRowIndexes,
    });
  };

  const applyTypeChange = async (mode: "keep" | "clear") => {
    if (!pendingType) return;
    const remap = remapDefault(field, pendingType.newType);
    const ops = typeChangeToOps({
      collectionId,
      field,
      newType: pendingType.newType,
      invalidRowIndexes: pendingType.invalidRowIndexes,
      mode,
      rows,
      fieldKey: field.key,
    }).map((op) =>
      op.op === "update_field"
        ? { ...op, patch: { ...op.patch, ...remap.patch, ...dropChoices } }
        : op,
    );
    setPendingType(null);
    await write(ops);
  };

  const deleteField = async () => {
    if (usage.length > 0) {
      setConfirmDelete(true);
      return;
    }
    await runDelete();
  };
  const runDelete = async () => {
    setConfirmDelete(false);
    const ok = await write([{ op: "remove_field", collectionId, fieldId }]);
    if (ok) {
      announceDataPanelStatus(dt("fieldDeleted", { key: field.key }), {
        tone: "success",
      });
      onClose();
    }
  };

  return (
    <div className="datatable-field-form" data-mode="edit">
      <Section
        id="datatable-column-name"
        title={dt("fieldSectionName")}
        collapsible={false}
      >
        <div className="fieldset-row" data-wide>
          <PropertyInput
            key={`key-${keyNonce}`}
            className="datatable-field-key"
            label={dt("fieldName")}
            value={field.key}
            onChange={(next) => void commitKey(next)}
          />
        </div>
        <div className="fieldset-row" data-wide>
          <PropertyInput
            className="datatable-field-label"
            label={dt("fieldLabel")}
            value={field.label ?? ""}
            // (ADR-351 Decision 2 — a hierarchy's kind suggests what its parent is called.)
            placeholder={
              field.reference?.hierarchy
                ? dt(`hierarchy.parent.${field.reference.hierarchy.kind}`)
                : undefined
            }
            onChange={(v) => {
              if (v !== (field.label ?? ""))
                void patchField({ label: v === "" ? null : v });
            }}
          />
        </div>
      </Section>

      <Section
        id="datatable-column-type"
        title={dt("fieldSectionType")}
        collapsible={false}
      >
        <div className="fieldset-row" data-wide>
          <PropertySwitch
            className="datatable-field-computed"
            label={dt("fieldComputed")}
            isSelected={computedDraft}
            onChange={toggleComputed}
          />
        </div>
        {/* Type — the Builder Select (its list is the panel picker: 28 rows · ✓), every option
            with its one-line hint, the trigger shows the current type's icon. Opened from the
            head's type icon, the trigger takes focus. */}
        <div className="fieldset-row" data-wide ref={typeRowRef}>
          <PropertySelect
            className="datatable-field-type"
            label={dt("fieldType")}
            icon={resolveFieldGlyph(field)}
            value={
              computedDraft
                ? formulaColumnType(type)
                : field.options?.length
                  ? "choice"
                  : shownFieldType(type)
            }
            optionValueMode="literal"
            options={typeOptions}
            descriptions={typeHints}
            onChange={(next) =>
              requestTypeChange(next as DataFieldType | "choice")
            }
            afterControl={
              defaultNote ? (
                <span slot="description" className="datatable-field-note">
                  {defaultNote}
                </span>
              ) : undefined
            }
          />
        </div>
        {overChoiceLimit ? (
          <Button
            className="control-button datatable-field-to-reference"
            onPress={() => {
              setOverChoiceLimit(false);
              setDefaultNote(null);
              void write(
                referenceTableOps({ collectionId, tableName, field, dt, rows }),
                dt("fieldChoiceToReference"),
              );
            }}
          >
            {dt("fieldChoiceToReference")}
          </Button>
        ) : null}
        {computedDraft ? (
          <FormulaInput
            dt={dt}
            text={formulaText}
            error={formulaError}
            loading={!formulaEngine}
            onChange={(next) => {
              setFormulaText(next);
              setFormulaError(null);
            }}
            onCommit={commitFormula}
          />
        ) : null}
        {type === "string" && !computedDraft ? (
          <FormatSelect
            value={field.format}
            dt={dt}
            onChange={(format) => void patchField({ format: format ?? null })}
          />
        ) : null}
        {computedDraft ? null : (
          <div className="fieldset-row" data-wide>
            <PropertySelect
              className="datatable-field-notation"
              label={dt("fieldNotation")}
              value={storedChoice ? choiceId(storedChoice) : ""}
              optionValueMode="literal"
              translateOptions={false}
              options={notationOptions}
              onChange={requestNotation}
            />
          </div>
        )}
        {computedDraft ? null : (
          <div className="fieldset-row" data-wide>
            <FieldValueInput
              className="datatable-field-default"
              field={{ ...field, defaultValue: null }}
              label={dt("fieldDefault")}
              text={defaultText}
              placeholder={dt("rowFormEmpty")}
              error={defaultError}
              onChange={(text) => {
                setDefaultText(text);
                setDefaultError(null);
                // The boolean Select commits as it changes (no blur).
                if (type === "boolean") {
                  const coerced = coerceCellValue(type, text);
                  if (coerced.ok)
                    void patchField({ defaultValue: coerced.value });
                }
              }}
              onBlur={type === "boolean" ? undefined : commitDefault}
              onSubmit={commitDefault}
            />
          </div>
        )}
      </Section>

      <FieldSharedDefinitionSection
        collectionId={collectionId}
        field={field}
        write={write}
      />

      {field.options?.length && field.id ? (
        <FieldChoicesSection
          collectionId={collectionId}
          tableName={tableName}
          field={field}
          dt={dt}
          write={write}
        />
      ) : null}

      {field.id && field.type !== "reference" && field.type !== "page" ? (
        <FieldFormatSection
          collectionId={collectionId}
          field={field}
          schema={schema}
          dt={dt}
          write={write}
        />
      ) : null}

      <Section
        id="datatable-column-rules"
        title={dt("fieldSectionRules")}
        collapsible={false}
      >
        <div className="fieldset-row" data-wide>
          <PropertySwitch
            label={dt("fieldRequired")}
            isSelected={field.required ?? false}
            onChange={(checked) => void patchField({ required: checked })}
          />
        </div>
        {computed || !field.id ? null : (
          <div className="fieldset-row" data-wide>
            {/* ADR-313 Decision 6 — the table's key field (an item's key in every bound list). */}
            <PropertySwitch
              className="datatable-field-keyfield"
              label={dt("fieldKeyField")}
              isSelected={keyField === field.id}
              onChange={(checked) =>
                void write([
                  {
                    op: "update_collection",
                    collectionId,
                    patch: { keyField: checked ? field.id! : null },
                  },
                ])
              }
            />
          </div>
        )}
        {field.id ? (
          <FieldMeaningRules
            collectionId={collectionId}
            field={field}
            titleField={titleField}
            autoTitleField={
              collectionTitleFieldOf({ schema, keyField }, undefined)?.id
            }
            dt={dt}
            write={write}
          />
        ) : null}
        {type === "reference" ? (
          <ReferenceTarget
            fieldId={field.id ?? field.key}
            reference={field.reference}
            collectionId={collectionId}
            dt={dt}
            onChange={(reference) => patchField({ reference })}
            onHierarchy={() => {
              const table = useDataStore
                .getState()
                .collections.get(collectionId);
              const declared =
                table &&
                declareHierarchy(table, {
                  kind: "field",
                  fieldId: field.id ?? field.key,
                });
              if (!declared || "refuse" in declared)
                globalToast.warning(dt("hierarchy.noKey"));
              else void write(declared.ops);
            }}
          />
        ) : null}
        {/* (ADR-351 — a computed parent has no reference picker: its hierarchy is still named here.) */}
        {type !== "reference" && field.reference?.hierarchy ? (
          <HierarchySettings
            reference={field.reference}
            schema={schema}
            dt={dt}
            onChange={(reference) => patchField({ reference })}
          />
        ) : null}
      </Section>
      {/* ADR-343 — a related-rows aggregate (a derived column — never stored). */}
      {field.id && !computed ? (
        <FieldRollupSection
          collectionId={collectionId}
          field={field}
          dt={dt}
          patchField={patchField}
        />
      ) : null}
      {/* ADR-343 Decision 8 — the 「참고」 mark of a value worked out here (always on this surface; the switch is for the running screen). */}
      {field.id && (field.rollup || field.limitPart) ? (
        <div className="fieldset-row" data-wide>
          <PropertySwitch
            label={dt("mark.switch")}
            isSelected={field.referenceMark !== false}
            onChange={(on) =>
              void patchField({ referenceMark: on ? null : false })
            }
          />
        </div>
      ) : null}
      {/* ADR-343 Decision 8 — a number field's limits (Meter · ProgressBar · grade fields read them). */}
      {field.id ? (
        <FieldLimitSection
          collectionId={collectionId}
          field={field}
          dt={dt}
          patchField={patchField}
          write={write}
        />
      ) : null}

      <Section
        id="datatable-column-usage"
        title={dt("fieldUsage")}
        collapsible={false}
      >
        <div className="fieldset-row" data-wide>
          <PropertyFieldset
            legend={dt("fieldUsage")}
            className="datatable-field-usage"
          >
            <span className="react-aria-Input">
              {usage.length > 0
                ? dt("fieldUsedBy", { count: usage.length })
                : dt("fieldUsedByNone")}
            </span>
          </PropertyFieldset>
        </div>

        <Button
          className="control-button"
          data-tone="danger"
          onPress={() => void deleteField()}
        >
          <DeleteIcon size={iconSmall.size} />
          {dt("fieldDelete")}
        </Button>
      </Section>

      <ConfirmDialog
        isOpen={confirmDelete}
        title={dt("fieldDeleteConfirmTitle", { key: field.key })}
        message={dt("fieldDeleteConfirmUsed", {
          key: field.key,
          count: usage.length,
        })}
        tone="danger"
        onConfirm={() => void runDelete()}
        onCancel={() => setConfirmDelete(false)}
      />

      <ConfirmDialog
        isOpen={pendingType !== null}
        title={dt("fieldTypeChangeTitle", { key: field.key })}
        message={
          pendingType
            ? dt("fieldTypeChangeInvalid", {
                total: pendingType.total,
                count: pendingType.invalidRowIndexes.length,
                type: dt(
                  FIELD_TYPES.find((f) => f.value === pendingType.newType)
                    ?.i18n ?? pendingType.newType,
                ),
              })
            : ""
        }
        tone="default"
        confirmLabel={dt("fieldTypeChangeClear")}
        cancelLabel={dt("fieldTypeChangeKeep")}
        onConfirm={() => void applyTypeChange("clear")}
        onCancel={() => void applyTypeChange("keep")}
        onDismiss={() => setPendingType(null)}
      />

      <ConfirmDialog
        isOpen={pendingEncoding !== null}
        title={dt("fieldNotationChangeTitle", { key: field.key })}
        message={
          pendingEncoding
            ? dt("fieldNotationInvalid", {
                total: pendingEncoding.preview.total,
                count: pendingEncoding.preview.invalidRowIndexes.length,
                notation: choiceLabel(pendingEncoding.choice, dt),
              })
            : ""
        }
        tone="default"
        confirmLabel={dt("fieldTypeChangeClear")}
        cancelLabel={dt("fieldTypeChangeKeep")}
        onConfirm={() => void applyNotation("clear")}
        onCancel={() => void applyNotation("keep")}
        onDismiss={() => setPendingEncoding(null)}
      />
    </div>
  );
}

/**
 * ADR-289 — create mode: name · type (with hints) · default · required · reference target ·
 * 「Create more」. One `add_field` per column; the key check is the rename planner's.
 */
export function ColumnCreator({
  table,
  onClose,
}: {
  table: DataTable;
  onClose: () => void;
}) {
  const { t: dt } = useDataTableI18n();
  const { t } = useI18n();
  const write = useWrite();
  const [computed, setComputed] = useState(false);
  const [formulaText, setFormulaText] = useState("");
  const [formulaError, setFormulaError] = useState<string | null>(null);
  const formulaEngine = useFormulaEngine(computed);
  const { options: typeOptions, descriptions: typeHints } = useTypeOptions(
    dt,
    computed,
  );
  const [key, setKey] = useState("");
  const [keyNonce, setKeyNonce] = useState(0);
  const [type, setType] = useState<DataFieldType>("string");
  const [format, setFormat] = useState<DataField["format"]>(undefined);
  const [defaultText, setDefaultText] = useState("");
  const [defaultError, setDefaultError] = useState<string | null>(null);
  const [required, setRequired] = useState(false);
  const [reference, setReference] = useState<
    DataField["reference"] | undefined
  >(undefined);
  const [createMore, setCreateMore] = useState(false);
  // The key input takes focus when the popover opens (one primary input — autofocus on desktop).
  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    rootRef.current
      ?.querySelector<HTMLInputElement>(".datatable-field-key input")
      ?.focus();
  }, []);
  const draft = useMemo<DataField>(
    () => ({
      key: key.trim(),
      type: computed ? formulaColumnType(type) : type,
      ...(!computed && type === "string" && format ? { format } : {}),
      ...(required ? { required: true } : {}),
      ...(!computed && type === "reference" && reference ? { reference } : {}),
    }),
    [computed, key, type, format, required, reference],
  );

  const reset = () => {
    setKey("");
    setKeyNonce((n) => n + 1);
    setType("string");
    setComputed(false);
    setFormulaText("");
    setFormulaError(null);
    setFormat(undefined);
    setDefaultText("");
    setDefaultError(null);
    setRequired(false);
    setReference(undefined);
  };

  const create = async () => {
    const next = key.trim();
    if (next === "") {
      globalToast.warning(dt("fieldKeyEmpty"));
      return;
    }
    if (table.schema.some((f) => f.key === next)) {
      globalToast.warning(dt("fieldKeyDup", { key: next }));
      return;
    }
    let formula: string | undefined;
    if (computed) {
      if (!formulaEngine) return;
      const result = readFormula(
        dt,
        formulaEngine,
        formulaText,
        { key: next, type: draft.type },
        table.schema,
      );
      if ("error" in result) {
        setFormulaError(result.error);
        return;
      }
      formula = result.stored;
    }
    const coerced = computed
      ? { ok: true as const, value: null }
      : coerceCellValue(type, defaultText);
    if (!coerced.ok) {
      setDefaultError(dt("fieldDefaultInvalid"));
      return;
    }
    const field: DataField = {
      ...draft,
      key: next,
      ...(coerced.value !== null ? { defaultValue: coerced.value } : {}),
      ...(formula !== undefined ? { formula } : {}),
    };
    const ok = await write(
      [
        // (ADR-351 사용자 결정 4 — a hierarchy goes by the table's declared key.)
        ...(field.reference?.hierarchy && !table.keyField
          ? [
              {
                op: "update_collection" as const,
                collectionId: table.id,
                patch: { keyField: field.reference.keyField },
              },
            ]
          : []),
        { op: "add_field", collectionId: table.id, field },
      ],
      dt("fieldAdded", { key: next }),
    );
    if (!ok) return;
    announceDataPanelStatus(dt("fieldAdded", { key: next }), {
      tone: "success",
    });
    if (createMore) reset();
    else onClose();
  };

  return (
    <div ref={rootRef} className="datatable-field-form" data-mode="create">
      <Section
        id="datatable-column-create"
        title={dt("fieldCreateTitle")}
        collapsible={false}
      >
        <div className="fieldset-row" data-wide>
          <PropertyInput
            key={`key-${keyNonce}`}
            className="datatable-field-key"
            label={dt("fieldName")}
            value={key}
            placeholder={dt("fieldNamePlaceholder")}
            onChange={setKey}
          />
        </div>
        <div className="fieldset-row" data-wide>
          <PropertySwitch
            className="datatable-field-computed"
            label={dt("fieldComputed")}
            isSelected={computed}
            onChange={(on) => {
              setComputed(on);
              setFormulaError(null);
            }}
          />
        </div>
        <div className="fieldset-row" data-wide>
          <PropertySelect
            className="datatable-field-type"
            label={dt("fieldType")}
            icon={computed ? COMPUTED_FIELD_GLYPH : resolveFieldGlyph(draft)}
            value={draft.type}
            optionValueMode="literal"
            options={typeOptions}
            descriptions={typeHints}
            onChange={(next) => {
              setType(next as DataFieldType);
              setDefaultText("");
              setDefaultError(null);
            }}
          />
        </div>
        {computed ? (
          <FormulaInput
            dt={dt}
            text={formulaText}
            error={formulaError}
            loading={!formulaEngine}
            onChange={(next) => {
              setFormulaText(next);
              setFormulaError(null);
            }}
          />
        ) : null}
        {type === "string" && !computed ? (
          <FormatSelect value={format} dt={dt} onChange={setFormat} />
        ) : null}
        {computed ? null : (
          <div className="fieldset-row" data-wide>
            <FieldValueInput
              className="datatable-field-default"
              field={draft}
              label={dt("fieldDefault")}
              text={defaultText}
              placeholder={dt("rowFormEmpty")}
              error={defaultError}
              onChange={(text) => {
                setDefaultText(text);
                setDefaultError(null);
              }}
              onSubmit={() => void create()}
            />
          </div>
        )}
        <div className="fieldset-row" data-wide>
          <PropertySwitch
            label={dt("fieldRequired")}
            isSelected={required}
            onChange={setRequired}
          />
        </div>
        {type === "reference" && !computed ? (
          <ReferenceTarget
            reference={reference}
            collectionId={table.id}
            dt={dt}
            onChange={setReference}
            onHierarchy={() => {
              const keyField = hierarchyKeyOf(table);
              if (!keyField) globalToast.warning(dt("hierarchy.noKey"));
              else
                setReference({
                  collectionId: table.id,
                  keyField,
                  hierarchy: {
                    name: key.trim() || dt("hierarchy.parent.other"),
                    kind: "other",
                  },
                });
            }}
          />
        ) : null}
        <div className="fieldset-row" data-wide>
          <PropertySwitch
            className="datatable-field-more"
            label={dt("rowFormCreateMore")}
            labelMode="inline"
            isSelected={createMore}
            onChange={setCreateMore}
          />
        </div>
        <div className="datatable-field-actions">
          <Button className="control-button" onPress={onClose}>
            {t("common.cancel")}
          </Button>
          <Button
            className="control-button"
            data-variant="primary"
            onPress={() => void create()}
          >
            {dt("create")}
          </Button>
        </div>
      </Section>
    </div>
  );
}

/** ADR-351 Decision 2 · 4 — a hierarchy's own settings: its name, kind and 「has children」 field. */
function HierarchySettings({
  reference,
  schema,
  dt,
  onChange,
}: {
  reference: NonNullable<DataField["reference"]>;
  schema: readonly DataField[];
  dt: Dt;
  onChange: (reference: NonNullable<DataField["reference"]>) => unknown;
}) {
  const hierarchy = reference.hierarchy!;
  const set = (patch: Partial<typeof hierarchy>) => {
    const next = { ...hierarchy, ...patch };
    if (!next.hasChildren)
      delete (next as { hasChildren?: string }).hasChildren;
    return onChange({ ...reference, hierarchy: next });
  };
  return (
    <>
      <PropertyInput
        className="datatable-field-hierarchy-name"
        label={dt("hierarchy.name")}
        value={hierarchy.name}
        onChange={(next) => {
          const name = next.trim();
          // (A hierarchy always has a name: an emptied one goes back.)
          return name ? set({ name }) : Promise.resolve(false);
        }}
      />
      <PropertySelect
        label={dt("hierarchy.kindLabel")}
        value={hierarchy.kind}
        optionValueMode="literal"
        translateOptions={false}
        options={HIERARCHY_KINDS.map((kind) => ({
          value: kind,
          label: dt(`hierarchy.kind.${kind}`),
        }))}
        onChange={(kind) => void set({ kind: kind as HierarchyKind })}
      />
      <PropertySelect
        label={dt("hierarchy.childFlag")}
        value={hierarchy.hasChildren ?? ""}
        optionValueMode="literal"
        translateOptions={false}
        options={[
          { value: "", label: dt("fieldReferenceNone") },
          ...schema
            .filter((field) => field.type === "boolean" && field.id)
            .map((field) => ({ value: field.id!, label: field.key })),
        ]}
        onChange={(hasChildren) => void set({ hasChildren })}
      />
      <p className="datatable-field-hint">
        {hierarchy.parentFromRequest
          ? dt("hierarchy.fromRequest")
          : dt("hierarchy.hint")}
      </p>
    </>
  );
}

/**
 * ADR-284 Decision 4 — a reference field's target: the collection its values are keys of and the
 * field of that collection the key matches (its `id`, usually). A view reads the target row's
 * fields by a path through this field (`team.name`). Pages is not offered — a column of pages is the
 * 「Page」 type (it picks pages, links a menu and leaves a deleted page's row out — ADR-337 사용자
 * 결정 4); a column that points at it already keeps showing it.
 */
function ReferenceTarget({
  fieldId,
  reference,
  collectionId,
  dt,
  onChange,
  onHierarchy,
}: {
  fieldId?: string;
  reference: DataField["reference"];
  collectionId: string;
  dt: Dt;
  onChange: (reference: NonNullable<DataField["reference"]>) => unknown;
  /** ADR-351 — this table picked as the target: the column becomes a hierarchy of it. */
  onHierarchy?: () => void;
}) {
  const collections = useDataStore((state) => state.collections);
  const owner = collections.get(collectionId);
  // (ADR-351 Decision 6 — the rows the data check judges: the API tables read whole count as whole,
  //  a computed parent by its cells.)
  const whole = useDataStore((state) => wholeRuntimeTables(state).join("\n"));
  const formulaEngine = useFormulaEngine(schemaHasFormula(owner?.schema));
  const diagnostics = useMemo(() => {
    void formulaEngine;
    if (!fieldId) return [];
    const tables = withWholeRows(
      [...collections.values()],
      new Set(whole ? whole.split("\n") : []),
    );
    const own = tables.find((table) => table.id === collectionId);
    return own
      ? catalogRelationDiagnostics(
          own,
          tables,
          resolveScheduleTimeZone(undefined),
        ).filter((item) => item.field === fieldId)
      : [];
  }, [collections, whole, collectionId, fieldId, formulaEngine]);
  const ownField = owner?.schema.find((f) => (f.id ?? f.key) === fieldId);
  const targetId = reference?.collectionId;
  const targets = [...collections.values()].filter(
    (table) =>
      table.id !== collectionId &&
      (table.system !== "pages" || table.id === targetId),
  );
  const hierarchy = reference?.hierarchy;
  // (A hierarchy's target · key are its table's own: nothing to pick.)
  const target = targetId && !hierarchy ? collections.get(targetId) : undefined;
  // (ADR-347 Decision 3 — plain fields only, the declared key first; a stored key that is no longer
  //  one of them stays shown so the value is not silently another.)
  const keyChoices = useMemo(
    () => (target ? referenceKeyChoices(target).choices : []),
    [target],
  );
  const storedKey = reference?.keyField;
  const keyOptions = [
    ...keyChoices.map((choice) => ({
      value: choice.id,
      label: choice.declared
        ? `${choice.key} · ${dt("fieldReferenceKeyDeclared")}`
        : choice.shared
          ? `${choice.key} · ${dt("fieldReferenceKeyShared")} ${choice.shared}`
          : choice.key,
    })),
    ...(storedKey && !keyChoices.some((choice) => choice.id === storedKey)
      ? [{ value: storedKey, label: storedKey }]
      : []),
  ];
  return (
    <div className="fieldset-row datatable-field-reference">
      <PropertySelect
        label={dt("fieldReferenceCollection")}
        value={reference?.collectionId ?? ""}
        optionValueMode="literal"
        translateOptions={false}
        options={[
          ...(reference
            ? []
            : [{ value: "", label: dt("fieldReferenceNone") }]),
          ...targets.map((table) => ({ value: table.id, label: table.name })),
          ...(hierarchy || onHierarchy
            ? [{ value: collectionId, label: dt("hierarchy.self") }]
            : []),
        ]}
        onChange={(tableId) => {
          if (tableId === collectionId) {
            if (!hierarchy) onHierarchy?.();
            return;
          }
          const next = collections.get(tableId);
          if (!next) return;
          // (ADR-347 Decision 3 — the target's declared key, else its `id` field, else its first
          //  plain field.)
          const key = referenceKeyInitial(next);
          if (key)
            onChange({
              // (Another table is no hierarchy of this one.)
              ...(reference?.constraints
                ? {
                    constraints: {
                      ...reference.constraints,
                      serverUnique: false,
                    },
                  }
                : {}),
              collectionId: next.id,
              keyField: key,
              // (ADR-343 — the name from the other side follows the field, not the target.)
              ...(reference?.inverseLabel
                ? { inverseLabel: reference.inverseLabel }
                : {}),
            });
        }}
      />
      {target ? (
        <PropertySelect
          label={dt("fieldReferenceKey")}
          value={reference?.keyField ?? ""}
          optionValueMode="literal"
          options={keyOptions}
          translateOptions={false}
          onChange={(value) =>
            onChange({
              ...reference,
              collectionId: target.id,
              ...(reference?.constraints
                ? {
                    constraints: {
                      ...reference.constraints,
                      serverUnique: false,
                    },
                  }
                : {}),
              keyField: value,
              ...(reference?.inverseLabel
                ? { inverseLabel: reference.inverseLabel }
                : {}),
            })
          }
        />
      ) : null}
      {hierarchy && reference ? (
        <HierarchySettings
          reference={reference}
          schema={owner?.schema ?? []}
          dt={dt}
          onChange={onChange}
        />
      ) : null}
      {(target || hierarchy) && reference ? (
        <PropertyInput
          className="datatable-field-inverse-label"
          label={dt("fieldReferenceInverse")}
          placeholder={
            hierarchy
              ? dt(`hierarchy.child.${hierarchy.kind}`)
              : dt("fieldReferenceInversePlaceholder")
          }
          value={reference.inverseLabel ?? ""}
          onChange={(next) => {
            const label = next.trim();
            if (label === (reference.inverseLabel ?? "")) return;
            const { inverseLabel: _previous, ...rest } = reference;
            onChange(label ? { ...rest, inverseLabel: label } : rest);
          }}
        />
      ) : null}
      {reference ? (
        <>
          {target && !target.useMockData ? (
            <PropertySwitch
              label={dt("relation.unique")}
              isSelected={!!reference.constraints?.serverUnique}
              onChange={(serverUnique) =>
                onChange({
                  ...reference,
                  constraints: { ...reference.constraints, serverUnique },
                })
              }
            />
          ) : null}
          {/* (A hierarchy's top rows have no parent — none can be required.) */}
          {hierarchy ? null : (
            <PropertySwitch
              label={dt("relation.required")}
              isSelected={!!reference.constraints?.required}
              onChange={(required) =>
                onChange({
                  ...reference,
                  constraints: { ...reference.constraints, required },
                })
              }
            />
          )}
          {(["min", "max"] as const).map((key) => (
            <PropertyInput
              key={key}
              label={key === "min" ? dt("relation.min") : dt("relation.max")}
              value={String(reference.constraints?.[key] ?? "")}
              onChange={(value) => {
                // (Not a count — a negative · a fraction · beyond a safe integer: the field goes back
                //  to the stored count.)
                if (
                  value !== "" &&
                  (!Number.isSafeInteger(Number(value)) || Number(value) < 0)
                )
                  return Promise.resolve(false);
                const constraints = { ...reference.constraints };
                if (value === "") delete constraints[key];
                else constraints[key] = Number(value);
                return onChange({ ...reference, constraints });
              }}
            />
          ))}
          <PropertySelect
            label={dt("relation.noOverlap")}
            value={reference.constraints?.noOverlap ?? ""}
            optionValueMode="literal"
            translateOptions={false}
            options={[
              { value: "", label: dt("relation.off") },
              ...(collections.get(collectionId)?.periods ?? []).map((p) => ({
                value: p.id,
                label: p.label ?? p.id,
              })),
            ]}
            onChange={(value) => {
              const constraints = { ...reference.constraints };
              if (value) constraints.noOverlap = value;
              else delete constraints.noOverlap;
              onChange({ ...reference, constraints });
            }}
          />
          <ul aria-label={dt("relation.check")}>
            {diagnostics.map((item, index) => (
              <li key={index}>
                {ownField?.label ?? ownField?.key} ·{" "}
                {(item.path?.join(" → ") ?? item.row) ||
                  // (no key value to show: one row by its place, or the whole check)
                  (item.index !== undefined
                    ? dt("relation.rowAt", { row: item.index + 1 })
                    : dt("relation.all"))}{" "}
                · {dt(`relation.status.${item.status}`)} ·{" "}
                {dt(`relation.code.${item.code}`)}
              </li>
            ))}
          </ul>
          <p className="datatable-field-hint">{dt("relation.hint")}</p>
        </>
      ) : null}
    </div>
  );
}
