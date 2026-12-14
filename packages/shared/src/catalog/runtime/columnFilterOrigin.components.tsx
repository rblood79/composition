import { isRelativeDateOp } from "../../collections/view/comparison";
import {
  catalogDialogActions,
  patchCatalogElement as patch,
} from "./patchCatalogElement";
import {
  createContext,
  Fragment,
  useContext,
  useMemo,
  type FormEvent,
  type ReactElement,
  type ReactNode,
} from "react";
import type { CatalogColumnFilterAccess } from "./tableOperationsDom.runtime";
import ColumnPopover from "./ColumnPopover";
import { catalogTableColumnKey } from "./tableSort";
import { Virtualizer, ListLayout } from "react-aria-components/Virtualizer";
import { ListBoxLoadMoreItem } from "react-aria-components/ListBox";
import { catalogOwnedPartName } from "../document/originFork";
import { COLUMN_FILTER_TEMPLATE } from "../document/dialogIdentity";
import type {
  CatalogCompositionRoot,
  CatalogConsumerNode,
} from "./compositionRoot";
import {
  renderCatalogDom,
  withRuntime,
  type CatalogDomContext,
  type CatalogDomRuntime,
} from "./domBinding.runtime";
import {
  catalogColumnFilterCondition,
  catalogFilterValueless,
} from "./tableColumnFilterDraft";
import {
  CATALOG_RELATIVE_DATES,
  catalogRelativeDateToken,
  type CatalogRelativeDate,
} from "./filterRelativeDates";
import { catalogRelativeDateWord } from "./filterWording";
import {
  useColumnFilterDraft,
  candidateText,
  SEARCHED_VALUES,
} from "./useColumnFilterDraft";
import { filterRangeStartLabel } from "./columnFilterStrings";

type Option = { id: string; label: string; count?: number };
const RowValue = createContext<Option | undefined>(undefined);
function RowText({
  element,
  description,
}: {
  element: ReactElement;
  description: boolean;
}) {
  const row = useContext(RowValue);
  return description && !Number.isFinite(row?.count)
    ? null
    : patch(element, { children: description ? row?.count : row?.label });
}

// RAC가 collection의 키를 소유하고, 라벨과 건수는 작성자가 편집한 한 행의 자리에 표시된다.
function optionRows(
  root: CatalogCompositionRoot,
  list: CatalogConsumerNode,
  options: readonly Option[],
) {
  const row = list.children.find(
    (id) => root.domInputs.get(id)?.ruleId === "ListBoxItem",
  );
  if (!row) return null;
  const template = root.domInputs.get(row)!;
  const [label, count] = template.children.map((id) => root.domInputs.get(id));
  if (
    template.children.length === 2 &&
    label?.props.slot === "label" &&
    count?.props.slot === "description" &&
    [label, count].every(
      (n) =>
        n.bindingId === "text" &&
        !n.children.length &&
        !n.showWhen &&
        !n.valueTemplate,
    )
  ) {
    // 후보가 200개여도 원본 행과 두 텍스트를 각각 한 번 구독한다.
    return renderCatalogDom(root, row, {
      controlPart(record, item) {
        if (record.id !== row) return;
        return renderCatalogDom(root, label.id, {
          controlPart(part, caption) {
            if (part.id !== label.id) return;
            return renderCatalogDom(root, count.id, {
              controlPart(part, description) {
                if (part.id !== count.id) return;
                return (
                  <>
                    {options.map((option) =>
                      patch(item, {
                        key: option.id,
                        id: option.id,
                        textValue: option.label,
                        "aria-label": option.label,
                        children: (
                          <>
                            {patch(caption, { children: option.label })}
                            {Number.isFinite(option.count) &&
                              patch(description, { children: option.count })}
                          </>
                        ),
                      }),
                    )}
                  </>
                );
              },
            });
          },
        });
      },
    });
  }
  return renderCatalogDom(root, row, {
    controlPart(record, el) {
      if (record.id === row) {
        const body = (
          el.props as { children?: ReactNode | ((state: unknown) => ReactNode) }
        ).children;
        return (
          <>
            {options.map((option) =>
              patch(el, {
                key: option.id,
                id: option.id,
                textValue: option.label,
                "aria-label": option.label,
                children: (state: unknown) => (
                  <RowValue.Provider value={option}>
                    {typeof body === "function" ? body(state) : body}
                  </RowValue.Provider>
                ),
              }),
            )}
          </>
        );
      }
      if (
        record.bindingId === "text" &&
        (record.props.slot === "label" || record.props.slot === "description")
      )
        return (
          <RowText
            element={el}
            description={record.props.slot === "description"}
          />
        );
    },
  });
}
type OriginProps = {
  root: CatalogCompositionRoot;
  node: CatalogConsumerNode;
  runtime: CatalogDomRuntime;
  draw: (scope: CatalogDomContext) => ReactElement | null;
};
export default function ColumnFilterOrigin({
  root,
  node,
  runtime,
  draw,
}: OriginProps) {
  const table = node.parentId;
  const anchor = root.domInputs.get(String(node.props.catalogDialogColumn));
  const target =
    anchor?.ruleId === "Column"
      ? catalogTableColumnKey(anchor)
      : String(node.props.catalogDialogTarget);
  const access = useMemo(
    () => ({
      read: () => runtime.tableColumnFilter?.(table, target),
      write: (
        condition: Parameters<
          NonNullable<CatalogDomRuntime["setTableColumnFilter"]>
        >[2],
      ) => runtime.setTableColumnFilter?.(table, target, condition),
    }),
    [table, target, runtime],
  );
  const close = () => {
    runtime.setRuntimeProps?.(node.id, { isOpen: false });
    root.setDialogBodyExpanded(node.id, false);
  };
  return (
    <FilterValueOrigin
      root={root}
      node={node}
      access={access}
      close={close}
      draw={(scope) => {
        const el = draw(scope);
        return el && (scope.controlPart?.(node, el) ?? el);
      }}
    />
  );
}

