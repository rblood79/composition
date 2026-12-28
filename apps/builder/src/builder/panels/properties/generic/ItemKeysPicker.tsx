import { useMemo, useState } from "react";
import { Button } from "react-aria-components/Button";
import { ListBoxItem } from "react-aria-components/ListBox";
import { useI18n, useSemanticLabel } from "../../../../i18n";
import { SelectChevron } from "../../../components/property/PanelSelect";
import { SearchablePicker } from "../../../components/property/SearchablePicker";
import { useControlPopoverMetrics } from "../../../components/property/useControlPopoverMetrics";

/** Past this many items a group's key field is searched and draws only the rows in view. */
export const ITEM_KEYS_SEARCH_AT = 50;

/**
 * A group's item keys over a long list (a bound list's rows, up to its whole table): a searched
 * list, one key or several. A short list is a plain select (`PropertySelect` · `SelectionKeysField`).
 */
export function ItemKeysPicker({
  label,
  keys,
  many,
  options,
  onChange,
}: {
  label: string;
  keys: readonly string[];
  many: boolean;
  options: readonly { value: string; label: string }[];
  onChange: (keys: string[]) => void;
}) {
  const { t } = useI18n();
  const name = useSemanticLabel()(label);
  const [open, setOpen] = useState(false);
  const { anchorRef, controlRef, popoverStyle } = useControlPopoverMetrics();
  const picked = options.filter((option) => keys.includes(option.value));
  const text =
    picked.length > 1
      ? t("propertiesPanel.selectedCount", { count: picked.length })
      : (picked[0]?.label ?? keys[0] ?? "—");
  // (Built while the list is open — a closed field draws no item.)
  const items = useMemo(
    () =>
      open
        ? options.map((option) => (
            <ListBoxItem
              key={option.value}
              id={option.value}
              textValue={option.label}
              className="react-aria-ListBoxItem"
            >
              <span className="searchable-picker-item-text">
                {option.label}
              </span>
            </ListBoxItem>
          ))
        : null,
    [open, options],
  );
  return (
    <fieldset
      className="properties-aria"
      data-selection-keys={many ? "" : undefined}
    >
      <legend className="fieldset-legend">{name}</legend>
      <div className="react-aria-control react-aria-Group" ref={anchorRef}>
        <SearchablePicker
          label={name}
          searchLabel={t("propertiesPanel.searchItems")}
          open={open}
          onOpenChange={setOpen}
          virtualized
          popoverStyle={popoverStyle}
          trigger={
            <Button
              className="react-aria-Button searchable-picker-trigger"
              ref={controlRef}
              aria-label={`${name}: ${text}`}
            >
              <span className="searchable-picker-value">{text}</span>
              <SelectChevron />
            </Button>
          }
          {...(many
            ? {
                selectedKeys: keys,
                onSelectionKeysChange: (next: string[]) => onChange(next),
              }
            : {
                selectedKey: keys[0] ?? null,
                onAction: (key: string | number) => {
                  onChange([String(key)]);
                  setOpen(false);
                },
              })}
        >
          {items}
        </SearchablePicker>
      </div>
    </fieldset>
  );
}
