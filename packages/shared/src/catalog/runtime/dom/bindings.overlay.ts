// ADR-353 Phase 2 — DOM bindings of the `overlay` family (overlayarrow).
// Moved out of `domBinding.runtime.ts` unchanged: a document installs only the families its types use
// (`domFamilies.ts`), Builder · Preview install all of them (`domFullInstall.ts`).
import { createElement, type ElementType } from "react";
import * as RAC from "react-aria-components";
import { type TokenRef, tokenToCSSVar } from "@composition/rendering";
import { type DomBinding } from "../domBinding.runtime";
import type { Forwarded } from "../forwarded";

export const BINDINGS_OVERLAY: Readonly<Record<string, DomBinding>> = {
  // ADR-256 Phase 8a: RAC `OverlayArrow` with the reference starter's svg (its overlay's size —
  // `_arrowSize`); RAC places it from the trigger and the overlay's sheet turns the svg. Its paint
  // is its overlay's surface (`catalogOverlayArrowPaint` — the Canvas reads the same values).
  overlayarrow: (node, style) => {
    const size = Number(node.derivedProps?._arrowSize ?? 12);
    const color = (value: unknown) =>
      typeof value !== "string"
        ? undefined
        : value.startsWith("{")
          ? tokenToCSSVar(value as TokenRef)
          : value;
    const fill = color(node.derivedProps?._arrowFill);
    const stroke = color(node.derivedProps?._arrowStroke);
    return createElement(
      RAC.OverlayArrow as ElementType,
      {
        key: node.id,
        "data-catalog-id": node.id,
        style,
      } satisfies Forwarded<"OverlayArrow">,
      createElement(
        "svg",
        {
          width: size,
          height: size,
          viewBox: `0 0 ${size} ${size}`,
          ...(fill
            ? {
                style: {
                  fill,
                  stroke: stroke ?? "none",
                  ...(stroke
                    ? { strokeWidth: node.derivedProps?._arrowStrokeWidth }
                    : {}),
                },
              }
            : {}),
        },
        createElement("path", {
          d: `M0 0 L${size / 2} ${size / 2} L${size} 0`,
        }),
      ),
    );
  },
};
