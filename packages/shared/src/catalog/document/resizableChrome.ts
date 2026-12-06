import { catalogRadiusVar } from "../rule/themeRadius";
/**
 * ADR-318 Phase 4 — a Resizable Handle's pill and grip (사용자 결정 7, 2026-11-26: one pill). The DOM
 * (the Handle rule's `rootSelectors` — the pill is its `::before`, the grip its child `span`) and the
 * Canvas (`ruleShapes.ts` `resizableHandleShapes`) read these values (the Sheet handle's way —
 * `sheetChrome.ts`). reui examples 5 · 8: a capsule on the line's middle, 24 long at rest, longer on
 * hover, longest and thicker and accent while pressed (from the pointerdown, before any move).
 *
 * The pill is 6 × 48 at its largest and scaled down per state (a `transform` — the compositor animates
 * it, no layout); the Canvas draws each state's resting shape (`같은 상태에서 같은 모양`, R8).
 */

export type ResizableChromeState = "rest" | "hover" | "pressed";

export const RESIZABLE_PILL = {
  /** The largest pill (the pressed one) — the other states scale it. */
  thickness: 6,
  length: 48,
  states: {
    // (gray-400 at rest — reui's `muted-foreground/25` on its line read as the line alone here; the
    //  bar is the Handle's visible mark (사용자 2026-12-06 「line · pill 이 같다」), hover is its length.)
    rest: { thickness: 4, length: 24, color: "var(--border-hover)" },
    hover: { thickness: 4, length: 40, color: "var(--border-hover)" },
    pressed: { thickness: 6, length: 48, color: "var(--accent)" },
  },
  /** ms — reui `duration-300` with its ease. */
  duration: 300,
  easing: "cubic-bezier(0.32, 0.72, 0, 1)",
} as const;

/**
 * shadcn / reui `withHandle`: a bar on the line's middle, no glyph (reui's `cn-resizable-handle-icon`
 * — `h-6 w-1 rounded-lg`, turned with the line; measured 2026-12-06, 사용자 「grip 변경」 — the
 * 12 × 16 box with a grip glyph was the older shadcn one). Darker than the line (below).
 */
export const RESIZABLE_GRIP = {
  /** Across × along the line (a horizontal Group's line is vertical: 4 wide, 24 tall). */
  across: 4,
  along: 24,
  /** 테마 Radius 의 단 (`themeRadius.ts` — DOM 변수 · Canvas 설치값; the bar's half width caps it). */
  radius: "sm",
  /**
   * gray-400 — two steps over the line's gray-200 (`{color.neutral-surface-hover}`): reui draws the
   * bar in the line's own colour, and on the line it read as the line alone (사용자 2026-12-06
   * 「기존의 panel 구분선만 보인다」).
   */
  color: "var(--border-hover)",
} as const;

/**
 * The pill's box in the Handle's box (its middle), for a Group axis and a state — the Canvas's
 * shape. A row Group's line is vertical: the pill is `thickness` wide and `length` tall.
 */
export function catalogResizablePillRect(
  groupAxis: "row" | "column",
  state: ResizableChromeState,
  width: number,
  height: number,
): { x: number; y: number; width: number; height: number } {
  const { thickness, length } = RESIZABLE_PILL.states[state];
  const w = groupAxis === "row" ? thickness : length;
  const h = groupAxis === "row" ? length : thickness;
  return { x: (width - w) / 2, y: (height - h) / 2, width: w, height: h };
}

/** The grip's box in the Handle's box (its middle). */
export function catalogResizableGripRect(
  groupAxis: "row" | "column",
  width: number,
  height: number,
): { x: number; y: number; width: number; height: number } {
  const w = groupAxis === "row" ? RESIZABLE_GRIP.across : RESIZABLE_GRIP.along;
  const h = groupAxis === "row" ? RESIZABLE_GRIP.along : RESIZABLE_GRIP.across;
  return { x: (width - w) / 2, y: (height - h) / 2, width: w, height: h };
}

const scale = (state: ResizableChromeState, groupAxis: "row" | "column") => {
  const { thickness, length } = RESIZABLE_PILL.states[state];
  const across = thickness / RESIZABLE_PILL.thickness;
  const along = length / RESIZABLE_PILL.length;
  return groupAxis === "row"
    ? `translate(-50%, -50%) scale(${across}, ${along})`
    : `translate(-50%, -50%) scale(${along}, ${across})`;
};

