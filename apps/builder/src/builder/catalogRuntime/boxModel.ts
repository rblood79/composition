/** ADR-248: 공용 catalog runtime 구현. */
export * from "../../../../../packages/shared/src/catalog/runtime/boxModel";

/** Numeric portion of resolved box edges used by Canvas text and icon paint. */
export const edgePixels = (value: unknown) =>
  typeof value === "number"
    ? value
    : Number.parseFloat(String(value ?? 0)) || 0;
