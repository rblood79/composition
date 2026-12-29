/**
 * The words of a leaf that is a flex row (Link · StatusLight · Badge · Keyboard · FieldError), on the Canvas
 * and in the Preview DOM: how many lines they take and where they stand in their box.
 *
 * **Why (2026-12-29)**: in the DOM such words are a flex item — `justify-content` · `align-items` place them, and
 * the item is never narrower than its longest word, so its lines are that wide. The Canvas laid them as a
 * block from the box's corner: a wide Link's words stood at the left, a narrow one took more lines.
 */
import type { Surface } from "canvaskit-wasm";
import { afterAll, beforeAll, expect, it } from "vitest";
import { getCanvasKit } from "@/builder/workspace/canvas/skia/initCanvasKit";
import type { SkiaNodeData } from "@/builder/workspace/canvas/skia/nodeRendererTypes";
import { catalogCanvasNodeData } from "@/builder/catalogRuntime/canvasBinding";
import {
  compose,
  fieldDocument,
  installFieldScene,
  mountDom,
  set,
  textPixels,
} from "./fieldScene";

/** Room around the box: words may stick out of it. */
const ROOM = { x: 150, y: 40 };
let surface: Surface;
beforeAll(async () => {
  await installFieldScene();
  surface = getCanvasKit().MakeSurface(620, 260)!;
});
afterAll(() => surface.delete());

interface Words {
  lines: number;
  left: number;
  right: number;
  middle: number;
}

/** The ink of the words the Canvas draws, from the box's corner. */
function canvasWords(data: SkiaNodeData): Words {
  const width = surface.width();
  const rows = new Set<number>();
  let left = Infinity;
  let right = -Infinity;
  const walk = (item: SkiaNodeData, x: number, y: number) => {
    if (item.text?.content) {
      const pixels = textPixels(surface, {
        ...item,
        width: item.width + ROOM.x,
        height: item.height + ROOM.y,
        text: {
          ...item.text,
          clipText: false,
          // (Not the underline: it is no line of words.)
          decoration: 0,
          paddingLeft: item.text.paddingLeft + ROOM.x,
          paddingTop: item.text.paddingTop + ROOM.y,
        },
      });
      for (let at = 3; at < pixels.length; at += 4) {
        if (pixels[at]! < 60) continue;
        const column = ((at - 3) / 4) % width;
        rows.add(Math.floor((at - 3) / 4 / width) - ROOM.y + y);
        left = Math.min(left, column - ROOM.x + x);
        right = Math.max(right, column + 1 - ROOM.x + x);
      }
    }
    for (const child of item.children ?? [])
      walk(child, x + (child.x ?? 0), y + (child.y ?? 0));
  };
  walk(data, 0, 0);
  const inked = [...rows].sort((a, b) => a - b);
  return {
    lines: inked.filter((row) => !rows.has(row - 1)).length,
    left,
    right,
    middle: (inked[0]! + inked.at(-1)! + 1) / 2,
  };
}

/** Whether the Canvas ends a line of the words in an ellipsis: it draws less than the words uncut. */
function canvasCuts(data: SkiaNodeData): boolean {
  const uncut = (item: SkiaNodeData): SkiaNodeData => ({
    ...item,
    text: item.text && { ...item.text, ellipsisLines: false },
    children: item.children?.map(uncut),
  });
  const cut = canvasWords(data);
  const whole = canvasWords(uncut(data));
  return cut.right !== whole.right;
}

/** The words of the DOM element, from its corner. */
function domWords(element: HTMLElement): Words {
  const origin = element.getBoundingClientRect();
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const rects: DOMRect[] = [];
  while (walker.nextNode()) {
    const range = document.createRange();
    range.selectNodeContents(walker.currentNode);
    rects.push(...range.getClientRects());
  }
  const top = Math.min(...rects.map((rect) => rect.top));
  const bottom = Math.max(...rects.map((rect) => rect.bottom));
  return {
    lines: new Set(rects.map((rect) => Math.round(rect.top))).size,
    left: Math.min(...rects.map((rect) => rect.left)) - origin.left,
    right: Math.max(...rects.map((rect) => rect.right)) - origin.left,
    middle: (top + bottom) / 2 - origin.top,
  };
}

