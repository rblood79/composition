/**
 * ADR-311 — one node's final Canvas data (`SkiaNodeData`) as scene shapes, in the order and with the
 * geometry the Canvas renderers draw it (`nodeRendererBorders` · `nodeRendererShapes` ·
 * `nodeRendererImage`). A kind it does not know is an error, never left out.
 */
import type { CanvasKit } from "canvaskit-wasm";
import { snapBorderWidth } from "@composition/rendering";
import {
  roundedRectPath,
  svgNumber,
} from "@composition/rendering/illustrations/geometry";
import type {
  SceneBounds,
  SceneGeometry,
  SceneGroup,
  SceneItem,
  SceneRadii,
  SceneShape,
  SceneStroke,
} from "@composition/rendering/illustrations/scene";
import type { ClipPathShape } from "../workspace/canvas/styleConversion/styleConverter";
import {
  resolveCssCornerRadii,
  resolveInnerCornerRadii,
  type SideWidths,
} from "../workspace/canvas/styleConversion/borderGeometry";
import {
  bevelShades,
  isTransparentBoxPaint,
} from "../workspace/canvas/skia/nodeRendererBorders";
import {
  cssOpenSideMarks,
  cssRoundedDashPath,
} from "../workspace/canvas/skia/nodeRendererShapes";
import type { SkiaNodeData } from "../workspace/canvas/skia/nodeRendererTypes";
import { gridBox, paintGridReach } from "../workspace/canvas/skia/paintGrid";
import type {
  DropShadowEffect,
  FillStyle,
} from "../workspace/canvas/skia/types";
import { scenePaint, sceneStops, solid } from "./paints";

type Box = NonNullable<SkiaNodeData["box"]>;
type Size = { readonly width: number; readonly height: number };

const NO_RADII: SceneRadii = [0, 0, 0, 0];
const radiiOf = (
  radius: Box["borderRadius"] | undefined,
  { width, height }: Size,
): SceneRadii =>
  radius === undefined
    ? NO_RADII
    : resolveCssCornerRadii(
        typeof radius === "number" ? [radius, radius, radius, radius] : radius,
        width,
        height,
      );

const rounded = (
  x: number,
  y: number,
  width: number,
  height: number,
  radii: SceneRadii,
): SceneGeometry => ({
  kind: "rect",
  x,
  y,
  width,
  height,
  ...(radii.some((radius) => radius > 0) ? { radii } : {}),
});

/** An outline with a hole: the band between two rounded rects. */
const band = (
  outer: { x: number; y: number; width: number; height: number },
  outerRadii: SceneRadii,
  inner: { x: number; y: number; width: number; height: number },
  rx: SceneRadii,
  ry: SceneRadii = rx,
): SceneGeometry => ({
  kind: "path",
  evenOdd: true,
  d:
    roundedRectPath(outer.x, outer.y, outer.width, outer.height, outerRadii) +
    (inner.width > 0 && inner.height > 0
      ? roundedRectPath(inner.x, inner.y, inner.width, inner.height, rx, ry)
      : ""),
  bounds: [outer.x, outer.y, outer.x + outer.width, outer.y + outer.height],
});

const polygon = (points: readonly (readonly [number, number])[]) => {
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  return {
    kind: "path",
    d: `M${points.map(([x, y]) => `${x} ${y}`).join("L")}Z`,
    bounds: [
      Math.min(...xs),
      Math.min(...ys),
      Math.max(...xs),
      Math.max(...ys),
    ],
  } satisfies SceneGeometry;
};

const group = (
  props: Partial<SceneGroup>,
  children: readonly SceneItem[],
): SceneItem => ({ kind: "group", ...props, children });

/** The line round dashes run along, as a path of its own: its start is where the first dash is. */
function dashLine(
  dashes: ReturnType<typeof cssRoundedDashPath>,
): SceneGeometry {
  dashes.path.delete();
  const { x, y, width, height } = dashes.rect;
  return {
    kind: "path",
    d: roundedRectPath(x, y, width, height, dashes.radii),
    bounds: [x, y, x + width, y + height],
  };
}

