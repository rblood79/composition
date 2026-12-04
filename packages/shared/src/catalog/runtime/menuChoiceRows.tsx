import { Fragment, type ReactElement } from "react";
import type { CatalogConsumerNode } from "./compositionRoot";
import type { CatalogDomContext } from "./domBinding.runtime";
import { patchCatalogElement as patch } from "./patchCatalogElement";

/**
 * ADR-332 — a menu origin's one MenuItem row drawn once per choice: the row takes the choice's key
 * and name, its label part the choice's text.
 */
export function catalogMenuChoiceRows(
  render: (id: string, scope: CatalogDomContext) => ReactElement,
  row: string,
  choices: readonly { id: string; label: string }[],
  isLabel: (part: CatalogConsumerNode) => boolean,
) {
  return choices.map((choice) => (
    <Fragment key={choice.id}>
      {render(row, {
        controlPart(part, el) {
          if (part.id === row)
            return patch(el, {
              id: choice.id,
              textValue: choice.label,
              "aria-label": choice.label,
            });
          if (isLabel(part))
            return patch(el, { id: undefined, children: choice.label });
        },
      })}
    </Fragment>
  ));
}
