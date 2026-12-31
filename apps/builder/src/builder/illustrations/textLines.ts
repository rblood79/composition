/**
 * ADR-311 — where a text node's lines are drawn: the Canvas text renderer itself lays them out
 * (wrap, alignment, ellipsis, runs, chips) and draws into a sink that keeps places, not pixels.
 */
import type { Canvas, CanvasKit, FontMgr, Paragraph } from "canvaskit-wasm";
import type {
  SceneGroup,
  SceneItem,
  SceneMatrix,
  SceneTextLine,
} from "@composition/rendering/illustrations/scene";
import { renderText } from "../workspace/canvas/skia/nodeRendererText";
import type { SkiaNodeData } from "../workspace/canvas/skia/nodeRendererTypes";
import { releaseParagraphsIn } from "../workspace/canvas/skia/retainedParagraph";
import { sceneColor, solid } from "./paints";

interface OpenGroup {
  readonly props: Pick<SceneGroup, "matrix" | "clip">;
  readonly children: SceneItem[];
}

/** The drawing calls `renderText` makes, kept as nested groups (each clip and move opens one). */
class TextSink {
  private readonly open: OpenGroup[] = [{ props: {}, children: [] }];
  private readonly saves: number[] = [];

  constructor(
    private readonly onParagraph: (
      paragraph: Paragraph,
      x: number,
      y: number,
    ) => SceneItem | undefined,
    private readonly onBox: (rrect: ArrayLike<number>) => SceneItem | undefined,
  ) {}

  private push(props: OpenGroup["props"]): void {
    this.open.push({ props, children: [] });
  }
  private pop(): void {
    const { props, children } = this.open.pop()!;
    if (children.length)
      this.open[this.open.length - 1]!.children.push({
        kind: "group",
        ...props,
        children,
      });
  }
  private add(item: SceneItem | undefined): void {
    if (item) this.open[this.open.length - 1]!.children.push(item);
  }

  save(): number {
    return this.saves.push(this.open.length);
  }
  saveLayer(): number {
    return this.save();
  }
  restore(): void {
    const depth = this.saves.pop();
    if (depth === undefined) throw new Error("ILLUSTRATION_TEXT_UNBALANCED");
    while (this.open.length > depth) this.pop();
  }
  translate(x: number, y: number): void {
    this.push({ matrix: [1, 0, 0, 1, x, y] });
  }
  rotate(degrees: number, x: number, y: number): void {
    const turn = (degrees * Math.PI) / 180;
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
    const matrix: SceneMatrix = [
      cos,
      sin,
      -sin,
      cos,
      x - cos * x + sin * y,
      y - sin * x - cos * y,
    ];
    this.push({ matrix });
  }
  clipRect(rect: ArrayLike<number>): void {
    const [left, top, right, bottom] = Array.from(rect) as [
      number,
      number,
      number,
      number,
    ];
    this.push({
      clip: {
        kind: "rect",
        x: left,
        y: top,
        width: right - left,
        height: bottom - top,
      },
    });
  }
  drawParagraph(paragraph: Paragraph, x: number, y: number): void {
    this.add(this.onParagraph(paragraph, x, y));
  }
  drawRRect(rrect: ArrayLike<number>): void {
    this.add(this.onBox(rrect));
  }
  // Decoration lines: the bar of the words stands for them.
  drawLine(): void {}
  drawRect(): void {}
  drawPath(): void {}

  end(): SceneItem[] {
    if (this.saves.length || this.open.length !== 1)
      throw new Error("ILLUSTRATION_TEXT_UNBALANCED");
    return this.open[0]!.children;
  }
}

export function textLinesOf(
  paragraph: Paragraph,
  x: number,
  y: number,
): SceneTextLine[] {
  return paragraph.getLineMetrics().map((line) => {
    // (A paragraph's baseline is drawn on a whole px of its own.)
    const baseline = y + Math.round(line.baseline);
    return {
      x: x + line.left,
      width: line.width,
      top: baseline - line.ascent,
      height: line.ascent + line.descent,
      baseline,
    };
  });
}

const rectOf = (rrect: ArrayLike<number>) => {
  const [left, top, right, bottom, rx] = Array.from(rrect) as number[];
  return {
    kind: "rect",
    x: left!,
    y: top!,
    width: right! - left!,
    height: bottom! - top!,
    radii: [rx!, rx!, rx!, rx!],
  } as const;
};

/** A text node's lines (and token boxes) in its own coordinates. */
export function textItems(
  ck: CanvasKit,
  fontMgr: FontMgr,
  node: SkiaNodeData,
): SceneItem[] {
  const text = node.text;
  if (!text || !text.content) return [];
  const color = sceneColor(text.presentationColor ?? text.color);
  const part = node.part ? { part: node.part } : {};
  // `drawRunChips` draws each token's fill, then its border.
  const chips = (text.runs ?? []).flatMap(({ chip, start, end }) =>
    !chip || end <= start
      ? []
      : [
          ...(chip.fill ? [{ fill: solid(chip.fill) }] : []),
          ...(chip.stroke && chip.borderWidth > 0
            ? [
                {
                  stroke: {
                    paint: solid(chip.stroke),
                    width: chip.borderWidth,
                  },
                },
              ]
            : []),
        ],
  );
  let chip = 0;
  const sink = new TextSink(
    (paragraph, x, y) => {
      const lines = textLinesOf(paragraph, x, y).filter(
        (line) => line.width > 0,
      );
      return lines.length
        ? { kind: "text", lines, fontSize: text.fontSize, color, ...part }
        : undefined;
    },
    (rrect) => {
      if (text.skeleton)
        return {
          kind: "shape",
          role: "content",
          geometry: rectOf(rrect),
          fill: solid(text.skeleton.color),
          ...part,
        };
      const paint = chips[chip++];
      if (!paint) throw new Error("ILLUSTRATION_TEXT_BOX_UNKNOWN");
      return {
        kind: "shape",
        role: "fill" in paint ? "surface" : "edge",
        geometry: rectOf(rrect),
        ...paint,
        ...part,
      };
    },
  );
  // A node of its own (its paragraph is let go below), without what is drawn twice over the words.
  const own: SkiaNodeData = {
    ...node,
    children: undefined,
    text: {
      ...text,
      presentationColor: undefined,
      textShadows: undefined,
      decoration: undefined,
    },
  };
  try {
    renderText(ck, sink as unknown as Canvas, own, fontMgr);
  } finally {
    releaseParagraphsIn(own);
  }
  return sink.end();
}