const cases = [
  { width: 300 },
  { width: 300, height: 100 },
  { width: 300, justifyContent: "flex-start" },
  { width: 300, justifyContent: "flex-end" },
  { width: 300, height: 100, alignItems: "flex-end" },
  // (90: wraps between words · 60 · 20: narrower than the longest word.)
  { width: 90 },
  { width: 60 },
  { width: 60, height: 150 },
  { width: 20 },
];

it.each(
  ["Link", "StatusLight", "Badge", "Keyboard", "FieldError"].flatMap((type) =>
    cases.map((box) => [type, JSON.stringify(box), box] as const),
  ),
)("%s %s: the words stand where the DOM puts them", (type, _name, box) => {
  // (No descenders or gaps between lines: a row of ink is a line.)
  const document = fieldDocument(
    type,
    { children: "Go to international docs now" },
    `${box.width}px`,
    600,
  );
  const subject = document.entries["project:node:subject"] as unknown as {
    sizing: Record<string, unknown>;
    layout: Record<string, unknown>;
  };
  const { height, justifyContent, alignItems } = box as {
    height?: number;
    justifyContent?: string;
    alignItems?: string;
  };
  if (height) subject.sizing = { height: set(height) };
  if (justifyContent) subject.layout.justifyContent = set(justifyContent);
  if (alignItems) subject.layout.alignItems = set(alignItems);
  const root = compose(document);
  const row = root.recordsOfSource("project:node:row" as never)[0]!;
  const id = root.recordsOfSource("project:node:subject" as never)[0]!;
  const dom = mountDom(root, row);
  try {
    const element = dom.element(id);
    const canvas = canvasWords(catalogCanvasNodeData(root, id));
    const preview = domWords(element);
    const rect = root.getGeometry([id]).get(id)!;
    expect(rect.height).toBeCloseTo(element.getBoundingClientRect().height, 0);
    if (type === "Badge" && box.width < 300) {
      // (Its long word is cut with an ellipsis: a DOM range still measures all of it.)
      expect(Math.abs(canvas.middle - preview.middle)).toBeLessThan(3);
      return;
    }
    expect(canvas.lines).toBe(preview.lines);
    for (const side of ["left", "right", "middle"] as const)
      expect(Math.abs(canvas[side] - preview[side]), side).toBeLessThan(3);
  } finally {
    dom.unmount();
  }
});

it("a Badge cuts its words at its padding", () => {
  const document = fieldDocument(
    "Badge",
    { children: "international" },
    "60px",
    600,
  );
  const root = compose(document);
  const id = root.recordsOfSource("project:node:subject" as never)[0]!;
  const words = catalogCanvasNodeData(root, id).children!.find(
    (child) => child.text,
  )!;
  const dom = mountDom(
    root,
    root.recordsOfSource("project:node:row" as never)[0]!,
  );
  try {
    const box = dom.element(id).getBoundingClientRect();
    const text = dom
      .element(id)
      .querySelector(".badge-text")!
      .getBoundingClientRect();
    expect(words.text!.clipText).toBe(true);
    // (The inline editor's field is the block between the paddings, however many lines — `resolveTextEditBox`.)
    expect(words.text!.verticalAlign).toBe("top");
    // (`text-overflow: ellipsis` — as the DOM draws a word wider than its line.)
    const data = catalogCanvasNodeData(root, id);
    expect(canvasCuts(data)).toBe(true);
    expect(canvasWords(data).right).toBeLessThanOrEqual(
      words.x + words.width + 1,
    );
    expect(words.x).toBeCloseTo(text.left - box.left, 0);
    expect(words.width).toBeCloseTo(text.width, 0);
  } finally {
    dom.unmount();
  }
});

