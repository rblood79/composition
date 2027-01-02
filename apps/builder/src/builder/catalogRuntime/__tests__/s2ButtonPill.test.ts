// @vitest-environment jsdom
/**
 * S2 Button shape (2026-10-28 — 사용자 「Button 모서리를 S2 처럼 완전히 둥글게」): S2 `Button` is
 * `control({shape: 'pill'})` (Button.tsx) — a pill at every size. A field's own buttons are not S2
 * Buttons (Picker trigger · NumberField steppers · ComboBox · DatePicker · SearchField field
 * buttons keep the field's corner), but here they are instances of the Button origin, whose rule
 * owns their shape (ADR-253). So the Button rule says both: pill, and — for a button a field owns
 * (`fieldButton`, presence) — the size's former corner. DOM `data-field-button`, Canvas the same
 * rule's `containerVariants`.
 */
import "fake-indexeddb/auto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { insertNodes } from "../../../../../../packages/shared/src/catalog/commands";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type {
  NodeEntry,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { getSkiaNode } from "../../workspace/canvas/skia/useSkiaNode";
import { bindCatalogCanvas } from "../canvasBinding";
import { renderCatalogDom } from "../domBinding";
import { catalogPaletteDefinitionId } from "../paletteInsert";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

const OWNER = "project:node:owner" as NodeId;

