import {
  CATALOG_TRIGGER_OWNED_OVERLAY,
  patchCatalogElement as patch,
} from "./patchCatalogElement";
import { Fragment, useContext, type ReactNode } from "react";
import { BarRunContext } from "./filterBarRun";
import type { FilterMenuName } from "../document/filterMenuOrigins";
import { catalogOwnedPartSource } from "../document/originFork";
import type { CatalogDomContext } from "./domBinding.runtime";
import { catalogMenuChoiceRows } from "./menuChoiceRows";

interface MenuChoice {
  id: string;
  label: string;
}

export function FilterMenuOrigin({
  name,
  label,
  options,
  selected,
  onAction,
  before,
}: {
  name: FilterMenuName;
  label: string;
  options: readonly MenuChoice[];
  selected?: string;
  onAction: (key: string) => void;
  before?: ReactNode;
}) {
  const run = useContext(BarRunContext)!;
  const id = run.dialogs.get(name);
  if (!id) return null;
  const prefix = "lib:template:component-filterbar__" + name;
  const scope: CatalogDomContext = {
    controlPart(part, element) {
      if (part.id === id) return patch(element, CATALOG_TRIGGER_OWNED_OVERLAY);
      const source = catalogOwnedPartSource(
        run.root.runtime.graph,
        part.sourceId,
      );
      if (source !== prefix + "__list") return;
      const row = part.children.find(
        (child) => run.root.domInputs.get(child)?.ruleId === "MenuItem",
      );
      if (!row) return element;
      return patch(element, {
        "aria-label": part.ariaLabel ?? label,
        ...(selected
          ? { selectionMode: "single", selectedKeys: [selected] }
          : {}),
        onAction,
        children: (
          <Fragment>
            {before}
            {catalogMenuChoiceRows(
              (part, scope) => run.renderPart(part, scope),
              row,
              options,
              (record) =>
                catalogOwnedPartSource(
                  run.root.runtime.graph,
                  record.sourceId,
                ) ===
                prefix + "__label",
            )}
          </Fragment>
        ),
      });
    },
  };
  return run.renderPart(id, scope);
}
