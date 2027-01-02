import { resolveToken, type TokenRef } from "@composition/rendering";
import { describe, expect, it } from "vitest";
import {
  COMPONENT_RULES_TABLE,
  NEUTRAL_RULES_TABLE,
} from "../../generated/componentRulesTable";
import { componentCatalog } from "../../componentCatalog";
import { resolveCatalogNode } from "../../resolution/resolver";
import { applyCatalogTransaction } from "../../transactions/transaction";
import {
  buildCodeCatalogLibrary,
  catalogTypeDefinitionId,
  CODE_CATALOG_SUPPORTED_TYPES,
} from "../codeCatalogLibrary";
import { createG1Fixture } from "../fixture";
import {
  GANTT_EDITOR_DEFINITION,
  GANTT_TABLE_DEFINITION,
} from "../ganttOrigins";
import {
  columnFilterDefinition,
  columnFilterParts,
} from "../columnFilterOrigins";
import {
  cellEditorParts,
  tableMenuKinds,
  tableMenuParts,
} from "../tableActionOrigins";
import { eventDayListDefinition } from "../eventCalendarOrigins";
import { eventEditorDefinition } from "../eventEditorOrigins";
import {
  REUSABLE_ORIGIN_DEFINITIONS,
  REUSABLE_ORIGIN_TEMPLATES,
} from "../generated/reusableOriginLibrary";
import { CatalogGraph } from "../graph";
import {
  LIBRARY_CONTRACT_VERSION,
  type CatalogEntry,
  type NodeEntry,
} from "../types";
import { paintAt } from "../../rule/rulePaintTree";

const sourceValue = (value: string | number | undefined) => {
  if (typeof value !== "string" || !/^\{.+\}$/.test(value))
    throw new Error(`EXPECTED_SOURCE_TOKEN:${String(value)}`);
  return resolveToken(value as TokenRef);
};

