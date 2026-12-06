// stateFrames.runtime.ts 와 stateFrames.components.tsx 가 같이 쓰는 선언 — 두 파일이 서로를 import 하는 순환을
// 끊으려고 runtime 에서 옮겼다 (이 파일은 둘 중 어느 쪽도 값으로 import 하지 않는다).
import { cloneElement, createContext, type ReactElement } from "react";
import type { CatalogStateKey } from "../document/types";

/**
 * ADR-256 Decision 7 (Phase 4) — the DOM side of `showWhen`. A RAC part that gives state keys passes
 * its render props (the values its `children` function receives) down as a frame; a conditioned
 * node reads its owner's frame. An owner with no frame here (its state is a document prop — a
 * Group's `isInvalid`, a Disclosure's runtime expansion) is read from its record, as the Canvas
 * reads it.
 */
export interface StateFrame {
  readonly ownerId: string;
  readonly values: Readonly<Record<string, unknown>>;
  readonly parent: StateFrame | null;
}

export const CatalogStateFrameContext = createContext<StateFrame | null>(null);

/** One resolved condition of a node: its owner (absent = not linked), key, negation, record value. */
export interface CatalogDomStateCondition {
  readonly ownerId: string | undefined;
  readonly key: CatalogStateKey;
  readonly not: boolean;
  /** The owner's value from its record (an owner that passes no frame). */
  readonly recordValue: boolean;
}

/** A part whose state is not a RAC `children` function's (a controlled value): its frame around it. */
/**
 * Event handlers given to a wrapper (`withRuntime` clones the top element a binding returns — an
 * interaction's rules, a named RAC state's observer) passed on to the RAC element inside, after
 * its own: a wrapper that dropped them left those rules and observers silent.
 */
export function catalogForwardHandlers(
  element: ReactElement,
  handlers: Readonly<Record<string, unknown>>,
): ReactElement {
  const own = element.props as Record<string, unknown>;
  const patch: Record<string, (...args: unknown[]) => void> = {};
  for (const [name, handler] of Object.entries(handlers)) {
    if (typeof handler !== "function") continue;
    const existing = own[name];
    patch[name] =
      typeof existing === "function"
        ? (...args: unknown[]) => {
            (existing as (...a: unknown[]) => void)(...args);
            (handler as (...a: unknown[]) => void)(...args);
          }
        : (handler as (...a: unknown[]) => void);
  }
  return Object.keys(patch).length ? cloneElement(element, patch) : element;
}
