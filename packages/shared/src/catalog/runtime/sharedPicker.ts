import {
  catalogColorEffectiveSpace,
  isRacColorString,
  type CatalogColorControlType,
} from "../document/colorValue";
import type { CatalogConsumerNode } from "./compositionRoot";
import type { CatalogRecordLookup, CatalogTypeOf } from "./partTree";

export function catalogPickerInitialColor(
  props: Readonly<Record<string, unknown>>,
): string | undefined {
  return props.sharesColor === true && isRacColorString(props.defaultValue)
    ? props.defaultValue
    : undefined;
}

export function catalogSharedColorOf(
  node: CatalogConsumerNode,
  get: CatalogRecordLookup,
  typeOf: CatalogTypeOf,
): string | undefined {
  for (let parent = get(node.parentId); parent; parent = get(parent.parentId)) {
    if (typeOf(parent) === "ColorPicker")
      return catalogPickerInitialColor(parent.props);
  }
  return undefined;
}

export function catalogPickerControlProps(
  type: Exclude<CatalogColorControlType, "ColorWheel">,
  props: CatalogConsumerNode["props"],
  color: string,
): CatalogConsumerNode["props"] {
  return {
    ...props,
    defaultValue: color,
    // Keep the control's authored axes even when the shared color uses a different color model.
    colorSpace: catalogColorEffectiveSpace(type, props),
  };
}
