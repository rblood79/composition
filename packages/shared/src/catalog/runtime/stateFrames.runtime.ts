import { createElement, type ReactElement, type ReactNode } from "react";

import {
  CatalogShowWhenGate,
  CatalogStateFrame,
  CatalogValueGate,
} from "./stateFrames.components";
import { type CatalogDomStateCondition } from "./stateFrames.base";
export {
  CatalogStateFrameContext,
  type CatalogDomStateCondition,
  catalogForwardHandlers,
} from "./stateFrames.base";

/** A RAC `children` function that passes the part's render props down as its frame. */
export function catalogStateChildren(
  ownerId: string,
  children: () => ReactNode[],
  /** Composition state keys over RAC's render props (an unavailable MenuItem's — S2 §9.3). */
  extra?: Readonly<Record<string, unknown>>,
): <V extends object>(values: V) => ReactElement {
  // (RAC's render props are an interface — the frame reads them by key.)
  return (values) =>
    createElement(
      CatalogStateFrame,
      {
        ownerId,
        values: (extra ? { ...values, ...extra } : values) as Readonly<
          Record<string, unknown>
        >,
      },
      ...children(),
    );
}

export function catalogShowWhenGate(
  key: string,
  conditions: readonly CatalogDomStateCondition[],
  element: ReactElement,
): ReactElement {
  return createElement(CatalogShowWhenGate, {
    key,
    conditions,
    children: element,
  });
}

export function catalogValueGate(
  key: string,
  owners: Readonly<Record<string, string | undefined>>,
  render: (
    read: (key: string) => { found: boolean; value: unknown },
  ) => ReactElement | null,
): ReactElement {
  return createElement(CatalogValueGate, { key, owners, render });
}

export function catalogStateFrame(
  key: string,
  ownerId: string,
  values: Readonly<Record<string, unknown>>,
  element: ReactElement,
): ReactElement {
  return createElement(CatalogStateFrame, { key, ownerId, values }, element);
}
