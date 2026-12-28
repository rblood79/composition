/**
 * FieldValueInput — ADR-289 Decision 1 · 2: one labelled input per field type, shared by the row
 * form (every column) and the column editor (the default value). The value it edits is **text**
 * (`FieldDraft.text` — structure values as JSON, booleans as "true" / "false"); the caller coerces
 * it with `coerceCellValue` on save, so the form and the grid's cell editors follow one rule.
 *
 * - `string` · `email` · `url` — a growing textarea (one line to start, ⌘Enter submits)
 * - `number` — `inputMode="decimal"` · `boolean` — a three-way Select (empty · on · off)
 * - `date` — the browser picker of the value's shape (a day · a day and time · a time)
 * - `image` — a URL input with a preview · `array` · `object` — a JSON textarea
 * - `reference` — a ComboBox over the target table's rows (key field value · the first text column,
 *   50 matches, `useDeferredValue`) · `id` — read-only (`readonlyText`)
 *
 * Markup is the panel field (`fieldset.properties-aria` + `legend.fieldset-legend` + the control
 * box) — the error goes under the box as `role="alert"` (ADR-163 · web-interface-guidelines).
 */
import { resolveField } from "@composition/shared";
import { collectionTitleFieldOf } from "../../../../../../../packages/shared/src/collections/fieldMeaning";
import { fieldReferenceOf } from "../../../../../../../packages/shared/src/collections/fieldReference";
import { resolveCollectionSnapshot } from "../../../../../../../packages/shared/src/collections/collectionSnapshot";
import { DateValueInput } from "../../../components/inputs/DateValueInput";
import {
  useCallback,
  useDeferredValue,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from "react";
import { ChevronDown } from "lucide-react";
import { Button } from "react-aria-components/Button";
import { ComboBox as AriaComboBox } from "react-aria-components/ComboBox";
import { Input } from "react-aria-components/Input";
import { ListBox, ListBoxItem } from "react-aria-components/ListBox";
import { Popover } from "react-aria-components/Popover";
import { useOptionalI18n } from "../../../../i18n";
import type { DataField } from "../../../../types/builder/data.types";
import { iconProps, iconSmall } from "../../../../utils/ui/uiConstants";
import { PropertySelect } from "../../../components/property/PropertySelect";
import { useDataStore } from "../../../stores/data";
import { FieldGlyph } from "../utils/FieldGlyph";
import { keyCountsOf } from "./DataGrid.runtime";
import { resolveFieldGlyph } from "../utils/fieldTypes";
import { BUILDER_POPUP_LIST_CLASS } from "../../../styles/modules/builderPopupList";
import { TextArea } from "react-aria-components/TextArea";
import {
  isPageField,
  PAGES_DATA_ID,
} from "../../../../../../../packages/shared/src/collections/pageField";
import { isImeComposing } from "@/builder/utils/imeComposition";

export interface FieldValueInputProps {
  field: DataField;
  /** The legend — the column key in the row form, "Default value" in the column editor. */
  label: string;
  /** Show the type icon before the label (the row form). */
  showTypeIcon?: boolean;
  text: string;
  onChange: (text: string) => void;
  placeholder?: string;
  /** The text under the box (`role="alert"`) — required · not a value of the type · bad JSON. */
  error?: string | null;
  /** Enter in a single-line input · ⌘Enter in a textarea. */
  onSubmit?: () => void;
  /** Focus left the control (the column editor commits the default on blur). */
  onBlur?: () => void;
  /** `id` columns: the text shown instead of an input. */
  readonlyText?: string;
  /** The focusable element — the form focuses the first error. */
  controlRef?: (el: HTMLElement | null) => void;
  autoFocus?: boolean;
  className?: string;
  /**
   * ADR-337 — pick a page (a Pages row's parent): the pages it may take. Given, the field edits as a
   * 「Page」 field whatever its type.
   */
  pageChoices?: ReadonlySet<string>;
}

const REFERENCE_MATCH_MAX = 50;

export function FieldValueInput({
  field,
  label,
  showTypeIcon,
  text,
  onChange,
  placeholder,
  error,
  onSubmit,
  onBlur,
  readonlyText,
  controlRef,
  autoFocus,
  className,
  pageChoices,
}: FieldValueInputProps) {
  const i18n = useOptionalI18n();
  const t = useCallback(
    (key: string, params?: Record<string, string | number | boolean>) =>
      i18n ? i18n.t(`datatable.${key}`, params) : key,
    [i18n],
  );
  const errorId = `${field.id ?? field.key}-error`;
  // ADR-337 사용자 결정 4 — a 「Page」 cell (and a Pages row's parent — `pageChoices`) picks a page.
  const picksPage = isPageField(field);
  const pageOptions = usePageOptions(
    picksPage ? text : undefined,
    pageChoices,
    placeholder ?? t("pageNone"),
    t("pageMissing"),
  );

  const submitOnEnter = (e: ReactKeyboardEvent<HTMLElement>) => {
    // ⌘Z inside the input is the input's own undo — not the History stack (data-shortcut-local).
    if (e.key === "Enter" && !isImeComposing(e) && !e.shiftKey && !e.altKey) {
      e.preventDefault();
      e.stopPropagation();
      onSubmit?.();
    }
  };
  const submitOnCommandEnter = (e: ReactKeyboardEvent<HTMLElement>) => {
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      e.stopPropagation();
      onSubmit?.();
    }
  };

  const common = {
    // (The legend names the group — the text control inside takes the same name.)
    "aria-label": label,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": error ? errorId : undefined,
    "data-shortcut-local": "undo redo",
    autoFocus,
    onBlur,
  } as const;

  let control: ReactNode;
  if (readonlyText !== undefined) {
    control = (
      <span
        className="react-aria-Input datatable-value-readonly"
        ref={controlRef as (el: HTMLSpanElement | null) => void}
      >
        {readonlyText}
      </span>
    );
  } else if (field.type === "boolean" || picksPage) {
    return (
      <PropertySelect
        className={`datatable-value-field ${className ?? ""}`}
        label={label}
        translateLabel={false}
        icon={showTypeIcon ? resolveFieldGlyph(field) : undefined}
        value={picksPage || text === "true" || text === "false" ? text : ""}
        optionValueMode="literal"
        translateOptions={false}
        options={
          pageOptions ?? [
            { value: "", label: placeholder ?? t("rowFormEmpty") },
            { value: "true", label: t("rowFormBooleanOn") },
            { value: "false", label: t("rowFormBooleanOff") },
          ]
        }
        onChange={onChange}
        errorId={error ? errorId : undefined}
        afterControl={
          error ? (
            <span
              id={errorId}
              role="alert"
              className="datatable-value-error"
              slot="description"
            >
              {error}
            </span>
          ) : undefined
        }
      />
    );
  } else if (field.type === "number") {
    control = (
      <Input
        {...common}
        ref={controlRef}
        className="react-aria-Input"
        type="text"
        inputMode="decimal"
        value={text}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={submitOnEnter}
      />
    );
  } else if (field.type === "date") {
    // (One date type — the picker follows the value's shape: a day · a day and time · a time,
    //   the variables' date, 2026-10-29.)
    control = (
      <DateValueInput
        {...common}
        inputRef={controlRef}
        className="react-aria-Input"
        value={text}
        onValueChange={onChange}
        onKeyDown={submitOnEnter}
      />
    );
  } else if (field.type === "string" && field.format === "image") {
    control = (
      <>
        <Input
          {...common}
          ref={controlRef}
          className="react-aria-Input"
          type="url"
          value={text}
          placeholder={placeholder}
          spellCheck={false}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={submitOnEnter}
        />
        {text.trim() !== "" && (
          <img
            className="datatable-value-image"
            src={text.trim()}
            alt=""
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).hidden = true;
            }}
          />
        )}
      </>
    );
  } else if (field.type === "array" || field.type === "object") {
    control = (
      <TextArea
        {...common}
        ref={controlRef}
        className="react-aria-TextArea datatable-value-json"
        rows={3}
        spellCheck={false}
        value={text}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={submitOnCommandEnter}
      />
    );
  } else if (field.type === "reference") {
    control = (
      <ReferenceComboBox
        field={field}
        label={label}
        text={text}
        placeholder={placeholder}
        onChange={onChange}
        onSubmit={onSubmit}
        onBlur={onBlur}
        controlRef={controlRef}
        autoFocus={autoFocus}
        invalid={Boolean(error)}
        errorId={error ? errorId : undefined}
        ambiguousLabel={t("targetAmbiguous")}
      />
    );
  } else {
    // string (and its email · url formats) — a textarea that grows with the text (one line to start)
    control = (
      <TextArea
        {...common}
        ref={controlRef}
        className="react-aria-TextArea datatable-value-text"
        rows={1}
        spellCheck={field.type === "string" && !field.format}
        inputMode={
          field.format === "email"
            ? "email"
            : field.format === "url"
              ? "url"
              : undefined
        }
        value={text}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={submitOnCommandEnter}
      />
    );
  }

  return (
    <fieldset
      className={`properties-aria datatable-value-field ${className ?? ""}`}
      data-field-type={field.type}
    >
      <legend className="fieldset-legend">
        {showTypeIcon && (
          <FieldGlyph
            field={field}
            size={iconSmall.size}
            strokeWidth={iconSmall.strokeWidth}
            aria-hidden="true"
          />
        )}
        {label}
      </legend>
      <div className="react-aria-control react-aria-Group">{control}</div>
      {error && (
        <span id={errorId} role="alert" className="datatable-value-error">
          {error}
        </span>
      )}
    </fieldset>
  );
}

