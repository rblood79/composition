import "fake-indexeddb/auto";
import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, it } from "vitest";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type {
  EntryId,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import {
  moveNodes,
  setFields,
  swapInstance,
} from "../../../../../../packages/shared/src/catalog/commands";
import type {
  CatalogTextFont,
  CatalogTextMeasure,
} from "../../../../../../packages/shared/src/catalog/runtime/compositionRoot";
import {
  authoredStyle,
  renderCatalogDom,
} from "../../../../../../packages/shared/src/catalog/runtime/domBinding.runtime";
import { getSkiaNode } from "../../workspace/canvas/skia/useSkiaNode";
import type { SkiaNodeData } from "../../workspace/canvas/skia/nodeRendererTypes";
import { CatalogCanvasScene } from "../canvasScene";
import { catalogPaletteInsertCommand } from "../paletteInsert";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { catalogStyleWritesOf } from "../styleFields";
import { catalogSwapCandidates } from "../swapInstance";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

/**
 * 2026-12-29 — a component whose words its rule draws takes the author's typography. Both consumers
 * refused it (`CATALOG_CANVAS_ · CATALOG_DOM_VISUAL_UNSUPPORTED`): a font on a Card, or a Button with
 * a font swapped to a Badge, stopped the whole Canvas (109 of the palette's components).
 */
const TYPOGRAPHY = {
  fontFamily: "Inter",
  fontStyle: "italic",
  letterSpacing: "3px",
  textAlign: "right",
  textTransform: "uppercase",
  textDecoration: "underline",
  whiteSpace: "nowrap",
  wordBreak: "break-all",
  overflowWrap: "anywhere",
  textOverflow: "ellipsis",
};

/** 8px a letter and its spacing — enough to see what the layout measures the words with. */
const textMeasure = ((text: string, font: CatalogTextFont) => {
  const width = text.length * (8 + (font.letterSpacing ?? 0));
  return {
    width,
    exactWidth: width,
    height: font.lineHeight > 0 ? font.lineHeight * font.fontSize : 16,
    minWidth: width,
  };
}) as unknown as CatalogTextMeasure;

let library: Awaited<ReturnType<typeof buildCodeCatalogLibrary>>;
let engine: Awaited<ReturnType<typeof nodeLayoutEngine>>;
beforeAll(async () => {
  library = await buildCodeCatalogLibrary();
  engine = await nodeLayoutEngine();
});

function open() {
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:rule-type" as EntryId<"project">,
        name: "Rule typography",
      }),
      library,
    ),
    new CatalogStorage(indexedDB, `rule-type-${Math.random()}`),
    {
      engine,
      viewport: { width: 1200, height: 800 },
      autosaveSchedule: () => {},
      textMeasure,
    },
  );
  const root = workspace.root;
  const place = (type: string, props: Record<string, unknown> = {}) => {
    const command = catalogPaletteInsertCommand(
      {
        graph: workspace.runtime.graph,
        records: root.domInputs,
        selection: () => [],
        itemOfRecord: (record) => workspace.itemOfRecord(record),
        pageContent: () => ({
          kind: "node",
          id: "project:node:home-body" as NodeId,
        }),
        newId: workspace.newId,
      },
      type,
      props,
    );
    return (
      command && (workspace.execute(command).plan.selectAfter![0] as NodeId)
    );
  };
  const style = (id: NodeId, styles: Record<string, string>) =>
    workspace.execute(
      setFields({
        targets: [{ kind: "node", id }],
        ...catalogStyleWritesOf(styles),
      } as Parameters<typeof setFields>[0]),
    );
  const ofType = (type: string) =>
    [...root.canvasInputs.values()].filter(
      (record) => root.typeOf(record) === type,
    );
  /** The words the Canvas draws on the first record of a type. */
  const words = (type: string) => {
    new CatalogCanvasScene(root);
    const out: NonNullable<SkiaNodeData["text"]>[] = [];
    const visit = (data?: SkiaNodeData) => {
      if (data?.text) out.push(data.text);
      for (const child of data?.children ?? []) visit(child);
    };
    visit(getSkiaNode(ofType(type)[0]!.id) as SkiaNodeData);
    return out;
  };
  return { workspace, root, place, style, ofType, words };
}

const CHOSEN = {
  fontFamilies: expect.arrayContaining(["Inter"]),
  fontStyle: 1,
  letterSpacing: 3,
  decoration: 1,
};

