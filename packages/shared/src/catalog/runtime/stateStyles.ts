import {
  Children,
  cloneElement,
  isValidElement,
  type CSSProperties,
  type ReactElement,
  type ReactNode,
} from "react";
import {
  AUTHORED_STATE_ROWS,
  STATE_BLOCKED_BY,
  type StateKey,
} from "../document/stateTable";
import type { StateName } from "../document/types";
import { CATALOG_PRESS_PROPERTY_CSS } from "../rule/pressScale";

/**
 * The web connection of each state (ADR-359 §3.1 B): what RAC and the browser mark an element with.
 * Which states a row needs and what blocks them is the document's (`document/stateTable.ts`).
 */
const SIGNALS: Readonly<Record<StateKey, string>> = {
  hovered: ":is([data-hovered], :hover)",
  pressed: ":is([data-pressed], :active)",
  focusVisible: ":is([data-focus-visible], :focus-visible)",
  selected: "[data-selected]",
  disabled: ":is([data-disabled], :disabled)",
};
const UNBLOCKED: Readonly<Partial<Record<StateKey, string>>> = {
  disabled: ":not([data-disabled]):not(:disabled)",
};

function predicateOf(when: readonly StateKey[]): string {
  const blockers = new Set(when.flatMap((key) => STATE_BLOCKED_BY[key] ?? []));
  return [
    ...when.map((key) => SIGNALS[key]),
    ...[...blockers].map((key) => {
      const off = UNBLOCKED[key];
      if (!off) throw new Error(`CATALOG_STATE_BLOCKER_UNCONNECTED:${key}`);
      return off;
    }),
  ].join("");
}

// CSS output capabilities, not visual defaults. Explicit state writes use the same CSS
// conversion as authored rest values; the sheet only selects which write is active.
const PROPERTIES = [
  "aspectRatio",
  "--icon-size",
  "--icon-gap",
  "backgroundColor",
  "color",
  "borderColor",
  "borderRadius",
  "borderWidth",
  "fontSize",
  "fontWeight",
  "width",
  "height",
  "minWidth",
  "minHeight",
  "rowGap",
  "columnGap",
  "paddingTop",
  "paddingRight",
  "paddingBottom",
  "paddingLeft",
  "lineHeight",
  "opacity",
  "overflow",
  "borderStyle",
  "boxShadow",
  "filter",
  "transform",
  "zIndex",
  "backgroundImage",
  "backgroundSize",
  "borderTopLeftRadius",
  "borderTopRightRadius",
  "borderBottomRightRadius",
  "borderBottomLeftRadius",
  "borderTopWidth",
  "borderRightWidth",
  "borderBottomWidth",
  "borderLeftWidth",
  "fontFamily",
  "fontStyle",
  "letterSpacing",
  "textAlign",
  "textTransform",
  "textDecoration",
  "whiteSpace",
  "wordBreak",
  "overflowWrap",
  "textOverflow",
] as const;
const UNITLESS = new Set([
  "fontWeight",
  "lineHeight",
  "opacity",
  "zIndex",
  "aspectRatio",
]);
const cssName = (key: string) =>
  key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
const SUPPORTED = new Set<string>(PROPERTIES);

/** Generated with the normal catalog CSS build; loaded by Builder, Preview and Publish. */
export function catalogStateStylesheet(): string {
  return (
    "/* Generated from catalog/runtime/stateStyles.ts. Do not edit. */\n" +
    AUTHORED_STATE_ROWS.flatMap(({ name: stateName, when }) => {
      const predicate = predicateOf(when);
      return PROPERTIES.map((key) => {
        const state = cssName(stateName);
        const property = cssName(key);
        // Authored state wins over authored rest inline styles. No declaration is emitted for
        // an absent key, so rest/theme paint and child inheritance remain untouched.
        return `[data-catalog-${state}~="${property}"]:where(${predicate}) { ${property}: var(--catalog-${state}-${property}) !important; }`;
      });
    }).join("\n") +
    "\n" +
    // S2 press size variables (`rule/pressScale.ts`) — registered once, outside any layer.
    CATALOG_PRESS_PROPERTY_CSS +
    "\n"
  );
}

export type CatalogStateStyles = Partial<Record<StateName, CSSProperties>>;

/** No wrapper and no per-node event listener; native leaves and RAC parts share this channel. */
export function withCatalogStateStyles(
  element: ReactElement | null,
  states: CatalogStateStyles | undefined,
): ReactElement | null {
  if (!element || !states) return element;
  // Orphan collection hosts and marker wrappers have no painted box. Their first child is
  // the actual node (TagGroup → TagList → Tag, RadioGroup → Radio, marker → Table).
  const ownProps = element.props as {
    style?: CSSProperties;
    children?: ReactNode;
  };
  if (ownProps.style?.display === "contents") {
    let applied = false;
    return cloneElement(
      element,
      {},
      Children.map(ownProps.children, (child) => {
        if (applied || !isValidElement(child)) return child;
        applied = true;
        return withCatalogStateStyles(child, states);
      }),
    );
  }
  const variables: Record<string, string> = {};
  const attributes: Record<string, unknown> = {};
  for (const [stateName, styles] of Object.entries(states)) {
    const state = cssName(stateName);
    const keys: string[] = [];
    for (const [key, value] of Object.entries(styles)) {
      if (value === undefined || value === null) continue;
      if (!SUPPORTED.has(key))
        throw new Error(`CATALOG_STATE_CSS_UNSUPPORTED:${key}`);
      const property = cssName(key);
      keys.push(property);
      variables[`--catalog-${state}-${property}`] =
        typeof value === "number" && !UNITLESS.has(key)
          ? `${value}px`
          : String(value);
    }
    if (keys.length) attributes[`data-catalog-${state}`] = keys.join(" ");
  }
  const own = (
    element.props as {
      style?: CSSProperties | ((values: never) => CSSProperties);
    }
  ).style;
  return cloneElement(element, {
    ...attributes,
    style:
      typeof own === "function"
        ? (values: never) => ({ ...own(values), ...variables })
        : { ...own, ...variables },
  } as Partial<unknown>);
}
