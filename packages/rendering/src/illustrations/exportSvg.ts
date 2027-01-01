/**
 * ADR-311 — the exported file: a scene as a gray line drawing, 300 × 300 on nothing. The body is its
 * outlines (user decision 2026-12-31), words are bars, a picture is its frame. The scene given is
 * left as it is.
 */
import { geometryBounds, mapBounds, sceneBounds } from "./geometry";
import {
  SCRIM_PART,
  type SceneBounds,
  type SceneColor,
  type SceneGeometry,
  type SceneItem,
  type SceneMatrix,
  type SceneShape,
} from "./scene";
import { sceneToSvg, textBars } from "./svg";

export const EXPORT_SIZE = 300;
/** Clear space around the drawing, in the file's own px. */
export const EXPORT_MARGIN = 12;
/** Line widths, in the file's own px (ADR-311 breakdown §3.3). */
const BODY_LINE = 1.25;
const CONTENT_LINE = 1;

const gray = (level: number): SceneColor => [level, level, level, 1];
/** Seen on white and on black alike: relative luminance 0.18, 3:1 or more to both. */
const LINE_GRAY = gray(0x76 / 255);
/** Words and glyphs, by how dark they are drawn. */
const CONTENT_GRAYS = [0x5a, 0x6e, 0x82, 0x94].map((level) =>
  gray(level / 255),
);