describe("typography on a component whose rule draws its words", () => {
  it("every placeable component binds with every typography key, on the Canvas and in the DOM", () => {
    const failed: string[] = [];
    let placed = 0;
    for (const type of new Set(
      [...library.definitions.values()].map(
        (definition) =>
          (definition as { typeName?: string }).typeName ?? definition.name,
      ),
    )) {
      const h = open();
      let id: NodeId | undefined;
      try {
        id = h.place(type) ?? undefined;
      } catch {
        // (A part has no place of its own on a page.)
      }
      if (!id) continue;
      placed += 1;
      try {
        h.style(id, TYPOGRAPHY);
        new CatalogCanvasScene(h.root);
        for (const record of h.root.domInputs.values())
          if (record.ruleId) authoredStyle(h.root, record);
      } catch (error) {
        failed.push(`${type}: ${(error as Error).message}`);
      }
    }
    expect(failed).toEqual([]);
    expect(placed).toBeGreaterThan(80);
  }, 60_000);

  it.each(["Badge", "Avatar", "Link"])("%s draws them", (type) => {
    const h = open();
    h.style(h.place(type)!, TYPOGRAPHY);
    const [text] = h.words(type);
    expect(text).toMatchObject(CHOSEN);
    expect(text!.content).toBe(text!.content.toUpperCase());
    expect(authoredStyle(h.root, h.ofType(type)[0]!)).toMatchObject({
      fontFamily: expect.stringContaining("Inter"),
      fontStyle: "italic",
      letterSpacing: 3,
      textTransform: "uppercase",
      textDecoration: "underline",
    });
  });

  it("a part inherits them: a Nav's Links take the Nav's font, in the DOM through `--font-sans`", () => {
    const h = open();
    h.style(h.place("Nav")!, { fontFamily: "Inter", letterSpacing: "3px" });
    expect(h.words("Link")[0]).toMatchObject({
      fontFamilies: CHOSEN.fontFamilies,
      letterSpacing: 3,
    });
    // (The Link sheet's own `font-family: var(--font-sans)` stops a plain inherited family.)
    expect(authoredStyle(h.root, h.ofType("Nav")[0]!)).toMatchObject({
      "--font-sans": expect.stringContaining("Inter"),
    });
  });

  it("a frame's typography is on its element, for the components in it", async () => {
    const h = open();
    const id = h.place("frame")!;
    h.style(id, TYPOGRAPHY);
    const frame = h.ofType("frame").find((record) => record.sourceId === id)!;
    const html = renderToStaticMarkup(
      renderCatalogDom(h.root, frame.id) as ReactElement,
    );
    const style = /style="([^"]*)"/.exec(html)![1]!;
    for (const css of [
      "--font-sans:",
      "font-family:",
      "font-style:italic",
      "letter-spacing:3px",
      "text-transform:uppercase",
    ])
      expect(style).toContain(css);
    // (A line on it could not be taken off a Text with `none`: the words' own elements take it.)
    expect(style).not.toContain("text-decoration");
  });

  it("a frame's underline is written on a component that draws its words", () => {
    const h = open();
    const frame = h.place("frame")!;
    h.style(frame, { textDecoration: "underline", display: "flex" });
    h.workspace.execute(
      moveNodes({
        ids: [h.place("Badge")!],
        parent: { kind: "node", id: frame },
        newId: h.workspace.newId,
      }),
    );
    expect(h.words("Badge")[0]!.decoration).toBe(1);
    expect(authoredStyle(h.root, h.ofType("Badge")[0]!)).toMatchObject({
      textDecoration: "underline",
    });
  });

  it("an ancestor's underline reaches a flex item's words, not a button's in a line of text", () => {
    const h = open();
    h.style(h.place("Nav")!, { textDecoration: "underline" });
    expect(h.words("Link")[0]!.decoration).toBe(1);
    const group = h.place("ButtonGroup")!;
    h.style(group, { textDecoration: "underline" });
    expect(h.words("Text")[0]!.decoration).toBe(1);
    // (A button in a block's line of text is an atomic inline box.)
    h.style(group, { display: "block" });
    expect(h.words("Text")[0]!.decoration ?? 0).toBe(0);
    h.style(h.place("DateField")!, { textDecoration: "underline" });
    expect(h.words("DateInput")[0]!.decoration).toBe(1);
  });

  it("a date field's segments are laid out with the letter spacing they are drawn with", () => {
    const h = open();
    const id = h.place("DateField")!;
    const end = () =>
      h.root.dateSegmentPaint(h.ofType("DateInput")[0]!.id)!.runs.at(-1)!.x;
    const before = end();
    h.style(id, { letterSpacing: "3px" });
    expect(end()).toBeGreaterThan(before + 6);
  });

  it("a Button with a font swapped to a Badge keeps it, and the Canvas draws the Badge", () => {
    const h = open();
    const id = h.place("Button")!;
    h.style(id, { fontFamily: "Inter" });
    const { definitionId } = catalogSwapCandidates(
      h.workspace.runtime.graph,
      id,
    ).find((candidate) => candidate.label === "badge")!;
    h.workspace.execute(swapInstance({ id, definitionId }));
    expect(h.words("Badge")[0]!.fontFamilies[0]).toBe("Inter");
  });

  it.each([
    ["Button", "left"],
    ["LinkButton", "left"],
    ["ToggleButton", "center"],
    ["ActionButton", "center"],
  ])(
    "a %s's words start at its own `text-align` (%s), not at an ancestor's",
    (type, align) => {
      const h = open();
      const frame = h.place("frame")!;
      const id = h.place(type)!;
      into(h, id, frame);
      h.style(frame, { textAlign: "right" });
      expect(h.words("Text")[0]!.align ?? "left").toBe(align);
      // (its own still wins)
      h.style(id, { textAlign: "right" });
      expect(h.words("Text")[0]!.align).toBe("right");
    },
  );

  it("a token field's words — a block's lines — take an ancestor's `text-align`", () => {
    const h = open();
    const id = h.place("TokenField", { placeholder: "Tokens" })!;
    h.style(id, { textAlign: "center" });
    expect(h.words("TokenInput")[0]!.align).toBe("center");
    // (A native `<input>`'s UA sheet resets it.)
    h.style(h.place("TextField", { placeholder: "Name" })!, {
      textAlign: "center",
    });
    expect(h.words("Input")[0]!.align).toBe("left");
  });

  it("a rule's words are cut at its padding box where it clips — a flex box has no ellipsis", () => {
    const h = open();
    h.place("Select");
    const [value] = h.words("SelectValue");
    expect(value).toMatchObject({ clipText: true });
    expect(value!.textOverflow).toBeUndefined();
    const id = h.place("StatusLight")!;
    expect(h.words("StatusLight")[0]!.clipText).toBeUndefined();
    h.style(id, { overflow: "hidden", borderWidth: "2px" });
    expect(h.words("StatusLight")[0]).toMatchObject({
      clipText: true,
      clipTextInset: 2,
    });
  });

  it("a StatusLight stacks its dot over its label in a column, and stands on its dot in a line", () => {
    const h = open();
    const id = h.place("StatusLight")!;
    h.style(id, { alignSelf: "flex-start", width: "fit-content" });
    const record = () => h.ofType("StatusLight")[0]!;
    const box = () => h.root.getGeometry([record().id]).get(record().id)!;
    const dot = () => {
      let at: { x: number; y: number } | undefined;
      const visit = (data?: SkiaNodeData) => {
        // (a circle is a box as round as it is wide)
        if (data && data.width === 10 && data.height === 10)
          at = { x: data.x, y: data.y };
        for (const child of data?.children ?? []) visit(child);
      };
      new CatalogCanvasScene(h.root);
      visit(getSkiaNode(record().id) as SkiaNodeData);
      return at!;
    };
    const row = box();
    const [line] = h.words("StatusLight");
    expect(row.width).toBeCloseTo(line!.paddingLeft + line!.maxWidth, 3);
    h.style(id, { flexDirection: "column" });
    const lead = line!.paddingLeft;
    expect(box()).toMatchObject({
      width: row.width - lead,
      height: row.height + lead,
    });
    const [stacked] = h.words("StatusLight");
    expect(stacked).toMatchObject({ paddingLeft: 0, paddingTop: lead });
    expect(dot()).toEqual({ x: (row.width - lead - 10) / 2, y: 0 });
    h.style(id, { flexDirection: "row", height: "60px" });
    expect(dot().y).toBe(25);
    h.style(id, { alignItems: "flex-end" });
    expect(dot().y).toBe(50);
  });

  it("a flex box's baseline is its first item's where the row aligns it", () => {
    const measure = textMeasure as { fontBox?: CatalogTextMeasure["fontBox"] };
    measure.fontBox = () => ({ ascent: 12, descent: 4, xHeight: 7 });
    try {
      const h = open();
      const baseline = (type: string) =>
        (
          h.root as unknown as {
            layout: {
              getAppliedStyleObject(id: string): { leafBaseline?: number };
            };
          }
        ).layout.getAppliedStyleObject(h.ofType(type)[0]!.id).leafBaseline!;
      const light = h.place("StatusLight")!;
      // (the dot's bottom edge — an `svg` has no baseline: (18 − 10) / 2 + 10)
      expect(baseline("StatusLight")).toBe(14);
      h.style(light, { height: "60px", alignItems: "flex-end" });
      expect(baseline("StatusLight")).toBe(60);
      h.style(light, { alignItems: "flex-start" });
      expect(baseline("StatusLight")).toBe(10);
      const link = h.place("Link")!;
      h.style(link, { height: "60px", alignItems: "flex-start" });
      const top = baseline("Link");
      h.style(link, { alignItems: "flex-end" });
      const end = baseline("Link");
      h.style(link, { alignItems: "center" });
      expect(end - top).toBeGreaterThan(30);
      expect(baseline("Link") - top).toBeCloseTo((end - top) / 2, 3);
    } finally {
      delete measure.fontBox;
    }
  });

  it("a Button narrower than its words in a row that wraps lays them out in its own box", () => {
    const h = open();
    const frame = h.place("frame")!;
    h.style(frame, { display: "flex", flexWrap: "wrap", width: "60px" });
    into(h, h.place("Button", { label: "Resources resources" })!, frame);
    const box = (type: string) => {
      const { id } = h.ofType(type)[0]!;
      return h.root.getGeometry([id]).get(id)!;
    };
    const label = box("Text");
    h.style(frame, { flexWrap: "nowrap" });
    // (The layout engine's: only the wrapping row left them at the Button's natural width.)
    expect(label).toMatchObject({
      x: box("Text").x,
      width: box("Text").width,
    });
  });

  it("an ancestor's underline runs under a field's value and placeholder", () => {
    const h = open();
    const id = h.place("TextField", { placeholder: "Name" })!;
    h.style(id, { textDecoration: "underline", letterSpacing: "3px" });
    const [text] = h.words("Input");
    expect(text!.decoration).toBe(1);
    // (A native `<input>` resets the rest.)
    expect(text!.letterSpacing).toBeUndefined();
  });

  const into = (h: ReturnType<typeof open>, id: NodeId, parent: NodeId) =>
    h.workspace.execute(
      moveNodes({
        ids: [id],
        parent: { kind: "node", id: parent },
        newId: h.workspace.newId,
      }),
    );

  it.each(["Button", "ToggleButton", "ActionButton"])(
    "a %s's words take the font of the frame around it, on the Canvas and in the DOM",
    (type) => {
      const h = open();
      const frame = h.place("frame")!;
      // (An ActionButton's count is a Badge: its rule draws the words, not a Text.)
      const badge = type === "ActionButton";
      into(h, h.place(type, badge ? { badge: 3 } : {})!, frame);
      const words = () =>
        ["Text", ...(badge ? ["Badge"] : [])].map((part) => h.words(part)[0]!);
      /** The first family of each `font-family` the DOM writes in the frame. */
      const written = () =>
        [
          ...renderToStaticMarkup(
            renderCatalogDom(
              h.root,
              h.ofType("frame").find((record) => record.sourceId === frame)!.id,
            ) as ReactElement,
          ).matchAll(/font-family:(?:&quot;|&#x27;|["'])?([\w ]+)/g),
        ].map((match) => match[1]);
      const before = words().map((text) => text.fontFamilies[0]);
      h.style(frame, { fontFamily: "Inter", letterSpacing: "3px" });
      for (const text of words()) expect(text.fontFamilies[0]).toBe("Inter");
      expect(new Set(written())).toEqual(new Set(["Inter"]));
      // (A native button resets the spacing — `mixedButtonText`; a Button forwards it.)
      if (type !== "Button") expect(words()[0]!.letterSpacing).toBeUndefined();
      h.workspace.undo();
      expect(words().map((text) => text.fontFamilies[0])).toEqual(before);
    },
  );

  it.each([
    ["a Link", {}, false, 1],
    [
      "a quiet standalone Link",
      { isQuiet: true, isStandalone: true },
      false,
      0,
    ],
    ["a crumb's Link", {}, true, 0],
  ] as const)(
    "%s draws the line its author wrote, else its rule's",
    (_name, props, inCrumb, rest) => {
      const h = open();
      const id = h.place("Link", props)!;
      if (inCrumb) {
        h.place("Breadcrumbs");
        into(h, id, h.ofType("Breadcrumb")[0]!.sourceId as NodeId);
      }
      const line = () => h.words("Link")[0]!.decoration ?? 0;
      expect(line()).toBe(rest);
      for (const [value, drawn] of [
        ["underline", 1],
        ["line-through", 4],
        ["none", 0],
      ] as const) {
        h.style(id, { textDecoration: value });
        expect(line()).toBe(drawn);
        expect(authoredStyle(h.root, h.ofType("Link")[0]!)).toMatchObject({
          textDecoration: value,
        });
      }
    },
  );

  it.each(
    ["XS", "S", "M", "L", "XL"].flatMap((size) =>
      [3, 12].map((badge) => [size, badge] as const),
    ),
  )(
    "a %s ActionButton's count %i is drawn at its badge's own padding and in its middle",
    (size, badge) => {
      const h = open();
      h.place("ActionButton", { badge, size });
      const [text] = h.words("Badge");
      const count = h.ofType("Badge")[0]!;
      const { width, height } = h.root.getGeometry([count.id]).get(count.id)!;
      const padding = Number(count.visual.paddingX);
      // (One digit has none — a square; more take S2 `edge-to-text`. Not the Badge rule's 9.)
      expect(padding < 9).toBe(true);
      // (The digits are an item as wide as they are, centred in the row — `flexWordsPlace`.)
      expect(text!.paddingLeft).toBeGreaterThanOrEqual(padding - 0.01);
      expect(text!.paddingLeft! + text!.maxWidth! / 2).toBeCloseTo(
        width / 2,
        3,
      );
      // (Its line is its height: the rule's 16 px line started at the top of a 12 px badge.)
      expect(text!.lineHeight).toBeCloseTo(height, 1);
      expect(text!.paddingTop).toBeCloseTo(0, 1);
    },
  );

  it("a line height its author wrote is the one the Canvas draws", () => {
    const h = open();
    const id = h.place("Badge")!;
    h.style(id, { lineHeight: "2" });
    const { visual } = h.ofType("Badge")[0]!;
    expect(h.words("Badge")[0]!.lineHeight).toBeCloseTo(
      2 * Number(visual.fontSize),
      1,
    );
  });
});

