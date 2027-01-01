/**
 * ADR-311 — writes a scene as SVG: rect · circle · line · path · g, with gradients, clips, masks,
 * patterns and filters it refers to inside the same markup. No bitmap, no text, no outside
 * reference, and nothing from a document is written as markup: numbers, path data and fixed names.
 */
import { CHART_PATTERN_TILES } from "../chart/marks/pattern";
import {
  CHART_STRIPE_SPACING,
  CHART_STRIPE_WIDTH,
} from "../chart/marks/effects";
import {
  geometryBounds,
  growBounds,
  roundedRectPath,
  sceneBounds,
  shapeBounds,
  svgNumber as n,
  uniformRadius,
} from "./geometry";
import type {
  SceneBounds,
  SceneColor,
  SceneEffect,
  SceneGeometry,
  SceneGroup,
  SceneItem,
  SceneMatrix,
  ScenePaint,
  SceneShape,
  SceneStop,
  SceneText,
} from "./scene";

export interface SceneSvgOptions {
  /** The part of the scene shown, and the size it is given. */
  readonly viewBox: SceneBounds;
  readonly width: number;
  readonly height: number;
  /** In front of every id (two drawings in one page do not share any). */
  readonly idPrefix: string;
}

const BLENDS = new Set([
  "multiply",
  "screen",
  "overlay",
  "darken",
  "lighten",
  "color-dodge",
  "color-burn",
  "hard-light",
  "soft-light",
  "difference",
  "exclusion",
  "hue",
  "saturation",
  "color",
  "luminosity",
]);
/** SVG has no conic gradient: a turn in this many flat wedges. */
export const CONIC_WEDGES = 120;
/** Steps a gradient whose color and alpha both change is told in (SVG mixes them apart). */
const PREMULTIPLIED_STEPS = 16;

const hex = (channel: number) =>
  Math.round(Math.min(1, Math.max(0, channel)) * 255)
    .toString(16)
    .padStart(2, "0");
export const svgColor = (color: SceneColor): string =>
  `#${hex(color[0])}${hex(color[1])}${hex(color[2])}`;
const alphaOf = (color: SceneColor) => Math.min(1, Math.max(0, color[3]));

const matrixText = (matrix: SceneMatrix): string =>
  matrix[0] === 1 && matrix[1] === 0 && matrix[2] === 0 && matrix[3] === 1
    ? `translate(${n(matrix[4])} ${n(matrix[5])})`
    : `matrix(${matrix.map((value) => value.toFixed(6).replace(/\.?0+$/, "")).join(" ")})`;

/** The color of a gradient at `at`, mixed with alpha multiplied in or apart. */
function mixAt(
  stops: readonly SceneStop[],
  at: number,
  premultiplied: boolean,
): SceneColor {
  const next = stops.findIndex((stop) => stop.at >= at);
  if (next === 0) return stops[0]!.color;
  if (next < 0) return stops[stops.length - 1]!.color;
  const from = stops[next - 1]!;
  const to = stops[next]!;
  const share = to.at > from.at ? (at - from.at) / (to.at - from.at) : 1;
  const mix = (a: number, b: number) => a + (b - a) * share;
  const alpha = mix(from.color[3], to.color[3]);
  const channel = (index: 0 | 1 | 2) =>
    !premultiplied
      ? mix(from.color[index], to.color[index])
      : alpha > 0
        ? mix(
            from.color[index] * from.color[3],
            to.color[index] * to.color[3],
          ) / alpha
        : 0;
  return [channel(0), channel(1), channel(2), alpha];
}

/** Stops SVG mixes to the same colors: more of them where a color and its alpha change together. */
function svgStops(
  stops: readonly SceneStop[],
  premultiplied: boolean | undefined,
): SceneStop[] {
  if (!premultiplied) return [...stops];
  const out: SceneStop[] = [];
  stops.forEach((stop, index) => {
    const before = stops[index - 1];
    if (
      before &&
      stop.at > before.at &&
      stop.color[3] !== before.color[3] &&
      [0, 1, 2].some((c) => stop.color[c] !== before.color[c])
    ) {
      // A clear end takes the other's color: the mix never shows its own.
      if (before.color[3] === 0)
        out.push({
          at: before.at,
          color: [stop.color[0], stop.color[1], stop.color[2], 0],
        });
      else if (stop.color[3] === 0)
        out.push({
          at: stop.at,
          color: [before.color[0], before.color[1], before.color[2], 0],
        });
      else
        for (let step = 1; step < PREMULTIPLIED_STEPS; step += 1) {
          const at =
            before.at + ((stop.at - before.at) * step) / PREMULTIPLIED_STEPS;
          out.push({ at, color: mixAt(stops, at, true) });
        }
    }
    out.push(stop);
  });
  return out;
}