function pathGeometry(
  ck: CanvasKit,
  d: string,
  evenOdd: boolean,
): SceneGeometry {
  const path = ck.Path.MakeFromSVGString(d);
  if (!path) throw new Error("ILLUSTRATION_PATH_DATA_INVALID");
  const [left, top, right, bottom] = path.computeTightBounds();
  path.delete();
  return {
    kind: "path",
    d,
    ...(evenOdd ? { evenOdd } : {}),
    bounds: [left!, top!, right!, bottom!],
  };
}

export function clipGeometry(
  shape: ClipPathShape,
  { width, height }: Size,
): SceneGeometry | undefined {
  switch (shape.type) {
    case "inset": {
      const w = width - shape.left - shape.right;
      const h = height - shape.top - shape.bottom;
      if (w <= 0 || h <= 0) return undefined;
      return rounded(
        shape.left,
        shape.top,
        w,
        h,
        radiiOf(shape.borderRadius, { width: w, height: h }),
      );
    }
    case "circle":
      return { kind: "circle", cx: shape.cx, cy: shape.cy, r: shape.radius };
    case "ellipse":
      return ovalGeometry(shape.cx, shape.cy, shape.rx, shape.ry);
    case "ring": {
      const { cx, cy, outer, inner } = shape;
      const hole = inner > 0 ? ovalPath(cx, cy, inner, inner) : "";
      return {
        kind: "path",
        d: ovalPath(cx, cy, outer, outer) + hole,
        evenOdd: true,
        bounds: [cx - outer, cy - outer, cx + outer, cy + outer],
      };
    }
    case "polygon":
      return shape.points.length < 3
        ? undefined
        : polygon(shape.points.map(({ x, y }) => [x, y] as const));
    default:
      throw new Error(
        `ILLUSTRATION_CLIP_UNSUPPORTED:${(shape as { type: string }).type}`,
      );
  }
}

/** In quarters from the right, as Skia adds an oval (`arcShape` — a wider arc is another line). */
const ovalPath = (cx: number, cy: number, rx: number, ry: number) => {
  const arc = (x: number, y: number) =>
    `A${svgNumber(rx)} ${svgNumber(ry)} 0 0 1 ${svgNumber(x)} ${svgNumber(y)}`;
  return `M${svgNumber(cx + rx)} ${svgNumber(cy)}${arc(cx, cy + ry)}${arc(cx - rx, cy)}${arc(cx, cy - ry)}${arc(cx + rx, cy)}Z`;
};
const ovalGeometry = (
  cx: number,
  cy: number,
  rx: number,
  ry: number,
): SceneGeometry => ({
  kind: "path",
  d: ovalPath(cx, cy, rx, ry),
  bounds: [cx - rx, cy - ry, cx + rx, cy + ry],
});

/** `overflow`'s cut of a box's children, as `renderCommands` hands it over (edges on the grid). */
export function childrenClipGeometry(
  edges: SceneBounds,
  rrect: Float32Array | undefined,
): SceneGeometry {
  const [left, top, right, bottom] = edges;
  const width = Math.max(0, right - left);
  const height = Math.max(0, bottom - top);
  if (!rrect) return rounded(left, top, width, height, NO_RADII);
  const corner = (axis: 0 | 1): SceneRadii => [
    rrect[4 + axis]!,
    rrect[6 + axis]!,
    rrect[8 + axis]!,
    rrect[10 + axis]!,
  ];
  const [rx, ry] = [corner(0), corner(1)];
  return rx.every((radius, index) => radius === ry[index])
    ? rounded(left, top, width, height, rx)
    : {
        kind: "path",
        d: roundedRectPath(left, top, width, height, rx, ry),
        bounds: edges,
      };
}

