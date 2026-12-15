/** Explanations belong to runtime copies, never to stored business rows. */
export interface CellProvenance {
  readonly source: "server" | "local";
  readonly operation: string;
  readonly collectionId?: string;
  readonly field?: string;
  readonly period?: string;
  readonly at?: number;
  readonly asOf?: string;
  readonly unit?: string;
  readonly timeZone?: string;
  readonly included?: number;
  readonly excluded?: number;
  readonly completeness: "complete" | "unknown";
  readonly reason?: string;
}
const PROVENANCE = Symbol("cellProvenance");
type ProvenanceRow = {
  [PROVENANCE]?: Readonly<Record<string, CellProvenance>>;
};
export function cellProvenanceOf(
  row: unknown,
  key: string,
): CellProvenance | undefined {
  return row && typeof row === "object"
    ? (row as ProvenanceRow)[PROVENANCE]?.[key]
    : undefined;
}
export function setCellProvenance(
  row: object,
  key: string,
  value: CellProvenance,
): void {
  const target = row as ProvenanceRow;
  target[PROVENANCE] = { ...target[PROVENANCE], [key]: Object.freeze(value) };
}
