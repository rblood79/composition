/**
 * The catalog dialogs' parts (Gantt task · EventCalendar event · Table column filter) as the catalog draws its own (사용자 보고 2026-12-04 — 「add task popover
 * 의 컴포넌트들이 부모와 다른 스타일」): RAC parts as they are (D1), their look the generated sheet of
 * the catalog Select · TextField · NumberField · Button · ListBox at M (D3 — the class and the
 * `data-*` the palette's DOM carries). A bare RAC part took
 * the sheet's defaults: a primary pill picker with no chevron, every button primary, labels 500.
 *
 * S2 dialogs stay M whatever their trigger's size (S2 `Dialog` sets no size on its content).
 */
import type { CSSProperties, ReactNode } from "react";
import { Button } from "react-aria-components/Button";
import { CheckboxButton, CheckboxField } from "react-aria-components/Checkbox";
import { Label } from "react-aria-components/Label";
import { ListBox, ListBoxItem } from "react-aria-components/ListBox";
import { Popover } from "react-aria-components/Popover";
import { Select, SelectValue } from "react-aria-components/Select";
import { Text } from "react-aria-components/Text";
import { CheckboxIndicatorBox } from "../../components/Checkbox";
import { catalogLucideGlyph } from "./lucideGlyph";

/** A field's size attribute (TextField · NumberField · Select · DateRangePicker). */
export const DIALOG_FIELD = { "data-size": "M" } as const;
/** A field's box (`Input` — the Input rule's box at M, as a palette TextField's `FieldBox`). */
export const DIALOG_INPUT = {
  "data-variant": "default",
  "data-size": "M",
} as const;
/** The dialog's main action (S2 `Dialog` — `variant="accent"`). */
export const DIALOG_ACCENT = {
  "data-variant": "accent",
  "data-fill-style": "fill",
  "data-size": "M",
} as const;
/** The other actions (S2 `Dialog` — `variant="secondary"`). */
export const DIALOG_SECONDARY = {
  "data-variant": "secondary",
  "data-fill-style": "fill",
  "data-size": "M",
} as const;
/** A destructive action (S2 `variant="negative"`). */
export const DIALOG_NEGATIVE = {
  "data-variant": "negative",
  "data-fill-style": "fill",
  "data-size": "M",
} as const;

/**
 * (The catalog Label has no weight of its own — S2 `fieldLabel()` is `ui`, normal: the field's 400.
 *  The hand `Label.css` 500 is the Builder chrome's.)
 */
const LABEL_STYLE: CSSProperties = { fontWeight: "inherit" };

/** S2 `FieldLabel` — the label row (`div.react-aria-FieldLabel` — the FieldLabel rule's muted label). */
export function DialogFieldLabel({ children }: { children: ReactNode }) {
  return (
    <div className="react-aria-FieldLabel">
      <Label style={LABEL_STYLE}>{children}</Label>
    </div>
  );
}

/**
 * S2 `Checkbox` at M — the palette Checkbox's DOM: RAC `CheckboxField` (`.react-aria-Checkbox`) >
 * `CheckboxButton` (the `label`) > the indicator box + the text.
 */
export function DialogCheckbox({
  children,
  isSelected,
  isDisabled,
  onChange,
}: {
  children: ReactNode;
  isSelected: boolean;
  isDisabled?: boolean;
  onChange: (isSelected: boolean) => void;
}) {
  return (
    <CheckboxField
      className="react-aria-Checkbox"
      data-size="M"
      isSelected={isSelected}
      {...(isDisabled ? { isDisabled } : {})}
      onChange={onChange}
    >
      <CheckboxButton className="react-aria-CheckboxButton">
        {({ isSelected: selected, isIndeterminate }) => (
          <>
            <CheckboxIndicatorBox
              isSelected={selected}
              isIndeterminate={isIndeterminate}
            />
            <span>{children}</span>
          </>
        )}
      </CheckboxButton>
    </CheckboxField>
  );
}

/** The dialog's action row (S2 `ButtonGroup` at the dialog's end). */
export function DialogActions({ children }: { children: ReactNode }) {
  return <div className="catalog-dialog-actions">{children}</div>;
}

const FULL: CSSProperties = { width: "100%" };
const TRIGGER_STYLE: CSSProperties = {
  width: "100%",
  display: "flex",
  alignItems: "center",
};
const VALUE_STYLE: CSSProperties = {
  flex: "1 1 0",
  minWidth: 0,
  overflow: "hidden",
};
/** The Select origin's popover: the list carries the inset (S2 `Picker` — the Popover has none). */
const POPOVER_STYLE: CSSProperties = { padding: 0 };
/** A ListBoxItem record's row: the selection mark, then the label (the catalog item's grid). */
const ITEM_STYLE: CSSProperties = {
  display: "grid",
  alignItems: "center",
  gridTemplateColumns: "auto minmax(0, 1fr)",
  gap: "1px 0",
};
/** The ListBoxItem rule's selection mark: the accent check, its column kept while unselected. */
const MARK_STYLE: CSSProperties = {
  width: 16,
  height: 16,
  marginRight: 4,
  color: "var(--accent)",
};
const LABEL_TEXT_STYLE: CSSProperties = { gridColumnStart: 2 };

/** S2 `Picker` at M — the catalog Select: secondary picker trigger with the chevron, the list at M. */
export function DialogPicker<K extends string>({
  label,
  name,
  value,
  options,
  onChange,
}: {
  label: string;
  name?: string;
  value: K | null;
  options: readonly { readonly id: K; readonly label: string }[];
  onChange: (value: K) => void;
}) {
  return (
    <Select
      {...DIALOG_FIELD}
      {...(name ? { name } : {})}
      value={value}
      onChange={(key) => {
        if (key !== null) onChange(String(key) as K);
      }}
      style={FULL}
    >
      <DialogFieldLabel>{label}</DialogFieldLabel>
      <Button
        data-variant="secondary"
        data-fill-style="fill"
        data-picker="true"
        data-field-button="M"
        data-size="M"
        style={TRIGGER_STYLE}
      >
        {/* (The value is the item's text — its selection mark stays in the list, as a palette Select.) */}
        <SelectValue style={VALUE_STYLE}>
          {({ selectedText, defaultChildren }) =>
            selectedText || defaultChildren
          }
        </SelectValue>
        {catalogLucideGlyph("chevron-down", {
          className: "react-aria-Icon",
          width: 16,
          height: 16,
          style: { flexShrink: 0, marginInlineStart: "auto" },
        })}
      </Button>
      <Popover data-size="M" style={POPOVER_STYLE}>
        <ListBox data-size="M">
          {options.map((option) => (
            <ListBoxItem
              key={option.id}
              id={option.id}
              textValue={option.label}
              data-size="M"
              data-variant="default"
              data-selection-mark=""
              style={ITEM_STYLE}
            >
              {({ isSelected }) => (
                <>
                  {catalogLucideGlyph("check", {
                    className: "react-aria-Icon",
                    slot: "selection",
                    style: {
                      ...MARK_STYLE,
                      visibility: isSelected ? "visible" : "hidden",
                    },
                  })}
                  <Text slot="label" style={LABEL_TEXT_STYLE}>
                    {option.label}
                  </Text>
                </>
              )}
            </ListBoxItem>
          ))}
        </ListBox>
      </Popover>
    </Select>
  );
}