function outerShadows(node: SkiaNodeData & { box: Box }): SceneItem[] {
  const given = (node.effects ?? []).filter(
    (effect): effect is DropShadowEffect =>
      effect.type === "drop-shadow" &&
      effect.source === "box-shadow" &&
      !effect.inner,
  );
  const shadows = [...(node.box.shadows ?? []), ...given].filter(
    (shadow) => !shadow.inner && shadow.color[3]! > 0,
  );
  if (!shadows.length) return [];
  const { width, height } = node;
  const radii = radiiOf(node.box.borderRadius, node);
  let reach = 0;
  // The first declared is on top. None of it shows through the box itself.
  const shapes = shadows.reverse().map((shadow): SceneShape => {
    const spread = shadow.spread ?? 0;
    reach = Math.max(
      reach,
      Math.abs(shadow.dx) + Math.max(0, spread) + shadow.sigmaX * 3 + 2,
      Math.abs(shadow.dy) + Math.max(0, spread) + shadow.sigmaY * 3 + 2,
    );
    return {
      kind: "shape",
      role: "shadow",
      geometry: rounded(
        shadow.dx - spread,
        shadow.dy - spread,
        width + spread * 2,
        height + spread * 2,
        radii.map((radius) =>
          radius > 0 ? Math.max(0, radius + spread) : 0,
        ) as unknown as SceneRadii,
      ),
      fill: solid(shadow.color),
      ...(shadow.sigmaX > 0 || shadow.sigmaY > 0
        ? { blur: [shadow.sigmaX, shadow.sigmaY] as const }
        : {}),
    };
  });
  return [
    group(
      {
        clip: band(
          {
            x: -reach,
            y: -reach,
            width: width + reach * 2,
            height: height + reach * 2,
          },
          NO_RADII,
          { x: 0, y: 0, width, height },
          radii,
        ),
      },
      shapes,
    ),
  ];
}

function innerShadows(node: SkiaNodeData): SceneItem[] {
  const { width, height } = node;
  const radii = radiiOf(node.box?.borderRadius, node);
  return (node.effects ?? [])
    .filter(
      (effect): effect is DropShadowEffect =>
        effect.type === "drop-shadow" && effect.inner && effect.color[3]! > 0,
    )
    .map((shadow) => {
      const spread = shadow.spread ?? 0;
      const pad =
        Math.max(Math.abs(shadow.dx), Math.abs(shadow.dy)) +
        Math.max(shadow.sigmaX, shadow.sigmaY) * 3 +
        2;
      return group({ clip: rounded(0, 0, width, height, radii) }, [
        {
          kind: "shape",
          role: "shadow",
          geometry: band(
            {
              x: -pad,
              y: -pad,
              width: width + pad * 2,
              height: height + pad * 2,
            },
            NO_RADII,
            {
              x: spread + shadow.dx,
              y: spread + shadow.dy,
              width: width - spread * 2,
              height: height - spread * 2,
            },
            radii.map((radius) =>
              Math.max(0, radius - spread),
            ) as unknown as SceneRadii,
          ),
          fill: solid(shadow.color),
          ...(shadow.sigmaX > 0 || shadow.sigmaY > 0
            ? { blur: [shadow.sigmaX, shadow.sigmaY] as const }
            : {}),
        },
      ]);
    });
}

const edge = (
  geometry: SceneGeometry,
  color: Float32Array,
  width: number,
  rest: Partial<SceneStroke> = {},
): SceneShape => ({
  kind: "shape",
  role: "edge",
  geometry,
  stroke: { paint: solid(color), width, ...rest },
});

/** A stroke of `width` whose outer edge is `out` inside the box. */
function insetStroke(
  node: SkiaNodeData & { box: Box },
  color: Float32Array,
  width: number,
  out = 0,
): SceneShape {
  const inset = out + width / 2;
  const w = node.width - inset * 2;
  const h = node.height - inset * 2;
  const given = node.box.borderRadius;
  // (As `drawStrokeShape`: the given radii less the inset, then fitted to the inset box.)
  const radii = (
    typeof given === "number" ? [given, given, given, given] : given
  ).map((radius) => Math.max(0, radius - inset)) as [
    number,
    number,
    number,
    number,
  ];
  return edge(
    rounded(inset, inset, w, h, radiiOf(radii, { width: w, height: h })),
    color,
    width,
  );
}

