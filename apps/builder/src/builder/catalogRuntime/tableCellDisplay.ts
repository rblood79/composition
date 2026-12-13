/**
 * ADR-341 Decision 6 — a Table Column's 「Cell display」 (Design 패널 Property 탭, the Column selected):
 * its body cells show the field as text (the cell's own), as a StatusLight or as a Badge — a node
 * whose text and `variant` are the cell's field token (a choice's color or grade — `fieldToneOf`,
 * the same link 「Item field」 writes). Whether the cells hold one is `tableColumnDisplay`.
 */
import {
  setTableColumnDisplay,
  tableColumnDisplay,
} from "../../../../../packages/shared/src/catalog/commands";
import type { TableCellDisplay } from "../../../../../packages/shared/src/catalog/commands/collections";
import type { CatalogCommand } from "../../../../../packages/shared/src/catalog/commands/compose";
import type { NewId } from "../../../../../packages/shared/src/catalog/commands/materialize";
import type {
  CatalogReader,
  NodeEntry,
  NodeId,
  NodeParent,
} from "../../../../../packages/shared/src/catalog/document/types";
import { catalogPaletteDefinitionId } from "./paletteInsert";

/** The Column's 「Cell display」: undefined where it does not apply (an editable Column · mixed cells). */
export function catalogColumnDisplayOf(
  reader: CatalogReader,
  column: NodeParent,
): TableCellDisplay | undefined {
  return tableColumnDisplay(reader, column);
}

/** The switch's command: the cells' content as text · a StatusLight · a Badge. */
export function catalogColumnDisplayCommand(
  reader: CatalogReader,
  column: NodeParent,
  display: TableCellDisplay,
  newId: NewId,
): CatalogCommand {
  return setTableColumnDisplay({
    column,
    display,
    build: (type, token) => {
      const id = newId("node") as NodeId;
      const set = <T>(value: T) => ({ kind: "set" as const, value });
      const entry: NodeEntry = {
        kind: "node",
        id,
        definitionId: catalogPaletteDefinitionId(
          reader.library,
          type,
        ) as NodeEntry["definitionId"],
        children: [],
        props: { children: set(token), variant: set(token) },
        visual: {},
        sizing: {},
        descendantOverrides: [],
      };
      return { entries: [entry], rootId: id };
    },
  });
}
