/**
 * A Fit content field is as wide as its text — the value, else the placeholder — with its box's padding,
 * border and buttons, on the Canvas and in the Preview DOM. The size sets the type and the padding only.
 *
 * **Why (2026-12-22)**: neither consumer measured the text — the DOM took the browser's `<input size=20>` and
 * the Canvas the box's edges; a width per size (S2 `--defaultWidth`) made a short and a long text the same.
 */
import { createElement } from "react";
import { I18nProvider } from "react-aria-components";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { beforeAll, describe, expect, it } from "vitest";
import bundleCss from "@composition/shared/components/styles/index.css?inline";
import { createThemesCollection, getActiveTheme } from "@composition/shared";
import { renderCatalogDom } from "@/builder/catalogRuntime/domBinding";
import { injectPreviewBaseStyles } from "@/preview/baseStyles";
import { DEFAULT_BASE_TYPOGRAPHY } from "@/builder/fonts/customFonts";
import { loadBuiltinFontsToSkia } from "@/builder/fonts/loadCustomFontsToSkia";
import { resolveThemeSnapshot } from "@/utils/theme/resolveThemeSnapshot";
import {
  getCanvasKit,
  initCanvasKit,
} from "@/builder/workspace/canvas/skia/initCanvasKit";
import { renderText } from "@/builder/workspace/canvas/skia/nodeRendererText";
import type { SkiaNodeData } from "@/builder/workspace/canvas/skia/nodeRendererTypes";
import { getSkiaNode } from "@/builder/workspace/canvas/skia/useSkiaNode";
import { skiaFontManager } from "@/builder/workspace/canvas/skia/fontManager";
import { bindCatalogCanvas } from "@/builder/catalogRuntime/canvasBinding";
import { initEngineWasm } from "@/builder/workspace/canvas/wasm-bindings/engineWasm";
import { createLayoutEngine } from "@/builder/workspace/canvas/wasm-bindings/layoutBridge";
import { CatalogCompositionRoot } from "@/builder/catalogRuntime/compositionRoot";
import { CatalogRuntime } from "@/builder/catalogRuntime/controller";
import { CatalogStorage } from "@/builder/catalogRuntime/storage";
import { catalogTextMeasure } from "@/builder/catalogRuntime/textMeasure";
import { catalogPaletteDefinitionId } from "@/builder/catalogRuntime/paletteInsert";
import { buildCodeCatalogLibrary } from "../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import { CatalogGraph } from "../../../../packages/shared/src/catalog/document/graph";
import { setFields } from "../../../../packages/shared/src/catalog/commands";
import { catalogThemeVarsCss } from "../../../../packages/shared/src/catalog/runtime/themeVarsCss";
import { installThemeMaps } from "../../../../packages/shared/src/catalog/runtime/themeMaps";
import type {
  CatalogDocument,
  CatalogLibrary,
  NodeEntry,
} from "../../../../packages/shared/src/catalog/document/types";

const PAGE = { width: 1440, height: 900 };
const set = <T>(value: T) => ({ kind: "set" as const, value });
let library: CatalogLibrary;

beforeAll(async () => {
  const face = document.createElement("style");
  face.textContent = `@font-face { font-family: "Pretendard"; src: url("/fonts/PretendardVariable.ttf") format("truetype"); font-weight: 45 920; font-display: block; }`;
  document.head.append(face);
  await document.fonts.load(`400 16px "Pretendard"`);
  const css = document.createElement("style");
  css.textContent = bundleCss;
  document.head.append(css);
  injectPreviewBaseStyles(document);
  const theme = resolveThemeSnapshot(
    getActiveTheme({ themes: createThemesCollection() })!,
    { baseTypographySeed: DEFAULT_BASE_TYPOGRAPHY },
  );
  installThemeMaps(theme);
  const vars = document.createElement("style");
  vars.textContent = catalogThemeVarsCss(theme);
  document.head.append(vars);
  await initEngineWasm();
  await initCanvasKit();
  await loadBuiltinFontsToSkia();
  library = await buildCodeCatalogLibrary();
});