/** Dashes along straight sides, each side by itself. */
function openSide(
  color: Float32Array,
  style: "dashed" | "dotted",
  width: number,
  side: { x: number; y: number; length: number; vertical: boolean },
): SceneShape[] {
  const marks = cssOpenSideMarks(style, width, side);
  if ("dots" in marks)
    return marks.dots.map((dot) => ({
      kind: "shape",
      role: "edge",
      geometry: rounded(dot.x, dot.y, width, width, NO_RADII),
      fill: solid(color),
    }));
  return [
    edge({ kind: "line", from: marks.from, to: marks.to }, color, width, {
      dash: marks.pattern,
      ...(marks.round ? { cap: "round" } : {}),
    }),
  ];
}

const sidesOf = (w: number, h: number, [, right, bottom]: SideWidths) => [
  { x: 0, y: 0, length: w, vertical: false },
  { x: w - right, y: 0, length: h, vertical: true },
  { x: 0, y: h - bottom, length: w, vertical: false },
  { x: 0, y: 0, length: h, vertical: true },
];

function dashedBorder(
  ck: CanvasKit,
  node: SkiaNodeData & { box: Box },
  color: Float32Array,
  style: "dashed" | "dotted",
  width: number,
): SceneItem[] {
  const { width: w, height: h } = node;
  const outer = radiiOf(node.box.borderRadius, node);
  const all: SideWidths = [width, width, width, width];
  const round = outer.some((radius) => radius > 0);
  const cut = (items: SceneItem[]) =>
    round ? [group({ clip: rounded(0, 0, w, h, outer) }, items)] : items;
  if (outer.every((radius) => radius <= width))
    return cut(
      sidesOf(w, h, all).flatMap((side) => openSide(color, style, width, side)),
    );
  const inner = resolveInnerCornerRadii(
    [...outer] as [number, number, number, number],
    all,
  );
  const dashes = cssRoundedDashPath(
    ck,
    style,
    width,
    { x: 0, y: 0, width: w, height: h },
    outer,
  );
  return [
    group(
      {
        clip: band(
          { x: 0, y: 0, width: w, height: h },
          outer,
          {
            x: width,
            y: width,
            width: w - 2 * width,
            height: h - 2 * width,
          },
          inner.rx,
          inner.ry,
        ),
      },
      [
        edge(dashLine(dashes), color, dashes.strokeWidth, {
          dash: dashes.pattern,
          ...(dashes.round ? { cap: "round" } : {}),
        }),
      ],
    ),
  ];
}

