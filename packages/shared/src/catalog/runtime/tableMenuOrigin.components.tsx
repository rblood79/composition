import {
  CATALOG_TRIGGER_OWNED_OVERLAY,
  patchCatalogElement as patch,
} from "./patchCatalogElement";
import {
  createContext,
  useContext,
  type ReactElement,
  type ReactNode,
} from "react";
import type { TableMenuKind } from "../document/tableActionOrigins";
import type { CatalogCompositionRoot } from "./compositionRoot";
import type { CatalogDomContext } from "./domBinding.runtime";
import { catalogMenuChoiceRows } from "./menuChoiceRows";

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
        return patch(element, CATALOG_TRIGGER_OWNED_OVERLAY);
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
            {catalogMenuChoiceRows(
              catalog.render,
              row,
              items,
              (part) => part.props.slot === "label",
            )}
            {children}
          </>
        ),
      });
    },
  });
}
