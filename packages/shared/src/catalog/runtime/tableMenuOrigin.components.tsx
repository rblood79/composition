import { patchCatalogElement as patch } from "./patchCatalogElement";
import {
  createContext,
  Fragment,
  useContext,
  type ReactElement,
  type ReactNode,
} from "react";
import type { TableMenuKind } from "../document/tableActionOrigins";
import type { CatalogCompositionRoot } from "./compositionRoot";
import type { CatalogDomContext } from "./domBinding.runtime";

export const TableMenuOrigins = createContext<{
  root: CatalogCompositionRoot;
  ids: Partial<Record<TableMenuKind | "cell-editor", string>>;
  render: (id: string, scope: CatalogDomContext) => ReactElement;
} | null>(null);

/** 하나의 표에 있는 각 열·행이 현재 대상의 동작과 후보를 같은 문서 원본에 연결한다. */
export function TableMenuOrigin({
  kind,
  items,
  onAction,
  children,
}: {
  kind: TableMenuKind;
  items: readonly { id: string; label: string; disabled?: boolean }[];
  onAction: (key: string) => void;
  children?: ReactNode;
}) {
  const catalog = useContext(TableMenuOrigins);
  const id = catalog?.ids[kind];
  if (!catalog || !id) return null;
  return catalog.render(id, {
    controlPart(record, element) {
      if (record.id === id)
        return patch(element, {
          isOpen: undefined,
          defaultOpen: undefined,
          onOpenChange: undefined,
          autoFocus: false,
          restoreFocus: false,
        });
      if (record.ruleId !== "Menu") return;
      const row = record.children.find(
        (child) => catalog.root.domInputs.get(child)?.ruleId === "MenuItem",
      );
      if (!row) return;
      return patch(element, {
        onAction,
        disabledKeys: items
          .filter((item) => item.disabled)
          .map((item) => item.id),
        children: (
          <>
            {items.map((item) => (
              <Fragment key={item.id}>
                {catalog.render(row, {
                  controlPart(part, el) {
                    if (part.id === row)
                      return patch(el, {
                        id: item.id,
                        textValue: item.label,
                        "aria-label": item.label,
                      });
                    if (part.props.slot === "label")
                      return patch(el, { id: undefined, children: item.label });
                  },
                })}
              </Fragment>
            ))}
            {children}
          </>
        ),
      });
    },
  });
}
