// ADR-353 Phase 2 — delegated DOM bindings of the `shared.markerWrap` family ().
// Moved out of `delegatedDom.runtime.ts` unchanged: a document installs only the families its types use
// (`domFamilies.ts`), Builder · Preview install all of them (`domFullInstall.ts`).
import { createElement, type ReactElement } from "react";
import { ForwardingMarker } from "../delegatedDom.components";
import { type DelegatedDomInput, marker } from "../delegatedDom.base";

/**
 * Marker for components that render no DOM of their own or drop DOM props (FileTrigger renders
 * a hidden input + press responder; DataField takes no rest props): the Preview's delegating
 * wrapper form, `display: contents`, so it adds no box.
 */
export const markerWrap = (input: DelegatedDomInput, element: ReactElement) => {
  const { key, ...markerProps } = marker(input);
  // (ADR-280 Decision 5 — the rules' handlers reach the component, not the marker `div`.)
  return createElement(ForwardingMarker, {
    key,
    markerProps: { ...markerProps, style: { display: "contents" } },
    element,
  });
};