class SvgWriter {
  readonly defs: string[] = [];
  private readonly known = new Map<string, string>();
  constructor(private readonly prefix: string) {}

  /** The id of a definition; the same content is written once. */
  define(body: (id: string) => string): string {
    const key = body("");
    const found = this.known.get(key);
    if (found) return found;
    // (Set apart from the prefix: `card-1` · 11 and `card-11` · 1 are two ids.)
    const id = `${this.prefix}-${this.known.size + 1}`;
    this.known.set(key, id);
    this.defs.push(body(id));
    return id;
  }

  private stops(stops: readonly SceneStop[]): string {
    return stops
      .map((stop) => {
        const alpha = alphaOf(stop.color);
        return `<stop offset="${n(stop.at)}" stop-color="${svgColor(stop.color)}"${alpha < 1 ? ` stop-opacity="${n(alpha)}"` : ""}/>`;
      })
      .join("");
  }

  /** `fill` or `stroke` with its opacity. */
  paint(kind: "fill" | "stroke", paint: ScenePaint): string {
    if (paint.kind === "solid") {
      const alpha = alphaOf(paint.color);
      return ` ${kind}="${svgColor(paint.color)}"${alpha < 1 ? ` ${kind}-opacity="${n(alpha)}"` : ""}`;
    }
    if (paint.kind === "conic")
      throw new Error("ILLUSTRATION_CONIC_PAINT_NOT_EXPANDED");
    const stops = this.stops(svgStops(paint.stops, paint.premultiplied));
    const spread = paint.repeat ? ' spreadMethod="repeat"' : "";
    const id = this.define((id) =>
      paint.kind === "linear"
        ? `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${n(paint.from[0])}" y1="${n(paint.from[1])}" x2="${n(paint.to[0])}" y2="${n(paint.to[1])}"${spread}>${stops}</linearGradient>`
        : `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${n(paint.center[0])}" cy="${n(paint.center[1])}" r="${n(paint.radius)}"${paint.innerRadius ? ` fr="${n(paint.innerRadius)}"` : ""}${paint.matrix ? ` gradientTransform="${matrixText(paint.matrix)}"` : ""}${spread}>${stops}</radialGradient>`,
    );
    return ` ${kind}="url(#${id})"`;
  }

  geometry(geometry: SceneGeometry, rest = ""): string {
    switch (geometry.kind) {
      case "rect": {
        const { x, y, width, height, radii } = geometry;
        if (radii && !uniformRadius(radii))
          return `<path d="${roundedRectPath(x, y, width, height, radii)}"${rest}/>`;
        const radius = radii?.[0] ?? 0;
        return `<rect x="${n(x)}" y="${n(y)}" width="${n(Math.max(0, width))}" height="${n(Math.max(0, height))}"${radius > 0 ? ` rx="${n(radius)}"` : ""}${rest}/>`;
      }
      case "circle":
        return `<circle cx="${n(geometry.cx)}" cy="${n(geometry.cy)}" r="${n(geometry.r)}"${rest}/>`;
      case "line":
        return `<line x1="${n(geometry.from[0])}" y1="${n(geometry.from[1])}" x2="${n(geometry.to[0])}" y2="${n(geometry.to[1])}"${rest}/>`;
      case "path":
        if (!/^[\sMmLlHhVvCcSsQqTtAaZz0-9.,eE+-]*$/.test(geometry.d))
          throw new Error("ILLUSTRATION_PATH_DATA_UNKNOWN");
        return `<path d="${geometry.d}"${geometry.evenOdd ? ' fill-rule="evenodd"' : ""}${rest}/>`;
    }
  }

  clip(geometry: SceneGeometry): string {
    const rule =
      geometry.kind === "path" && geometry.evenOdd
        ? ' clip-rule="evenodd"'
        : "";
    const id = this.define(
      (id) =>
        `<clipPath id="${id}">${this.geometry(geometry, rule)}</clipPath>`,
    );
    return ` clip-path="url(#${id})"`;
  }

