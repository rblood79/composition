export const CATALOG_ROW_SEPARATOR = "#row:";

export function catalogRowRecordId(base: string, rowKey: string): string {
  return `${base}${CATALOG_ROW_SEPARATOR}${encodeURIComponent(rowKey)}`;
}