describe("ADR-248 Phase 3 source-derived immutable code library", () => {
  it("resolves the Button origin's whole-value icon and label references from typed instance defaults and writes (ADR-276 — the old IconButton template)", async () => {
    const library = await buildCodeCatalogLibrary();
    const definition = library.definitions.get(
      "lib:definition:origin-component-button",
    )!;
    expect(definition.accepts).toMatchObject({
      icon: "string",
      label: "string",
    });
    expect(definition.defaults).toMatchObject({
      label: "Button",
    });
    const { document } = createG1Fixture();
    const project = document.entries[document.projectId];
    const page = document.entries["project:page:main"] as Extract<
      CatalogEntry,
      { kind: "page" }
    >;
    const node: NodeEntry = {
      kind: "node",
      id: "project:node:iconButton",
      definitionId: definition.id,
      children: [],
      props: {},
      visual: {},
      sizing: {},
      descendantOverrides: [],
    };
    const graph = new CatalogGraph(
      {
        ...document,
        entries: {
          [project.id]: project,
          [page.id]: { ...page, children: [node.id] },
          [node.id]: node,
        },
      },
      library,
    );
    const leaf = (id: string) => {
      const walk = (
        root: ReturnType<typeof resolveCatalogNode>,
      ): ReturnType<typeof resolveCatalogNode> | undefined =>
        root.sourceId === id ? root : root.children.map(walk).find(Boolean);
      return walk(resolveCatalogNode(graph, node.id));
    };
    // ADR-276: the Button origin is the old IconButton template with no glyph default — an unfilled
    // `{icon}` stays a placeholder (its Icon position is not present in the Canvas or the DOM).
    expect(leaf("lib:template:component-button__icon")?.props.iconName).toBe(
      "{icon}",
    );
    expect(leaf("lib:template:component-button__label")?.props.children).toBe(
      "Button",
    );
    applyCatalogTransaction(graph, {
      projectId: graph.projectId,
      expectedRevision: graph.revision,
      history: { kind: "record", label: "IconButton edit" },
      ops: [
        {
          kind: "patchNodeProp",
          id: node.id,
          key: "icon",
          write: { kind: "set", value: "heart" },
        },
        {
          kind: "patchNodeProp",
          id: node.id,
          key: "label",
          write: { kind: "set", value: "Like" },
        },
      ],
    });
    expect(leaf("lib:template:component-button__icon")?.props.iconName).toBe(
      "heart",
    );
    expect(leaf("lib:template:component-button__label")?.props.children).toBe(
      "Like",
    );
    applyCatalogTransaction(graph, {
      projectId: graph.projectId,
      expectedRevision: graph.revision,
      history: { kind: "record", label: "IconButton mask" },
      ops: [
        {
          kind: "patchNodeProp",
          id: node.id,
          key: "icon",
          write: { kind: "mask" },
        },
      ],
    });
    // Old contract (`resolveTemplateBindingValues`): a removed instance value binds the schema default
    // — the Button origin has none for `icon`, so the placeholder comes back.
    expect(leaf("lib:template:component-button__icon")?.props.iconName).toBe(
      "{icon}",
    );
    applyCatalogTransaction(graph, {
      projectId: graph.projectId,
      expectedRevision: graph.revision,
      history: { kind: "record", label: "IconButton root passthrough" },
      ops: [
        {
          kind: "patchNodeProp",
          id: node.id,
          key: "variant",
          write: { kind: "set", value: "secondary" },
        },
      ],
    });
    // Instance root value: an accepted key the template root also accepts reaches the root.
    expect(leaf("lib:template:component-button")?.props.variant).toBe(
      "secondary",
    );
  });

  it("keeps placeholders without a bound value and never binds inner composites from outer props", async () => {
    const library = await buildCodeCatalogLibrary();
    const { document } = createG1Fixture();
    const project = document.entries[document.projectId];
    const page = document.entries["project:page:main"] as Extract<
      CatalogEntry,
      { kind: "page" }
    >;
    const node: NodeEntry = {
      kind: "node",
      id: "project:node:listbox",
      definitionId: "lib:definition:origin-component-listbox",
      children: [],
      props: {},
      visual: {},
      sizing: {},
      descendantOverrides: [],
    };
    const graph = new CatalogGraph(
      {
        ...document,
        entries: {
          [project.id]: project,
          [page.id]: { ...page, children: [node.id] },
          [node.id]: node,
        },
      },
      library,
    );
    const texts: unknown[] = [];
    const walk = (resolved: ReturnType<typeof resolveCatalogNode>) => {
      if (
        resolved.sourceId ===
        "lib:template:component-listbox-item-default__label"
      )
        texts.push(resolved.props.children);
      resolved.children.forEach(walk);
    };
    walk(resolveCatalogNode(graph, node.id));
    // ListBox items carry their labels as instance root values (old origin `props.label`).
    expect(new Set(texts)).toEqual(new Set(["Inbox", "Starred", "Archive"]));
    // The item origin declares no edit schema: alone, `{label}` is a row-data binding left in place.
    const item: NodeEntry = {
      ...node,
      id: "project:node:item",
      definitionId: "lib:definition:origin-component-listbox-item-default",
    };
    const itemGraph = new CatalogGraph(
      {
        ...document,
        entries: {
          [project.id]: project,
          [page.id]: { ...page, children: [item.id] },
          [item.id]: item,
        },
      },
      library,
    );
    texts.length = 0;
    walk(resolveCatalogNode(itemGraph, item.id));
    expect(texts).toEqual(["{label}"]);
  });

  it("derives certified text leaf bindings and visual values from source", async () => {
    const library = await buildCodeCatalogLibrary();
    const repeated = await buildCodeCatalogLibrary();
    expect(library.revision).toMatch(/^[a-f0-9]{64}$/);
    expect(repeated.revision).toBe(library.revision);
    expect(library.contractVersion).toBe(LIBRARY_CONTRACT_VERSION);
    for (const type of CODE_CATALOG_SUPPORTED_TYPES) {
      const registration = componentCatalog.find(
        (entry) => entry.type === type && entry.kind === "primitive",
      );
      expect(registration?.kind).toBe("primitive");
      const definition = library.definitions.get(
        catalogTypeDefinitionId(type),
      )!;
      // (the library keeps the rules in the neutral spelling — ADR-359 §3.1)
      const source = NEUTRAL_RULES_TABLE[type];
      expect(definition.bindingId).toBe(type.toLowerCase());
      // (S2 `Text` · `Heading` — `inheritsFont`: no default size; the parent's font reaches it.)
      expect(definition.defaults.size).toBe(
        source.inheritsFont ? undefined : source.defaultSize,
      );
      // (A Text's weight is inherited too — `"font"`; a Heading keeps its 600 — `"size"`.)
      expect(definition.visual.fontWeight).toBe(
        source.inheritsFont === "font"
          ? undefined
          : source.variants.default.textWeight,
      );
      expect(definition.propChoices?.size).toEqual(Object.keys(source.sizes));
      expect(definition.propVisualRules?.size?.M?.lineHeight).toBe(
        Number(sourceValue(source.sizes.M.lineHeight)) /
          Number(sourceValue(source.sizes.M.fontSize)),
      );
      expect(Object.isFrozen(definition)).toBe(true);
    }
    expect(library.definitions.has("lib:definition:button")).toBe(false);
    // Other registered types: registration contract + their D3 rule (`ruleDefinition.ts`).
    const typeDefinitions = [...library.definitions.values()].filter(
      (definition) => definition.id.startsWith("lib:definition:type-"),
    );
    expect(typeDefinitions.length).toBeGreaterThan(100);
    for (const definition of typeDefinitions) {
      expect(definition.bindingId).toBe(definition.name.toLowerCase());
      const rule = (
        NEUTRAL_RULES_TABLE as Record<
          string,
          (typeof COMPONENT_RULES_TABLE)[keyof typeof COMPONENT_RULES_TABLE]
        >
      )[definition.name];
      if (!definition.ruleId) continue;
      expect(definition.ruleId).toBe(definition.name);
      expect(library.rules.get(definition.ruleId)).toEqual(rule);
      for (const [prop, keys] of [
        ["variant", Object.keys(rule.variants)],
        ["size", Object.keys(rule.sizes)],
      ] as const)
        if (definition.propChoices?.[prop])
          expect(definition.propChoices[prop]).toEqual(keys);
    }
    const button = library.definitions.get("lib:definition:type-Button")!;
    const buttonSource = COMPONENT_RULES_TABLE.Button;
    expect(button.bindingId).toBe("button");
    expect(button.defaults).toMatchObject({
      variant: buttonSource.defaultVariant,
      size: buttonSource.defaultSize,
      fillStyle: "fill",
    });
    expect(button.propChoices?.variant).toEqual(
      Object.keys(buttonSource.variants),
    );
    expect(button.propVisualRules?.size?.M?.fontSize).toEqual(
      expect.objectContaining({ kind: "token" }),
    );
    expect(button.conditionalRules).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          when: { variant: "primary", fillStyle: "outline" },
        }),
      ]),
    );
    for (const type of ["Icon", "Illustration"] as const) {
      const glyph = library.definitions.get(catalogTypeDefinitionId(type))!;
      expect(glyph.bindingId).toBe(type.toLowerCase());
      // (ADR-295 Phase 3b: the Icon's S2 icon step is a token value; 후속: so is the Illustration's
      //   `scaled` glyph — the token of its length ref.)
      expect(glyph.propVisualRules?.size?.M?.iconSize).toEqual(
        expect.objectContaining({ kind: "token" }),
      );
      expect(glyph.visual.color).toEqual(
        expect.objectContaining({ kind: "token" }),
      );
    }
    // (The field trigger box `SelectTrigger` is a RAC Group node — ADR-256 Phase 6b; the type is
    // gone, 2026-10-09.)
    expect(library.definitions.has("lib:definition:type-SelectTrigger")).toBe(
      false,
    );
    const selectValue = library.definitions.get(
      "lib:definition:type-SelectValue",
    )!;
    expect(selectValue.defaults.size).toBe(
      COMPONENT_RULES_TABLE.SelectValue.defaultSize,
    );
    // Same as the trigger: the value is the owner's input/span, sized by its line box.
    expect(selectValue.propVisualRules?.size?.M).not.toHaveProperty("height");
    for (const definition of REUSABLE_ORIGIN_DEFINITIONS)
      expect(library.definitions.get(definition.id)?.mode).toBe("composite");
    // (ADR-323: the Gantt group and its navigation are library definitions over their own
    //  templates — `ganttOrigins.ts` `GANTT_TABLE_DEFINITION` · `GANTT_EDITOR_DEFINITION`; the
    //  Gantt type's origin is a reusable one.)
    const ganttDefinitions = [GANTT_TABLE_DEFINITION, GANTT_EDITOR_DEFINITION];
    for (const definition of ganttDefinitions)
      expect(library.definitions.get(definition.id)?.mode).toBe("composite");
    // (ADR-332: the opened dialogs are composite origins over their own templates.)
    const dialogDefinitions = [
      eventEditorDefinition,
      eventDayListDefinition,
      columnFilterDefinition,
    ];
    for (const definition of dialogDefinitions)
      expect(library.definitions.get(definition.id)?.mode).toBe("composite");
    expect(library.definitions.size).toBe(
      2 +
        typeDefinitions.length +
        REUSABLE_ORIGIN_DEFINITIONS.length +
        ganttDefinitions.length +
        dialogDefinitions.length,
    );
    // (46a4d7a8c — contract 60: the Menu item shares the ListBox item's selection · check parts, so
    //  the library adds those two templates under the Menu item — `selectionItemTemplates.ts`.)
    // (ADR-332: the library adds the Table · Gantt's dialog parts — the column filter's origin and
    //  its slot, each kind of menu and the cell editor under both hosts. ADR-334: the task editor
    //  slot is the Gantt origin's own template part — one of the reusable templates.)
    const tableHosts = [
      "lib:template:component-table",
      "lib:template:component-gantt",
    ] as const;
    const dialogTemplates =
      columnFilterParts.length +
      tableHosts.reduce(
        (sum, host) =>
          sum +
          1 +
          tableMenuKinds.reduce(
            (menus, kind) => menus + tableMenuParts(host, kind).length,
            0,
          ) +
          cellEditorParts(host).length,
        0,
      );
    expect(library.templates.size).toBe(
      REUSABLE_ORIGIN_TEMPLATES.length + 2 + dialogTemplates,
    );
    for (const suffix of ["__selection", "__check"])
      expect(
        library.templates.has(
          `lib:template:component-menu-item-default${suffix}`,
        ),
        suffix,
      ).toBe(true);
    expect((await buildCodeCatalogLibrary("dark")).revision).not.toBe(
      library.revision,
    );
  });

  it("runs public insert/edit transactions through source definitions and resolver", async () => {
    const { document } = createG1Fixture();
    const project = document.entries[document.projectId];
    const page = document.entries["project:page:main"] as Extract<
      CatalogEntry,
      { kind: "page" }
    >;
    const library = await buildCodeCatalogLibrary();
    const graph = new CatalogGraph(
      {
        ...document,
        entries: {
          [project.id]: project,
          [page.id]: { ...page, children: [] },
        },
      },
      library,
    );
    const text: NodeEntry = {
      kind: "node",
      id: "project:node:sourceText",
      definitionId: "lib:definition:text",
      children: [],
      props: { children: { kind: "set", value: "Source Text" } },
      visual: {},
      sizing: {},
      descendantOverrides: [],
    };
    const heading: NodeEntry = {
      ...text,
      id: "project:node:sourceHeading",
      definitionId: "lib:definition:heading",
      props: {
        children: { kind: "set", value: "Source Heading" },
        size: { kind: "set", value: "L" },
      },
    };
    const inserted = applyCatalogTransaction(graph, {
      projectId: graph.projectId,
      expectedRevision: graph.revision,
      history: { kind: "record", label: "public insert" },
      ops: [
        { kind: "put", entry: text },
        { kind: "put", entry: heading },
        { kind: "put", entry: { ...page, children: [text.id, heading.id] } },
      ],
    });
    expect(inserted.changedIds).toEqual(
      new Set([text.id, heading.id, page.id]),
    );
    const textResolved = resolveCatalogNode(graph, text.id);
    const headingResolved = resolveCatalogNode(graph, heading.id);
    expect(textResolved.props.children).toBe("Source Text");
    expect(textResolved.visual).toMatchObject({
      color: sourceValue(
        paintAt(COMPONENT_RULES_TABLE.Text.variants.default.paint.color),
      ),
    });
    // (S2 `Text`: no size · weight of its own — the parent's font, 2026-11-24.)
    expect(textResolved.visual.fontSize).toBeUndefined();
    expect(textResolved.visual.fontWeight).toBeUndefined();
    expect(headingResolved.visual).toMatchObject({
      fontSize: sourceValue(COMPONENT_RULES_TABLE.Heading.sizes.L.fontSize),
      fontWeight: COMPONENT_RULES_TABLE.Heading.variants.default.textWeight,
    });
    const edited = applyCatalogTransaction(graph, {
      projectId: graph.projectId,
      expectedRevision: graph.revision,
      history: { kind: "record", label: "public text edit" },
      ops: [
        {
          kind: "patchNodeProp",
          id: text.id,
          key: "children",
          write: { kind: "set", value: "Edited" },
        },
      ],
    });
    expect(edited.changedIds).toEqual(new Set([text.id]));
    expect(resolveCatalogNode(graph, text.id).props.children).toBe("Edited");
    expect(resolveCatalogNode(graph, heading.id).props.children).toBe(
      "Source Heading",
    );
  });

  it("carries a manual conditional S2 sizing number as a token value (icon-only Tab padding — S2 `size(6)`)", async () => {
    // (A desktop number in the definition is written inline by the DOM — the touch set never reached it.)
    const library = await buildCodeCatalogLibrary();
    const tab = library.definitions.get(
      catalogTypeDefinitionId("Tab"),
    ) as unknown as {
      conditionalRules?: Array<{
        when: Record<string, unknown>;
        visual?: Record<string, unknown>;
      }>;
    };
    const hide = (tab.conditionalRules ?? []).find(
      (rule) =>
        rule.when.labelBehavior === "hide" &&
        rule.visual?.paddingLeft !== undefined,
    );
    expect(hide?.visual?.paddingLeft).toMatchObject({ kind: "token" });
    const token = library.tokens.get(
      (hide!.visual!.paddingLeft as { tokenId: string }).tokenId as never,
    ) as { value: unknown; ref: string } | undefined;
    expect(token).toMatchObject({ value: 6, ref: "{length.size.unit*6/1}" });
  });

  it("carries a part's border width step as a token value (SegmentedControl indicator — S2 `borderWidth: 2`)", async () => {
    // (A raw `{border.width.thick}` string is not a width: the Canvas fell back to the thin default 1 —
    //  live 2026-12-05.)
    const library = await buildCodeCatalogLibrary();
    const item = library.definitions.get(
      catalogTypeDefinitionId("SegmentedControlItem"),
    ) as unknown as {
      partRules?: Array<{ visual?: { borderWidth?: unknown } }>;
    };
    const widths = (item.partRules ?? [])
      .map((rule) => rule.visual?.borderWidth)
      .filter((width) => width !== undefined);
    expect(widths.length).toBeGreaterThan(0);
    for (const width of widths) {
      expect(width).toMatchObject({ kind: "token" });
      const token = library.tokens.get(
        (width as { tokenId: string }).tokenId as never,
      ) as { value: unknown; ref: string } | undefined;
      expect(token).toMatchObject({ value: 2, ref: "{border.width.thick}" });
    }
  });

  it("carries the Disclosure trigger's S2 height-relative padding as token values (touch × 1.25)", async () => {
    // (S2 `Disclosure.tsx` `buttonStyles`: `paddingY: centerPadding()` = (minHeight − 1lh) / 2 · `paddingX` =
    //  `minHeight × 3/8 − 1px` — a length ref the library must not refuse.)
    const library = await buildCodeCatalogLibrary();
    const disclosure = library.definitions.get(
      catalogTypeDefinitionId("Disclosure"),
    ) as unknown as {
      partRules?: Array<{
        when?: Record<string, unknown>;
        visual?: Record<string, unknown>;
      }>;
    };
    const tokenOf = (value: unknown) =>
      library.tokens.get((value as { tokenId: string }).tokenId as never) as
        { value: unknown; ref: string } | undefined;
    const trigger = (disclosure.partRules ?? []).find(
      (rule) =>
        rule.when?.size === "M" &&
        rule.when?.density === undefined &&
        rule.visual?.paddingY !== undefined,
    );
    expect(trigger?.visual?.paddingY).toMatchObject({ kind: "token" });
    expect(tokenOf(trigger!.visual!.paddingY)).toMatchObject({
      value: 6,
      ref: "{length.size.unit*32/2+typography.text-base--line-height*-1/2}",
    });
    expect(tokenOf(trigger!.visual!.paddingX)).toMatchObject({
      value: 11,
      ref: "{length.size.unit*96/8-1}",
    });
    expect(tokenOf(trigger!.visual!.minHeight)).toMatchObject({
      value: 32,
      ref: "{length.size.unit*32/1}",
    });
  });

  it("lays out an S2 sizing maximum's length ref as its desktop px (ActionBar `maxWidth: 960`)", async () => {
    // (A raw `{length.…}` string is no engine length — the sheet writes the device formula, the Canvas
    //  engine the desktop number.)
    const library = await buildCodeCatalogLibrary();
    const bar = library.definitions.get(
      catalogTypeDefinitionId("ActionBar"),
    ) as unknown as { layout?: Record<string, unknown> };
    expect(bar.layout?.maxWidth).toBe("960px");
  });

  it("resolves Button outline and glyph size from their registered rules", async () => {
    const { document } = createG1Fixture();
    const project = document.entries[document.projectId];
    const page = document.entries["project:page:main"] as Extract<
      CatalogEntry,
      { kind: "page" }
    >;
    const buttonId = "project:node:ruleButton" as const;
    const glyphId = "project:node:ruleGlyph" as const;
    const node = (
      id: NodeEntry["id"],
      definitionId: NodeEntry["definitionId"],
      props: NodeEntry["props"],
    ): NodeEntry => ({
      kind: "node",
      id,
      definitionId,
      children: [],
      props,
      visual: {},
      sizing: {},
      descendantOverrides: [],
    });
    const graph = new CatalogGraph(
      {
        ...document,
        entries: {
          [project.id]: project,
          [page.id]: { ...page, children: [buttonId, glyphId] },
          [buttonId]: node(buttonId, "lib:definition:type-Button", {
            variant: { kind: "set", value: "accent" },
            size: { kind: "set", value: "L" },
            fillStyle: { kind: "set", value: "outline" },
            children: { kind: "set", value: "Save" },
          }),
          [glyphId]: node(glyphId, "lib:definition:type-Icon", {
            size: { kind: "set", value: "XS" },
          }),
        },
      },
      await buildCodeCatalogLibrary(),
    );
    expect(resolveCatalogNode(graph, buttonId).visual).toMatchObject({
      fill: "transparent",
      color: sourceValue(
        paintAt(
          COMPONENT_RULES_TABLE.Button.variants.accent.paint.color,
          "fillStyle",
          "outline",
        ),
      ),
      // (S2 1.8.2 정렬 `3ca03f661`: outline 테두리는 `currentColor` — record 는 그 글자 그대로 싣고,
      //  최종 글자색으로 바꾸는 것은 칠 단계 `resolveCatalogPaint.ts` 의 `borderValue === "currentColor" ? color`.)
      borderColor: (() => {
        const border = paintAt(
          COMPONENT_RULES_TABLE.Button.variants.accent.paint.borderColor,
          "fillStyle",
          "outline",
        );
        return border === "currentColor" ? border : sourceValue(border);
      })(),
      fontSize: sourceValue(COMPONENT_RULES_TABLE.Button.sizes.L.fontSize),
      paddingX: COMPONENT_RULES_TABLE.Button.sizes.L.paddingX,
    });
    expect(resolveCatalogNode(graph, glyphId).visual).toMatchObject({
      iconSize: sourceValue(COMPONENT_RULES_TABLE.Icon.sizes.XS.iconSize),
      color: sourceValue(
        paintAt(COMPONENT_RULES_TABLE.Icon.variants.default.paint.color),
      ),
    });
  });

  it("keeps an instance-authored prop over the template's display state", async () => {
    const { document } = createG1Fixture();
    const project = document.entries[document.projectId];
    const page = document.entries["project:page:main"] as Extract<
      CatalogEntry,
      { kind: "page" }
    >;
    const radioId = "project:node:radio" as const;
    const groupId = "project:node:radioGroup" as const;
    const node = (
      id: NodeEntry["id"],
      definitionId: NodeEntry["definitionId"],
      props: NodeEntry["props"],
      descendantOverrides: NodeEntry["descendantOverrides"] = [],
    ): NodeEntry => ({
      kind: "node",
      id,
      definitionId,
      children: [],
      props,
      visual: {},
      sizing: {},
      descendantOverrides,
    });
    const graph = new CatalogGraph(
      {
        ...document,
        entries: {
          [project.id]: project,
          [page.id]: { ...page, children: [radioId, groupId] },
          // (ADR-308: a standalone Checkbox keeps its own `isSelected` — a Radio has none, its
          //  selection is its RadioGroup's value; a group item's selection is covered by the
          //  group tests.) The Checkbox origin template shows the `selected` state.
          [radioId]: node(radioId, "lib:definition:origin-component-checkbox", {
            isSelected: { kind: "set", value: false },
          }),
          [groupId]: node(
            groupId,
            "lib:definition:origin-component-radiogroup",
            {},
          ),
        },
      },
      await buildCodeCatalogLibrary(),
    );
    expect(resolveCatalogNode(graph, radioId).props.isSelected).toBe(false);
  });
});