  /**
   * A cut as a mask: over many pieces side by side. A clip path cuts each piece by itself, and an
   * edge pixel that two of them reach is painted twice.
   */
  cover(geometry: SceneGeometry): string {
    return this.mask(
      growBounds(geometryBounds(geometry), 1),
      this.geometry(geometry, ' fill="#fff"'),
    );
  }

  /** A filter over `bounds` (user space, sRGB as the Canvas mixes). */
  filter(bounds: SceneBounds, body: string): string {
    const [left, top, right, bottom] = bounds;
    const id = this.define(
      (id) =>
        `<filter id="${id}" filterUnits="userSpaceOnUse" x="${n(left)}" y="${n(top)}" width="${n(right - left)}" height="${n(bottom - top)}" color-interpolation-filters="sRGB">${body}</filter>`,
    );
    return ` filter="url(#${id})"`;
  }

  mask(bounds: SceneBounds, body: string): string {
    const [left, top, right, bottom] = bounds;
    const id = this.define(
      (id) =>
        `<mask id="${id}" maskUnits="userSpaceOnUse" x="${n(left)}" y="${n(top)}" width="${n(right - left)}" height="${n(bottom - top)}">${body}</mask>`,
    );
    return ` mask="url(#${id})"`;
  }
}

const blurBody = ([x, y]: readonly [number, number], rest = "") =>
  `<feGaussianBlur stdDeviation="${n(x)}${x === y ? "" : ` ${n(y)}`}"${rest}/>`;

const coverRect = ([left, top, right, bottom]: SceneBounds, rest: string) =>
  `<rect x="${n(left)}" y="${n(top)}" width="${n(right - left)}" height="${n(bottom - top)}"${rest}/>`;

function patternMask(
  writer: SvgWriter,
  pattern: NonNullable<SceneShape["pattern"]>,
  bounds: SceneBounds,
): string {
  const id = writer.define((id) => {
    if (pattern !== "stripes") {
      const tile = CHART_PATTERN_TILES[pattern];
      if (!tile) throw new Error(`ILLUSTRATION_PATTERN_UNKNOWN:${pattern}`);
      return `<pattern id="${id}" patternUnits="userSpaceOnUse" width="${n(tile.w)}" height="${n(tile.h)}"><path d="${tile.d}" fill="#fff"/></pattern>`;
    }
    return `<pattern id="${id}" patternUnits="userSpaceOnUse" width="${n(CHART_STRIPE_SPACING)}" height="${n(CHART_STRIPE_SPACING)}" patternTransform="rotate(45)"><rect width="${n(CHART_STRIPE_WIDTH)}" height="${n(CHART_STRIPE_SPACING)}" fill="#fff"/></pattern>`;
  });
  return writer.mask(bounds, coverRect(bounds, ` fill="url(#${id})"`));
}

function writeConic(writer: SvgWriter, shape: SceneShape): string {
  const paint = shape.fill as Extract<ScenePaint, { kind: "conic" }>;
  const bounds = geometryBounds(shape.geometry);
  const [cx, cy] = paint.center;
  const reach =
    Math.max(
      Math.hypot(bounds[0] - cx, bounds[1] - cy),
      Math.hypot(bounds[2] - cx, bounds[1] - cy),
      Math.hypot(bounds[0] - cx, bounds[3] - cy),
      Math.hypot(bounds[2] - cx, bounds[3] - cy),
    ) * 1.01;
  const step = (Math.PI * 2) / CONIC_WEDGES;
  const start = (paint.turn * Math.PI) / 180 - Math.PI / 2;
  const at = (angle: number) =>
    `${n(cx + Math.cos(angle) * reach)} ${n(cy + Math.sin(angle) * reach)}`;
  let wedges = "";
  for (let index = 0; index < CONIC_WEDGES; index += 1) {
    const color = mixAt(
      paint.stops,
      (index + 0.5) / CONIC_WEDGES,
      paint.premultiplied === true,
    );
    // (Each runs under the next: two edges side by side would let the ground through.)
    const from = start + step * index;
    const to = from + step * (index + 1 < CONIC_WEDGES ? 1.5 : 1);
    wedges += `<path d="M${n(cx)} ${n(cy)}L${at(from)}L${at(to)}Z"${writer.paint("fill", { kind: "solid", color })}/>`;
  }
  return `<g${writer.cover(shape.geometry)}>${wedges}</g>`;
}

