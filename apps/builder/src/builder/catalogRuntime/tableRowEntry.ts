import type { NewId } from "../../../../../packages/shared/src/catalog/commands/materialize";
import type {
  CatalogReader,
  NodeEntry,
  NodeId,
} from "../../../../../packages/shared/src/catalog/document/types";
import { catalogPaletteDefinitionId } from "./paletteInsert";
export function tableRowEntry(reader: CatalogReader, newId: NewId) {
  return (type: "Cell" | "Row", children: NodeId[] = []): NodeEntry => ({
    kind: "node",
    id: newId("node") as NodeId,
    definitionId: catalogPaletteDefinitionId(
      reader.library,
      type,
    ) as NodeEntry["definitionId"],
    children,
    props: {},
    visual: {},
    sizing: {},
    descendantOverrides: [],
  });
}
