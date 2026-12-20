/** ADR-345: state declarations with an actual Canvas reader, or a registered DOM-only effect.
 * Other baseline declarations may be retained, but their values are not an extension point:
 * some are copies of paint/geometry consumed elsewhere (toggle tracks, field-button corners,
 * press transforms). Changing only the CSS copy would split the two consumers.
 */
import {
  CATALOG_OUTLINE_CONDITION_INPUTS,
  catalogToggleIndicatorSelector,
} from "../runtime/rulePaint";

type RecordValue = Readonly<Record<string, unknown>>;
const record = (value: unknown): RecordValue =>
  value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as RecordValue)
    : {};
export const atStateRoute = (
  value: unknown,
  route: readonly string[],
): unknown => route.reduce((at, key) => record(at)[key], value);

const TAG_SIZE_BLOCK =
  /^partStateStyles\.&(?::where\(\[data-tag-size="[A-Z]+"\]\)| \.react-aria-TagList:where\(\[data-tag-size="[A-Z]+"\]\)) .+\.[a-z-]+$/;
const only = (route: readonly string[], keys: readonly string[]) =>
  route.every((key, index) =>
    index > 0 &&
    ["size", "variant", "staticColor", "fillStyle"].includes(route[index - 1]!)
      ? true
      : key === "default" || keys.includes(key),
  );

/** Direct readers are deliberately qualified by property, target, gate and condition inputs. */
export function stateValueIsConsumed(
  type: string,
  path: string,
  route: readonly string[],
  rule: unknown,
  existing: boolean,
  value?: unknown,
): boolean {
  const root = path.startsWith("structure.stateStyles.");
  const property = path.slice(path.lastIndexOf(".") + 1);
  const structure = record(record(rule).structure);
  const toggle = structure.archetype === "toggle-indicator";
  // Only the existing target/route is eligible for these DOM-only declarations (caller checks it).
  if (
    existing &&
    [
      "cursor",
      "pointerEvents",
      "willChange",
      "transition",
      "forcedColorAdjust",
    ].includes(property)
  )
    return true;
  if (existing && route.includes("forcedColors")) return true;
  if (
    existing &&
    type === "Input" &&
    route.includes("isAutofilled") &&
    ["WebkitTextFillColor", "WebkitBoxShadow", "caretColor"].includes(property)
  )
    return true;
  if (
    existing &&
    type === "DropZone" &&
    root &&
    route.includes("isDropTarget") &&
    ["background", "color", "borderStyle"].includes(property)
  )
    return true;

  if (root && property === "opacity")
    return route.length === 1 && route[0] === "isDisabled";
  const outlineTarget = root
    ? !toggle
    : path.startsWith(
        `partStateStyles.${catalogToggleIndicatorSelector(type)}.`,
      );
  if (outlineTarget && ["outline", "outlineOffset"].includes(property))
    return (
      only(route, CATALOG_OUTLINE_CONDITION_INPUTS) &&
      // catalogStateOutline resolves the focus-width variable, then reads only a px solid stroke.
      // `none` (and a removed branch) produces no outline in either consumer.
      (property !== "outline" ||
        value === undefined ||
        value === "none" ||
        (typeof value === "string" &&
          /^(?:\d+(?:\.\d+)?px|var\(--focus-ring-width\)) solid .+$/.test(
            value,
          )))
    );

  if (root && property === "borderRadius" && route.includes("inPopover"))
    return only(route, ["inPopover", "size"]);
  if (root && ["Input", "DateInput"].includes(type)) {
    if (
      route.includes("isQuiet") &&
      [
        "background",
        "borderRadius",
        "borderColor",
        "borderBottom",
        "borderBottomColor",
      ].includes(property)
    )
      return only(route, [
        "isQuiet",
        "isHovered",
        "isPressed",
        "isFocusVisible",
        "isFocused",
        "isFocusWithin",
        "isDisabled",
        "isInvalid",
      ]);
    if (property === "borderColor" && route.includes("isInvalid"))
      return only(route, [
        "isInvalid",
        "isDisabled",
        "isHovered",
        "isPressed",
        "isFocused",
      ]);
  }
  if (
    root &&
    type === "Disclosure" &&
    ["borderTopWidth", "borderBottomWidth"].includes(property)
  )
    return only(route, ["isQuiet", "inGroup"]);
  if (root && type === "SideNavPanel" && property === "width")
    return route.length === 1 && route[0] === "isCollapsed";
  if (root && type === "SideNavItem" && property === "fontWeight")
    return route.length === 1 && route[0] === "isCurrent";
  if (
    type === "SideNavItem" &&
    path === "partStateStyles.&%::before.background"
  )
    return route.length === 1 && route[0] === "isCurrent";
  if (
    type === "SideNavPanel" &&
    (path === "partStateStyles.& .react-aria-SideNavItem%.paddingInlineEnd" ||
      path ===
        "partStateStyles.& .react-aria-SideNavItem .react-aria-Icon%.marginInlineEnd")
  )
    return route.length === 1 && route[0] === "isCollapsed";

  if (
    (type === "Checkbox" &&
      path ===
        `partStateStyles.${catalogToggleIndicatorSelector("Checkbox")}.--checkmark-color`) ||
    (type === "Switch" &&
      path ===
        `partStateStyles.${catalogToggleIndicatorSelector("Switch", { beforeGlyph: true })}.background`)
  )
    return only(route, [
      "isSelected",
      "isDisabled",
      "isHovered",
      "isPressed",
      "isFocusVisible",
    ]);
  if (
    root &&
    ["Button", "LinkButton"].includes(type) &&
    property === "borderWidth"
  )
    return only(route, ["variant", "fillStyle", "size"]);
  // The Tag family's per-size blocks (`rule/tagGroupDom.ts`): the chip's box in the visible list, the maxRows mirror
  // and the "show all" button, the chip's end padding beside a remove button, the chip list's minimum height · gap,
  // the slot glyphs (icon · avatar · remove button · its X).
  // The Canvas reads the remove-button end padding (`manualBoxRules` `tagRemovePaddingRight`) and draws a chip from
  // the Tag rule's size block, so a set writes both from one ladder (`formula/rules.ts`; its test equates them).
  if (
    type === "TagGroup" &&
    TAG_SIZE_BLOCK.test(path) &&
    route.every((key) => key === "default")
  )
    return true;
  // The Tree row's box leaves (`rule/treeDom.ts` `TREE_ROW_KEY`): the Canvas row box (`manualBoxRules` TreeItem
  // `treeRowBox`) reads gap · padding · minimum height from them, so a set writes them from one ladder.
  // A placed Toast's per-variant padding repeats its box (`containerStyles`, the neutral start =
  // `containerVariants`); the Canvas reads the box and the rule's `toastEdge`, so a set writes all from one
  // ladder (`formula/rules.ts`; its test equates them).
  if (
    type === "Toast" &&
    (path === "structure.stateStyles.padding" ||
      path === "structure.stateStyles.paddingLeft")
  )
    return true;
  if (
    type === "Tree" &&
    path.startsWith("partStateStyles.& .react-aria-TreeItem%.") &&
    ["gap", "padding", "minHeight"].includes(property) &&
    route.every((key) => key === "default")
  )
    return true;
  return false;
}
