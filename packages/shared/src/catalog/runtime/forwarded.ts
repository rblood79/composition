/**
 * ADR-359 Phase 3 (§3.4) — what an adapter of the execution layer may hand a RAC part. Types only:
 * no runtime import, nothing added to a bundle. (The receiver table is `receivers.ts` — apart, so
 * that an adapter the document's layer reaches does not carry it there.)
 */
import type { ComponentProps, ElementType, Key } from "react";
import type * as Rac from "react-aria-components";

/** The name of a component React Aria exports. */
export type RacPartName = keyof typeof Rac;
export type RacPartProps<P extends RacPartName> = ComponentProps<
  Extract<(typeof Rac)[P], ElementType>
>;

/**
 * What an adapter hands a RAC part: the part's own props, the element's `key` and `data-*` marks —
 * an adapter's answer `satisfies` it, so a key the part does not declare, or a value of another
 * type, stops the compile. `Unchecked` names, next to the adapter, the keys that reach the part as
 * they are: a document's value nothing narrows on the way (its binding contract judged it when it
 * was written), or a mark of our own. (A key inside a spread `Record<string, unknown>` is not seen —
 * `tests/adr359/receivers.test.ts` counts those.)
 */
export type Forwarded<
  P extends RacPartName,
  Unchecked extends string = never,
> = Omit<Partial<RacPartProps<P>>, Unchecked> & {
  readonly [K in Unchecked]?: unknown;
} & {
  key?: Key | null;
  [mark: `data-${string}`]: unknown;
};
