import type {
  ViewComparison,
  ViewCondition,
} from "../../../../../../packages/shared/src/catalog/document/types";
import type { ViewFieldKind } from "../../../../../../packages/shared/src/collections/view/comparison";

export const newId = (prefix: string) =>
  `${prefix}-${crypto.randomUUID().slice(0, 8)}`;

/** A typed value as the comparison takes it (a number field's number · a list's items). */
export function valueFromText(
  text: string,
  kind: ViewFieldKind,
  op: ViewComparison,
): ViewCondition["value"] {
  if (
    op === "oneOf" ||
    op === "between" ||
    op === "containsAny" ||
    op === "containsAll"
  ) {
    const cells = text
      .split(",")
      .map((cell) => cell.trim())
      .filter(Boolean);
    return kind === "number" &&
      cells.every((cell) => Number.isFinite(Number(cell)))
      ? cells.map(Number)
      : cells;
  }
  if (kind === "number" && text.trim() !== "" && Number.isFinite(Number(text)))
    return Number(text);
  if (kind === "boolean") return text === "true";
  return text;
}

export const valueText = (value: ViewCondition["value"]) =>
  value === undefined
    ? ""
    : Array.isArray(value)
      ? value.join(", ")
      : String(value);
