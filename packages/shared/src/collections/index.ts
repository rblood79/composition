/**
 * collection items 단일 계약 (ADR-912 영역 B 연장).
 *
 * `resolveCollectionItems` 순수 계약 + family 공통 primitive(readDataBindingRows /
 * getFlatProjectionRows / getTableProjectionRows 등). DOM wrapper(shared) + Skia
 * projector(builder) 공통 source. DOM 직접 호출 금지 — `useResolvedCollectionItems`
 * hook adapter 경유(§2-D).
 */

export * from "./cellValue";
export * from "./fieldMeaning";
export * from "./optionToneWords";
export * from "./fieldTemplate";
export * from "./fieldTemplateStorage";
export * from "./rowTemplateBindableProps";
export * from "./resolveBoundCollection";
export * from "./normalizeDataBinding";
export * from "./resolveCollectionItems";
export * from "./selectDisplayValue";
export * from "./staticPickerEntries";
