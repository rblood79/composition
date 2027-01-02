import { carryRuleSizeRecords } from "@composition/rendering";

/**
 * ADR-359 §3.1 B — the web connection of the names a rule uses: which selector a part role, a state
 * or prop condition and a slot stand for in the DOM this implementation draws.
 *
 * Neutral spelling (what a rule states):
 * - `@Role` — a part the component library draws · `@.role` — a part Composition's own markup draws
 * - `{name}` · `{name=value}` — a condition the drawn element states (a state, or a prop value)
 * - `{slot=name}` — the part in a named slot
 * - `{!name=value}` — an attribute that is no `data-` condition (a role, an ARIA state)
 * A value's quote is `"`; `'value'` and `~value` keep a selector written with another one.
 * Combinators and structural pseudo-classes (`>`, `:has()`, `::before`) are written as they are.
 */
export interface CatalogSelectorConnection {
  /** The selector of the library's part `role`. */
  readonly libraryPart: (role: string) => string;
  /** The selector of Composition's own part `role`. */
  readonly ownPart: (role: string) => string;
  /** The attribute a condition is stated with. */
  readonly condition: (name: string) => string;
  /** The attribute a slot is stated with. */
  readonly slot: string;
}

/** The connection of the installed implementation: react-aria-components and our own markup. */
export const WEB_CONNECTION: CatalogSelectorConnection = {
  libraryPart: (role) => `.react-aria-${role}`,
  ownPart: (role) => `.${role}`,
  condition: (name) => `data-${name}`,
  slot: "slot",
};

const quoted = (quote: string, value: string) =>
  quote === "~" ? value : `${quote || '"'}${value}${quote || '"'}`;

/** The DOM selector a neutral one stands for. */
export function connectSelector(
  neutral: string,
  connection: CatalogSelectorConnection = WEB_CONNECTION,
): string {
  return neutral
    .replace(
      /\{(!?)([\w-]+)(?:=([~']?)([^'{}]*)'?)?\}/g,
      (_, other: string, name: string, quote: string, value?: string) => {
        const attribute = other
          ? name
          : name === "slot"
            ? connection.slot
            : connection.condition(name);
        return value === undefined
          ? `[${attribute}]`
          : `[${attribute}=${quoted(quote, value)}]`;
      },
    )
    .replace(/@(\.?)([A-Za-z_][\w-]*)/g, (_, own: string, role: string) =>
      own ? connection.ownPart(role) : connection.libraryPart(role),
    );
}

/**
 * The neutral spelling of a selector written for the installed implementation (the spelling of
 * contract 121: what a stored design system holds).
 */
export function neutralSelector(selector: string): string {
  return selector
    .replace(
      /\[([\w-]+)(?:=(?:"([^"\]]*)"|'([^'\]]*)'|([^\]"']*)))?\]/g,
      (
        _,
        attribute: string,
        double?: string,
        single?: string,
        bare?: string,
      ) => {
        const name =
          attribute === "slot"
            ? "slot"
            : attribute.startsWith("data-")
              ? attribute.slice("data-".length)
              : `!${attribute}`;
        if (double !== undefined) return `{${name}=${double}}`;
        if (single !== undefined) return `{${name}='${single}'}`;
        if (bare !== undefined) return `{${name}=~${bare}}`;
        return `{${name}}`;
      },
    )
    .replace(/\.react-aria-([A-Za-z_][\w-]*)/g, "@$1")
    .replace(/(^|[^\w@)\]}.-])\.([a-z][\w-]*)/g, "$1@.$2")
    .replace(/([\w}])\.([a-z][\w-]*)/g, "$1@.$2");
}

/** Every string of a value through `text` — keys too. Shared objects stay shared, getters lazy. */
function respell<T>(value: T, text: (item: string) => string): T {
  const made = new Map<object, unknown>();
  const walk = (item: unknown): unknown => {
    if (typeof item === "string") return text(item);
    if (item === null || typeof item !== "object") return item;
    const held = made.get(item);
    if (held !== undefined) return held;
    const out = (Array.isArray(item) ? [] : {}) as Record<string, unknown>;
    made.set(item, out);
    carryRuleSizeRecords(item, out);
    for (const key of Object.keys(item)) {
      const at = Object.getOwnPropertyDescriptor(item, key)!;
      Object.defineProperty(
        out,
        text(key),
        at.get
          ? {
              get: () => walk(at.get!.call(item)),
              enumerable: true,
              configurable: true,
            }
          : {
              value: walk(at.value),
              enumerable: true,
              configurable: true,
              writable: true,
            },
      );
    }
    return out;
  };
  return walk(value) as T;
}

/**
 * A rule table (or any part of one) with every name written for the implementation.
 */
export function connectRules<T>(
  value: T,
  connection: CatalogSelectorConnection = WEB_CONNECTION,
): T {
  return respell(value, (item) => connectSelector(item, connection));
}

/** What marks a string of a stored rule as a selector (token refs and CSS values are not). */
const SELECTOR =
  /\.react-aria-|\[(data-|aria-|slot\b|role=)|^(?:[&>~+*\s]|:not\(|:is\(|:where\(|:has\()*\.[a-z][\w-]*(?![\w-]*\/)/;

/** A stored rule (contract 121 spelling) in the neutral spelling. */
export function neutralRules<T>(value: T): T {
  return respell(value, (item) =>
    SELECTOR.test(item) ? neutralSelector(item) : item,
  );
}
