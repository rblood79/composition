import { useLayoutEffect, useState, type RefObject } from "react";

type Side = "top" | "right" | "bottom" | "left";
type Box = Pick<DOMRectReadOnly, "left" | "top" | "width" | "height">;

const EDGE = 8;
const opposite: Record<Side, Side> = {
  top: "bottom",
  right: "left",
  bottom: "top",
  left: "right",
};

interface FitInput {
  viewport: Box;
  anchor: Box;
  panel: Box;
  side: Side;
  gap: number;
  padding?: number;
  align?: "start" | "center" | "end";
  alignOffset?: number;
  rtl?: boolean;
}
type Alignment = Pick<FitInput, "align" | "alignOffset" | "padding">;

export function fitNavigationMenuPanel({
  viewport,
  anchor,
  panel,
  side: preferred,
  gap,
  padding = EDGE,
  align,
  alignOffset = 0,
  rtl = false,
}: FitInput) {
  const edge = Math.min(
    Math.max(0, Number.isFinite(padding) ? padding : EDGE),
    Math.max(0, (Math.min(viewport.width, viewport.height) - 1) / 2),
  );
  const crossOffset = Number.isFinite(alignOffset) ? alignOffset : 0;
  const left = viewport.left + edge;
  const top = viewport.top + edge;
  const right = viewport.left + viewport.width - edge;
  const bottom = viewport.top + viewport.height - edge;
  const space = {
    top: anchor.top - top - gap,
    right: right - anchor.left - anchor.width - gap,
    bottom: bottom - anchor.top - anchor.height - gap,
    left: anchor.left - left - gap,
  };
  const isVertical = (side: Side) => side === "bottom" || side === "top";
  const size = isVertical(preferred) ? panel.height : panel.width;
  const reverse = opposite[preferred];
  let side =
    size > space[preferred] && space[reverse] > space[preferred]
      ? reverse
      : preferred;
  // A full-width trigger, for example, has no inline room on either side.
  if (space[side] <= 0)
    side = isVertical(side)
      ? space.right >= space.left
        ? "right"
        : "left"
      : space.bottom >= space.top
        ? "bottom"
        : "top";
  const vertical = isVertical(side);
  const maxWidth = Math.max(
    0,
    vertical || space[side] <= 0 ? right - left : space[side],
  );
  const maxHeight = Math.max(
    0,
    !vertical || space[side] <= 0 ? bottom - top : space[side],
  );
  const width = Math.min(panel.width, maxWidth);
  const height = Math.min(panel.height, maxHeight);
  const leftOfAnchor = anchor.left - gap - width;
  const rightOfAnchor = anchor.left + anchor.width + gap;
  const aboveAnchor = anchor.top - gap - height;
  const belowAnchor = anchor.top + anchor.height + gap;
  const alignCoordinate = (start: number, spare: number, reversed = false) => {
    if (align === "center") return start + spare / 2;
    return start + ((align === "end") !== reversed ? spare : 0);
  };
  const alignedLeft =
    (align
      ? alignCoordinate(anchor.left, anchor.width - width, rtl)
      : panel.left) + (rtl ? -crossOffset : crossOffset);
  const alignedTop =
    (align ? alignCoordinate(anchor.top, anchor.height - height) : panel.top) +
    crossOffset;
  return {
    left: Math.max(
      left,
      Math.min(
        right - width,
        side === "left"
          ? leftOfAnchor
          : side === "right"
            ? rightOfAnchor
            : alignedLeft,
      ),
    ),
    top: Math.max(
      top,
      Math.min(
        bottom - height,
        side === "top"
          ? aboveAnchor
          : side === "bottom"
            ? belowAnchor
            : alignedTop,
      ),
    ),
    side,
    maxWidth,
    maxHeight,
  };
}

const ITEM_SELECTOR = "[data-catalog-navigation-item]";
const PANEL_BOX_SELECTOR = ":scope > .react-aria-DisclosurePanel > div";

interface PlacedPanel {
  panel: HTMLElement;
  box: DOMRectReadOnly;
}

function sameBox(a: Box, b: Box) {
  return (
    a.left === b.left &&
    a.top === b.top &&
    a.width === b.width &&
    a.height === b.height
  );
}

function initialSide(panel: HTMLElement, direction: string): Side {
  // The catalog's static layout uses a 100% inline inset for a side panel.
  if (panel.style.right === "100%") return "left";
  if (panel.style.left === "100%") return "right";
  if (panel.style.top === "100%") return "bottom";
  if (panel.style.bottom === "100%") return "top";
  return direction === "rtl" ? "left" : "right";
}

function initialGap(
  side: Side,
  anchor: DOMRectReadOnly,
  panel: DOMRectReadOnly,
) {
  switch (side) {
    case "left":
      return Math.max(0, anchor.left - panel.right);
    case "right":
      return Math.max(0, panel.left - anchor.right);
    case "top":
      return Math.max(0, anchor.top - panel.bottom);
    case "bottom":
      return Math.max(0, panel.top - anchor.bottom);
  }
}