function fieldDocument(
  type: string,
  props: Record<string, unknown>,
  width: string,
  parentWidth: number | undefined,
): CatalogDocument {
  const projectId = "project:project:field-width" as const;
  const pageId = "project:page:main" as const;
  const base = {
    kind: "node",
    props: {},
    visual: {},
    sizing: {},
    layout: {},
    descendantOverrides: [],
  };
  const field = {
    ...base,
    id: "project:node:subject",
    definitionId: catalogPaletteDefinitionId(library, type),
    children: [],
    props: Object.fromEntries(
      Object.entries(props).map(([key, value]) => [key, set(value)]),
    ),
    visual: { width: set(width) },
  } as unknown as NodeEntry;
  const row = {
    ...base,
    id: "project:node:row",
    definitionId: catalogPaletteDefinitionId(library, "frame"),
    children: [field.id],
    sizing: parentWidth === undefined ? {} : { width: set(parentWidth) },
    layout: {
      display: set("flex"),
      flexDirection: set("row"),
      alignItems: set("flex-start"),
    },
  } as unknown as NodeEntry;
  return {
    format: "composition-catalog",
    schemaVersion: 1,
    libraryContractVersion: library.contractVersion ?? 52,
    revision: 0,
    projectId,
    rootId: projectId,
    entries: {
      [projectId]: {
        kind: "project",
        id: projectId,
        name: "field width",
        pageIds: [pageId],
        definitionIds: [],
        overrideIds: [],
        themeIds: [],
        tokenIds: [],
        stateVariableIds: [],
        interactionIds: [],
        assetIds: [],
      },
      [pageId]: {
        kind: "page",
        id: pageId,
        name: "Main",
        route: "/",
        children: [row.id],
      },
      [row.id]: row,
      [field.id]: field,
    },
  } as CatalogDocument;
}

const compose = (document: CatalogDocument) =>
  new CatalogCompositionRoot(
    new CatalogRuntime(
      new CatalogGraph(document, library),
      new CatalogStorage(indexedDB, `field-width-${Math.random()}`),
    ),
    createLayoutEngine(),
    PAGE,
    undefined,
    undefined,
    catalogTextMeasure,
    "en-US",
  );

/** Every box of the field, in tree order. */
function fieldBoxes(root: CatalogCompositionRoot) {
  const rects = root.getGeometry(root.canvasInputs.keys());
  const out: string[] = [];
  const walk = (id: string) => {
    const record = root.canvasInputs.get(id)!;
    if (record.hidden) return;
    const rect = rects.get(id);
    out.push(
      `${root.typeOf(record)} ${rect?.width.toFixed(1)} x ${rect?.height.toFixed(1)}`,
    );
    record.children.forEach(walk);
  };
  walk(root.recordsOfSource("project:node:subject" as never)[0]!);
  return out;
}

/** The pixels `renderText` draws for the text of an Input, in its box and in a box wider than the text. */
function entryInk(type: string, props: Record<string, unknown>) {
  const root = compose(fieldDocument(type, props, "fit-content", 1200));
  const records = [...root.canvasInputs.values()];
  const top = records.find((r) => r.parentId === "catalog:root")!;
  const input = records.find((r) =>
    /^(Input|TokenInput)$/.test(root.typeOf(r)),
  )!;
  const canvas = bindCatalogCanvas(root, [top.id]);
  const textOf = (data: SkiaNodeData | undefined): SkiaNodeData | undefined =>
    data?.text ? data : data?.children?.map(textOf).find(Boolean);
  const drawn = textOf(getSkiaNode(input.id))!;
  const ck = getCanvasKit();
  const [width, height] = [500, 90];
  const surface = ck.MakeSurface(width, height)!;
  const draw = (data: SkiaNodeData) => {
    const target = surface.getCanvas();
    target.clear(ck.TRANSPARENT);
    renderText(ck, target, data, skiaFontManager.getFontMgr()!);
    surface.flush();
    const image = surface.makeImageSnapshot();
    const pixels = image.readPixels(0, 0, {
      width,
      height,
      colorType: ck.ColorType.RGBA_8888,
      alphaType: ck.AlphaType.Unpremul,
      colorSpace: ck.ColorSpace.SRGB,
    }) as Uint8Array;
    image.delete();
    return pixels;
  };
  try {
    const own = draw(drawn).slice();
    const wide = draw({
      ...drawn,
      width: 480,
      text: { ...drawn.text!, maxWidth: 460 },
    });
    return {
      content: drawn.text!.content,
      inked: own.some((value) => value > 0),
      different: own.filter((value, at) => Math.abs(value - wide[at]!) > 8)
        .length,
    };
  } finally {
    surface.delete();
    canvas.dispose();
  }
}

