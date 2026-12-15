/** ADR-345: state declarations with an actual Canvas reader, or a registered DOM-only effect.
 * Other baseline declarations may be retained, but their values are not an extension point:
 * some are copies of paint/geometry consumed elsewhere (toggle tracks, field-button corners,
 * press transforms). Changing only the CSS copy would split the two consumers.
 */
import { tokenToCSSVar, type TokenRef } from "@composition/rendering";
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

function togglePaintSources(type: string) {
  if (!["Checkbox", "Radio", "Switch"].includes(type)) return [];
  const indicator = catalogToggleIndicatorSelector(type);
  const root = `& .react-aria-${type}Button%`;
  return [
    {
      path: `partStateStyles.${indicator}.background`,
      selector: indicator,
      property: "background",
      paint: "backgroundColor",
    },
    {
      path: `partStateStyles.${indicator}.borderColor`,
      selector: indicator,
      property: "borderColor",
      paint: "borderColor",
    },
    {
      path: `partStateStyles.${root}.color`,
      selector: root,
      property: "color",
      paint: "color",
    },
  ];
}

/** CSS skips toggle variant background/border; its parts must equal every Canvas variant.
 * Compare both directions, including missing trees: JSON does not preserve the shared objects.
 */
export function stateMirrorIssues(type: string, rule: unknown): string[] {
  const input = record(rule);
  return togglePaintSources(type)
    .filter(({ selector, property, paint }) => {
      const tree = record(record(input.partStateStyles)[selector])[property];
      return (
        tree === undefined ||
        Object.values(record(input.variants)).some(
          (variant) =>
            JSON.stringify(record(record(variant).paint)[paint]) !==
            JSON.stringify(tree),
        )
      );
    })
    .map(({ path }) => path);
}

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
  return false;
}

/** A duplicated CSS declaration must still equal the actual Canvas source, not its former value. */
export function stateDerivedValueMatches(
  type: string,
  path: string,
  route: readonly string[],
  value: unknown,
  rule: unknown,
): boolean | undefined {
  const mirrored = togglePaintSources(type).find(
    (source) => source.path === path,
  );
  if (mirrored)
    return Object.values(record(record(rule).variants)).every(
      (variant) =>
        JSON.stringify(
          atStateRoute(record(record(variant).paint)[mirrored.paint], route),
        ) === JSON.stringify(value),
    );
  if (!["Button", "LinkButton"].includes(type)) return undefined;
  const input = record(rule);
  const states = record(record(input.structure).stateStyles);
  if (path === "structure.stateStyles.--catalog-button-border-width")
    return value === atStateRoute(states.borderWidth, route);
  if (
    (path === "structure.stateStyles.borderRadius" ||
      path === "structure.stateStyles.borderWidth") &&
    route[0] === "fieldButton"
  ) {
    const blocks = record(record(input.containerVariants)["field-button"]);
    const style = record(record(blocks[route[1]!]).styles);
    return (
      value ===
        style[
          path.endsWith("borderRadius") ? "border-radius" : "border-width"
        ] ||
      (path.endsWith("borderWidth") &&
        Number.parseFloat(String(value)) ===
          Number.parseFloat(String(style["border-width"])))
    );
  }
  if (
    [
      "structure.stateStyles.paddingTop",
      "structure.stateStyles.paddingBottom",
    ].includes(path)
  ) {
    const size =
      route[0] === "size" && route.length === 2
        ? route[1]
        : route.length === 1 && route[0] === "default"
          ? String(input.defaultSize)
          : undefined;
    if (!size) return false;
    const block = record(record(input.sizes)[size]);
    if (
      ![block.minHeight, block.fontSize, block.lineHeight].every(
        (token) => typeof token === "string" && token.startsWith("{"),
      )
    )
      return undefined;
    const css = (token: unknown) => tokenToCSSVar(token as TokenRef);
    return (
      value ===
      `calc((${css(block.minHeight)} - ${css(block.fontSize)} * ${css(block.lineHeight)} - 2 * var(--catalog-button-border-width)) / 2)`
    );
  }
  return undefined;
}