/** The DOM's pill · grip rules (the Handle rule's `rootSelectors` — pseudo element and child only). */
const chromeStyles: Record<string, Record<string, string>> = {
  '&[data-variant="pill"]::before': {
    content: '""',
    position: "absolute",
    top: "50%",
    left: "50%",
    "border-radius": "999px",
    "pointer-events": "none",
    "z-index": "2",
    background: RESIZABLE_PILL.states.rest.color,
    transition: `transform ${RESIZABLE_PILL.duration}ms ${RESIZABLE_PILL.easing}, background-color ${RESIZABLE_PILL.duration}ms ${RESIZABLE_PILL.easing}`,
  },
  '&[data-orientation="horizontal"][data-variant="pill"]::before': {
    width: `${RESIZABLE_PILL.thickness}px`,
    height: `${RESIZABLE_PILL.length}px`,
    transform: scale("rest", "row"),
  },
  '&[data-orientation="vertical"][data-variant="pill"]::before': {
    width: `${RESIZABLE_PILL.length}px`,
    height: `${RESIZABLE_PILL.thickness}px`,
    transform: scale("rest", "column"),
  },
  '&[data-orientation="horizontal"][data-variant="pill"]:not([aria-disabled="true"]):hover::before':
    {
      transform: scale("hover", "row"),
      background: RESIZABLE_PILL.states.hover.color,
    },
  '&[data-orientation="vertical"][data-variant="pill"]:not([aria-disabled="true"]):hover::before':
    {
      transform: scale("hover", "column"),
      background: RESIZABLE_PILL.states.hover.color,
    },
  '&[data-orientation="horizontal"][data-variant="pill"][data-pressed]:not([aria-disabled="true"])::before':
    {
      transform: scale("pressed", "row"),
      background: RESIZABLE_PILL.states.pressed.color,
    },
  '&[data-orientation="vertical"][data-variant="pill"][data-pressed]:not([aria-disabled="true"])::before':
    {
      transform: scale("pressed", "column"),
      background: RESIZABLE_PILL.states.pressed.color,
    },
  // (The pressed blocks weigh what the hover blocks weigh and come after them — the pointer is over
  //  the Handle while it drags. G4 live 2026-11-26. Pressed = `data-pressed`, from the pointerdown on —
  //  before any move, as reui's `active:` pill; 2026-12-06.)
  // (prefers-reduced-motion — the running Handle marks it; the generated sheet has no media block
  //  for a pseudo element.)
  "&[data-reduced-motion]::before": { transition: "none" },
  "& > .resizable-grip": {
    position: "absolute",
    top: "50%",
    left: "50%",
    transform: "translate(-50%, -50%)",
    "border-radius": catalogRadiusVar(RESIZABLE_GRIP.radius),
    // (The bar is its border — half its thickness each side fills it — so forced colours draw it in
    //  CanvasText; a background there turns the page's Canvas colour and the bar would vanish.)
    "box-sizing": "border-box",
    border: `${RESIZABLE_GRIP.across / 2}px solid ${RESIZABLE_GRIP.color}`,
    "pointer-events": "none",
    "z-index": "2",
  },
  '&[data-orientation="horizontal"] > .resizable-grip': {
    width: `${RESIZABLE_GRIP.across}px`,
    height: `${RESIZABLE_GRIP.along}px`,
  },
  '&[data-orientation="vertical"] > .resizable-grip': {
    width: `${RESIZABLE_GRIP.along}px`,
    height: `${RESIZABLE_GRIP.across}px`,
  },
};

/**
 * A Gantt's list · time axis boundary (2026-12-06, 사용자 「Gantt 에도 Line | Pill」 — 「경계 전체」): RAC's
 * `ColumnResizer` of the list (task) Column, in a box on the Gantt root over the whole boundary
 * (`CatalogResizerOutside` — `.gantt-list-resizer`: left = the list's end edge, from the header's top
 * to the Table's visible bottom, `--gantt-resizer-header` the header's height) — so the body's boundary
 * resizes too, with RAC's own pointer · keys · width state (no handler of ours). Its grab area is on
 * the list side (a bar's start handle sits at the time axis' left edge). `line`: the S2 line shows
 * while hovered · pressed (2 px informative while dragging); `pill`: this module's pill on the boundary,
 * mid-body (`data-handle-variant` on the Gantt root). The Gantt rule's `rootSelectors`.
 */
export function catalogGanttResizerSelectors(): Record<
  string,
  { styles: Record<string, string> }
> {
  const box = "& > .gantt-list-resizer";
  const resizer = `${box} .react-aria-ColumnResizer`;
  const pill = `&[data-handle-variant="pill"] > .gantt-list-resizer .react-aria-ColumnResizer`;
  const pillState = (state: ResizableChromeState) => ({
    transform: scale(state, "row"),
    background: RESIZABLE_PILL.states[state].color,
  });
  const styles: Record<string, Record<string, string>> = {
    "&": { position: "relative" },
    // (Over the Table's header and pinned cells — `Table.css` z 1000 · 1001.)
    [box]: {
      position: "absolute",
      width: "12px",
      transform: "translateX(-100%)",
      "z-index": "1002",
    },
    [resizer]: {
      position: "absolute",
      inset: "0",
      background: "none",
      border: "none",
      outline: "none",
      cursor: "col-resize",
      "touch-action": "none",
    },
    [`${resizer}::before`]: {
      content: '""',
      position: "absolute",
      top: "0",
      "inset-inline-end": "0",
      width: "1px",
      height: "100%",
      background: "var(--border-hover)",
      opacity: "0",
      "pointer-events": "none",
    },
    [`${resizer}:is([data-hovered], :active, [data-resizing])::before`]: {
      opacity: "1",
    },
    [`${resizer}[data-resizing]::before`]: {
      width: "2px",
      background: "var(--informative)",
    },
    [`${resizer}[data-focus-visible]`]: {
      outline: "var(--focus-ring-width) solid var(--focus-ring)",
      "outline-offset": "var(--focus-ring-inset-offset)",
    },
    [`${pill}::before`]: {
      "inset-inline-end": "auto",
      left: "100%",
      top: "calc(50% + var(--gantt-resizer-header, 0px) / 2)",
      width: `${RESIZABLE_PILL.thickness}px`,
      height: `${RESIZABLE_PILL.length}px`,
      "border-radius": "999px",
      opacity: "1",
      ...pillState("rest"),
    },
    [`${pill}[data-hovered]::before`]: pillState("hover"),
    // (Pressed from the pointerdown on — `:active`, before RAC's `data-resizing` at the first move.)
    [`${pill}:is(:active, [data-resizing])::before`]: {
      ...pillState("pressed"),
      width: `${RESIZABLE_PILL.thickness}px`,
    },
  };
  return Object.fromEntries(
    Object.entries(styles).map(([selector, value]) => [
      selector,
      { styles: value },
    ]),
  );
}

export const RESIZABLE_CHROME_SELECTORS = Object.fromEntries(
  Object.entries(chromeStyles).map(([selector, styles]) => [
    selector,
    { styles },
  ]),
);