/** Sides of their own widths, dashed or on some sides only: each cut to its own wedge. */
function sidedStroke(
  ck: CanvasKit,
  { width: w, height: h }: Size,
  radii: SceneRadii,
  widths: SideWidths,
  color: Float32Array,
  style: "dashed" | "dotted" | undefined,
  dash: readonly number[] | undefined,
): SceneItem[] {
  const [top, right, bottom, left] = widths;
  const outer = [
    [0, 0],
    [w, 0],
    [w, h],
    [0, h],
  ] as const;
  const inner = [
    [left, top],
    [w - right, top],
    [w - right, h - bottom],
    [left, h - bottom],
  ] as const;
  const straight = Math.max(...radii) <= 0;
  const sides = sidesOf(w, h, widths);
  return widths.flatMap((width, index) => {
    if (width <= 0) return [];
    const next = (index + 1) % 4;
    let shapes: SceneShape[];
    if (style && straight)
      shapes = openSide(color, style, width, sides[index]!);
    else if (style) {
      const dashes = cssRoundedDashPath(
        ck,
        style,
        width,
        { x: 0, y: 0, width: w, height: h },
        radii,
      );
      shapes = [
        edge(dashLine(dashes), color, dashes.strokeWidth, {
          dash: dashes.pattern,
          ...(dashes.round ? { cap: "round" } : {}),
        }),
      ];
    } else {
      const inset = width / 2;
      const [iw, ih] = [w - width, h - width];
      const centre = radii.map((radius) => Math.max(0, radius - inset)) as [
        number,
        number,
        number,
        number,
      ];
      shapes = [
        edge(
          rounded(
            inset,
            inset,
            iw,
            ih,
            radiiOf(centre, { width: iw, height: ih }),
          ),
          color,
          width,
          dash?.length
            ? { dash, ...(dash[0] === 0 ? { cap: "round" } : {}) }
            : {},
        ),
      ];
    }
    return [
      group(
        {
          clip: polygon([
            outer[index]!,
            outer[next]!,
            inner[next]!,
            inner[index]!,
          ]),
        },
        shapes,
      ),
    ];
  });
}

function borderItems(
  ck: CanvasKit,
  node: SkiaNodeData & { box: Box },
): SceneItem[] {
  const {
    strokeColor: color,
    strokeWidth,
    strokeWidths,
    strokeStyle,
  } = node.box;
  if (!color || !strokeWidth || color[3]! <= 0) return [];
  const { width: w, height: h } = node;
  const width = snapBorderWidth(strokeWidth);
  const radii = radiiOf(node.box.borderRadius, node);
  if (strokeWidths) {
    const sides = strokeWidths.map(snapBorderWidth) as SideWidths;
    if (strokeStyle === "dashed" || strokeStyle === "dotted")
      return sidedStroke(ck, node, radii, sides, color, strokeStyle, undefined);
    const inner = resolveInnerCornerRadii(
      [...radii] as [number, number, number, number],
      sides,
    );
    return [
      {
        kind: "shape",
        role: "edge",
        geometry: band(
          { x: 0, y: 0, width: w, height: h },
          radii,
          {
            x: sides[3],
            y: sides[0],
            width: w - sides[3] - sides[1],
            height: h - sides[0] - sides[2],
          },
          inner.rx,
          inner.ry,
        ),
        fill: solid(color),
      },
    ];
  }
  switch (strokeStyle) {
    case "dashed":
    case "dotted":
      return dashedBorder(ck, node, color, strokeStyle, width);
    case "double": {
      if (width < 3) break;
      const line = width / 3;
      return [
        insetStroke(node, color, line),
        insetStroke(node, color, line, width - line),
      ];
    }
    case "groove":
    case "ridge": {
      const { dark, light } = bevelShades(color);
      const [out, inside] =
        strokeStyle === "groove" ? [dark, light] : [light, dark];
      return [
        insetStroke(node, out, width / 2),
        insetStroke(node, inside, width / 2, width / 2),
      ];
    }
    case "inset":
    case "outset": {
      const { dark, light } = bevelShades(color);
      const [topLeft, bottomRight] =
        strokeStyle === "inset" ? [dark, light] : [light, dark];
      return [
        group(
          {
            clip: polygon([
              [0, 0],
              [w, 0],
              [w - width, width],
              [width, width],
              [width, h - width],
              [0, h],
            ]),
          },
          [insetStroke(node, topLeft, width)],
        ),
        group(
          {
            clip: polygon([
              [w, h],
              [0, h],
              [width, h - width],
              [w - width, h - width],
              [w - width, width],
              [w, 0],
            ]),
          },
          [insetStroke(node, bottomRight, width)],
        ),
      ];
    }
    case undefined:
    case "solid":
      break;
    default:
      throw new Error(`ILLUSTRATION_BORDER_STYLE_UNKNOWN:${strokeStyle}`);
  }
  return [insetStroke(node, color, width)];
}