/** Correct the live popup after normal authored layout, without moving its RAC content. */
export function useNavigationMenuPanelPlacement(
  rootRef: RefObject<HTMLElement | null>,
  active: string | null,
  { align, alignOffset, padding }: Alignment = {},
): PlacedPanel | null {
  const [placed, setPlaced] = useState<PlacedPanel | null>(null);

  useLayoutEffect(() => {
    const root = rootRef.current;
    const browser = root?.ownerDocument.defaultView;
    const anchor =
      root &&
      [...root.querySelectorAll<HTMLElement>(`:scope > ${ITEM_SELECTOR}`)].find(
        (item) => item.dataset.catalogNavigationItem === active,
      );
    const panel = anchor?.querySelector<HTMLElement>(PANEL_BOX_SELECTOR);
    if (!root || !browser || !anchor || !panel) {
      setPlaced(null);
      return;
    }

    const style = panel.style;
    const authored = {
      translate: style.translate,
      maxWidth: style.maxWidth,
      maxHeight: style.maxHeight,
      overflowY: style.overflowY,
    };
    const fields = ["translate", "maxWidth", "maxHeight", "overflowY"] as const;
    const applied = { ...authored };
    let frame = 0;

    const restore = () => {
      for (const field of fields) {
        // React may have applied a new authored style since the last placement.
        if (style[field] !== applied[field]) authored[field] = style[field];
        style[field] = authored[field];
        applied[field] = style[field];
      }
    };

    const place = () => {
      frame = 0;
      const scrollTop = panel.scrollTop;
      restore();
      const visual = browser.visualViewport;
      const document = root.ownerDocument.documentElement;
      const viewport = {
        left: visual?.offsetLeft ?? 0,
        top: visual?.offsetTop ?? 0,
        width: visual?.width ?? document.clientWidth,
        height: visual?.height ?? document.clientHeight,
      };
      let box = panel.getBoundingClientRect();
      if (
        viewport.width <= 0 ||
        viewport.height <= 0 ||
        box.width <= 0 ||
        box.height <= 0
      ) {
        setPlaced(null);
        return;
      }
      const anchorBox = anchor.getBoundingClientRect();
      const direction = browser.getComputedStyle(anchor).direction;
      const side = initialSide(panel, direction);
      const settings = {
        align,
        alignOffset,
        padding,
        rtl: direction === "rtl",
      };
      const gap = initialGap(side, anchorBox, box);
      const getFit = (panelBox: DOMRectReadOnly) =>
        fitNavigationMenuPanel({
          ...settings,
          viewport,
          anchor: anchorBox,
          panel: panelBox,
          side,
          gap,
        });
      const fit = getFit(box);
      const scaleX = panel.offsetWidth ? box.width / panel.offsetWidth : 1;
      const scaleY = panel.offsetHeight ? box.height / panel.offsetHeight : 1;
      if (box.width > fit.maxWidth) {
        style.maxWidth = `${fit.maxWidth / scaleX}px`;
        box = panel.getBoundingClientRect();
      }
      // Wrapping after the width constraint can increase the content's height.
      const wrappedFit = getFit(box);
      if (box.height > wrappedFit.maxHeight) {
        style.maxHeight = `${wrappedFit.maxHeight / scaleY}px`;
        style.overflowY = "auto";
        panel.scrollTop = scrollTop;
        box = panel.getBoundingClientRect();
      }
      const corrected = fitNavigationMenuPanel({
        ...settings,
        viewport,
        anchor: anchorBox,
        panel: box,
        side: wrappedFit.side,
        gap,
      });
      const dx = (corrected.left - box.left) / scaleX;
      const dy = (corrected.top - box.top) / scaleY;
      if (dx || dy) style.translate = `${dx}px ${dy}px`;
      for (const field of fields) applied[field] = style[field];
      const placedBox = panel.getBoundingClientRect();
      setPlaced((previous) =>
        previous?.panel === panel && sameBox(previous.box, placedBox)
          ? previous
          : { panel, box: placedBox },
      );
    };

    const schedule = () => {
      if (!frame) frame = browser.requestAnimationFrame(place);
    };
    const scroll = (event: Event) => {
      // Contents of a constrained panel scroll without moving its anchor.
      if (!(event.target instanceof Node) || !panel.contains(event.target))
        schedule();
    };
    const observer =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(schedule)
        : undefined;
    observer?.observe(root);
    observer?.observe(anchor);
    observer?.observe(panel);
    browser.addEventListener("resize", schedule);
    browser.addEventListener("scroll", scroll, {
      capture: true,
      passive: true,
    });
    browser.visualViewport?.addEventListener("resize", schedule);
    browser.visualViewport?.addEventListener("scroll", schedule);
    place();

    return () => {
      if (frame) browser.cancelAnimationFrame(frame);
      observer?.disconnect();
      browser.removeEventListener("resize", schedule);
      browser.removeEventListener("scroll", scroll, true);
      browser.visualViewport?.removeEventListener("resize", schedule);
      browser.visualViewport?.removeEventListener("scroll", schedule);
      restore();
    };
  }, [active, rootRef, align, alignOffset, padding]);

  return placed;
}