function writeShape(writer: SvgWriter, shape: SceneShape): string {
  if (shape.fill?.kind === "conic") {
    const { fill: _fill, ...rest } = shape;
    return (
      writeConic(writer, shape) + (shape.stroke ? writeShape(writer, rest) : "")
    );
  }
  // (A pattern cuts the fill alone.)
  if (shape.pattern && shape.stroke) {
    const { stroke: _stroke, ...fill } = shape;
    const { fill: _fill, pattern: _pattern, ...stroke } = shape;
    return writeShape(writer, fill) + writeShape(writer, stroke);
  }
  let rest = shape.fill ? writer.paint("fill", shape.fill) : ' fill="none"';
  const { stroke } = shape;
  if (stroke) {
    rest += writer.paint("stroke", stroke.paint);
    if (stroke.width !== 1) rest += ` stroke-width="${n(stroke.width)}"`;
    if (stroke.cap && stroke.cap !== "butt")
      rest += ` stroke-linecap="${stroke.cap}"`;
    if (stroke.join && stroke.join !== "miter")
      rest += ` stroke-linejoin="${stroke.join}"`;
    if (stroke.dash?.length)
      rest += ` stroke-dasharray="${stroke.dash.map(n).join(" ")}"`;
  }
  const reach = growBounds(shapeBounds(shape), 1);
  if (shape.blur && (shape.blur[0] > 0 || shape.blur[1] > 0))
    rest += writer.filter(reach, blurBody(shape.blur));
  const { glow } = shape;
  if (glow && glow.sigma > 0)
    rest += writer.filter(
      reach,
      blurBody([glow.sigma, glow.sigma]) +
        (glow.dx || glow.dy
          ? `<feOffset dx="${n(glow.dx)}" dy="${n(glow.dy)}"/>`
          : "") +
        (glow.opacity < 1
          ? `<feComponentTransfer><feFuncA type="linear" slope="${n(glow.opacity)}"/></feComponentTransfer>`
          : "") +
        '<feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge>',
    );
  const masks: string[] = [];
  if (shape.pattern) masks.push(patternMask(writer, shape.pattern, reach));
  if (shape.fade) {
    const { from, to, stops } = shape.fade;
    masks.push(
      writer.mask(
        reach,
        coverRect(
          reach,
          writer.paint("fill", {
            kind: "linear",
            from,
            to,
            stops: stops.map(({ at, alpha }) => ({
              at,
              color: [1, 1, 1, alpha],
            })),
          }),
        ),
      ),
    );
  }
  const own = writer.geometry(shape.geometry, rest + (masks[0] ?? ""));
  return masks[1] ? `<g${masks[1]}>${own}</g>` : own;
}

/** Words as rounded bars, one a line: as high as the font's small letters, on the baseline's band. */
export function textBars(text: SceneText): SceneShape[] {
  const height = text.fontSize * 0.5;
  return text.lines
    .filter((line) => line.width > 0)
    .map((line) => ({
      kind: "shape",
      role: "content",
      geometry: {
        kind: "rect",
        x: line.x,
        // (The middle of the small letters: a quarter of the size over the baseline.)
        y: line.baseline - text.fontSize * 0.27 - height / 2,
        width: line.width,
        height,
        radii: [height / 2, height / 2, height / 2, height / 2],
      },
      fill: { kind: "solid", color: text.color },
      ...(text.part ? { part: text.part } : {}),
    }));
}

function effectAttribute(
  writer: SvgWriter,
  effect: SceneEffect,
  bounds: SceneBounds,
): string {
  switch (effect.kind) {
    case "opacity":
      return effect.value < 1 ? ` opacity="${n(effect.value)}"` : "";
    case "blur":
      return writer.filter(
        growBounds(bounds, effect.sigma * 3 + 1),
        blurBody([effect.sigma, effect.sigma]),
      );
    case "drop-shadow": {
      const { dx, dy, sigma, spread, color } = effect;
      const reach = growBounds(
        bounds,
        Math.max(0, spread) + sigma[0] * 3 + Math.abs(dx) + 1,
        Math.max(0, spread) + sigma[1] * 3 + Math.abs(dy) + 1,
      );
      return writer.filter(
        reach,
        (spread
          ? `<feMorphology in="SourceAlpha" operator="${spread > 0 ? "dilate" : "erode"}" radius="${n(Math.abs(spread))}"/>`
          : "") +
          blurBody(sigma, spread ? "" : ' in="SourceAlpha"') +
          `<feOffset dx="${n(dx)}" dy="${n(dy)}" result="s"/><feFlood flood-color="${svgColor(color)}" flood-opacity="${n(alphaOf(color))}"/><feComposite in2="s" operator="in"/><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge>`,
      );
    }
    case "color-matrix":
      if (effect.matrix.length !== 20)
        throw new Error("ILLUSTRATION_COLOR_MATRIX_INVALID");
      return writer.filter(
        growBounds(bounds, 1),
        `<feColorMatrix type="matrix" values="${effect.matrix.map(n).join(" ")}"/>`,
      );
  }
}

