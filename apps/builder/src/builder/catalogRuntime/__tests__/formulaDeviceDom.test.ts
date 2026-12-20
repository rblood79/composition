import "fake-indexeddb/auto";
import { afterEach, describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { renderCatalogDom } from "../domBinding";
import { setFields } from "../../../../../../packages/shared/src/catalog/commands";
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
  return { of, set, markup };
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
    expect(control).toContain(`width:${scaled(212)}`);
  });

  it("an outline button keeps the formula less its border", async () => {
    install();
    const app = await open("Button");
    app.set("Button", "fillStyle", "outline");
    const [button] = stylesOf(app.markup(), "react-aria-Button");
    expect(button).toContain(`padding-left:calc(${scaled(11)} - 2px)`);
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
});
