import type { CatalogGraph } from "../document/graph";

/** The Table node a record chooses columns for (a `columnsOf` chooser's own record or one in it). */
export function catalogChooserTableOf(
  inputs: ReadonlyMap<
    string,
    { readonly parentId?: string | null; readonly sourceId: string }
  >,
  graph: CatalogGraph,
  recordId: string,
): string | undefined {
  for (
    let record = inputs.get(recordId);
    record;
    record = record.parentId ? inputs.get(record.parentId) : undefined
  ) {
    const source = graph.getEntry(record.sourceId as never);
    if (source?.kind === "node" && source.columnsOf) return source.columnsOf;
  }
  return undefined;
}
