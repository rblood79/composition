import type { CSSProperties } from "react";
import { GANTT_OFF_DAY } from "../rule/tableTimeline";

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
 * either way), and a body timeline cell's grid reaches into that pixel: no gap under the off days
 * and ticks (사용자 「흰색 줄이 보인다」).
 */
export function ganttRowLinesShown(
  timelineLines: string | undefined,
  gridHidden: boolean,
): boolean {
  return (timelineLines ?? "vertical") === "both" && !gridHidden;
}

interface TrackDecor {
  /** The today line's place on the axis (0 ~ 1), when it is shown. */
  readonly today?: number;
  readonly weekends: readonly { readonly x: number; readonly width: number }[];
  readonly minor: readonly { readonly x: number }[];
  readonly hidden: ReadonlySet<string>;
  readonly view: { readonly timelineLines: string };
}
const drawn = new WeakMap<TrackDecor, CSSProperties>();
const drawnToday = new WeakMap<TrackDecor, CSSProperties>();
/** A 1px line at `x` (0 ~ 1) of the track (see `ganttTrackBackground` — `x·100 % + x px`). */
const lineAt = (x: number) => `calc(${x * 100}% + ${x}px) 0`;
const todayLine = solid("var(--accent)");

/**
 * The today line alone, for the 1px strip over a shown row line (「Grid lines」 `both`): the line
 * crosses the row lines as one line (ReUI Gantt), the rest of the row line shows.
 */
export function ganttTodayBackground(scene: TrackDecor): CSSProperties {
  const known = drawnToday.get(scene);
  if (known) return known;
  const style: CSSProperties =
    scene.today === undefined
      ? {}
      : {
          backgroundImage: todayLine,
          backgroundSize: "1px 100%",
          backgroundPosition: lineAt(scene.today),
          backgroundRepeat: "no-repeat",
        };
  drawnToday.set(scene, style);
  return style;
}

/**
 * A body timeline cell's grid — the today line, the off days (tint + hatch) and the minor tick
 * lines — as one background on its track: the same in every row of a scene, so a row draws no
 * element for it (2026-12-03: nine of a row's 33 elements, restyled at every row a scroll brought
 * in). Layers paint top first: ticks over off days, as the elements were ordered. The row divider
 * is the row's (「Grid lines」 `both` — `tableColumns.ts`), not the track's.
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
  // (The today line on top — a layer, not an element per row: 2026-12-05 user 「day line 이
  //  셀마다 생성하는것은 비효율」 — and with the row's line pixel strip, one line down the rows.)
  if (scene.today !== undefined)
    layer(todayLine, "1px 100%", lineAt(scene.today));
  const grid = !scene.hidden.has("grid");
  if (grid && scene.view.timelineLines !== "none")
    for (const tick of scene.minor)
      layer(solid(tickLine), "1px 100%", lineAt(tick.x));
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
