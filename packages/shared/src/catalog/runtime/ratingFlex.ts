import type { CatalogRatingFlex } from "../rule/rating";
import { catalogBoxModel } from "./boxModel";
import type { CatalogConsumerNode } from "./compositionRoot";

/** A px length (`12` · `"12px"`), else undefined. */
const px = (value: unknown): number | undefined => {
  const n =
    typeof value === "number" ? value : Number.parseFloat(String(value));
  return Number.isFinite(n) &&
    (typeof value === "number" || String(value).trim().endsWith("px"))
    ? n
    : undefined;
};

/** What a Rating record's own flex box says of its stars' places (`rule/rating.ts`) — both consumers. */
export function catalogRatingFlexOf(
  node: CatalogConsumerNode,
): Omit<CatalogRatingFlex, "width" | "height"> {
  const box = catalogBoxModel(node);
  return {
    flexDirection: box.flexDirection,
    justifyContent: box.justifyContent,
    alignItems: box.alignItems,
    rowGap: px(node.layout.rowGap ?? box.gap),
    columnGap: px(node.layout.columnGap ?? box.gap),
    isReadOnly: { ...node.props, ...node.derivedProps }.isReadOnly === true,
  };
}