function groupMask(
  writer: SvgWriter,
  { paint, width, height, luminance }: NonNullable<SceneGroup["mask"]>,
): string {
  if (paint.kind === "conic")
    throw new Error("ILLUSTRATION_CONIC_MASK_UNSUPPORTED");
  const alpha = (color: SceneColor): SceneColor => [
    1,
    1,
    1,
    luminance
      ? (0.2126 * color[0] + 0.7152 * color[1] + 0.0722 * color[2]) * color[3]
      : color[3],
  ];
  const white: ScenePaint =
    paint.kind === "solid"
      ? { kind: "solid", color: alpha(paint.color) }
      : {
          ...paint,
          stops: paint.stops.map((stop) => ({
            at: stop.at,
            color: alpha(stop.color),
          })),
        };
  const bounds: SceneBounds = [0, 0, width, height];
  return writer.mask(bounds, coverRect(bounds, writer.paint("fill", white)));
}

function writeGroup(writer: SvgWriter, group: SceneGroup): string {
  let body = writeItems(writer, group.children);
  if (!body) return "";
  if (group.mask) body = `<g${groupMask(writer, group.mask)}>${body}</g>`;
  // (The first effect is the outermost, as the Canvas opens its layers.)
  let bounds = sceneBounds(group.children);
  for (const effect of [...(group.effects ?? [])].reverse()) {
    if (!bounds) break;
    const attribute = effectAttribute(writer, effect, bounds);
    if (attribute) body = `<g${attribute}>${body}</g>`;
    bounds = sceneBounds([{ ...group, matrix: undefined, clip: undefined }]);
  }
  let rest = "";
  if (group.blend && group.blend !== "normal") {
    if (!BLENDS.has(group.blend))
      throw new Error(`ILLUSTRATION_BLEND_UNKNOWN:${group.blend}`);
    rest += ` style="mix-blend-mode:${group.blend}"`;
  }
  if (group.clip)
    rest += group.children.some(
      (item) => item.kind === "shape" && item.fill?.kind === "conic",
    )
      ? writer.cover(group.clip)
      : writer.clip(group.clip);
  if (group.matrix) {
    const [a, b, c, d, e, f] = group.matrix;
    if (a !== 1 || b || c || d !== 1 || e || f)
      rest = ` transform="${matrixText(group.matrix)}"${rest}`;
  }
  return rest ? `<g${rest}>${body}</g>` : body;
}

function writeItems(writer: SvgWriter, items: readonly SceneItem[]): string {
  let out = "";
  for (const item of items) {
    switch (item.kind) {
      case "group":
        out += writeGroup(writer, item);
        break;
      case "shape":
        out += writeShape(writer, item);
        break;
      // Words are drawn once they are bars (`textBars`); a scene that still has them shows none.
      case "text":
        break;
      default:
        throw new Error(
          `ILLUSTRATION_ITEM_UNKNOWN:${String((item as { kind: unknown }).kind)}`,
        );
    }
  }
  return out;
}

export function sceneToSvg(
  items: readonly SceneItem[],
  { viewBox, width, height, idPrefix }: SceneSvgOptions,
): string {
  if (!/^[A-Za-z][\w-]*$/.test(idPrefix))
    throw new Error(`ILLUSTRATION_ID_PREFIX_INVALID:${idPrefix}`);
  const writer = new SvgWriter(idPrefix);
  const body = writeItems(writer, items);
  const defs = writer.defs.length ? `<defs>${writer.defs.join("")}</defs>` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${n(width)}" height="${n(height)}" viewBox="${n(viewBox[0])} ${n(viewBox[1])} ${n(viewBox[2] - viewBox[0])} ${n(viewBox[3] - viewBox[1])}">${defs}${body}</svg>`;
}
