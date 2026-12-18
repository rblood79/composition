import { isRTL } from "@react-aria/i18n";
import type { CatalogConsumerNode } from "./compositionRoot";

type Lookup = (id: string) => CatalogConsumerNode | undefined;
type TypeOf = (node: CatalogConsumerNode) => string;

function menuOfItem(
  node: CatalogConsumerNode,
  get: Lookup,
): CatalogConsumerNode | undefined {
  if (node.bindingId !== "disclosure") return undefined;
  const parent = get(node.parentId);
  return parent?.bindingId === "nav" &&
    parent.props.catalogNavigationMenu === true
    ? parent
    : undefined;
}

/** The initial selection follows the authored state, in document order. */
export function catalogNavigationMenuInitialItem(
  menu: CatalogConsumerNode,
  get: Lookup,
  typeOf: TypeOf,
): string | undefined {
  const items = menu.children
    .map(get)
    .filter(
      (candidate): candidate is CatalogConsumerNode =>
        candidate !== undefined &&
        typeOf(candidate) === "Disclosure" &&
        candidate.props.isDisabled !== true,
    );
  const initial = menu.props.defaultValue;
  const open =
    typeof initial === "string" && initial.trim()
      ? items.find((candidate) => candidate.props.id === initial)
      : items.find((candidate) => candidate.props.isExpanded === true);
  return open?.id;
}

/** Canvas at rest follows the same single active item as the initial DOM menu. */
export function catalogNavigationMenuItemExpanded(
  item: CatalogConsumerNode,
  get: Lookup,
  typeOf: TypeOf,
): boolean | undefined {
  const menu = menuOfItem(item, get);
  return menu
    ? catalogNavigationMenuInitialItem(menu, get, typeOf) === item.id
    : undefined;
}

function isNestedMenu(menu: CatalogConsumerNode, get: Lookup): boolean {
  for (let node = get(menu.parentId); node; node = get(node.parentId)) {
    if (node.bindingId !== "disclosurepanel") continue;
    const item = get(node.parentId);
    if (item && menuOfItem(item, get)) return true;
  }
  return false;
}

export function catalogNavigationMenuParts(
  node: CatalogConsumerNode,
  get: Lookup,
  typeOf: TypeOf,
): CatalogConsumerNode[] {
  const menu =
    typeOf(node) === "Nav" && node.props.catalogNavigationMenu === true
      ? node
      : menuOfItem(node, get);
  if (!menu) return [];
  return menu.children.map(get).flatMap((item) => {
    if (!item || typeOf(item) !== "Disclosure") return [];
    return item.children
      .map(get)
      .filter(
        (panel): panel is CatalogConsumerNode =>
          panel !== undefined && typeOf(panel) === "DisclosurePanel",
      );
  });
}

/** Shared out-of-flow placement consumed by the CSS and Rust layout inputs. */
export function catalogNavigationMenuLayout(
  node: CatalogConsumerNode,
  get: Lookup,
  localeOf: (node: CatalogConsumerNode) => string | undefined,
): Record<string, string> | undefined {
  if (node.bindingId === "nav" && node.props.catalogNavigationMenu === true)
    return {
      flexDirection: node.props.orientation === "vertical" ? "column" : "row",
    };
  if (node.bindingId === "disclosure" && menuOfItem(node, get))
    return { position: "relative" };
  if (node.bindingId !== "disclosurepanel") return undefined;
  const item = get(node.parentId);
  const menu = item && menuOfItem(item, get);
  if (!menu) return undefined;

  const { orientation, panelOffset, panelPlacement } = menu.props;
  const before = panelPlacement === "before";
  const above = panelPlacement === "above";
  const beside =
    before ||
    panelPlacement === "beside" ||
    (!above &&
      panelPlacement !== "below" &&
      (orientation === "vertical" || isNestedMenu(menu, get)));
  const locale = localeOf(node);
  const rtl = locale ? isRTL(locale) : false;
  const start = rtl ? "insetRight" : "insetLeft";
  const inlineInset = before ? (rtl ? "insetLeft" : "insetRight") : start;
  const margin = beside
    ? rtl !== before
      ? "marginRight"
      : "marginLeft"
    : above
      ? "marginBottom"
      : "marginTop";
  return {
    position: "absolute",
    [inlineInset]: beside ? "100%" : "0px",
    [above ? "insetBottom" : "insetTop"]: beside ? "0px" : "100%",
    ...(typeof panelOffset === "number" &&
    Number.isFinite(panelOffset) &&
    panelOffset > 0
      ? { [margin]: `${panelOffset}px` }
      : {}),
  };
}
