/**
 * A Text with no font of its own takes its parent's by CSS inheritance (S2 `Text`, `s2TextInheritsFont.test.ts`). The record carries the
 * inherited size as a desktop px number for the Canvas; the DOM must not write it inline — an inline `14px`
 * stays desktop on a touch device while the parent's `var(--catalog-token-text-sm)` grows (ADR-295 후속).
 */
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

/** The inline style of each element whose class list holds `className`. */
const stylesOf = (markup: string, className: string) =>
  [...markup.matchAll(/<[^>]*?>/g)]
    .map((tag) => tag[0])
    .filter((tag) =>
      new RegExp(`class="(?:[^"]* )?${className}(?: [^"]*)?"`).test(tag),
    )
    .map((tag) => /\sstyle="([^"]*)"/.exec(tag)?.[1] ?? "");

const inline = (markup: string, className: string) =>
  [...markup.matchAll(/<[^>]*?>/g)]
    .map((tag) => tag[0])
    .filter((tag) =>
      new RegExp(`class="(?:[^"]* )?${className}(?: [^"]*)?"`).test(tag),
    )
    .map((tag) => /\sstyle="([^"]*)"/.exec(tag)?.[1] ?? "");

describe("an inherited font is not written inline", () => {
  it.each(["TextField", "CheckboxGroup", "StepList"])(
    "%s: a Text's inherited size and line are left to CSS",
    async (type) => {
      const app = await open(type);
      const texts = inline(app.markup(), "react-aria-Text");
      expect(texts.length).toBeGreaterThan(0);
      for (const style of texts) {
        expect(style).not.toMatch(/font-size:\d+(\.\d+)?px/);
        expect(style).not.toMatch(/line-height:\d/);
      }
    },
  );

  it("Timeline: a title's size is inherited (the date's step is the rule's px)", async () => {
    const app = await open("Timeline");
    const titles = [
      ...app.markup().matchAll(/<[^>]*timelineitem__title[^>]*>/g),
    ];
    expect(titles.length).toBeGreaterThan(0);
    for (const [tag] of titles) {
      expect(tag).not.toMatch(/font-size:\d/);
      expect(tag).not.toMatch(/line-height:\d/);
    }
  });

  it("a Text with its own size keeps it", async () => {
    const app = await open("ActionBar");
    for (const style of inline(app.markup(), "react-aria-Text"))
      expect(style).toContain("font-size:var(--catalog-token-text-sm)");
  });
});

describe("a field button's square follows the device set", () => {
  it.each(["NumberField", "ComboBox"])("%s", async (type) => {
    const app = await open(type);
    const buttons = [
      ...app.markup().matchAll(/<button[^>]*data-field-button[^>]*>/g),
    ];
    expect(buttons.length).toBeGreaterThan(0);
    for (const [tag] of buttons) {
      expect(tag).toContain("width:var(--catalog-token-size-field-button-M)");
      expect(tag).toContain("height:var(--catalog-token-size-field-button-M)");
    }
  });
});

describe("a multi-line field box follows the device set", () => {
  it.each(["TextArea", "TokenField"])(
    "%s: the box's top and bottom padding is the one-line Input's centring formula",
    async (type) => {
      const app = await open(type);
      const [box] = stylesOf(app.markup(), "react-aria-FieldBox");
      const centre =
        "calc((var(--catalog-token-size-height-M) - var(--text-sm) * var(--text-sm--line-height) - 2 * var(--border-width-thick)) / 2)";
      expect(box).toContain(`padding-top:${centre}`);
      expect(box).toContain(`padding-bottom:${centre}`);
    },
  );

  it("TextArea: the `<textarea>` in the box is rows × the device line", async () => {
    const app = await open("TextArea");
    const [tag] = [...app.markup().matchAll(/<textarea[^>]*>/g)].map(
      (m) => m[0],
    );
    expect(tag).toContain(
      "height:calc(3 * var(--catalog-token-text-sm) * var(--catalog-token-text-sm--line-height))",
    );
  });
});

describe("a control's floor and cell height follow the device set", () => {
  it("OtpInput: the cells' row is the control height (the Canvas lays the same out)", async () => {
    const app = await open("OtpInput");
    const control = /<div[^>]*data-otp-control=""[^>]*>/.exec(app.markup())![0];
    expect(control).toContain("height:var(--catalog-token-size-height-M)");
  });

  it("OtpInput: the row is as wide as its square cells (a touch device grows the height, so the width too)", async () => {
    const app = await open("OtpInput");
    const control = /<div[^>]*data-otp-control=""[^>]*>/.exec(app.markup())![0];
    expect(control).toContain(
      "width:calc(6 * var(--catalog-token-size-height-M) + 5 * var(--spacing-xs))",
    );
  });

  it("OtpInput: another code length is that many cells wide", async () => {
    const app = await open("OtpInput");
    app.workspace.execute(
      setFields({
        targets: [app.workspace.itemOfRecord(app.of("OtpInput").id)!.target],
        props: { maxLength: { kind: "set", value: 4 as never } },
      }),
    );
    const control = /<div[^>]*data-otp-control=""[^>]*>/.exec(app.markup())![0];
    expect(control).toContain(
      "width:calc(4 * var(--catalog-token-size-height-M) + 3 * var(--spacing-xs))",
    );
  });

  it("Pagination: a page button's square minimum is the control height", async () => {
    const app = await open("Pagination");
    const buttons = [
      ...app.markup().matchAll(/<button[^>]*min-width[^>]*>/g),
    ].map((m) => m[0]);
    expect(buttons.length).toBeGreaterThan(0);
    for (const tag of buttons)
      if (/min-width:\d/.test(tag))
        throw new Error(`literal min-width stays: ${tag}`);
    expect(
      buttons.some((tag) =>
        tag.includes("min-width:var(--catalog-token-size-height-M)"),
      ),
    ).toBe(true);
  });
});

describe("Breadcrumbs: the label ↔ separator gap follows the device set", () => {
  it.each([
    ["S", "text-xs"],
    ["M", "text-sm"],
    ["L", "text-base"],
  ])(
    "%s: the crumb's gap is its font's text-to-visual formula",
    async (size, font) => {
      const app = await open("Breadcrumbs");
      app.set("Breadcrumbs", "size", size);
      const crumbs = [
        ...app.markup().matchAll(/<li[^>]*react-aria-Breadcrumb"[^>]*>/g),
      ].map((m) => m[0]);
      expect(crumbs.length).toBeGreaterThan(0);
      for (const tag of crumbs) {
        expect(tag).not.toMatch(/column-gap:\d/);
        if (size !== "M")
          expect(tag).toContain(
            `column-gap:calc(var(--catalog-token-${font}) *`,
          );
      }
    },
  );
});

describe("DateRangePicker: the dash's line follows the device set", () => {
  it.each(["XS", "S", "M"])("%s", async (size) => {
    install();
    const app = await open("DateRangePicker");
    app.set("DateRangePicker", "size", size);
    const [dash] = [
      ...app.markup().matchAll(/<span[^>]*aria-hidden="true"[^>]*>–/g),
    ].map((m) => m[0]);
    expect(dash).toBeDefined();
    // A unitless number would stay the desktop ratio on a touch device.
    expect(dash).not.toMatch(/line-height:\d/);
    expect(dash).toMatch(/line-height:calc\(/);
  });
});