/**
 * 2026-12-29 — a rule that states a size and no weight (`inheritsFont: "weight"`): the DOM inherits the
 * page's, the Canvas drew and measured the words at a fixed 400.
 */
describe("a weight the rule does not state is the nearest ancestor's", () => {
  const BODY = "project:node:home-body" as NodeId;
  const weights = (h: ReturnType<typeof open>, type: string) => [
    ...new Set(h.words(type).map((text) => text.fontWeight ?? 400)),
  ];

  it.each([
    ["ProgressBar", "ProgressBarValue"],
    ["Meter", "MeterValue"],
    ["Slider", "SliderOutput"],
    ["StatusLight", "StatusLight"],
  ])("%s: the page's, then its own, and back", (type, part) => {
    const h = open();
    const id = h.place(type)!;
    expect(weights(h, part)).toEqual([400]);
    h.style(BODY, { fontWeight: "700" });
    expect(weights(h, part)).toEqual([700]);
    h.style(id, { fontWeight: "300" });
    expect(weights(h, part)).toEqual([300]);
    h.workspace.undo();
    expect(weights(h, part)).toEqual([700]);
    h.workspace.undo();
    expect(weights(h, part)).toEqual([400]);
  });

  it("a calendar's days take it; its weekday row keeps its own", () => {
    const h = open();
    h.place("Calendar");
    expect(weights(h, "CalendarGrid").sort()).toEqual([400, 700]);
    h.style(BODY, { fontWeight: "800" });
    expect(weights(h, "CalendarGrid").sort()).toEqual([700, 800]);
  });

  it("a frame between them is nearer than the page", () => {
    const h = open();
    const frame = h.place("frame")!;
    const light = h.place("StatusLight")!;
    h.workspace.execute(
      moveNodes({
        ids: [light],
        parent: { kind: "node", id: frame },
        newId: h.workspace.newId,
      }),
    );
    h.style(BODY, { fontWeight: "700" });
    h.style(frame, { fontWeight: "500" });
    expect(weights(h, "StatusLight")).toEqual([500]);
  });

  it("a picker's days are not on the page: they keep the document's", () => {
    const h = open();
    const id = h.place("DatePicker", { isOpen: true })!;
    h.style(BODY, { fontWeight: "800" });
    expect(weights(h, "CalendarGrid").sort()).toEqual([400, 700]);
    expect(id).toBeDefined();
  });
});