/** A picture's place: a frame's worth of ground and the hills of the Canvas' own placeholder. */
function mediaItems(
  geometry: SceneGeometry,
  { width, height }: Size,
): SceneItem[] {
  const size = Math.min(width, height) * 0.3;
  const [x, y] = [(width - size) / 2, (height - size) / 2];
  return [
    {
      kind: "shape",
      role: "media",
      geometry,
      fill: { kind: "solid", color: [0.9, 0.9, 0.9, 1] },
    },
    {
      kind: "shape",
      role: "content",
      geometry: polygon([
        [x, y + size],
        [x + size * 0.3, y + size * 0.5],
        [x + size * 0.5, y + size * 0.7],
        [x + size * 0.7, y + size * 0.3],
        [x + size, y + size],
      ]),
      fill: { kind: "solid", color: [156 / 255, 163 / 255, 175 / 255, 1] },
    },
  ];
}

function fillItems(
  node: SkiaNodeData & { box: Box },
  layer: FillStyle | undefined,
  past: number,
): SceneItem[] {
  const geometry = rounded(
    -past,
    -past,
    node.width + past * 2,
    node.height + past * 2,
    radiiOf(node.box.borderRadius, node),
  );
  if (layer?.type === "image") return mediaItems(geometry, node);
  const paint = layer ? scenePaint(layer)! : solid(node.box.fillColor);
  return paint.kind === "solid" && paint.color[3] <= 0
    ? []
    : [{ kind: "shape", role: "surface", geometry, fill: paint }];
}

function boxItems(ck: CanvasKit, source: SkiaNodeData): SceneItem[] {
  if (!source.box || isTransparentBoxPaint(source)) return [];
  const { x, y, width, height } = source.box.offGrid
    ? { x: 0, y: 0, width: source.width, height: source.height }
    : gridBox(source.width, source.height);
  const node = { ...source, box: source.box, width, height };
  const past = node.box.offGrid ? paintGridReach() : 0;
  const items: SceneItem[] = [
    ...outerShadows(node),
    ...(node.box.fillUnderlays ?? []).flatMap((layer) =>
      fillItems(node, layer, past),
    ),
    ...fillItems(node, node.box.fill, past),
    ...innerShadows(node),
    ...borderItems(ck, node),
  ];
  const { outlineColor, outlineWidth, outlineOffset = 0 } = node.box;
  if (outlineColor && outlineWidth && outlineColor[3]! > 0) {
    const out = outlineOffset + outlineWidth / 2;
    const w = width + out * 2;
    const h = height + out * 2;
    const given = node.box.borderRadius;
    const radii = (
      typeof given === "number" ? [given, given, given, given] : given
    ).map((radius) => Math.max(0, radius + outlineOffset)) as [
      number,
      number,
      number,
      number,
    ];
    items.push(
      edge(
        rounded(
          -out,
          -out,
          w,
          h,
          (typeof given === "number" ? given : Math.max(...given)) > 0
            ? radiiOf(radii, { width: w, height: h })
            : NO_RADII,
        ),
        outlineColor,
        outlineWidth,
      ),
    );
  }
  if (node.arc && node.arc.strokeColor[3]! > 0) items.push(arcShape(node.arc));
  return x || y ? [group({ matrix: [1, 0, 0, 1, x, y] }, items)] : items;
}

