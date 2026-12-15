export type FillStyle =
  | { type: "color"; rgba: readonly number[] }
  | {
      type: "linear-gradient";
      start: [number, number];
      end: [number, number];
      colors: Float32Array[];
      positions: number[];
    };

export interface SkiaNodeData {
  type: "box" | "container";
  x: number;
  y: number;
  width: number;
  height: number;
  visible: boolean;
  box?: {
    fillColor: Float32Array;
    fill?: FillStyle;
    fillUnderlays?: FillStyle[];
    borderRadius: number;
    strokeColor?: Float32Array;
    strokeWidth?: number;
  };
  children?: SkiaNodeData[];
}

export interface PaintLinearGradient {
  readonly to: "bottom right";
  readonly stops: readonly (readonly [color: string, percent: number])[];
}

export function cssCornerGradientLine(
  w: number,
  h: number,
): { start: [number, number]; end: [number, number] } {
  const n2 = w * w + h * h;
  if (n2 === 0) return { start: [0, 0], end: [0, 0] };
  const k = (w * h) / n2;
  return {
    start: [w / 2 - h * k, h / 2 - w * k],
    end: [w / 2 + h * k, h / 2 + w * k],
  };
}

export function parsePaintGradientCss(
  css: string,
): PaintLinearGradient | undefined {
  const body = /^linear-gradient\(to bottom right,\s*(.+)\)$/.exec(css.trim());
  if (!body) return undefined;
  const stops = body[1]!
    .split(/,(?![^(]*\))/)
    .map((stop) => /^(.+?)\s+(-?\d+(?:\.\d+)?)%$/.exec(stop.trim()));
  if (stops.length < 2 || stops.some((stop) => !stop)) return undefined;
  return {
    to: "bottom right",
    stops: stops.map((stop) => [stop![1]!, Number(stop![2])] as const),
  };
}

export function catalogCssColorRgba(value: string): Float32Array {
  const hex = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(value.trim());
  if (!hex) return Float32Array.of(0, 0, 0, 0);
  const channel = (at: number) => parseInt(hex[1]!.slice(at, at + 2), 16) / 255;
  return Float32Array.of(
    channel(0),
    channel(2),
    channel(4),
    hex[2] ? parseInt(hex[2], 16) / 255 : 1,
  );
}

export function applyCatalogAuthoredPaint(
  input: { id: string; visual: Record<string, unknown> },
  data: SkiaNodeData,
  rect: { x: number; y: number; width: number; height: number },
): SkiaNodeData {
  const image = input.visual.backgroundImage;
  const gradient =
    typeof image === "string" ? parsePaintGradientCss(image) : undefined;
  return gradient ? withGradientLayer(data, gradient, rect) : data;
}

function withGradientLayer(
  data: SkiaNodeData,
  gradient: PaintLinearGradient,
  rect: { width: number; height: number },
): SkiaNodeData {
  const line = cssCornerGradientLine(rect.width, rect.height);
  const box = data.box ?? {
    fillColor: Float32Array.of(0, 0, 0, 0),
    borderRadius: 0,
  };
  const [r, g, b, a] = box.fillColor;
  return {
    ...data,
    box: {
      ...box,
      fillUnderlays: [
        ...(box.fillUnderlays ?? []),
        box.fill ?? { type: "color", rgba: [r, g, b, a] },
      ],
      fill: {
        type: "linear-gradient",
        start: line.start,
        end: line.end,
        colors: gradient.stops.map(([color]) => catalogCssColorRgba(color)),
        positions: gradient.stops.map(([, percent]) => percent / 100),
      },
    },
  };
}

export type DrawStep =
  | {
      op: "fill";
      x: number;
      y: number;
      width: number;
      height: number;
      radius: number;
      fill: FillStyle;
    }
  | {
      op: "stroke";
      x: number;
      y: number;
      width: number;
      height: number;
      radius: number;
      strokeWidth: number;
      color: Float32Array;
    };

export function renderOrder(
  node: SkiaNodeData,
  originX = 0,
  originY = 0,
  steps: DrawStep[] = [],
): DrawStep[] {
  if (!node.visible) return steps;
  const x = originX + node.x;
  const y = originY + node.y;
  const box = node.type === "box" ? node.box : undefined;
  if (box) {
    const frame = {
      x,
      y,
      width: node.width,
      height: node.height,
      radius: box.borderRadius,
    };
    for (const layer of box.fillUnderlays ?? [])
      steps.push({ op: "fill", ...frame, fill: layer });
    steps.push({
      op: "fill",
      ...frame,
      fill: box.fill ?? { type: "color", rgba: Array.from(box.fillColor) },
    });
    if (box.strokeColor && box.strokeWidth)
      steps.push({
        op: "stroke",
        ...frame,
        strokeWidth: box.strokeWidth,
        color: box.strokeColor,
      });
  }
  for (const child of node.children ?? []) renderOrder(child, x, y, steps);
  return steps;
}