/** A color's relative luminance (0 black … 1 white), over white. */
export function luminance([r, g, b, a]: SceneColor): number {
  const linear = (channel: number) => {
    const value = channel * a + (1 - a);
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

export interface ExportOptions {
  readonly idPrefix: string;
  readonly title: string;
  readonly description?: string;
  /** How light a color is in the default theme; its own luminance when left out. */
  readonly toneOf?: (color: SceneColor) => number;
}

const paintColor = (
  paint: SceneShape["fill"] | undefined,
): SceneColor | undefined =>
  !paint
    ? undefined
    : paint.kind === "solid"
      ? paint.color
      : paint.stops[Math.floor(paint.stops.length / 2)]?.color;

const multiply = (m: SceneMatrix, k: SceneMatrix): SceneMatrix => [
  m[0] * k[0] + m[2] * k[1],
  m[1] * k[0] + m[3] * k[1],
  m[0] * k[2] + m[2] * k[3],
  m[1] * k[2] + m[3] * k[3],
  m[0] * k[4] + m[2] * k[5] + m[4],
  m[1] * k[4] + m[3] * k[5] + m[5],
];
const IDENTITY: SceneMatrix = [1, 0, 0, 1, 0, 0];
const scaleOf = ([a, b, c, d]: SceneMatrix) =>
  Math.sqrt(Math.abs(a * d - b * c)) || 1;

/** What a set of stacked outlines looks like where they are one line. */
function outlineKey(geometry: SceneGeometry, matrix: SceneMatrix): string {
  const [a, b, c, d, e, f] = matrix;
  if (geometry.kind === "line")
    // (Its ends, either way round: two lines that cross have one box.)
    return `line|${[geometry.from, geometry.to]
      .map(
        ([x, y]) =>
          `${Math.round(a * x + c * y + e)} ${Math.round(b * x + d * y + f)}`,
      )
      .sort()
      .join(" ")}`;
  const form =
    geometry.kind === "path"
      ? `${geometry.d}|${[a, b, c, d].map((value) => value.toFixed(3)).join(" ")}`
      : geometry.kind;
  return `${form}|${mapBounds(geometryBounds(geometry), matrix)
    .map((value) => Math.round(value))
    .join(" ")}`;
}

/** Every edge of `inner` within a line's width of `outer`'s: the same line twice. */
const sameFrame = (left: SceneBounds, right: SceneBounds) =>
  left.every((value, side) => Math.abs(value - right[side]!) <= 1.01);

/** The scene as lines; `scale` = the file's px of a scene px. */
function outlined(
  items: readonly SceneItem[],
  scale: number,
  toneOf: (color: SceneColor) => number,
): SceneItem[] {
  const drawn = new Set<string>();
  const frames: SceneBounds[] = [];
  const contentGray = (color: SceneColor | undefined) => {
    const tone = color ? toneOf(color) : 0;
    return CONTENT_GRAYS[
      Math.min(CONTENT_GRAYS.length - 1, Math.floor(tone * 4))
    ]!;
  };
  const line = (
    shape: SceneShape,
    matrix: SceneMatrix,
    width: number,
    color: SceneColor,
  ): SceneShape => ({
    kind: "shape",
    role: shape.role,
    geometry: shape.geometry,
    stroke: {
      paint: { kind: "solid", color },
      width: width / (scale * scaleOf(matrix)),
      join: "round",
      ...(shape.stroke?.dash && !shape.fill
        ? { dash: shape.stroke.dash, cap: shape.stroke.cap }
        : {}),
    },
    ...(shape.part ? { part: shape.part } : {}),
  });
  const shapeOf = (
    shape: SceneShape,
    matrix: SceneMatrix,
  ): SceneShape | undefined => {
    switch (shape.role) {
      case "shadow":
        return undefined;
      case "content": {
        // A glyph keeps its form; its lines are no thinner than a line of the drawing.
        const color = contentGray(
          paintColor(shape.fill) ?? paintColor(shape.stroke?.paint),
        );
        const paint = { kind: "solid", color } as const;
        return {
          ...shape,
          ...(shape.fill ? { fill: paint } : {}),
          ...(shape.stroke
            ? {
                stroke: {
                  ...shape.stroke,
                  paint,
                  width: Math.max(
                    shape.stroke.width,
                    CONTENT_LINE / (scale * scaleOf(matrix)),
                  ),
                },
              }
            : {}),
        };
      }
      default: {
        const key = outlineKey(shape.geometry, matrix);
        if (drawn.has(key)) return undefined;
        drawn.add(key);
        if (shape.geometry.kind === "rect") {
          // A fill and the border on it (half a width in) are one edge.
          const frame = mapBounds(geometryBounds(shape.geometry), matrix);
          if (frames.some((other) => sameFrame(frame, other))) return undefined;
          frames.push(frame);
        }
        return line(shape, matrix, BODY_LINE, LINE_GRAY);
      }
    }
  };
  const visit = (
    list: readonly SceneItem[],
    matrix: SceneMatrix,
  ): SceneItem[] =>
    list.flatMap((item): SceneItem[] => {
      if (item.part === SCRIM_PART) return [];
      if (item.kind === "text")
        return textBars(item).flatMap((bar) => shapeOf(bar, matrix) ?? []);
      if (item.kind === "shape") return [shapeOf(item, matrix) ?? []].flat();
      if (
        item.effects?.some(
          (effect) => effect.kind === "opacity" && effect.value <= 0,
        )
      )
        return [];
      const inner = item.matrix ? multiply(matrix, item.matrix) : matrix;
      // (A fill cut to a form — a ring, an oval — has that form's outline, not its own.)
      const form =
        item.clip && item.clip.kind !== "rect" && item.children.some(isFill)
          ? item.clip
          : undefined;
      const children = visit(
        form ? item.children.filter((child) => !isFill(child)) : item.children,
        inner,
      );
      if (form) {
        const outline = line(
          { kind: "shape", role: "surface", geometry: form },
          inner,
          BODY_LINE,
          LINE_GRAY,
        );
        return [
          {
            kind: "group",
            ...(item.id ? { id: item.id } : {}),
            ...(item.part ? { part: item.part } : {}),
            ...(item.matrix ? { matrix: item.matrix } : {}),
            children: [
              outline,
              ...(children.length
                ? [{ kind: "group", clip: form, children } as const]
                : []),
            ],
          },
        ];
      }
      if (!children.length) return [];
      // (Blends, blurs and fades color nothing here; a cut still cuts, a line's half more.)
      return [
        {
          kind: "group",
          ...(item.id ? { id: item.id } : {}),
          ...(item.part ? { part: item.part } : {}),
          ...(item.matrix ? { matrix: item.matrix } : {}),
          ...(item.clip
            ? { clip: grown(item.clip, BODY_LINE / (scale * scaleOf(inner))) }
            : {}),
          children,
        },
      ];
    });
  return visit(items, IDENTITY);
}

const isFill = (item: SceneItem): boolean =>
  item.kind === "shape" && item.role === "surface";

function grown(geometry: SceneGeometry, by: number): SceneGeometry {
  if (geometry.kind === "circle") return { ...geometry, r: geometry.r + by };
  if (geometry.kind !== "rect") return geometry;
  return {
    ...geometry,
    x: geometry.x - by,
    y: geometry.y - by,
    width: geometry.width + by * 2,
    height: geometry.height + by * 2,
    ...(geometry.radii
      ? {
          radii: geometry.radii.map((radius) =>
            radius > 0 ? radius + by : 0,
          ) as unknown as typeof geometry.radii,
        }
      : {}),
  };
}

const escapeText = (text: string) =>
  text.replace(
    /[&<>]/g,
    (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[char]!,
  );

export function exportIllustration(
  items: readonly SceneItem[],
  { idPrefix, title, description, toneOf = luminance }: ExportOptions,
): string {
  const room = EXPORT_SIZE - EXPORT_MARGIN * 2;
  const fit = (bounds: SceneBounds) =>
    room / Math.max(bounds[2] - bounds[0], bounds[3] - bounds[1], 1);
  const first = sceneBounds(outlined(items, 1, toneOf));
  if (!first) throw new Error("ILLUSTRATION_EMPTY");
  // (The lines are as wide as the fit makes them, and the fit holds the lines: twice settles it.)
  let scale = fit(first);
  let drawing = outlined(items, scale, toneOf);
  let bounds = sceneBounds(drawing)!;
  scale = Math.min(scale, fit(bounds));
  drawing = outlined(items, scale, toneOf);
  bounds = sceneBounds(drawing)!;
  scale = Math.min(scale, fit(bounds));
  const x = EXPORT_SIZE / 2 - ((bounds[0] + bounds[2]) / 2) * scale;
  const y = EXPORT_SIZE / 2 - ((bounds[1] + bounds[3]) / 2) * scale;
  const svg = sceneToSvg(
    [
      {
        kind: "group",
        matrix: [scale, 0, 0, scale, x, y],
        children: drawing,
      },
    ],
    {
      viewBox: [0, 0, EXPORT_SIZE, EXPORT_SIZE],
      width: EXPORT_SIZE,
      height: EXPORT_SIZE,
      idPrefix,
    },
  );
  const titleId = `${idPrefix}title`;
  const descriptionId = `${idPrefix}desc`;
  const head = svg.indexOf(">");
  return `${svg.slice(0, head)} role="img" aria-labelledby="${titleId}${description ? ` ${descriptionId}` : ""}"><title id="${titleId}">${escapeText(title)}</title>${description ? `<desc id="${descriptionId}">${escapeText(description)}</desc>` : ""}${svg.slice(head + 1)}`;
}