it("a StatusLight's dot stands at its row's start, whatever its gap", () => {
  const document = fieldDocument(
    "StatusLight",
    { children: "Ready" },
    "300px",
    600,
  );
  const subject = document.entries["project:node:subject"] as unknown as {
    visual: Record<string, unknown>;
    layout: Record<string, unknown>;
  };
  subject.visual.gap = set(20);
  subject.layout.justifyContent = set("center");
  const root = compose(document);
  const id = root.recordsOfSource("project:node:subject" as never)[0]!;
  const parts = catalogCanvasNodeData(root, id).children!;
  const dot = parts.find((part) => !part.text)!;
  const words = parts.find((part) => part.text)!;
  const dom = mountDom(
    root,
    root.recordsOfSource("project:node:row" as never)[0]!,
  );
  try {
    const box = dom.element(id).getBoundingClientRect();
    const drawn = dom.element(id).querySelector("svg")!.getBoundingClientRect();
    const label = dom.element(id).querySelector("span")!;
    expect(dot.x).toBeCloseTo(drawn.left - box.left, 0);
    expect(dot.y).toBeCloseTo(drawn.top - box.top, 0);
    expect(words.x + words.text!.paddingLeft).toBeCloseTo(
      label.getBoundingClientRect().left - box.left,
      0,
    );
  } finally {
    dom.unmount();
  }
});

it("a Slider's value ends where the DOM's does", () => {
  const root = compose(fieldDocument("Slider", { value: 5 }, "300px", 600));
  const row = root.recordsOfSource("project:node:row" as never)[0]!;
  const output = [...root.canvasInputs.values()].find(
    (record) => root.typeOf(record) === "SliderOutput" && !record.hidden,
  )!;
  const dom = mountDom(root, row);
  try {
    const canvas = canvasWords(catalogCanvasNodeData(root, output.id));
    const preview = domWords(dom.element(output.id));
    expect(Math.abs(canvas.right - preview.right)).toBeLessThan(2);
  } finally {
    dom.unmount();
  }
});

it.each([
  ["새로운기능안내문서", {}],
  ["새로운 internationalization 기능", {}],
  ["alpha-beta-gamma", {}],
  ["새로운기능안내문서", { wordBreak: "keep-all" }],
  ["internationalization", { overflowWrap: "anywhere" }],
  ["internationalization", { overflowWrap: "break-word" }],
  ["internationalization", { wordBreak: "break-all" }],
])("a narrow Badge breaks %s %o where the DOM does", (children, visual) => {
  const document = fieldDocument("Badge", { children }, "60px", 600);
  const subject = document.entries["project:node:subject"] as unknown as {
    visual: Record<string, unknown>;
  };
  for (const [key, value] of Object.entries(visual))
    subject.visual[key] = set(value);
  const root = compose(document);
  const id = root.recordsOfSource("project:node:subject" as never)[0]!;
  const dom = mountDom(
    root,
    root.recordsOfSource("project:node:row" as never)[0]!,
  );
  try {
    const words = catalogCanvasNodeData(root, id).children!.find(
      (child) => child.text,
    )!;
    const item = dom.element(id).querySelector<HTMLElement>(".badge-text")!;
    // (A line wider than its item is the one the DOM cuts with an ellipsis.)
    expect(canvasCuts(catalogCanvasNodeData(root, id))).toBe(
      item.scrollWidth > item.clientWidth,
    );
    expect(root.getGeometry([id]).get(id)!.height).toBeCloseTo(
      dom.element(id).getBoundingClientRect().height,
      0,
    );
    const height =
      words.height - words.text!.paddingTop - words.text!.paddingBottom!;
    const ink = canvasWords(catalogCanvasNodeData(root, id));
    // (The ink fills its block: as many lines drawn as the box is tall.)
    expect(
      Math.abs(ink.middle - words.text!.paddingTop - height / 2),
    ).toBeLessThan(3);
  } finally {
    dom.unmount();
  }
});
