import type { CSSProperties } from "react";
import { GANTT_OFF_DAY, GANTT_TODAY } from "../rule/tableTimeline";
import { catalogGanttLineCss } from "./tableCellMerge";

export const ganttOffDayTint = (opacity: number) =>
  `color-mix(in oklab, var(--bg-muted) ${opacity * 100}%, transparent)`;
const stripe = `color-mix(in oklab, var(--border) ${GANTT_OFF_DAY.stripeOpacity * 100}%, transparent)`;
const stripeStart = GANTT_OFF_DAY.period - GANTT_OFF_DAY.stripeWidth;
export const ganttOffDayHatch = `repeating-linear-gradient(${GANTT_OFF_DAY.angle}deg, transparent 0 ${stripeStart}px, ${stripe} ${stripeStart}px ${GANTT_OFF_DAY.period}px)`;
/** A minor tick line: the border at 40 % (the element it replaced drew `opacity: 0.4`). */
const tickLine = "color-mix(in srgb, var(--border) 40%, transparent)";
const solid = (color: string) => `linear-gradient(${color}, ${color})`;

/**
 * A Gantt's rows show their line (2026-12-05): 「Grid lines」 `both` with the grid feature shown.
 * Without it each row keeps the line's pixel, unseen (the Row rule's `row-line` — a row is as tall
 * either way), and the Table body's grid — over the rows' paint — runs across that pixel (the Canvas
 * cell reaches into it): no gap under the off days and ticks (사용자 「흰색 줄이 보인다」).
 */
export function ganttRowLinesShown(
  timelineLines: string | undefined,
  gridHidden: boolean,
): boolean {
  return (timelineLines ?? "vertical") === "both" && !gridHidden;
}

interface TrackDecor {
  readonly weekends: readonly { readonly x: number; readonly width: number }[];
  readonly minor: readonly { readonly x: number }[];
  readonly hidden: ReadonlySet<string>;
  readonly view: { readonly timelineLines: string };
}
const drawn = new WeakMap<TrackDecor, CSSProperties>();
/**
 * A line at `x` (0 ~ 1) of the track (see `ganttTrackBackground` — `x·100 % + x` lines: a
 * background's percent places the layer's own width too). The line is the axis's
 * (`catalogGanttLineCss` — the theme's thin border width).
 */
export const ganttLineAt = (x: number) =>
  `calc(${x * 100}% + ${x} * ${catalogGanttLineCss()}) 0`;

/**
 * The today line's fill down the list (`GANTT_TODAY.fade` — ReUI's now indicator in the accent):
 * the Table's body draws it once down all its rows, the top layer over the grid
 * (`tableTimelineColumn.components.tsx` `useGanttBodyLayers` — `Table.css`).
 */
export const ganttTodayFade = `linear-gradient(to bottom, ${GANTT_TODAY.fade
  .map(
    (alpha, i) =>
      `color-mix(in oklab, var(--accent) ${alpha * 100}%, transparent) ${i * 50}%`,
  )
  .join(", ")})`;

/**
 * The time axis' grid — the off days (tint + hatch) and the minor tick lines — as one background:
 * the Table's body draws it once over all its rows' paint, in the axis' box (`Table.css` — the
 * body's `::after`; 2026-12-05 사용자 「셀마다 생성하는것은 비효율」 — the rows draw no element and no
 * background for it, and it runs across the line pixel between two rows). Layers paint top first:
 * ticks over off days. The row divider is the row's (「Grid lines」 `both` — `tableColumns.ts`).
 * A layer's percentage position places p % of the layer at p % of the track, so a left edge at
 * `x` of the track is `x / (1 − width)`, and a 1px line `x·100 % + x px` (CSS Backgrounds 3
 * §background-position).
 */
export function ganttTrackBackground(scene: TrackDecor): CSSProperties {
  const known = drawn.get(scene);
  if (known) return known;
  const image: string[] = [],
    size: string[] = [],
    position: string[] = [];
  const layer = (i: string, s: string, p: string) => {
    image.push(i);
    size.push(s);
    position.push(p);
  };
  const grid = !scene.hidden.has("grid");
  if (grid && scene.view.timelineLines !== "none")
    for (const tick of scene.minor)
      layer(
        solid(tickLine),
        `${catalogGanttLineCss()} 100%`,
        ganttLineAt(tick.x),
      );
  for (const off of scene.weekends) {
    const at = off.width < 1 ? (off.x / (1 - off.width)) * 100 + "%" : "0";
    const span = `${off.width * 100}% 100%`;
    layer(ganttOffDayHatch, span, `${at} 0`);
    layer(solid(ganttOffDayTint(GANTT_OFF_DAY.bodyOpacity)), span, `${at} 0`);
  }
  const style: CSSProperties = image.length
    ? {
        backgroundImage: image.join(", "),
        backgroundSize: size.join(", "),
        backgroundPosition: position.join(", "),
        backgroundRepeat: "no-repeat",
      }
    : {};
  drawn.set(scene, style);
  return style;
}
