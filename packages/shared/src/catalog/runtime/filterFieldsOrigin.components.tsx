import { patchCatalogElement as patch } from "./patchCatalogElement";
import { Fragment, useContext, useState } from "react";
import { BarRunContext, filterDialogPartIds } from "./filterBarRun";
import type { CatalogFilterBarField } from "./filterBarAccess";
type SearchProps = {
  fields: readonly CatalogFilterBarField[];
  pick: (field: CatalogFilterBarField) => void;
};
const fromTrigger = {
  restoreFocus: false,
  autoFocus: false,
  isOpen: undefined,
  defaultOpen: undefined,
  onOpenChange: undefined,
};

function useFieldParts() {
  const run = useContext(BarRunContext)!;
  return { run, records: filterDialogPartIds(run, "fieldmenu") };
}

/** 참조 필드의 하위 목록과 묶음에 조건을 넣는 검색 메뉴가 같은 부품을 사용한다. */
export function FieldSubmenu({
  id,
  label,
  fields,
  pick,
  search = true,
}: { id: string; label: string; search?: boolean } & SearchProps) {
  const { run, records } = useFieldParts();
  const submenu = records.get("__submenu");
  if (!submenu) return null;
  return run.renderPart(submenu, {
    controlPart(part, el) {
      if (part.id === submenu) return patch(el, { id: "submenu-" + id });
      if (part.id === records.get("__parent"))
        return patch(el, { id, textValue: label, children: label });
      if (part.id === records.get("__subpopover"))
        return search ? (
          <FieldSearch fields={fields} pick={pick} nested />
        ) : (
          patch(el, fromTrigger)
        );
      if (part.id === records.get("__sublist"))
        return patch(el, {
          "aria-label": label,
          children: <FieldRows fields={fields} pick={pick} nested />,
        });
    },
  });
}

function FieldRows({
  fields,
  pick,
  nested = false,
}: SearchProps & { nested?: boolean }) {
  const { run, records } = useFieldParts();
  const row = records.get(nested ? "__subrow" : "__row");
  if (!row) return null;
  return (
    <>
      {fields.map((field) => {
        const id = field.path.join("/");
        if (!nested && field.fields)
          return (
            <FieldSubmenu
              key={id}
              id={id}
              label={field.label}
              fields={
                field.ops.length ? [field, ...field.fields] : field.fields
              }
              pick={pick}
              search={false}
            />
          );
        return (
          <Fragment key={id}>
            {run.renderPart(row, {
              controlPart(part, el) {
                if (part.id === row)
                  return patch(el, {
                    id,
                    textValue: field.label,
                    children: field.label,
                    onAction: () => pick(field),
                  });
              },
            })}
          </Fragment>
        );
      })}
    </>
  );
}

export function FieldSearch({
  fields,
  pick,
  nested = false,
}: SearchProps & { nested?: boolean }) {
  const { run, records } = useFieldParts();
  const [query, setQuery] = useState("");
  const popover = records.get("");
  if (!popover) return null;
  return run.renderPart(popover, {
    controlPart(part, el) {
      if (part.id === popover)
        return patch(el, {
          ...fromTrigger,
          ...(nested ? { placement: "end top" } : {}),
        });
      if (part.id === records.get("__autocomplete"))
        return patch(el, { inputValue: query, onInputChange: setQuery });
      if (part.id === records.get("__search"))
        return patch(el, {
          "aria-label": part.ariaLabel ?? run.strings.searchFields,
          autoFocus: true,
        });
      if (part.id === records.get("__input"))
        return patch(el, {
          placeholder: part.props.placeholder || run.strings.searchFields,
        });
      if (part.id === records.get("__list"))
        return patch(el, {
          "aria-label": part.ariaLabel ?? run.strings.fields,
          children: <FieldRows fields={fields} pick={pick} />,
        });
    },
  });
}