/** The width of `text` in the Input's font at the field's size, as Chrome lays it. */
function domTextWidth(text: string, like: Element): number {
  const span = document.createElement("span");
  const font = getComputedStyle(like);
  span.style.cssText = `position:absolute;white-space:pre;font-family:${font.fontFamily};font-size:${font.fontSize};font-weight:${font.fontWeight};letter-spacing:${font.letterSpacing}`;
  span.textContent = text;
  document.body.append(span);
  const width = span.getBoundingClientRect().width;
  span.remove();
  return width;
}

/** The field's, its box's and its input's width per consumer. */
function measure(
  type: string,
  props: Record<string, unknown>,
  { width = "fit-content", parentWidth = 1200 as number | undefined } = {},
) {
  const root = compose(fieldDocument(type, props, width, parentWidth));
  const records = [...root.canvasInputs.values()];
  const field = records.find((r) => r.sourceId === "project:node:subject")!;
  const box = records.find(
    (r) => root.typeOf(r) === "Group" && r.parentId === field.id,
  )!;
  const input = records.find(
    (r) => r.parentId === box.id && /^(Input|TokenInput)$/.test(root.typeOf(r)),
  )!;
  const rects = root.getGeometry([field.id, box.id, input.id]);
  const top = records.find((r) => r.parentId === "catalog:root")!;
  const host = document.createElement("div");
  host.style.cssText = `position:absolute;left:0;top:0;width:${PAGE.width}px;height:${PAGE.height}px`;
  document.body.append(host);
  const react = createRoot(host);
  try {
    flushSync(() =>
      react.render(
        createElement(I18nProvider, {
          locale: "en-US",
          children: renderCatalogDom(root, top.id),
        }),
      ),
    );
    const element = (id: string) =>
      host.querySelector(`[data-catalog-id="${CSS.escape(id)}"]`)!;
    const dom = (id: string) => element(id).getBoundingClientRect().width;
    const text = String(props.value ?? props.placeholder ?? "");
    return {
      canvas: {
        field: rects.get(field.id)!.width,
        box: rects.get(box.id)!.width,
        input: rects.get(input.id)!.width,
        height: rects.get(box.id)!.height,
      },
      dom: {
        field: dom(field.id),
        box: dom(box.id),
        input: dom(input.id),
        height: element(box.id).getBoundingClientRect().height,
      },
      text: domTextWidth(text, element(input.id)),
    };
  } finally {
    react.unmount();
    host.remove();
  }
}

type Measured = ReturnType<typeof measure>;
const same = ({ canvas, dom, text }: Measured, label: unknown = "") => {
  const at = JSON.stringify({ label, canvas, dom, text });
  for (const key of ["field", "box", "input", "height"] as const)
    expect(Math.abs(canvas[key] - dom[key]), `${key} ${at}`).toBeLessThan(0.6);
  return at;
};

const FIELDS = {
  TextField: ["XS", "S", "M", "L", "XL"],
  TextArea: ["S", "M", "L", "XL"],
  NumberField: ["XS", "S", "M", "L", "XL"],
  ComboBox: ["XS", "S", "M", "L", "XL"],
  SearchField: ["S", "M", "L", "XL"],
  ColorField: ["XS", "S", "M", "L", "XL"],
  TokenField: ["S", "M", "L", "XL"],
} as const;
const TYPES = Object.keys(FIELDS);
/** (A TokenField's placeholder is its TokenInput's own — the field's text is its value.) */
const textOf = (type: string, text: string) =>
  type === "TokenField" ? { value: text } : { placeholder: text };
const SHORT = "Type here";
/** (Digits — a NumberField's and a ColorField's value too.) */
const SHORT_VALUE = "123";
const LONG_VALUE = "112233";
const LONG = "Type the full name of the person here";

