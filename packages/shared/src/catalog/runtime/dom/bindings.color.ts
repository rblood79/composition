// ADR-353 Phase 2 — DOM bindings of the `color` family (colorthumb · colorwheeltrack).
// Moved out of `domBinding.runtime.ts` unchanged: a document installs only the families its types use
// (`domFamilies.ts`), Builder · Preview install all of them (`domFullInstall.ts`).
import {
  createElement,
  type CSSProperties,
  type ElementType,
  Fragment,
} from "react";
import * as RAC from "react-aria-components";
import { CATALOG_COLOR_CONTROL_OUTLINE_CSS } from "@composition/rendering";
import { CatalogColorHandle } from "../colorHandleDom.runtime";
import {
  CATALOG_COLOR_WHEEL_TRACK,
  catalogColorWheelDiameter,
} from "../../resolvers/resolveCatalogRuleCanvasBox";
import {
  COLOR_FACE_OUTLINE,
  type DomBinding,
  withoutRacPlacement,
} from "../domBinding.runtime";
import type { Forwarded } from "../forwarded";

/** Keys RAC writes on a ColorThumb · ColorWheelTrack from the control's state (`useColorWheel` · `ColorThumb`). */
const RAC_COLOR_PART_KEYS = [
  "width",
  "height",
  "background",
  "backgroundColor",
  "backgroundImage",
  "clipPath",
] as const;

function withoutRacColorPart(style: CSSProperties): CSSProperties {
  const out = { ...style };
  for (const key of RAC_COLOR_PART_KEYS) delete out[key];
  return out;
}

export const BINDINGS_COLOR: Readonly<Record<string, DomBinding>> = {
  // ADR-258 Phase 2: a Color control's parts are RAC's, in its context — RAC places the thumb at
  // the value and paints it the displayed color, and sizes · paints · clips the wheel's ring (the
  // node's own style never moves or repaints them — `RAC_COLOR_PART_KEYS`).
  // (S2 `ColorHandle` — the inner ring, checkerboard and drag Loupe: `colorHandleDom.runtime.ts`.)
  colorthumb: (node, style) =>
    createElement(CatalogColorHandle as ElementType, {
      key: node.id,
      "data-catalog-id": node.id,
      style: withoutRacColorPart(withoutRacPlacement(style)),
    }),
  // S2 ColorWheel: the track's outline (offset −1) and the inner border `div` (inset = the track,
  // its outline outside) — none while disabled (`colorHandle.ts`, the Canvas `color_wheel_track`).
  // (The ring follows the track — its static place, right after it — so an authored border · padding on
  //  the wheel moves both, as the Canvas draws them in the track's one box.)
  colorwheeltrack: (node, style, _children, _context, root) => {
    const wheel = root?.domInputs.get(node.parentId);
    const diameter = catalogColorWheelDiameter(wheel?.props.size);
    const inner = diameter - 2 * CATALOG_COLOR_WHEEL_TRACK;
    return createElement(
      Fragment,
      { key: node.id },
      createElement(RAC.ColorWheelTrack as ElementType, {
        "data-catalog-id": node.id,
        style: ({ isDisabled }: { isDisabled: boolean }) => ({
          ...withoutRacColorPart(style),
          ...(isDisabled ? {} : COLOR_FACE_OUTLINE),
        }),
      } satisfies Forwarded<"ColorWheelTrack">),
      // (Hidden while the wheel is disabled — the ColorWheel rule's `[data-disabled]` selector.)
      createElement("div", {
        "aria-hidden": true,
        className: "color-wheel-inner-ring",
        style: {
          position: "absolute",
          width: inner,
          height: inner,
          transform: `translate(${CATALOG_COLOR_WHEEL_TRACK}px, ${CATALOG_COLOR_WHEEL_TRACK - diameter}px)`,
          pointerEvents: "none",
          borderRadius: "50%",
          outline: CATALOG_COLOR_CONTROL_OUTLINE_CSS,
        },
      }),
    );
  },
};