function arcShape(arc: NonNullable<SkiaNodeData["arc"]>): SceneShape {
  const { cx, cy, radius, startAngle, sweepAngle } = arc;
  const at = (degrees: number) => {
    const angle = (degrees * Math.PI) / 180;
    return `${svgNumber(cx + Math.cos(angle) * radius)} ${svgNumber(cy + Math.sin(angle) * radius)}`;
  };
  // (In quarters, as Skia builds an arc: one wide arc is flattened along a line of its own, up to a
  //  quarter px off.)
  const quarters = Math.ceil(Math.abs(sweepAngle) / 90);
  const turns = Array.from({ length: quarters }, (_, index) => {
    const end =
      index + 1 === quarters
        ? sweepAngle
        : Math.sign(sweepAngle) * 90 * (index + 1);
    return `A${svgNumber(radius)} ${svgNumber(radius)} 0 0 ${sweepAngle > 0 ? 1 : 0} ${at(startAngle + end)}`;
  });
  const whole = Math.abs(sweepAngle) >= 360;
  return {
    kind: "shape",
    role: "mark",
    geometry: whole
      ? { kind: "circle", cx, cy, r: radius }
      : {
          kind: "path",
          d: `M${at(startAngle)}${turns.join("")}`,
          bounds: [cx - radius, cy - radius, cx + radius, cy + radius],
        },
    stroke: {
      paint: solid(arc.strokeColor),
      width: arc.strokeWidth,
      cap: arc.strokeCap ?? "butt",
    },
  };
}

const fadeOf = (
  fade: NonNullable<NonNullable<SkiaNodeData["path"]>["fade"]>,
): NonNullable<SceneShape["fade"]> => ({
  from: fade.start,
  to: fade.end,
  stops: fade.positions.map((at, index) => ({
    at,
    alpha: fade.alphas[index]!,
  })),
});

function pathItems(
  ck: CanvasKit,
  path: NonNullable<SkiaNodeData["path"]>,
): SceneItem[] {
  const { fillColor, fillGradient, strokeColor, strokeGradient, strokeWidth } =
    path;
  const fill = fillGradient
    ? fillGradient.radial
      ? {
          kind: "radial" as const,
          center: fillGradient.start,
          radius: Math.hypot(
            fillGradient.end[0] - fillGradient.start[0],
            fillGradient.end[1] - fillGradient.start[1],
          ),
          stops: sceneStops(fillGradient.colors, fillGradient.positions),
        }
      : {
          kind: "linear" as const,
          from: fillGradient.start,
          to: fillGradient.end,
          stops: sceneStops(fillGradient.colors, fillGradient.positions),
        }
    : fillColor && fillColor[3]! > 0
      ? solid(fillColor)
      : undefined;
  const stroke: SceneStroke | undefined =
    strokeColor && (strokeColor[3]! > 0 || strokeGradient) && strokeWidth > 0
      ? {
          paint: strokeGradient
            ? {
                kind: "linear",
                from: strokeGradient.start,
                to: strokeGradient.end,
                stops: sceneStops(
                  strokeGradient.colors,
                  strokeGradient.positions,
                ),
              }
            : solid(strokeColor),
          width: strokeWidth,
          cap: path.strokeCap ?? "butt",
          join: path.strokeJoin ?? "miter",
          ...(path.strokeDasharray && path.strokeDasharray.length >= 2
            ? { dash: path.strokeDasharray }
            : {}),
        }
      : undefined;
  if (!fill && !stroke) return [];
  const geometry = pathGeometry(ck, path.d, path.fillRule === "evenodd");
  const shared = {
    kind: "shape",
    role: "mark",
    geometry,
    ...(path.fade ? { fade: fadeOf(path.fade) } : {}),
    ...(path.glow && path.glow.sigma > 0 ? { glow: path.glow } : {}),
  } as const;
  // (A glow is each paint's own: the stroke's is drawn over the fill.)
  const apart = fill && stroke && (shared.glow || path.fillPattern);
  const pattern = path.fillPattern ? { pattern: path.fillPattern } : {};
  const shapes: SceneShape[] = apart
    ? [
        { ...shared, fill, ...pattern },
        { ...shared, stroke },
      ]
    : [
        {
          ...shared,
          ...(fill ? { fill, ...pattern } : {}),
          ...(stroke ? { stroke } : {}),
        },
      ];
  const { clip, offsetX, offsetY } = path;
  if (!clip && !offsetX && !offsetY) return shapes;
  return [
    group(
      {
        ...(offsetX || offsetY
          ? { matrix: [1, 0, 0, 1, offsetX, offsetY] as const }
          : {}),
        ...(clip
          ? {
              clip: rounded(
                clip.x,
                clip.y,
                clip.width,
                clip.height,
                radiiOf(clip.radius, clip),
              ),
            }
          : {}),
      },
      shapes,
    ),
  ];
}

