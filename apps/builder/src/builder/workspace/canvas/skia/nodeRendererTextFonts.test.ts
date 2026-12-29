import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { FontMgr, Paragraph, SkPicture } from "canvaskit-wasm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { hasNodePicture, storeNodePicture } from "./nodePictureCache";
import { noteTextFaces, watchTextFaces } from "./nodeRendererTextFonts";
import type { SkiaNodeData } from "./nodeRendererTypes";
import { peekRetainedParagraph, retainParagraph } from "./retainedParagraph";
import {
  clearSkiaRegistry,
  getRegistryVersion,
  registerSkiaNode,
} from "./useSkiaNode";

/**
 * A weight used for the first time is drawn before the browser has its face: the text's place is a
 * fallback font's (1 ~ 2 device px low) and its picture kept it (2026-12-29, live: 900/24px 0.5px,
 * 100/19px 1px). When the face arrives those texts are recorded again — and no other.
 */
describe("texts drawn while their face was missing", () => {
  const loaded = new Set<string>();
  const check = vi.fn((face: string) =>
    [...loaded].some((ready) => face.includes(ready)),
  );
  let stop: () => void = () => {};

  const textNode = (
    elementId: string | undefined,
    fontWeight: number,
    extra: Record<string, unknown> = {},
  ): SkiaNodeData =>
    ({
      type: "text",
      ...(elementId ? { elementId } : {}),
      x: 0,
      y: 0,
      width: 100,
      height: 20,
      visible: true,
      text: {
        content: "Hexagon",
        fontFamilies: ["Pretendard"],
        fontSize: 16,
        fontWeight,
        ...extra,
      },
    }) as unknown as SkiaNodeData;
  /** Register `root` as the element `id`, with its texts drawn and its picture recorded. */
  const draw = (id: string, root: SkiaNodeData): void => {
    registerSkiaNode(id, root);
    paint(id, root);
  };
  const paint = (id: string, root: SkiaNodeData): void => {
    const visit = (node: SkiaNodeData) => {
      if (node.text) {
        const paragraph = { delete: vi.fn() } as unknown as Paragraph;
        retainParagraph(node, paragraph, "key", {} as FontMgr, 0);
        noteTextFaces(paragraph, node.text);
      }
      node.children?.forEach(visit);
    };
    visit(root);
    storeNodePicture(
      id,
      root,
      100,
      20,
      {
        delete: vi.fn(),
        approximateBytesUsed: () => 1,
      } as unknown as SkPicture,
      null,
    );
  };
  const recorded = (id: string, root: SkiaNodeData) =>
    hasNodePicture(id, root, 100, 20);
  const arrive = (...faces: string[]) => {
    for (const face of faces) loaded.add(face);
    window.dispatchEvent(new CustomEvent("composition:fonts-ready"));
  };

  beforeEach(() => {
    vi.useFakeTimers();
    loaded.clear();
    loaded.add(" 400 ");
    check.mockClear();
    Object.defineProperty(document, "fonts", {
      configurable: true,
      value: { check },
    });
    stop = watchTextFaces();
  });
  afterEach(() => {
    stop();
    clearSkiaRegistry();
    vi.useRealTimers();
    Reflect.deleteProperty(document, "fonts");
  });

  it("are recorded again when it arrives; a text of a face that was there is not", () => {
    const late = textNode("late", 900);
    const there = textNode("there", 400);
    draw("late", late);
    draw("there", there);
    const kept = peekRetainedParagraph(there);
    const version = getRegistryVersion();
    arrive(" 900 ");
    vi.runAllTimers();
    expect(recorded("late", late)).toBe(false);
    // (its paragraph too: its line hints were the fallback font's)
    expect(peekRetainedParagraph(late)).toBeUndefined();
    expect(recorded("there", there)).toBe(true);
    expect(peekRetainedParagraph(there)).toBe(kept);
    // the content is drawn again (the renderer follows the version)
    expect(getRegistryVersion()).toBe(version + 1);
  });

  it("the arrivals of one task are one pass, taken after every listener dropped its measures", () => {
    const [a, b] = [textNode("a", 900), textNode("b", 200)];
    draw("a", a);
    draw("b", b);
    const version = getRegistryVersion();
    arrive(" 900 ");
    arrive(" 200 ");
    // (not inside the event: a later listener of the same `loadingdone` still holds the old numbers)
    expect(recorded("a", a)).toBe(true);
    vi.runAllTimers();
    expect(recorded("a", a) || recorded("b", b)).toBe(false);
    expect(getRegistryVersion()).toBe(version + 1);
  });

  it("a face that never loads draws nothing again, however often others arrive", () => {
    const never = textNode("never", 100);
    draw("never", never);
    const version = getRegistryVersion();
    for (let turn = 0; turn < 3; turn++) {
      arrive(" 700 ");
      vi.runAllTimers();
    }
    expect(recorded("never", never)).toBe(true);
    expect(getRegistryVersion()).toBe(version);
    // …and it is still waited for
    arrive(" 100 ");
    vi.runAllTimers();
    expect(recorded("never", never)).toBe(false);
  });

  it("with nothing waiting an arrival reads no text", () => {
    draw("there", textNode("there", 400));
    check.mockClear();
    arrive(" 900 ");
    vi.runAllTimers();
    expect(check).not.toHaveBeenCalled();
  });

  it("the text names its element where the registered root has no id · a line fragment · a styled run", () => {
    const label = textNode("button", 800);
    const button = {
      type: "box",
      children: [label],
    } as unknown as SkiaNodeData;
    draw("button", button);
    const fragment = textNode("inline:inline:3", 800);
    const inline = {
      type: "box",
      elementId: "inline",
      children: [fragment],
    } as unknown as SkiaNodeData;
    draw("inline", inline);
    const rich = textNode("rich", 400, {
      runs: [{ start: 2, end: 4, fontWeight: 800 }],
    });
    draw("rich", rich);
    arrive(" 800 ");
    vi.runAllTimers();
    expect(recorded("button", button)).toBe(false);
    expect(recorded("inline", inline)).toBe(false);
    expect(recorded("rich", rich)).toBe(false);
  });

  it("a fallback family that is missing does not hold the text back", () => {
    const text = textNode("two", 900, {
      fontFamilies: ["Pretendard", "Inter"],
    });
    draw("two", text);
    arrive('900 16px "Pretendard"');
    vi.runAllTimers();
    expect(recorded("two", text)).toBe(false);
  });

  it("stopped, it neither listens nor finishes a pass it had begun", () => {
    const late = textNode("late", 900);
    draw("late", late);
    arrive(" 900 ");
    stop();
    expect(vi.getTimerCount()).toBe(0);
    vi.runAllTimers();
    expect(recorded("late", late)).toBe(true);
    arrive();
    vi.runAllTimers();
    expect(recorded("late", late)).toBe(true);
  });

  it("a text drawn before it listened is taken when it starts", () => {
    stop();
    const early = textNode("early", 900);
    draw("early", early);
    loaded.add(" 900 ");
    stop = watchTextFaces();
    vi.runAllTimers();
    expect(recorded("early", early)).toBe(false);
  });
});

describe("the wiring (static)", () => {
  const source = (path: string) =>
    readFileSync(resolve(__dirname, path), "utf8");

  it("both draws of a paragraph note its faces, and the Builder listens while a project is open", () => {
    const paint = source("nodeRendererText.ts");
    expect(paint).toContain("noteTextFaces(retained.paragraph, node.text);");
    expect(paint).toContain("noteTextFaces(paragraph, node.text);");
    expect(source("../../../main/CatalogBuilderCore.tsx")).toContain(
      "useEffect(() => (workspace ? watchTextFaces() : undefined), [workspace]);",
    );
  });
});
