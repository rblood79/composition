/**
 * A one-line field input cuts text wider than its box with an ellipsis (S2 `Field.tsx` `Input` —
 * `truncate: true`) on the Canvas and in the Preview DOM; a TextArea keeps its lines, and the box Group
 * the Input rule's sheet also styles (`FieldBox`) takes none of it.
 *
 * **Why (2026-12-22)**: no rule stated it — in a 120px ComboBox the DOM cut the placeholder mid-letter and
 * the Canvas wrapped it onto a second line over the next node (beside a side label, ran it out of the box).
 */
import { beforeAll, describe, expect, it } from "vitest";
import { bindCatalogCanvas } from "@/builder/catalogRuntime/canvasBinding";
import { getCanvasKit } from "@/builder/workspace/canvas/skia/initCanvasKit";
import { textNeedsEllipsis } from "@/builder/workspace/canvas/skia/textParagraphKey";
import type { SkiaNodeData } from "@/builder/workspace/canvas/skia/nodeRendererTypes";
import { getSkiaNode } from "@/builder/workspace/canvas/skia/useSkiaNode";
import {
  compose,
  fieldDocument,
  installFieldScene,
  mountDom,
  textPixels,
} from "./fieldScene";

beforeAll(installFieldScene);

/** Every text a node paints, with its left edge in the node's box. */
function texts(
  data: SkiaNodeData | null | undefined,
  x = 0,
): { left: number; data: SkiaNodeData }[] {
  if (!data) return [];
  return [
    ...(data.text ? [{ left: x + (data.text.paddingLeft ?? 0), data }] : []),
    ...(data.children ?? []).flatMap((child) =>
      texts(child, x + (child.x ?? 0)),
    ),
  ];
}

/** The columns (px from the text node's left) `renderText` inks, first and retained draw. */
function inkColumns(data: SkiaNodeData): { first: number; last: number }[] {
  const ck = getCanvasKit();
  const [width, height] = [300, 60];
  const surface = ck.MakeSurface(width, height)!;
  try {
    return [0, 1].map(() => {
      const pixels = textPixels(surface, data);
      const columns = Array.from({ length: width }, (_, x) => x).filter((x) =>
        Array.from({ length: height }, (_, y) => y).some(
          (y) => pixels[(y * width + x) * 4 + 3]! > 40,
        ),
      );
      return { first: columns[0] ?? -1, last: columns.at(-1) ?? -1 };
    });
  } finally {
    surface.delete();
  }
}

/** The field's Input per consumer: the Canvas text it paints, the DOM element's style and content box. */
function measure(type: string, props: Record<string, unknown>, width: string) {
  const root = compose(fieldDocument(type, props, width, 800));
  const records = [...root.canvasInputs.values()];
  const input = records.find((record) => root.typeOf(record) === "Input")!;
  const top = records.find((record) => record.parentId === "catalog:root")!;
  const canvas = bindCatalogCanvas(root, [top.id]);
  const dom = mountDom(root, top.id);
  try {
    const element = dom.element(input.id);
    const style = getComputedStyle(element);
    const edge = (side: "Left" | "Right") =>
      parseFloat(style[`padding${side}`]) +
      parseFloat(style[`border${side}Width`]);
    const painted = texts(getSkiaNode(input.id));
    return {
      ink: painted.map(({ data }) => inkColumns(data)),
      canvas: painted.map(({ left, data }) => ({
        content: data.text!.content,
        ellipsis: textNeedsEllipsis(data),
        left,
        right: left + data.text!.maxWidth,
      })),
      dom: {
        tag: element.tagName,
        textOverflow: style.textOverflow,
        left: edge("Left"),
        right: element.getBoundingClientRect().width - edge("Right"),
        boxes: [...dom.host.querySelectorAll(".react-aria-FieldBox")].map(
          (box) => getComputedStyle(box).textOverflow,
        ),
      },
    };
  } finally {
    dom.unmount();
    canvas.dispose();
  }
}

const LONG = "a text much longer than the width of the field";
const ONE_LINE = [
  "TextField",
  "NumberField",
  "ComboBox",
  "SearchField",
  "ColorField",
] as const;

describe("a one-line field input ellipsizes text wider than its box", () => {
  for (const type of ONE_LINE)
    for (const props of [
      { size: "M", label: "Name", placeholder: LONG },
      { size: "M", label: "Name", placeholder: LONG, labelPosition: "side" },
      { size: "XL", placeholder: LONG },
    ])
      it(`${type} ${JSON.stringify(props)}`, () => {
        const { canvas, dom } = measure(type, props, "120px");
        const at = JSON.stringify({ canvas, dom });
        expect(dom.tag, at).toBe("INPUT");
        expect(dom.textOverflow, at).toBe("ellipsis");
        expect(canvas, at).toHaveLength(1);
        expect(canvas[0]!.ellipsis, at).toBe(true);
        // The same content box: the text starts and is cut at the DOM input's edges.
        expect(Math.abs(canvas[0]!.left - dom.left), at).toBeLessThan(0.6);
        expect(Math.abs(canvas[0]!.right - dom.right), at).toBeLessThan(0.6);
      });

  it("a value does too, and the box Group itself does not", () => {
    for (const [type, props] of [
      ["TextField", { size: "M", value: LONG }],
      ["ComboBox", { size: "M", placeholder: LONG }],
    ] as const) {
      const { canvas, dom } = measure(type, props, "120px");
      const at = JSON.stringify({ canvas, dom });
      expect(canvas[0]!.ellipsis, at).toBe(true);
      expect(dom.textOverflow, at).toBe("ellipsis");
      for (const box of dom.boxes) expect(box, at).toBe("clip");
    }
  });

  // SkParagraph keeps nothing when the first character does not fit beside "…"; CSS clips it.
  for (const [size, width] of [
    ["M", "80px"],
    ["XL", "120px"],
    ["XL", "130px"],
    ["XL", "140px"],
  ] as const)
    it(`NumberField ${size} ${width}: the first character stays, cut at the box`, () => {
      const { canvas, ink } = measure(
        "NumberField",
        { size, placeholder: "Enter the quantity" },
        width,
      );
      const at = JSON.stringify({ canvas, ink });
      const { right } = canvas[0]!;
      expect(ink[0], at).toHaveLength(2);
      for (const { first, last } of ink[0]!) {
        expect(first, at).toBeGreaterThanOrEqual(0);
        expect(first, at).toBeLessThan(6);
        expect(last, at).toBeGreaterThan(7);
        expect(last, at).toBeLessThanOrEqual(Math.ceil(right));
      }
    });

  it("a TextArea keeps wrapping", () => {
    const { canvas, dom } = measure(
      "TextArea",
      { size: "M", label: "Name", placeholder: LONG },
      "120px",
    );
    const at = JSON.stringify({ canvas, dom });
    expect(dom.tag, at).toBe("TEXTAREA");
    expect(dom.textOverflow, at).toBe("clip");
    expect(canvas[0]!.ellipsis, at).toBe(false);
  });
});