function iconItems(
  ck: CanvasKit,
  icon: NonNullable<SkiaNodeData["iconPath"]>,
): SceneItem[] {
  if (icon.strokeColor[3]! <= 0) return [];
  const scale = icon.size / (icon.viewBoxSize ?? 24);
  const paint = icon.filled
    ? { fill: solid(icon.strokeColor) }
    : {
        stroke: {
          paint: solid(icon.strokeColor),
          width: icon.strokeWidth,
          cap: "round",
          join: "round",
        } as const,
      };
  const shape = (geometry: SceneGeometry): SceneShape => ({
    kind: "shape",
    role: "content",
    geometry,
    ...paint,
  });
  return [
    group(
      {
        matrix: [
          scale,
          0,
          0,
          scale,
          icon.cx - icon.size / 2,
          icon.cy - icon.size / 2,
        ],
      },
      [
        ...icon.paths.map((d) => shape(pathGeometry(ck, d, false))),
        ...(icon.circles ?? []).map(({ cx, cy, r }) =>
          shape({ kind: "circle", cx, cy, r }),
        ),
      ],
    ),
  ];
}

function imageItems(node: SkiaNodeData): SceneItem[] {
  const radii = radiiOf(node.box?.borderRadius, node);
  const frame = rounded(0, 0, node.width, node.height, radii);
  // (The picture is never read: its place only, cut to the frame.)
  return [
    group({ clip: frame }, [
      ...(node.box && node.box.fillColor[3]! > 0
        ? [
            {
              kind: "shape",
              role: "surface",
              geometry: frame,
              fill: solid(node.box.fillColor),
            } as const,
          ]
        : []),
      ...mediaItems(frame, node),
    ]),
  ];
}

/** What a node draws itself, in its own coordinates, words aside (`textItems`). */
export function nodeItems(ck: CanvasKit, node: SkiaNodeData): SceneItem[] {
  switch (node.type) {
    case "container":
      return [];
    case "box":
    case "text":
      return boxItems(ck, node);
    case "image":
      return imageItems(node);
    case "line": {
      const { line } = node;
      if (!line || line.strokeColor[3]! <= 0) return [];
      return [
        {
          kind: "shape",
          role: "mark",
          geometry: {
            kind: "line",
            from: [line.x1, line.y1],
            to: [line.x2, line.y2],
          },
          stroke: {
            paint: solid(line.strokeColor),
            width: line.strokeWidth,
            // (The Canvas' line is round unless told otherwise.)
            cap: line.strokeCap ?? "round",
            ...(line.strokeDasharray && line.strokeDasharray.length >= 2
              ? { dash: line.strokeDasharray }
              : {}),
          },
          ...(line.fade ? { fade: fadeOf(line.fade) } : {}),
        },
      ];
    }
    case "icon_path":
      return node.iconPath ? iconItems(ck, node.iconPath) : [];
    case "path":
      return node.path ? pathItems(ck, node.path) : [];
    case "partial_border": {
      const border = node.partialBorder;
      if (!border || border.strokeColor[3]! <= 0) return [];
      const on = (side: boolean | undefined) => (side ? border.strokeWidth : 0);
      const { top, right, bottom, left } = border.sides;
      return sidedStroke(
        ck,
        node,
        radiiOf(border.borderRadius, node),
        [on(top), on(right), on(bottom), on(left)],
        border.strokeColor,
        undefined,
        border.strokeDasharray,
      );
    }
    default:
      throw new Error(
        `ILLUSTRATION_NODE_UNSUPPORTED:${String((node as { type: unknown }).type)}`,
      );
  }
}