describe("a Fit content field = its text", () => {
  for (const [type, sizes] of Object.entries(FIELDS))
    for (const size of sizes)
      it(`${type} ${size}: the text it shows`, () => {
        const short = measure(type, {
          size,
          label: "N",
          ...textOf(type, SHORT),
        });
        const long = measure(type, { size, label: "N", ...textOf(type, LONG) });
        const at = same(short) + same(long);
        expect(short.dom.input - short.text, at).toBeGreaterThan(-0.6);
        expect(
          Math.abs(
            long.canvas.box - short.canvas.box - (long.text - short.text),
          ),
          at,
        ).toBeLessThan(1);
      });

  // (The box is the text's own width to the sub-pixel: painted "Na…", or on two lines, 2026-12-22.)
  for (const [type, sizes] of Object.entries(FIELDS))
    it(`${type}: the Canvas paints the whole text on one line`, () => {
      for (const size of sizes)
        for (const text of ["Name", "Hello there", "Pick one", "Short note"]) {
          const ink = entryInk(type, {
            size,
            label: "N",
            ...textOf(type, text),
          });
          const at = JSON.stringify({ size, ink });
          expect(ink.content, at).toBe(text);
          expect(ink.inked, at).toBe(true);
          // (One edge pixel falls on the box; a "…" or a second line is hundreds.)
          expect(ink.different, at).toBeLessThan(12);
        }
    });

  for (const [type, value] of [
    ["TextField", LONG],
    ["TextArea", LONG],
    ["TextArea", "Two\nlines of text"],
    ["NumberField", "1234567"],
    ["SearchField", LONG],
    ["ColorField", "#336699"],
    ["TokenField", LONG],
  ] as const)
    it(`${type}: the value (${String(value).slice(0, 9)})`, () => {
      const filled = measure(type, { label: "N", placeholder: SHORT, value });
      const at = same(filled);
      const empty = measure(type, { label: "N", placeholder: SHORT });
      expect(filled.canvas.box, at).not.toBeCloseTo(empty.canvas.box, 0);
    });

  for (const type of TYPES.filter((each) => each !== "TokenField"))
    it(`${type}: no text keeps the control height`, () => {
      const empty = measure(type, { label: "", placeholder: "" });
      const at = same(empty);
      expect(empty.canvas.box, at).toBeGreaterThanOrEqual(32);
      expect(empty.canvas.box, at).toBeLessThan(90);
    });

  for (const type of TYPES)
    it(`${type}: a side label · an invalid field`, () => {
      for (const extra of [
        { labelPosition: "side" },
        { isInvalid: true, errorMessage: "No" },
      ])
        same(
          measure(type, { label: "Name", ...textOf(type, LONG), ...extra }),
          extra,
        );
    });

  it("SearchField: the end padding stands in for its clear button", () => {
    const base = { label: "N", placeholder: SHORT };
    for (const extra of [
      {},
      { value: SHORT },
      { value: SHORT, isReadOnly: true },
    ]) {
      const field = measure("SearchField", { ...base, ...extra });
      const at = same(field, extra);
      const cleared = !("value" in extra) || "isReadOnly" in extra;
      expect(field.canvas.input - field.text, at).toBeCloseTo(
        cleared ? 12 : 0,
        0,
      );
    }
    // (S2: none on a field of a stated width.)
    const root = compose(fieldDocument("SearchField", base, "100%", 800));
    const end = () => {
      const input = [...root.canvasInputs.values()].find(
        (record) => root.typeOf(record) === "Input",
      )!;
      return root.getLayoutInput(input.id)?.paddingRight;
    };
    expect(end()).toBe("0px");
    for (const [width, padding] of [
      ["fit-content", "12px"],
      ["100%", "0px"],
      ["fit-content", "12px"],
    ]) {
      root.execute(
        setFields({
          targets: [{ kind: "node", id: "project:node:subject" }],
          visual: { width: set(width) },
        } as never),
      );
      expect(end(), width).toBe(padding);
    }
  });

  it("a wrapped TokenField leaves the error icon its room", () => {
    for (const width of ["100px", "120px", "150px"])
      for (const isInvalid of [false, true])
        same(
          measure(
            "TokenField",
            {
              label: "N",
              value: "Value and more text",
              isInvalid,
              errorMessage: "No",
            },
            { width },
          ),
          { width, isInvalid },
        );
  });

  for (const type of TYPES)
    it(`${type}: stays in a narrower parent`, () => {
      const narrow = measure(
        type,
        { label: "N", ...textOf(type, LONG) },
        { parentWidth: 160 },
      );
      const at = same(narrow);
      expect(narrow.canvas.field, at).toBeLessThanOrEqual(160.1);
    });

  for (const type of TYPES)
    it(`${type}: a stated width · a filled row is the used width`, () => {
      for (const [options, used] of [
        [{ width: "120px" }, 120],
        [{ width: "300px" }, 300],
        [{ width: "100%", parentWidth: 400 }, 400],
        [{ width: "100%", parentWidth: 160 }, 160],
      ] as const) {
        const stated = measure(
          type,
          { label: "N", ...textOf(type, LONG) },
          options,
        );
        const at = same(stated, options);
        expect(stated.canvas.field, at).toBeCloseTo(used, 0);
      }
    });

  for (const type of TYPES)
    it(`${type}: an edit lays out as a rebuilt root`, () => {
      const key = type === "ComboBox" ? "placeholder" : "value";
      const root = compose(
        fieldDocument(type, { label: "N", [key]: SHORT_VALUE }, "100%", 800),
      );
      const subject = { kind: "node", id: "project:node:subject" } as const;
      for (const [value, width] of [
        [SHORT_VALUE, "fit-content"],
        [LONG_VALUE, "fit-content"],
        [LONG_VALUE, "100%"],
        ["", "fit-content"],
        [LONG_VALUE, "120px"],
        [SHORT_VALUE, "fit-content"],
      ] as const) {
        root.execute(
          setFields({
            targets: [subject],
            props: { [key]: set(value) },
            visual: { width: set(width) },
          } as never),
        );
        expect(fieldBoxes(root), `${value} ${width}`).toEqual(
          fieldBoxes(
            compose(
              fieldDocument(type, { label: "N", [key]: value }, width, 800),
            ),
          ),
        );
      }
    });

  it("a Fit content field keeps its text beside a filled one", () => {
    const document = fieldDocument(
      "NumberField",
      { label: "N", value: LONG_VALUE },
      "fit-content",
      300,
    );
    const alone = compose(document);
    const entries = document.entries as Record<string, NodeEntry>;
    const second = "project:node:second";
    entries[second] = {
      ...entries["project:node:subject"]!,
      id: second,
      definitionId: catalogPaletteDefinitionId(library, "TextField"),
      props: { label: set("N"), value: set(LONG) },
      visual: {},
    } as unknown as NodeEntry;
    const row = entries["project:node:row"]!;
    entries["project:node:row"] = {
      ...row,
      children: [...row.children, second],
    } as NodeEntry;
    const beside = compose(document);
    const width = (root: CatalogCompositionRoot, source: string) => {
      const id = root.recordsOfSource(source as never)[0]!;
      return root.getGeometry([id]).get(id)!.width;
    };
    const own = width(alone, "project:node:subject");
    expect(width(beside, "project:node:subject")).toBeCloseTo(own, 1);
    expect(width(beside, second)).toBeCloseTo(300 - own, 1);
  });

  it("two fields share a row their texts do not fit in", () => {
    const document = fieldDocument(
      "TextField",
      { label: "N", value: LONG_VALUE },
      "100%",
      400,
    );
    const entries = document.entries as Record<string, NodeEntry>;
    const first = entries["project:node:subject"]!;
    // (The template's own 100% — not written on the instance.)
    const plain = { ...first, visual: {} };
    entries["project:node:subject"] = plain;
    entries["project:node:second"] = { ...plain, id: "project:node:second" };
    const row = entries["project:node:row"]!;
    entries["project:node:row"] = {
      ...row,
      children: [...row.children, "project:node:second"],
    } as NodeEntry;
    const root = compose(document);
    const ids = (["subject", "second"] as const).map(
      (name) => root.recordsOfSource(`project:node:${name}` as never)[0]!,
    );
    const rects = root.getGeometry(ids);
    expect(ids.map((id) => Math.round(rects.get(id)!.width))).toEqual([
      200, 200,
    ]);
  });
});