interface ReferenceItem {
  /** The list's key (RAC's item id) — the value, with the row's place when more than one row holds it. */
  id: string;
  /** The value the cell takes. */
  value: string;
  hint: string;
  /** ADR-347 — the rows holding this value when more than one does (0 = one row). */
  twins: number;
}

/**
 * The target table's rows as options — key field value · the title field beside it. ADR-347 Decision 2
 * — every row holding a value is shown (not the first of equal keys), the shared ones marked: picking
 * such a value leaves the reference 「모호」 (사용자 결정 1).
 */
function ReferenceComboBox({
  field,
  label,
  text,
  placeholder,
  onChange,
  onSubmit,
  onBlur,
  controlRef,
  autoFocus,
  invalid,
  errorId,
  ambiguousLabel,
}: {
  ambiguousLabel: string;
  field: DataField;
  label: string;
  text: string;
  placeholder?: string;
  onChange: (text: string) => void;
  onSubmit?: () => void;
  onBlur?: () => void;
  controlRef?: (el: HTMLElement | null) => void;
  autoFocus?: boolean;
  invalid: boolean;
  errorId?: string;
}) {
  const collections = useDataStore((state) => state.collections);
  // (The one reader of what a field points at — ADR-338 Decision 1.)
  const reference = fieldReferenceOf(field);
  const target = reference
    ? collections.get(reference.collectionId)
    : undefined;
  const items = useMemo<ReferenceItem[]>(() => {
    if (!target || !reference) return [];
    const keyField = resolveField(target.schema, reference.keyField);
    if (!keyField) return [];
    // (ADR-341 Decision 3 — the target table's title field names each row.)
    const hintField = collectionTitleFieldOf(target, keyField.id);
    const rows = resolveCollectionSnapshot(target).data;
    // (An empty key is no row's — the lists read it as none.)
    const held = keyCountsOf(rows, keyField.key).counts;
    const out: ReferenceItem[] = [];
    rows.forEach((row, at) => {
      const key = row[keyField.key];
      if (key === null || key === undefined || key === "") return;
      const id = String(key);
      const twins = held.get(id)! > 1 ? held.get(id)! : 0;
      const hint = hintField ? row[hintField.key] : undefined;
      out.push({
        id: twins ? `${id}\u0000${at}` : id,
        value: id,
        hint: hint === null || hint === undefined ? "" : String(hint),
        twins,
      });
    });
    return out;
  }, [target, reference?.collectionId, reference?.keyField]);
  // (RAC's own rule — `showAllItems`: a list opened from ▾ · ↓ shows every row, not the ones the
  //  cell's value matches; typing narrows it again. RAC applies it to `defaultItems` only — these
  //  items are filtered here, so the open's trigger is kept here.)
  const [showAll, setShowAll] = useState(false);
  // (Not deferred when the list opens whole — a deferred "" would show the narrowed list first.)
  const deferred = useDeferredValue(text);
  const query = showAll ? "" : deferred;
  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    const out: ReferenceItem[] = [];
    for (const item of items) {
      if (
        q === "" ||
        item.value.toLowerCase().includes(q) ||
        item.hint.toLowerCase().includes(q)
      ) {
        out.push(item);
        if (out.length >= REFERENCE_MATCH_MAX) break;
      }
    }
    return out;
  }, [items, query]);
  const openRef = useRef(false);
  const escapeClosesList = useRef(false);
  return (
    <AriaComboBox
      className="react-aria-ComboBox datatable-reference-combobox"
      aria-label={label}
      items={matches}
      inputValue={text}
      onInputChange={(next) => {
        setShowAll(false);
        onChange(next);
      }}
      allowsCustomValue
      allowsEmptyCollection
      onOpenChange={(open, trigger) => {
        openRef.current = open;
        setShowAll(open && trigger === "manual");
      }}
      onSelectionChange={(key) => {
        if (key === null || key === undefined) return;
        const picked = items.find((item) => item.id === String(key));
        onChange(picked ? picked.value : String(key));
      }}
      isInvalid={invalid}
    >
      <div className="combobox-container">
        <Input
          ref={controlRef as (el: HTMLInputElement | null) => void}
          className="react-aria-Input"
          placeholder={placeholder}
          spellCheck={false}
          autoFocus={autoFocus}
          data-shortcut-local="undo redo"
          aria-describedby={errorId}
          onBlur={onBlur}
          onKeyDownCapture={(e) => {
            // Esc with the list open closes the list only. RAC passes it on (`allowsCustomValue`
            // continues propagation) and the row form · the grid cell would close too. Whether the
            // list was open is read here — RAC's handler runs before ours and closes it.
            escapeClosesList.current = e.key === "Escape" && openRef.current;
          }}
          onKeyDown={(e) => {
            if (escapeClosesList.current) {
              escapeClosesList.current = false;
              e.stopPropagation();
              return;
            }
            // Enter with the list closed saves the form; with it open RAC picks the option.
            if (e.key === "Enter" && !isImeComposing(e) && !openRef.current) {
              e.preventDefault();
              e.stopPropagation();
              onSubmit?.();
            }
          }}
        />
        <Button className="react-aria-Button" aria-label={label}>
          <ChevronDown size={iconProps.size} aria-hidden="true" />
        </Button>
      </div>
      <Popover
        className={`react-aria-Popover property-select-popover datatable-reference-popover ${BUILDER_POPUP_LIST_CLASS}`}
      >
        <ListBox className="react-aria-ListBox">
          {(item: ReferenceItem) => (
            <ListBoxItem
              id={item.id}
              className="react-aria-ListBoxItem"
              textValue={item.value}
            >
              <span className="datatable-reference-key">{item.value}</span>
              {item.hint && (
                <span className="datatable-reference-hint">{item.hint}</span>
              )}
              {item.twins > 0 && (
                <span className="datatable-reference-twins">
                  {ambiguousLabel} · {item.twins}
                </span>
              )}
            </ListBoxItem>
          )}
        </ListBox>
      </Popover>
    </AriaComboBox>
  );
}

/**
 * ADR-337 사용자 결정 4 — the pages a 「Page」 cell picks from (the Pages system collection's rows —
 * the name, the route beside it), `choices` narrowing them. A cell naming a page that is gone keeps
 * its value and says so (「대상 없음」) until another page is picked. `undefined` text = no page cell.
 */
function usePageOptions(
  text: string | undefined,
  choices: ReadonlySet<string> | undefined,
  placeholder: string,
  missingLabel: string,
): { value: string; label: string }[] | undefined {
  const pages = useDataStore((state) => state.collections.get(PAGES_DATA_ID));
  return useMemo(() => {
    if (text === undefined) return undefined;
    const out = [{ value: "", label: placeholder }];
    let found = text === "";
    for (const row of pages?.mockData ?? []) {
      const id = row.id;
      if (typeof id !== "string") continue;
      if (id === text) found = true;
      else if (choices && !choices.has(id)) continue;
      out.push({
        value: id,
        label: `${String(row.name ?? id)} · ${String(row.route ?? "")}`,
      });
    }
    if (!found) out.push({ value: text, label: missingLabel });
    return out;
  }, [pages, text, placeholder, missingLabel, choices]);
}
