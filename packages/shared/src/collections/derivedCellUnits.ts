/** Runtime-only units of calculated cells. Symbols survive row copies but never enter JSON. */
const UNITS = Symbol("derivedCellUnits");
type UnitRow = {
  [UNITS]?: Readonly<Record<string, string | null | undefined>>;
};

export function derivedCellUnit(
  row: unknown,
  key: string,
): string | null | undefined {
  return row && typeof row === "object"
    ? (row as UnitRow)[UNITS]?.[key]
    : undefined;
}

/** Write only on a new derived row; an earlier copy's metadata stays immutable. */
export function setDerivedCellUnit(
  row: object,
  key: string,
  unit: string | null | undefined,
): void {
  const target = row as UnitRow;
  target[UNITS] = { ...target[UNITS], [key]: unit };
}