export function FilterValueOrigin({
  root,
  node,
  access,
  close,
  draw,
}: Omit<OriginProps, "runtime"> & {
  access: CatalogColumnFilterAccess;
  close: () => void;
}) {
  const model = useColumnFilterDraft(access);
  if (!model || node.props.catalogDialogUnavailable) return null;
  const {
    strings,
    view,
    draft,
    op,
    inputType,
    search,
    setSearch,
    facet,
    served,
    candidates,
    shown,
    selectedKeys,
    set,
    many,
    relative,
    token,
    listed,
    range,
    locale,
  } = model;
  const keyOf = (part: CatalogConsumerNode) =>
    catalogOwnedPartName(
      root.runtime.graph,
      part.sourceId,
      `${COLUMN_FILTER_TEMPLATE}__`,
    );
  const parentRecord = (part: CatalogConsumerNode, rule: string) => {
    let parent = root.domInputs.get(part.parentId);
    while (parent && parent.id !== node.id) {
      if (parent.ruleId === rule) return parent;
      parent = root.domInputs.get(parent.parentId);
    }
  };
  const parentField = (part: CatalogConsumerNode, rule: string) => {
    const parent = parentRecord(part, rule);
    return parent && keyOf(parent);
  };
  const direct =
    !many && !catalogFilterValueless(op) && view.kind !== "boolean" && !token;
  const compareOptions = view.ops.map((id) => ({ id, label: strings.ops[id] }));
  const dateOptions = [
    { id: "exact", label: strings.exactDate },
    ...CATALOG_RELATIVE_DATES.map((id) => ({
      id,
      label: catalogRelativeDateWord(id, locale) ?? id,
    })),
  ];
  const units = (["day", "week", "month", "year"] as const).map((id) => ({
    id,
    label: strings.units[id],
  }));
  const scope: CatalogDomContext = {
    fieldOf(part) {
      const key = keyOf(part);
      if (key === "from" || key === "to" || key === "search")
        return {
          value: key === "from" ? draft.text : key === "to" ? draft.to : search,
          inputType: key === "search" ? "search" : inputType,
          autoFocus: key === "from",
          onChange: (v) =>
            key === "search"
              ? setSearch(String(v))
              : set({ [key === "from" ? "text" : "to"]: String(v) }),
        };
    },
    controlPart(part, el) {
      switch (keyOf(part)) {
        case "dialog":
          return patch(el, { "aria-label": part.ariaLabel ?? strings.title });
        case "form":
          return withRuntime(el, {
            onSubmit: (e) => {
              (e as FormEvent).preventDefault();
              access.write(catalogColumnFilterCondition(view.kind, draft));
              close();
            },
          });
        case "op":
          return patch(el, {
            value: op,
            onChange: (next: typeof op) => set({ op: next }),
          });
        case "date":
          return relative
            ? patch(el, {
                value: token ?? "exact",
                onChange: (id: string) =>
                  set({
                    text:
                      id === "exact"
                        ? ""
                        : catalogRelativeDateToken(id as CatalogRelativeDate),
                  }),
              })
            : null;
        case "range-fields":
          return direct ? el : null;
        case "to":
          return op === "between" ? el : null;
        case "unit":
          return isRelativeDateOp(op)
            ? patch(el, {
                value: draft.unit,
                onChange: (unit: typeof draft.unit) => set({ unit }),
              })
            : null;
        case "range":
          return range && (view.kind === "number" || view.kind === "date")
            ? patch(el, { children: range })
            : null;
        case "search":
          return listed &&
            (facet?.server || (facet?.values.length ?? 0) > SEARCHED_VALUES)
            ? el
            : null;
        case "failed":
          return listed && served.failed
            ? patch(el, { children: strings.valuesFailed })
            : null;
        case "more":
          return listed && candidates.length > shown.length
            ? patch(el, {
                children: strings.more(candidates.length - shown.length),
              })
            : null;
        case "loaded":
          return listed && facet?.partial && !facet.server
            ? patch(el, { children: strings.loaded(facet.loaded) })
            : null;
        case "actions":
          return catalogDialogActions(part, el);
        case "clear":
          return withRuntime(el, {
            onPress: () => {
              access.write(undefined);
              close();
            },
          });
        case "values": {
          if (!listed) return null;
          const rows = shown.map((item) => ({
            id: item.id,
            label:
              view.kind === "boolean"
                ? item.value
                  ? strings.yes
                  : strings.no
                : (item.label ?? candidateText(item.value, strings)),
            count: item.count,
          }));
          const list = patch(el, {
            "aria-label": part.ariaLabel ?? strings.values,
            selectionMode: many ? "multiple" : "single",
            selectedKeys,
            onSelectionChange: (keys: "all" | Set<string>) => {
              const values = shown
                .filter((item) => keys === "all" || keys.has(item.id))
                .map((item) => item.value);
              if (many)
                set({
                  picked: [
                    ...draft.picked.filter(
                      (value) =>
                        !shown.some((item) => Object.is(item.value, value)),
                    ),
                    ...values,
                  ],
                });
              else set({ text: values.length ? String(values[0]) : "" });
            },
            children: (
              <Fragment>
                {optionRows(root, part, rows)}
                {facet?.server && (
                  <ListBoxLoadMoreItem
                    isLoading={served.loading}
                    onLoadMore={served.more}
                  >
                    {strings.loadingValues}
                  </ListBoxLoadMoreItem>
                )}
              </Fragment>
            ),
          });
          return rows.length > 50 ? (
            <Virtualizer
              layout={ListLayout}
              layoutOptions={{ estimatedRowHeight: 32 }}
            >
              {list}
            </Virtualizer>
          ) : (
            list
          );
        }
      }
      if (part.ruleId === "Input") {
        const field = parentField(part, "TextField");
        if (field === "from" || field === "to" || field === "search")
          return patch(el, {
            type: field === "search" ? "search" : inputType,
            step:
              inputType === "number" && field !== "search" ? "any" : undefined,
          });
      }
      if (part.ruleId === "ListBox") {
        const field = parentField(part, "Select");
        if (field)
          return patch(el, {
            children: optionRows(
              root,
              part,
              field === "op"
                ? compareOptions
                : field === "date"
                  ? dateOptions
                  : units,
            ),
          });
      }
      // The field Label's text node shows its field's `label` (the Label part has no rule of its own).
      if (
        part.bindingId === "text" &&
        root.domInputs.get(part.parentId)?.bindingId === "label"
      ) {
        const field = parentRecord(part, "TextField");
        const label =
          field &&
          keyOf(field) === "from" &&
          filterRangeStartLabel(op, field.props.label, strings);
        if (label) return patch(el, { children: label });
      }
    },
  };
  const overlayProps = {
    anchorPositioner: ColumnPopover,
    restoreFocus: false,
    autoFocus: false,
    isOpen: true,
    onOpenChange: (open: boolean) => {
      if (!open) close();
    },
  };
  return draw({
    ...scope,
    controlPart(part, el) {
      if (part.id === node.id) return patch(el, overlayProps);
      return scope.controlPart?.(part, el);
    },
  });
}