async function open(
  type: string,
  size: string,
  bindingId = "button",
  props: Record<string, string> = {},
  // (An unlocked Library: its origins' template nodes are project copies — `project:node:` ids.)
  unlocked = false,
) {
  const library = await buildCodeCatalogLibrary();
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:button-pill" as const,
        name: "Button pill",
      }),
      library,
    ),
    new CatalogStorage(indexedDB, `button-pill-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1000, height: 800 },
      autosaveSchedule: () => {},
    },
  );
  // (S2 Menu has no XS: a stored document may — written past the new-value check, as a file has it.)
  const seed = type === "Menu" && size === "XS" ? workspace.root : workspace;
  seed.execute(
    insertNodes({
      parent: { kind: "node", id: "project:node:home-body" as NodeId },
      entries: [
        {
          kind: "node",
          id: OWNER,
          // (A Library-only origin — the FieldButton — by its definition id.)
          definitionId: type.startsWith("lib:definition:")
            ? type
            : catalogPaletteDefinitionId(library, type),
          children: [],
          // (No size: a component that takes none — the Dialog.)
          props: Object.fromEntries(
            Object.entries({ ...(size ? { size } : {}), ...props }).map(
              ([key, value]) => [key, { kind: "set", value }],
            ),
          ),
          visual: {},
          sizing: {},
          descendantOverrides: [],
        } as NodeEntry,
      ],
      rootIds: [OWNER],
      newId: workspace.newId,
    }),
  );
  if (unlocked) workspace.setLibraryUnlocked(true);
  const root = workspace.root;
  const owner = [...root.domInputs.values()].find(
    (item) => item.sourceId === OWNER,
  )!;
  // The owner's own buttons (a picker's calendar nav buttons are the calendar's — not counted; a
  // Pagination's step buttons take the same slot names since ADR-335 and are its own).
  const buttons = [...root.domInputs.values()].filter(
    (item) =>
      item.bindingId === bindingId &&
      (type === "Pagination" ||
        (item.props.slot !== "previous" && item.props.slot !== "next")) &&
      // (Its records: the owner itself, or a position under it — the identity names the owner.)
      item.id.includes(OWNER),
  );
  const html = renderToStaticMarkup(renderCatalogDom(root, owner.id));
  const canvas = bindCatalogCanvas(root, root.pageRootRecords());
  const radii = buttons.map((button) => {
    const value = (
      getSkiaNode(button.id) as unknown as {
        box?: { borderRadius?: number | number[] };
      }
    ).box?.borderRadius;
    return value ?? null;
  });
  // ADR-295 후속: the Canvas border of each button (S2 field buttons draw none).
  const borders = buttons.map((button) => {
    const node = getSkiaNode(button.id) as unknown as {
      box?: { strokeWidth?: number; strokeColor?: unknown };
    };
    return node.box?.strokeColor ? (node.box.strokeWidth ?? 0) : 0;
  });
  const strokeColors = buttons.map((button) => {
    const node = getSkiaNode(button.id) as unknown as {
      box?: { strokeColor?: readonly number[] };
    };
    return node.box?.strokeColor ? Array.from(node.box.strokeColor) : null;
  });
  canvas.dispose();
  // (The document value — a closed overlay body has no Canvas node.)
  const visualRadii = buttons.map((button) => button.visual.radius ?? null);
  return {
    html,
    radii,
    visualRadii,
    borders,
    strokeColors,
    visualBorders: buttons.map((button) => button.visual.borderWidth),
    count: buttons.length,
  };
}

/**
 * Each field's own buttons' Canvas radius before the change (measured 2026-10-28 on this test's
 * `open`, the arrays are per button — a NumberField stepper's own corners stay its template's;
 * Select · NumberField at S · M · L · XL re-measured 2026-10-30 after the field box corner 7 · 8 · 9 ·
 * 10; NumberField steppers 4 · 4 since 2026-11-13 — S2 `inputButton` squares inside the box, the
 * template's corner like the ComboBox button). The change must leave every one as it was: each is its Button's own size corner (a ComboBox ·
 * date picker button is size S at every field size).
 * (2026-12-05 — 사용자 결정 「작은 차이 전부 S2」: the NumberField steppers' · ComboBox · date picker
 * buttons are S2 `controlBorderRadius('sm')` per size — L · XL 5, the Button rule's `sm-<size>` block,
 * no template corner.)
 */
const FIELD_BUTTON_RADII_BEFORE: ReadonlyArray<[string, string, unknown[]]> = [
  ["Select", "XS", [4]],
  ["Select", "S", [7]],
  ["Select", "M", [8]],
  ["Select", "L", [9]],
  ["Select", "XL", [10]],
  ["NumberField", "XS", [4, 4]],
  ["NumberField", "S", [4, 4]],
  ["NumberField", "M", [4, 4]],
  ["NumberField", "L", [5, 5]],
  ["NumberField", "XL", [5, 5]],
  ["ComboBox", "XS", [4]],
  ["ComboBox", "S", [4]],
  ["ComboBox", "M", [4]],
  ["ComboBox", "L", [5]],
  ["ComboBox", "XL", [5]],
  ["SearchField", "S", [null]],
  ["SearchField", "M", [null]],
  ["SearchField", "L", [null]],
  ["SearchField", "XL", [null]],
  ["DatePicker", "XS", [4]],
  ["DatePicker", "S", [4]],
  ["DatePicker", "M", [4]],
  ["DatePicker", "L", [5]],
  ["DatePicker", "XL", [5]],
  ["DateRangePicker", "XS", [4]],
  ["DateRangePicker", "S", [4]],
  ["DateRangePicker", "M", [4]],
  ["DateRangePicker", "L", [5]],
  ["DateRangePicker", "XL", [5]],
];

describe("S2 Button shape — a pill; a field's own button keeps its corner", () => {
  it.each(["accent", "negative"])(
    "%s outline static white: 실제 Canvas stroke가 layout의 2px와 글자색을 따른다",
    async (variant) => {
      const result = await open("Button", "M", "button", {
        variant,
        fillStyle: "outline",
        staticColor: "white",
      });
      expect(result.visualBorders).toEqual([2]);
      expect(result.borders).toEqual([2]);
      expect(result.strokeColors).toEqual([[1, 1, 1, 1]]);
    },
  );

  it.each(["S", "M", "L", "XL"])(
    "a Button at %s is a pill (Canvas 9999 · no data-field-button)",
    async (size) => {
      const { html, radii } = await open("Button", size);
      expect(radii).toEqual([9999]);
      expect(html).not.toContain("data-field-button");
    },
  );

  it.each(FIELD_BUTTON_RADII_BEFORE)(
    "%s at %s: its buttons keep their corner %j (Canvas) and carry data-field-button (DOM)",
    async (type, size, radii) => {
      const { html, radii: after } = await open(type, size);
      expect(after).toEqual(radii);
      expect(html).toContain("data-field-button=");
      // (The DOM: no inline corner over the sheet's `[data-field-button]` block — the rule's pill
      //  went inline and beat it in the Preview, 2026-10-30 live.)
      // (A SearchField's clear button is the circle — `full`, the test below.)
      for (const tag of html.match(
        /<button[^>]*data-field-button="(?!full-)[^>]*>/g,
      ) ?? [])
        expect(tag).not.toMatch(/border(-[a-z]+)*-radius:\s*9999px/);
    },
  );

  // 2026-12-05 (Codex 종료 리뷰): a FieldButton outside a field — its Library sample, a placed one —
  // is still S2's field button (`controlBorderRadius('sm')`), not the Button pill: its corner left the
  // template for the Button rule's `sm-<size>` block, which a field-less button reaches through the
  // FieldButton origin it collapses.
  it.each([
    ["S", 4],
    ["M", 4],
    ["L", 5],
    ["XL", 5],
  ] as const)(
    "a FieldButton on its own at %s keeps the sm corner %d",
    async (size, corner) => {
      for (const unlocked of [false, true]) {
        // (Unlocked, its record collapses the Library copy of the origin root — the original part id
        //  `catalogPartSource` gives decides; Codex 종료 리뷰 2026-12-05.)
        const { html, radii } = await open(
          "lib:definition:origin-component-fieldbutton",
          size,
          "button",
          {},
          unlocked,
        );
        expect(radii, `unlocked ${unlocked}`).toEqual([corner]);
        expect(html).toContain(`data-field-button="sm-${size}"`);
      }
    },
  );

  // 2026-12-06 (D3 작은 값 차이 — S2 `ClearButton.tsx` `borderRadius: 'full'`): a SearchField's
  // clear button is a circle at every size, not the size corner of the other field buttons.
  it.each(["S", "M", "L", "XL"])(
    "a SearchField's clear button at %s is a circle (Canvas 9999 · data-field-button=full-<size>)",
    async (size) => {
      const { html, radii } = await open("SearchField", size, "button", {
        value: "abc",
      });
      expect(radii).toEqual([9999]);
      expect(html).toContain(`data-field-button="full-${size}"`);
      // (The DOM's inline corner is the same circle as the sheet's `[data-field-button="full-<size>"]`.)
      const tag = html.match(
        new RegExp(`<button[^>]*data-field-button="full-${size}"[^>]*>`),
      )?.[0];
      expect(tag).toMatch(/border-radius:9999px/);
    },
  );

  // ADR-295 후속 — S2 field buttons draw no border (Picker `inputButton` · NumberField · ComboBox ·
  // DatePicker `borderStyle: 'none'`): the Canvas paints none, the DOM writes no inline border over
  // the sheet's `[data-field-button]` block (`border-width: 0`). The DOM zeroed every field button's
  // border by accident (an identity test on a wrapped record) while the Canvas drew 1px.
  it.each(["Select", "NumberField", "ComboBox", "DatePicker"])(
    "%s: its field buttons draw no border on either side",
    async (type) => {
      const { html, borders } = await open(type, "M");
      expect(
        borders.every((width) => width === 0),
        JSON.stringify(borders),
      ).toBe(true);
      for (const tag of html.match(/<button[^>]*data-field-button[^>]*>/g) ??
        [])
        expect(tag).not.toMatch(
          // (A Select trigger writes no inline width — the quiet underline is the sheet's; a button
          // whose record is 0 may write its 0.)
          type === "Select" ? /border-width/ : /border-width:\s*[1-9]/,
        );
    },
  );

  it("a filled Button outside a field has no border (S2)", async () => {
    const { borders } = await open("Button", "M");
    expect(borders).toEqual([0]);
  });

  // The Popover component's trigger (2026-10-30 — 사용자 「popover 컴포넌트의 클릭하는 버튼
  // border-radius: S, M, L 모두 8px」): its template Button's own `radius: 8` beats the pill.
  it.each(["S", "M", "L"])(
    "the Popover at %s: its trigger Button is 8 (Canvas · DOM)",
    async (size) => {
      const { html, radii } = await open("Popover", size);
      expect(radii).toEqual([8]);
      expect(html).toMatch(
        /class="[^"]*react-aria-Button[^"]*"[^>]*border-radius:8px/,
      );
    },
  );

  // The Menu component's trigger (2026-10-30 — 사용자 「menu 컴포넌트의 클릭하는 버튼
  // border-radius: 8px」): ActionButton으로 교체해도 template의 `radius: 8`을 유지한다.
  it.each(["XS", "S", "M", "L", "XL"])(
    "the Menu at %s: its trigger ActionButton is 8 (Canvas · DOM)",
    async (size) => {
      const { html, radii } = await open("Menu", size, "actionbutton");
      expect(radii).toEqual([8]);
      expect(html).toMatch(
        /class="[^"]*react-aria-ActionButton[^"]*"[^>]*border-radius:8px/,
      );
    },
  );

  // The Tooltip component's trigger (2026-10-30 — 사용자 「tooltip 의 버튼 border-radius 8px」).
  it.each(["S", "M", "L"])(
    "the Tooltip at %s: its trigger Button is 8 (Canvas · DOM)",
    async (size) => {
      const { html, radii } = await open("Tooltip", size);
      expect(radii).toEqual([8]);
      expect(html).toMatch(
        /class="[^"]*react-aria-Button[^"]*"[^>]*border-radius:8px/,
      );
    },
  );

  // ToggleButton (2026-10-30 — 사용자 「ToggleButton, ToggleButtonGroup S:7, M:8, L:9, XL:10」).
  it.each([
    ["S", 7],
    ["M", 8],
    ["L", 9],
    ["XL", 10],
  ] as const)("a ToggleButton at %s is %i (Canvas)", async (size, radius) => {
    const { radii } = await open("ToggleButton", size, "togglebutton");
    expect(radii).toEqual([radius]);
  });

  // ToggleButtonGroup (2026-10-30 — 「ToggleButtonGroup 에 border-radius 불필요, ToggleButton 에」):
  // the group box has no corner; its ToggleButtons keep theirs.
  it.each([
    ["S", 7],
    ["M", 8],
    ["L", 9],
    ["XL", 10],
  ] as const)(
    "a ToggleButtonGroup at %s: no corner of its own, its ToggleButtons %i",
    async (size, radius) => {
      const group = await open("ToggleButtonGroup", size, "togglebuttongroup");
      expect(group.count).toBe(1);
      expect(group.radii.every((value) => !value)).toBe(true);
      const { radii } = await open("ToggleButtonGroup", size, "togglebutton");
      expect(radii.length).toBeGreaterThan(0);
      expect(radii.every((value) => value === radius)).toBe(true);
    },
  );

  // Pagination's page buttons (2026-10-30 — 사용자 「pagination 의 button S:7, M:8, L:9, XL:10」). Since
  // 2026-11-14 they are S2 action controls — quiet ActionButtons (2026-11-19: the numbers too, in an
  // ActionButtonGroup — shadcn's page links) — whose own rule gives that corner at the Pagination's size
  // (it reaches them): no Button, no `data-field-button`.
  it.each([
    ["S", 7],
    ["M", 8],
    ["L", 9],
    ["XL", 10],
  ] as const)(
    "the Pagination at %s: its page · step buttons are %i",
    async (size, radius) => {
      // (Previous · 1 2 3 · last · Next — the first page button is hidden on the Canvas.)
      const buttons = await open("Pagination", size, "actionbutton");
      expect(buttons.radii.filter((value) => value != null)).toEqual(
        Array(6).fill(radius),
      );
      expect(buttons.html).not.toMatch(/data-field-button/);
    },
  );

  // Dialog · Popover bodies (2026-10-30 — 사용자 「dialog · popover border-radius: size 상관없이 16px」).
  it.each([
    ["Dialog", "dialog", [""], 16],
    ["Popover", "popover", ["S", "M", "L"], 10],
  ] as const)(
    "the %s body keeps its reference radius at every size",
    async (type, binding, sizes, radius) => {
      for (const size of sizes) {
        const { visualRadii, count } = await open(type, size, binding);
        expect(count).toBe(1);
        expect(visualRadii).toEqual([radius]);
      }
    },
  );

  it("the generated sheet: sizes are pills, and a field's button takes the size's corner after them", () => {
    const css = readFileSync(
      resolve(
        __dirname,
        "../../../../../../packages/shared/src/components/styles/generated/Button.css",
      ),
      "utf8",
    );
    const sizeBlock = css.indexOf('.react-aria-Button[data-size="M"]');
    // (ADR-297 Phase 3c: the field-button corner is the Button's state tree — value condition `fieldButton`)
    const fieldBlock = css.indexOf(
      '.react-aria-Button.react-aria-Button:where([data-field-button="M"])',
    );
    expect(sizeBlock).toBeGreaterThan(-1);
    expect(fieldBlock).toBeGreaterThan(sizeBlock);
    expect(css.slice(sizeBlock, css.indexOf("}", sizeBlock))).toContain(
      "border-radius: var(--catalog-token-radius-full)",
    );
    // (2026-12-05: the control corner is a token — it follows the theme's Radius scale.)
    expect(css.slice(fieldBlock, css.indexOf("}", fieldBlock))).toContain(
      "border-radius: var(--catalog-token-radius-control-m)",
    );
  });
});
