import "fake-indexeddb/auto";
import { afterEach, describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { renderCatalogDom } from "../domBinding";
import {
  detachInstances,
  setFields,
} from "../../../../../../packages/shared/src/catalog/commands";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type {
  EntryId,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { setActiveDesignSystem } from "../../../../../../packages/shared/src/catalog/designSystem/active";
import { FORMULA_DESIGN_SYSTEM } from "../../../../../../packages/shared/src/catalog/designSystem/formula";
import { hydrateDesignSystem } from "../../../../../../packages/shared/src/catalog/designSystem/hydrate";
import { SPECTRUM2_DESIGN_SYSTEM } from "../../../../../../packages/shared/src/catalog/designSystem/spectrum2";
import {
  createThemeDefinition,
  DEFAULT_THEME_PRESET,
} from "@composition/shared";
import { resolveThemeSnapshot } from "../../../../../../packages/shared/src/catalog/runtime/resolveThemeSnapshot";
import { installThemeMaps } from "../../../../../../packages/shared/src/catalog/runtime/themeMaps";
import { DEFAULT_BASE_TYPOGRAPHY } from "../../fonts/customFonts";
import { CATALOG_TOAST_SKIN } from "../../../../../../packages/shared/src/components/ToastRegion.lazy";
import { catalogOtpInputLayout } from "../../../../../../packages/shared/src/catalog/runtime/otpInputLayout";
import { catalogPaletteInsertCommand } from "../paletteInsert";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

/**
 * Under the X set the DOM writes every length the set computed as its device formula — a touch device grows it
 * as it grows the control around it. The DOM writes some sides inline from the record's desktop px (a field
 * box, a card section, a group gap): those carry the formula too.
 */
const BODY = "project:node:home-body" as NodeId;
/** `scaledLengthRef(n)` as CSS. */
const scaled = (px: number) =>
  `calc(var(--catalog-token-size-unit) * ${px} / 1)`;

async function open(type: string) {
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:device-dom" as EntryId<"project">,
        name: "device dom",
      }),
      await buildCodeCatalogLibrary(),
    ),
    new CatalogStorage(indexedDB, `device-dom-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1200, height: 900 },
      autosaveSchedule: () => {},
    },
  );
  const command = catalogPaletteInsertCommand(
    {
      graph: workspace.runtime.graph,
      get records() {
        return workspace.root.domInputs;
      },
      selection: () => [],
      itemOfRecord: (identity: string) => workspace.itemOfRecord(identity),
      pageContent: () => ({ kind: "node" as const, id: BODY }),
      newId: workspace.newId,
    },
    type,
  );
  if (!command) throw new Error(`no place for ${type}`);
  workspace.execute(command);
  const of = (name: string) =>
    [...workspace.root.domInputs.values()].filter(
      (record) => workspace.root.typeOf(record) === name,
    )[0]!;
  const set = (name: string, key: string, value: string) =>
    workspace.execute(
      setFields({
        targets: [workspace.itemOfRecord(of(name).id)!.target],
        props: { [key]: { kind: "set", value } },
      }),
    );
  const markup = () =>
    renderToStaticMarkup(renderCatalogDom(workspace.root, of(type).id));
  /** The Canvas record of the OtpInput's control (the node that draws the cells). */
  const laidControl = () =>
    [...workspace.root.canvasInputs.values()].find(
      (record) => typeof record.derivedProps?._otpLength === "number",
    );
  return { of, set, markup, laidControl, root: workspace.root, workspace };
}

const install = () => {
  const result = hydrateDesignSystem(
    JSON.parse(JSON.stringify(FORMULA_DESIGN_SYSTEM)),
  );
  if (!result.ok) throw new Error("design system invalid");
  setActiveDesignSystem(result.set);
  installThemeMaps(
    resolveThemeSnapshot(
      createThemeDefinition("t", "T", DEFAULT_THEME_PRESET),
      { baseTypographySeed: DEFAULT_BASE_TYPOGRAPHY, designSystem: result.set },
    ),
  );
};

afterEach(() => {
  setActiveDesignSystem(SPECTRUM2_DESIGN_SYSTEM);
  installThemeMaps(null);
});

/** A literal as a RegExp source. */
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The inline style of each element whose class list holds `className`. */
const stylesOf = (markup: string, className: string) =>
  [...markup.matchAll(/<[^>]*?>/g)]
    .map((tag) => tag[0])
    .filter((tag) =>
      new RegExp(`class="(?:[^"]* )?${className}(?: [^"]*)?"`).test(tag),
    )
    .map((tag) => /\sstyle="([^"]*)"/.exec(tag)?.[1] ?? "");

describe("the X set's DOM lengths follow the device set", () => {
  it("a field box: its sides and its gap", async () => {
    install();
    const app = await open("NumberField");
    const [box] = stylesOf(app.markup(), "react-aria-FieldBox");
    // px − 2 (the field's thick edge) · py − 2 · py
    expect(box).toContain(`padding-left:${scaled(9)}`);
    expect(box).toContain(`padding-right:${scaled(5)}`);
    expect(box).toContain(`column-gap:${scaled(7)}`);
  });

  it("a Card's sections: the size's and the density's spacing", async () => {
    install();
    const app = await open("Card");
    app.set("Card", "size", "L");
    for (const style of stylesOf(app.markup(), "react-aria-Footer"))
      expect(style).toContain(`padding-left:${scaled(18)}`);
    app.set("Card", "density", "compact");
    const footers = stylesOf(app.markup(), "react-aria-Footer");
    expect(footers.length).toBeGreaterThan(0);
    for (const style of footers)
      expect(style).toContain(`padding-left:${scaled(14)}`);
  });

  it("a button group's gap", async () => {
    install();
    const app = await open("ButtonGroup");
    // (the group element itself — its buttons carry their own gaps)
    const group = () => /<div[^>]*role="group"[^>]*>/.exec(app.markup())![0];
    // (a group with no size written — the renderer's own gap)
    expect(group()).toContain(`column-gap:${scaled(7)}`);
    for (const [size, gap] of [
      ["M", 7],
      ["L", 8],
    ] as const) {
      app.set("ButtonGroup", "size", size);
      expect(group(), size).toContain(`column-gap:${scaled(gap)}`);
    }
  });

  it("an OtpInput's box: the cell's height and the width by the same unit", async () => {
    install();
    const app = await open("OtpInput");
    const control = /<div[^>]*data-otp-control=""[^>]*>/.exec(app.markup())![0];
    expect(control).toContain(`height:${scaled(36)}`);
    // six square cells of the set's H, py apart: 6 × 36 + 5 × 8 (the template's 212 is the default set's)
    expect(control).toContain(`width:${scaled(256)}`);
    // (the Canvas lays the same width out)
    expect(app.laidControl()?.fillLayout?.width).toBe("256px");
  });

  it("an OtpInput control's authored width stays", () => {
    install();
    const node = (sizing: object) =>
      ({
        derivedProps: { _otpLength: 6 },
        visual: { width: 212 },
        sizing,
      }) as unknown as Parameters<typeof catalogOtpInputLayout>[0];
    expect(catalogOtpInputLayout(node({}))?.width).toBe("256px");
    expect(catalogOtpInputLayout(node({ width: 300 }))?.width).toBeUndefined();
  });

  it("an OtpInput under the default set is the template's width on a desktop (6 × 32 + 5 × 4 = 212), written as its cells' row", async () => {
    const app = await open("OtpInput");
    const control = /<div[^>]*data-otp-control=""[^>]*>/.exec(app.markup())![0];
    expect(control).toContain(
      "width:calc(6 * var(--catalog-token-size-height-M) + 5 * var(--spacing-xs))",
    );
    expect(control).not.toContain("width:212px");
  });

  it("an outline button keeps the formula padding — its border adds to the width (no border comes off)", async () => {
    install();
    const app = await open("Button");
    app.set("Button", "fillStyle", "outline");
    const [button] = stylesOf(app.markup(), "react-aria-Button");
    expect(button).toContain(`padding-left:${scaled(11)}`);
    expect(button).not.toContain("- 2px)");
  });

  it("a Tag list's chip gap", async () => {
    install();
    const app = await open("TagGroup");
    const [wrapper] = stylesOf(app.markup(), "tag-list-wrapper");
    expect(wrapper).toContain(scaled(7));
    expect(wrapper).not.toContain("gap:7px");
  });

  it("the toast region's distances (the default set's stay px)", () => {
    const style = () =>
      CATALOG_TOAST_SKIN.boxStyle!("info") as Record<string, string>;
    expect(style()["--catalog-toast-block"]).toBe("12px");
    install();
    expect(style()["--catalog-toast-block"]).toBe(scaled(7));
    expect(style()["--catalog-toast-body-gap"]).toBe(scaled(7));
    expect(style()["--catalog-toast-room"]).toBe(
      `calc(2 * ${scaled(7)} + var(--catalog-token-size-height-M))`,
    );
  });

  it("a Step's · a Timeline item's room: the fixed mark plus the set's gap, and its end room", async () => {
    install();
    const steps = await open("StepList");
    const [step] = stylesOf(steps.markup(), "react-aria-Step");
    // (M: the 16 mark + py 7 under the label · py 7 to the next step)
    expect(step).toContain(`padding-bottom:calc(16px + ${scaled(7)})`);
    expect(step).toContain(`padding-right:${scaled(7)}`);
    const timeline = await open("Timeline");
    const [item] = stylesOf(timeline.markup(), "react-aria-TimelineItem");
    // (M: the 12 mark + py 7 · H / 2 to the next item)
    expect(item).toContain(`padding-left:calc(12px + ${scaled(7)})`);
    expect(item).toContain(`padding-bottom:${scaled(16)}`);
  });

  it("a Step's · a Timeline item's line keeps its gap to the mark and its minimum as device lengths", async () => {
    install();
    const steps = await open("StepList");
    const stepMarkup = steps.markup();
    const [step] = stylesOf(stepMarkup, "react-aria-Step");
    // (M, horizontal: the 16 mark + the line's gap 4 on both ends + its 16 minimum)
    expect(step).toContain(
      `min-width:calc(16px + ${scaled(4)} * 2 + ${scaled(16)})`,
    );
    const [track] = stylesOf(stepMarkup, "step-track");
    expect(track).toContain(`left:calc(16px + ${scaled(4)})`);
    expect(track).toContain(`right:${scaled(4)}`);
    const timeline = await open("Timeline");
    const [connector] = stylesOf(timeline.markup(), "timeline-connector");
    // (M, vertical: the line starts the gap under the 12 mark and ends the gap over the next one)
    expect(connector).toMatch(
      new RegExp(`top:calc\\([\\d.]+px \\+ ${escape(scaled(4))}\\)`),
    );
    expect(connector).toMatch(
      new RegExp(`bottom:calc\\(${escape(scaled(4))} - [\\d.]+px\\)`),
    );
  });

  it("the default set's Step · Timeline line stays px", async () => {
    const steps = await open("StepList");
    const stepMarkup = steps.markup();
    expect(stylesOf(stepMarkup, "react-aria-Step")[0]).toContain(
      "min-width:40px",
    );
    expect(stylesOf(stepMarkup, "step-track")[0]).toContain("right:4px");
    const timeline = await open("Timeline");
    expect(stylesOf(timeline.markup(), "timeline-connector")[0]).not.toContain(
      "calc(",
    );
  });

  it("a multi-line box centres its line as the one-line Input does", async () => {
    install();
    for (const type of ["TextArea", "TokenField"]) {
      const app = await open(type);
      const [box] = stylesOf(app.markup(), "react-aria-FieldBox");
      expect(box, type).toContain(
        "padding-top:calc((var(--catalog-token-size-height-M) - var(--text-sm) * var(--text-sm--line-height) - 2 * var(--border-width-thick)) / 2)",
      );
    }
  });

  it("a palette M Card follows its density, and its image starts where the sections do", async () => {
    install();
    // (UserCard is `spacious`: (32 + 8) / 2)
    const app = await open("UserCard");
    const markup = renderToStaticMarkup(
      renderCatalogDom(app.root, app.of("Card").id),
    );
    const [content] = stylesOf(markup, "react-aria-Content");
    expect(content).toContain(`padding-left:${scaled(20)}`);
    expect(markup).toContain(`margin-left:${scaled(20)}`);
  });

  it("a palette M Card under the default set keeps 16 at every density", async () => {
    const app = await open("UserCard");
    const markup = renderToStaticMarkup(
      renderCatalogDom(app.root, app.of("Card").id),
    );
    const [content] = stylesOf(markup, "react-aria-Content");
    expect(content).toContain("padding-left:16px");
    expect(markup).toContain("margin-left:16px");
  });

  it("a multi-line box under the default set centres its line too (the Input's S2 formula, not its desktop 5px)", async () => {
    const app = await open("TextArea");
    const [box] = stylesOf(app.markup(), "react-aria-FieldBox");
    expect(box).toContain(
      "padding-top:calc((var(--catalog-token-size-height-M) - var(--text-sm) * var(--text-sm--line-height) - 2 * var(--border-width-thick)) / 2)",
    );
  });

  it("a Gantt's header and tree cells — a pinned column's copy of the record keeps the formula", async () => {
    install();
    const app = await open("Gantt");
    const markup = app.markup();
    for (const cls of ["react-aria-Column", "react-aria-Cell"])
      for (const style of stylesOf(markup, cls)) {
        expect(style, cls).not.toMatch(/padding-top:\d+(\.\d+)?px/);
        expect(style, cls).toContain(`padding-top:${scaled(7)}`);
      }
  });

  it("a TreeItem standing on its own", async () => {
    install();
    const app = await open("TreeItem");
    const [row] = stylesOf(app.markup(), "react-aria-TreeItem");
    expect(row).toContain(`padding-left:${scaled(11)}`);
    expect(row).toContain(`padding-top:${scaled(7)}`);
    expect(row).toContain(`column-gap:${scaled(7)}`);
  });

  it("under the default set too: a Gantt's cells keep the refs their record had", async () => {
    const app = await open("Gantt");
    for (const style of stylesOf(app.markup(), "react-aria-Cell"))
      expect(style).toContain(`min-height:${scaled(40)}`);
  });

  it("a text bound to a value keeps its token variables", async () => {
    const app = await open("ActionBar");
    const texts = stylesOf(app.markup(), "react-aria-Text");
    expect(texts.length).toBeGreaterThan(0);
    for (const style of texts)
      expect(style).toContain("font-size:var(--catalog-token-text-sm)");
  });
});

/**
 * The spacing a library origin's template nodes hold is the owner rule's `originSpacing`: the set's formula
 * reaches both consumers, and the default set keeps the values the templates had.
 */
describe("a library origin's spacing is the set's", () => {
  const nodes = (app: Awaited<ReturnType<typeof open>>, template: string) =>
    [...app.root.domInputs.values()].filter((record) =>
      record.id.endsWith(`::lib:template:${template}`),
    );
  // (a closed popup's content is not in its owner's markup — the node drawn on its own)
  const drawn = (app: Awaited<ReturnType<typeof open>>, id: string) =>
    renderToStaticMarkup(renderCatalogDom(app.root, id as NodeId));

  it("a DatePicker popup: H / 2 on every side, as the device formula", async () => {
    install();
    const app = await open("DatePicker");
    const [dialog] = nodes(app, "component-datepicker__dialog");
    expect(dialog!.visual).toMatchObject({
      paddingTop: 16,
      paddingRight: 16,
      paddingBottom: 16,
      paddingLeft: 16,
    });
    const [style] = stylesOf(drawn(app, dialog!.id), "react-aria-Dialog");
    for (const side of ["top", "right", "bottom", "left"])
      expect(style).toContain(`padding-${side}:${scaled(16)}`);
  });

  it("a layout gap goes inline as the formula too", async () => {
    install();
    const app = await open("Popover");
    const [region] = nodes(app, "component-popover__content-region");
    expect(region!.layout.rowGap).toBe("7px");
    expect(drawn(app, region!.id)).toContain(`row-gap:${scaled(7)}`);
  });

  it("a Tag's glyph gaps follow its size", async () => {
    install();
    const app = await open("TagGroup");
    const [content] = nodes(app, "component-tag-item-default__content");
    expect(content!.visual.gap).toBe(7);
  });

  it("the default set keeps the templates' values", async () => {
    const picker = await open("DatePicker");
    expect(
      nodes(picker, "component-datepicker__dialog")[0]!.visual,
    ).toMatchObject({ paddingTop: 24, paddingLeft: 16 });
    const popover = await open("Popover");
    expect(
      nodes(popover, "component-popover__content-region")[0]!.layout.rowGap,
    ).toBe("12px");
    const tags = await open("TagGroup");
    expect(
      nodes(tags, "component-tag-item-default__content")[0]!.visual.gap,
    ).toBe(4);
  });
});

/**
 * A copy of a template (Detach · unlock) keeps the set's length token in the document, so that token is in
 * every set's library: the project opens under another set (`DANGLING_TOKEN` otherwise).
 */
describe("a copy made under X opens under another set", () => {
  it.each(["DatePicker", "Toast", "NavigationMenu", "FullscreenDialog"])(
    "a detached %s",
    async (type) => {
      install();
      const app = await open(type);
      const graph = app.workspace.runtime.graph;
      app.workspace.execute(
        detachInstances({
          ids: [
            ...(graph.getEntry(BODY) as unknown as { children: NodeId[] })
              .children,
          ],
          newId: app.workspace.newId,
        }),
      );
      const document = graph.exportDocument();
      expect(JSON.stringify(document)).toContain("lib:token:length_size_unit_");

      setActiveDesignSystem(SPECTRUM2_DESIGN_SYSTEM);
      installThemeMaps(null);
      const library = await buildCodeCatalogLibrary();
      expect(() => new CatalogGraph(document, library)).not.toThrow();
    },
  );
});
