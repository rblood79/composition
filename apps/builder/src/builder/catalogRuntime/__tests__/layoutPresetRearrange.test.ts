import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import {
  insertNodes,
  moveNodes,
  removeTargets,
  renameNode,
  setFields,
} from "../../../../../../packages/shared/src/catalog/commands";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import type {
  EntryId,
  NodeEntry,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { PRESET_ORDER } from "../../panels/properties/editors/LayoutPresetSelector/presetDefinitions";
import { catalogParentOfNode } from "../insertParent";
import {
  catalogAppliedPreset,
  catalogLayoutPresetCommand,
  catalogLayoutSlots,
  catalogPresetLeftovers,
} from "../layoutPreset";
import { catalogNewLayoutCommand } from "../layouts";
import { catalogPageCommands, catalogPageLayoutSlots } from "../pageSettings";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { catalogStyleWritesOf } from "../styleFields";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

/** A preset's rearrange: same-named slots stay with their content and take the new place. */
async function open() {
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:rearrange" as EntryId<"project">,
        name: "Rearrange",
      }),
      await buildCodeCatalogLibrary(),
    ),
    new CatalogStorage(indexedDB, `rearrange-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1440, height: 900 },
      autosaveSchedule: () => {},
    },
  );
  workspace.execute(catalogNewLayoutCommand("Layout", workspace.newId));
  const graph = workspace.runtime.graph;
  const project = graph.getEntry(graph.projectId);
  if (project?.kind !== "project") throw new Error("project");
  const definitionId = project.definitionIds[0] as EntryId<"definition">;
  const definition = graph.getEntry(definitionId);
  if (definition?.kind !== "definition") throw new Error("definition");
  const rootId = definition.templateRootId as NodeId;
  const pageId = project.pageIds[0]!;
  const node = (id: NodeId) => graph.getEntry(id) as NodeEntry;
  const apply = (
    presetKey: string,
    options: {
      mode?: "rearrange" | "replace" | "merge";
      into?: Record<string, string>;
      at?: NodeId;
    } = {},
  ) => {
    const command = catalogLayoutPresetCommand(graph, {
      rootId: options.at ?? rootId,
      presetKey,
      mode: options.mode ?? "rearrange",
      into: options.into,
      newId: workspace.newId,
    });
    if (command) workspace.execute(command);
  };
  const slots = (at = rootId) => catalogLayoutSlots(graph, at);
  const names = (at = rootId) => slots(at).map((slot) => slot.slotName);
  const slot = (name: string, at = rootId) =>
    slots(at).find((item) => item.slotName === name)!.nodeId;
  const heading = (id: string) => {
    const nodeId = `project:node:${id}` as NodeId;
    return {
      nodeId,
      entry: {
        kind: "node",
        id: nodeId,
        definitionId: "lib:definition:heading",
        children: [],
        props: {},
        visual: {},
        sizing: {},
        descendantOverrides: [],
      } as NodeEntry,
    };
  };
  const put = (parent: NodeId, id: string) => {
    const { nodeId, entry } = heading(id);
    workspace.execute(
      insertNodes({
        parent: { kind: "node", id: parent },
        entries: [entry],
        rootIds: [nodeId],
        newId: workspace.newId,
      }),
    );
    return nodeId;
  };
  const style = (id: NodeId, styles: Record<string, string | number>) =>
    workspace.execute(
      setFields({
        targets: [{ kind: "node", id }],
        ...catalogStyleWritesOf(styles),
      } as Parameters<typeof setFields>[0]),
    );
  /** The page uses the layout; `putOnPage` fills a slot there. */
  const usePage = () => {
    const body = (graph.getEntry(pageId) as unknown as { children: NodeId[] })
      .children[0]!;
    workspace.execute(
      catalogPageCommands.layout(pageId, definitionId, workspace.newId),
    );
    const pageSlots = () => catalogPageLayoutSlots(graph, pageId)!.slots;
    return {
      putOnPage: (name: string, id: string) => {
        const { nodeId, entry } = heading(id);
        const at = pageSlots().find((item) => item.name === name)!;
        workspace.execute(
          insertNodes({
            parent: {
              kind: "descendant",
              ownerId: body,
              address: { instances: [body], templatePath: [...at.path] },
            },
            entries: [entry],
            rootIds: [nodeId],
            newId: workspace.newId,
          }),
        );
        return nodeId;
      },
      slotOf: (id: NodeId) => {
        const parent = catalogParentOfNode(graph, id);
        if (parent?.kind !== "descendant") return undefined;
        return pageSlots().find(
          (item) => item.path.join() === parent.address.templatePath.join(),
        )?.name;
      },
      fillsOf: () =>
        node(body).descendantOverrides.filter(
          (item) => item.kind === "fillSlot",
        ),
    };
  };
  const leftovers = (presetKey: string) =>
    catalogPresetLeftovers(graph, { rootId, presetKey });
  return {
    workspace,
    graph,
    rootId,
    pageId,
    node,
    apply,
    slots,
    names,
    slot,
    put,
    heading,
    style,
    usePage,
    leftovers,
  };
}
const set = (value: unknown) => ({ kind: "set", value });

describe("Layout preset — rearrange", () => {
  it("keeps the same slot nodes and their content, and gives them the new place in one step", async () => {
    const o = await open();
    o.apply("holy-grail");
    const [nav, main] = [o.slot("nav"), o.slot("main")];
    const inNav = o.put(nav, "in-nav");
    const steps = o.workspace.history.getSnapshot().applied;
    o.apply("dashboard-widgets");
    expect(o.workspace.history.getSnapshot().applied).toBe(steps + 1);
    expect([o.slot("nav"), o.slot("main")]).toEqual([nav, main]);
    expect(o.node(nav).children).toEqual([inNav]);
    expect(o.names()).toEqual(["header", "nav", "main", "aside"]);
    expect(o.node(o.rootId).layout?.gridTemplateColumns).toEqual(
      set("200px 1fr 280px"),
    );
    // The aside's tablet place is the new preset's.
    expect(
      o.node(o.slot("aside")).responsive?.tablet?.layout?.gridRowStart,
    ).toEqual(set("3"));
    o.apply("holy-grail");
    expect(
      o.node(o.slot("aside")).responsive?.tablet?.layout?.gridRowStart,
    ).toBeUndefined();
    expect(o.node(nav).children).toEqual([inNav]);
    o.workspace.undo();
    o.workspace.undo();
    expect(o.names()).toEqual(["header", "nav", "main", "aside", "footer"]);
  });

  it("going through the presets untouched: each is as applied fresh, and nothing is asked", async () => {
    const o = await open();
    for (const from of PRESET_ORDER)
      for (const to of PRESET_ORDER) {
        o.apply(from, { mode: "replace" });
        expect(o.leftovers(to), `${from} → ${to}`).toEqual([]);
        o.apply(to);
        expect(catalogAppliedPreset(o.slots()), `${from} → ${to}`).toBe(to);
      }
  }, 120_000);

  it("a kept slot looks as in a fresh preset, but the author's own values stay", async () => {
    const o = await open();
    const shape = (id: NodeId) => {
      const { visual, layout, sizing, responsive } = o.node(id);
      const filled = (value: object | undefined) =>
        Object.fromEntries(
          Object.entries(value ?? {}).filter(
            ([, item]) => item && Object.keys(item as object).length,
          ),
        );
      return {
        visual,
        layout: layout ?? {},
        sizing,
        responsive: Object.fromEntries(
          Object.entries(responsive ?? {})
            .map(([key, layer]) => [key, filled(layer)] as const)
            .filter(([, layer]) => Object.keys(layer).length),
        ),
      };
    };
    o.apply("feed", { mode: "replace" });
    const fresh = shape(o.slot("main"));
    o.apply("content-centered", { mode: "replace" });
    o.apply("feed");
    expect(shape(o.slot("main"))).toEqual(fresh);

    o.style(o.slot("main"), { backgroundColor: "#ff0000" });
    o.apply("content-single");
    expect(o.node(o.slot("main")).visual.backgroundColor).toMatchObject({
      kind: "set",
    });
    expect(JSON.stringify(o.node(o.slot("main")).visual)).toContain("ff0000");
    expect(o.node(o.slot("main")).layout).not.toHaveProperty(
      "gridTemplateColumns",
    );
  });

  it("empty slots without a place go; one with content is asked about and stays an area by default", async () => {
    const o = await open();
    o.apply("holy-grail");
    const aside = o.slot("aside");
    const card = o.put(aside, "card");
    expect(o.leftovers("sidebar-left")).toEqual([
      {
        nodeId: aside,
        slotName: "aside",
        itemCount: 1,
        own: true,
        filled: false,
        targets: ["nav", "main"],
      },
    ]);
    o.apply("sidebar-left");
    expect(o.names()).toEqual(["nav", "main", "aside"]);
    expect(o.node(aside).children).toEqual([card]);
    // A column of its own, and on a tablet — where the columns do not fit — a row under the others.
    expect(o.node(aside).layout?.gridColumnStart).toEqual(set("3"));
    expect(o.node(aside).responsive?.tablet?.layout).toMatchObject({
      gridColumnStart: set("1"),
      gridColumnEnd: set("3"),
      gridRowStart: set("2"),
    });
    // (Beside the filling `main` it does not fold to nothing.)
    expect(o.node(aside).sizing).toHaveProperty("minWidth");
    // Back to a preset that has it: its place again.
    o.apply("holy-grail");
    expect(o.names()).toEqual(["header", "nav", "main", "aside", "footer"]);
    expect(o.slot("aside")).toBe(aside);
    expect(o.node(aside).layout?.gridColumnStart).toEqual(set("3"));
    expect(o.node(aside).sizing).not.toHaveProperty("minWidth");
  });

  it("moves the content where the author chose, the layout's and the page's", async () => {
    const o = await open();
    o.apply("holy-grail");
    const card = o.put(o.slot("aside"), "card");
    o.apply("sidebar-left", { into: { [o.slot("aside")]: "nav" } });
    expect(o.names()).toEqual(["nav", "main"]);
    expect(o.node(o.slot("nav")).children).toEqual([card]);

    o.apply("holy-grail");
    const page = o.usePage();
    const inMain = page.putOnPage("main", "page-main");
    const inFooter = page.putOnPage("footer", "page-footer");
    const [ask] = o.leftovers("sidebar-left");
    // Not `nav`: the page's fill would hide the card the layout has there.
    expect(ask).toMatchObject({
      slotName: "footer",
      itemCount: 1,
      targets: ["main"],
    });
    o.apply("sidebar-left", { into: { [ask!.nodeId]: "main" } });
    expect([inMain, inFooter].map(page.slotOf)).toEqual(["main", "main"]);
    // One fill per slot, in order.
    expect(
      page.fillsOf().map((item) => "childIds" in item && item.childIds),
    ).toEqual([[inMain, inFooter]]);
  });

  it("does not offer a slot whose page content would hide the layout's own", async () => {
    const o = await open();
    o.apply("holy-grail");
    o.put(o.slot("aside"), "card");
    o.usePage().putOnPage("main", "page-main");
    expect(o.leftovers("sidebar-left")[0]!.targets).toEqual(["nav"]);
  });

  it("a slot arranged inside keeps its inner layout, and page content in it stays", async () => {
    const o = await open();
    const main = o.slot("main");
    o.apply("sidebar-right", { at: main });
    const page = o.usePage();
    const inner = page.putOnPage("main ▸ section", "deep");
    o.apply("holy-grail");
    expect(o.slot("main")).toBe(main);
    expect(o.names(main)).toEqual(["section", "aside"]);
    expect(o.node(main).layout).toMatchObject({
      display: set("flex"),
      flexDirection: set("row"),
      gridColumnStart: set("2"),
    });
    expect(page.slotOf(inner)).toBe("main ▸ section");
  });

  it("app frame parts the author changed: a changed origin swaps, else the part stays or is asked about", async () => {
    const o = await open();
    o.apply("holy-grail");
    o.apply("app-shell");
    const at = (name: string) =>
      o.slots().find((slot) => slot.slotName === name)!;
    const nav = at("nav").nodeId;
    expect(at("nav").definitionId).toContain("sidenavpanel");
    for (const id of [nav, at("header").nodeId])
      o.workspace.execute(renameNode({ id, name: "Mine" }));
    o.apply("app-shell-end");
    expect(at("nav")).toMatchObject({
      nodeId: nav,
      definitionId: "lib:definition:origin-component-sidenavpanel--end",
    });
    expect(o.node(nav).name).toBe("Mine");
    expect(o.leftovers("sidebar-left")).toMatchObject([
      { slotName: "header", targets: ["main"] },
    ]);
    o.apply("sidebar-left", { into: { [o.slot("header")]: "main" } });
    expect(at("nav").nodeId).toBe(nav);
    expect(o.node(nav).layout ?? {}).not.toHaveProperty("position");
    // The header moved in as content: no slot any more.
    expect(o.names()).toEqual(["nav", "main"]);
    const [header] = o.node(o.slot("main")).children;
    expect(o.node(header!).definitionId).toContain("-appheader--");
  });

  it("the Dashboard's parts and their event go into kept empty slots; no toggle without its panel", async () => {
    const o = await open();
    const interactions = () => {
      const toggle = o.node(o.slot("header")).children[0];
      return toggle
        ? [...o.graph.referrersOf(toggle), o.graph.getEntry(toggle)]
        : [];
    };
    o.apply("holy-grail");
    o.apply("dashboard");
    expect(o.node(o.slot("header")).children).toHaveLength(2);
    expect(o.node(o.slot("nav")).children).toHaveLength(1);
    expect(interactions().length).toBeGreaterThan(0);

    o.apply("holy-grail", { mode: "replace" });
    const own = o.put(o.slot("nav"), "own");
    o.apply("dashboard");
    expect(o.node(o.slot("nav")).children).toEqual([own]);
    expect(
      o.node(o.slot("header")).children.map((id) => o.node(id).definitionId),
    ).toEqual(["lib:definition:origin-component-breadcrumbs"]);
  });

  it("an empty slot's own paint goes to the part that takes its place, and back", async () => {
    const o = await open();
    const paint = [
      {
        id: "f",
        kind: "color",
        color: "#FF0000FF",
        enabled: true,
        opacity: 1,
        blendMode: "normal",
      },
    ];
    o.apply("holy-grail");
    const old = o.node(o.slot("header"));
    o.style(old.id, { backgroundColor: "#00ff00" });
    o.workspace.execute(() => ({
      label: "fill",
      ops: [
        {
          kind: "put",
          entry: {
            ...o.node(old.id),
            fills: paint,
          } as unknown as NodeEntry,
        },
      ],
    }));
    const fills = o.node(old.id).fills;
    expect(fills).toBeDefined();
    o.apply("app-shell");
    const header = o.node(o.slot("header"));
    expect(header.definitionId).toContain("-appheader--");
    expect(header.fills).toEqual(fills);
    expect(JSON.stringify(header.visual).toLowerCase()).toContain("00ff00");
    // … and what the preset itself wrote as a visual field does not come along.
    expect(o.node(o.slot("nav")).visual).toHaveProperty("zIndex");
    o.apply("holy-grail");
    expect(o.node(o.slot("nav")).visual).not.toHaveProperty("zIndex");
    expect(o.node(o.slot("nav")).visual).not.toHaveProperty("height");
    // A preset's own paint does not travel: app-shell's `nav` offset is not the Frame's.
    o.apply("holy-grail");
    expect(o.node(o.slot("nav")).visual).not.toHaveProperty("paddingTop");
    expect(
      JSON.stringify(o.node(o.slot("header")).visual).toLowerCase(),
    ).toContain("00ff00");
  });

  it("what else stands in the body keeps its place among the slots", async () => {
    const o = await open();
    o.apply("sidebar-left");
    const text = o.put(o.rootId, "text");
    o.apply("list-detail");
    expect(o.node(o.rootId).children.at(-1)).toBe(text);
    o.apply("holy-grail");
    // (A footer the preset brings stays last.)
    expect(o.node(o.rootId).children.slice(-2)).toEqual([
      text,
      o.slot("footer"),
    ]);
    expect(o.names()).toEqual(["header", "nav", "main", "aside", "footer"]);
    o.apply("sidebar-left");
    expect(o.node(o.rootId).children).toEqual([
      o.slot("nav"),
      o.slot("main"),
      text,
    ]);
  });

  it("a part the author's event points at, or an empty slot that has one, is asked about — not removed with it", async () => {
    for (const [preset, name] of [
      ["app-shell", "nav"],
      ["holy-grail", "footer"],
    ] as const) {
      const o = await open();
      o.apply(preset);
      const target = o.slot(name);
      const button = "project:node:button" as NodeId;
      const event = "project:interaction:mine";
      o.workspace.execute(
        insertNodes({
          parent: { kind: "node", id: o.slot("main") },
          entries: [
            {
              kind: "node",
              id: button,
              definitionId: "lib:definition:origin-component-button",
              children: [],
              props: {},
              visual: {},
              sizing: {},
              descendantOverrides: [],
            },
          ],
          rootIds: [button],
          related: [
            {
              kind: "interaction",
              id: event,
              ownerId: name === "nav" ? button : target,
              trigger: "onPress",
              actions: [
                name === "nav"
                  ? {
                      opcode: "capability",
                      target: { nodeId: target },
                      capabilityId: "toggleCollapse",
                    }
                  : { opcode: "navigate", pageId: o.pageId },
              ],
            },
          ] as unknown as Parameters<typeof insertNodes>[0]["related"],
          newId: o.workspace.newId,
        }),
      );
      expect(o.leftovers("feed").map((slot) => slot.slotName)).toEqual([name]);
      o.apply("feed");
      expect(o.graph.getEntry(target)).toBeDefined();
      expect(o.graph.getEntry(event)).toBeDefined();
    }
  });

  it("the Dashboard's side panel stays with a header the author changed", async () => {
    const o = await open();
    o.apply("dashboard");
    o.put(o.slot("header"), "own");
    const nav = o.slot("nav");
    expect(o.leftovers("feed").map((slot) => slot.slotName)).toEqual(["nav"]);
    o.apply("feed");
    expect(o.node(nav).children).toHaveLength(1);
  });

  it("a slot with an inner arrangement or its own variable moves whole", async () => {
    const o = await open();
    o.apply("holy-grail");
    const aside = o.slot("aside");
    o.apply("sidebar-right", { at: aside });
    const card = o.put(o.slot("section", aside), "card");
    o.apply("sidebar-left", { into: { [aside]: "nav" } });
    expect(o.names()).toEqual(["nav", "main"]);
    expect(o.node(o.slot("nav")).children).toEqual([aside]);
    expect(o.node(aside).slot).toBeUndefined();
    expect(o.node(aside).layout).toMatchObject({
      display: set("flex"),
      flexDirection: set("row"),
    });
    expect(o.graph.getEntry(card)).toBeDefined();

    o.apply("holy-grail");
    const footer = o.slot("footer");
    const text = o.put(footer, "text");
    const variable = "project:stateVariable:mine";
    o.workspace.execute(() => ({
      label: "variable",
      ops: [
        {
          kind: "put",
          entry: {
            kind: "stateVariable",
            id: variable,
            ownerId: footer,
            name: "state1",
            valueType: "boolean",
            defaultValue: false,
          } as never,
        },
        {
          kind: "put",
          entry: {
            ...o.graph.getEntry(o.graph.projectId)!,
            stateVariableIds: [variable],
          } as never,
        },
      ],
    }));
    o.apply("sidebar-left", { into: { [footer]: "main" } });
    expect(o.graph.getEntry(variable)).toBeDefined();
    expect(o.node(o.slot("main")).children).toEqual([footer]);
    expect(o.node(footer).children).toEqual([text]);
  });

  it("a slot with only its own direction or alignment moves whole; one as the preset made it does not", async () => {
    for (const [styles, breakpoint] of [
      [{ display: "flex", flexDirection: "column" }],
      [{ justifyContent: "center" }],
      [{ flexWrap: "wrap" }],
      [{ display: "flex", flexDirection: "row" }, "mobile"],
      [{}],
    ] as const) {
      const o = await open();
      o.apply("holy-grail");
      const footer = o.slot("footer");
      const card = o.put(footer, "card");
      if (Object.keys(styles).length)
        o.workspace.execute(
          setFields({
            targets: [{ kind: "node", id: footer }],
            ...(breakpoint ? { breakpoint } : {}),
            ...catalogStyleWritesOf(styles),
          } as Parameters<typeof setFields>[0]),
        );
      const held = () =>
        breakpoint
          ? o.node(footer).responsive?.[breakpoint]?.layout
          : o.node(footer).layout;
      const written = Object.fromEntries(
        Object.keys(styles).map((key) => [
          key,
          (held() as Record<string, unknown>)[key],
        ]),
      );
      o.apply("sidebar-left", { into: { [footer]: "main" } });
      const whole = Object.keys(styles).length > 0;
      expect(o.node(o.slot("main")).children).toEqual([whole ? footer : card]);
      if (whole) expect(held()).toMatchObject(written);
    }
  });

  it("a header and footer that stay run across, and the preset's slots are as without them", async () => {
    const o = await open();
    const project = o.graph.getEntry(o.graph.projectId);
    if (project?.kind !== "project") throw new Error("project");
    o.workspace.showDefinition(project.definitionIds[0]!);
    const boxes = () =>
      Object.fromEntries(
        o.slots().flatMap(({ slotName, nodeId }) => {
          const record = o.workspace.recordsOfNode(nodeId)[0];
          const box =
            record && o.workspace.root.getGeometry([record]).get(record);
          return box ? [[slotName, box]] : [];
        }),
      );
    for (const presetKey of PRESET_ORDER)
      for (const breakpoint of ["desktop", "tablet", "mobile"] as const) {
        const at = `${presetKey} · ${breakpoint}`;
        o.workspace.setBreakpoint(breakpoint);
        o.apply(presetKey, { mode: "replace" });
        const fresh = boxes();
        const width = { desktop: 1920, tablet: 768, mobile: 390 }[breakpoint];
        o.apply("holy-grail", { mode: "replace" });
        const own = [
          o.put(o.slot("header"), `h-${presetKey}-${breakpoint}`),
          o.put(o.slot("footer"), `f-${presetKey}-${breakpoint}`),
        ];
        const steps = o.workspace.history.getSnapshot().applied;
        o.apply(presetKey);
        expect(o.workspace.history.getSnapshot().applied, at).toBe(steps + 1);
        const now = boxes();
        expect(
          own.map((id) => o.graph.getEntry(id)?.kind),
          at,
        ).toEqual(["node", "node"]);
        const rest = Object.entries(now).filter(([name]) => name !== "footer");
        expect(now.footer, at).toMatchObject({ x: 0, width });
        for (const [name, box] of rest)
          expect(now.footer!.y, `${at} · ${name}`).toBeGreaterThanOrEqual(
            // (A side panel of the full screen's height runs past its row.)
            box.y + (name === "nav" ? 0 : box.height) - 0.5,
          );
        if (!("header" in fresh)) {
          expect(now.header, at).toMatchObject({ x: 0, y: 0, width });
          for (const [name, box] of rest)
            if (name !== "header")
              expect(box.y, `${at} · ${name}`).toBeGreaterThanOrEqual(
                now.header!.height - 0.5,
              );
        }
        for (const [name, box] of Object.entries(fresh))
          if (name !== "header")
            expect(
              [now[name]!.x, now[name]!.width].map(Math.round),
              `${at} · ${name}`,
            ).toEqual([box.x, box.width].map(Math.round));
      }
  }, 60_000);

  it("in a grid preset any other area that stays is a row of its own, above the footer", async () => {
    const o = await open();
    const project = o.graph.getEntry(o.graph.projectId);
    if (project?.kind !== "project") throw new Error("project");
    o.workspace.showDefinition(project.definitionIds[0]!);
    const box = (name: string) => {
      const record = o.workspace.recordsOfNode(o.slot(name))[0]!;
      return o.workspace.root.getGeometry([record]).get(record)!;
    };
    let count = 0;
    for (const [presetKey, stays] of [
      ["app-shell", "aside"],
      ["app-shell-sub", "aside"],
      ["dashboard", "aside"],
      ["content-settings", "aside"],
      ["content-dashboard", "nav"],
    ] as const)
      for (const footer of [true, false])
        for (const breakpoint of ["desktop", "tablet", "mobile"] as const) {
          const at = `${presetKey} · ${footer} · ${breakpoint}`;
          o.workspace.setBreakpoint(breakpoint);
          o.apply(presetKey, { mode: "replace" });
          const fresh = box("main");
          // (Its width in the preset before is not kept across the frame.)
          o.apply("sidebar-right", { mode: "replace" });
          o.apply("holy-grail");
          o.put(o.slot(stays), `stays-${count}`);
          if (footer) o.put(o.slot("footer"), `footer-${count}`);
          count += 1;
          o.apply(presetKey);
          const width = { desktop: 1920, tablet: 768, mobile: 390 }[breakpoint];
          const [area, main] = [box(stays), box("main")];
          expect(area, at).toMatchObject({ x: 0, width });
          expect(area.y, at).toBeGreaterThanOrEqual(main.y + main.height - 0.5);
          expect([main.x, main.width], at).toEqual([fresh.x, fresh.width]);
          if (footer) {
            expect(box("footer"), at).toMatchObject({ x: 0, width });
            expect(box("footer").y, at).toBeGreaterThanOrEqual(
              area.y + area.height - 0.5,
            );
          }
        }
  }, 60_000);

  it("what is no slot runs across above or below the slots, and takes no width from them", async () => {
    const o = await open();
    const project = o.graph.getEntry(o.graph.projectId);
    if (project?.kind !== "project") throw new Error("project");
    o.workspace.showDefinition(project.definitionIds[0]!);
    const box = (id: NodeId) => {
      const record = o.workspace.recordsOfNode(id)[0]!;
      return o.workspace.root.getGeometry([record]).get(record)!;
    };
    const lines = (id: NodeId) =>
      Object.keys(o.node(id).layout ?? {}).filter((key) =>
        /^grid(Column|Row)/.test(key),
      );
    const grids = ["app-shell", "holy-grail", "dashboard", "dashboard-widgets"];
    const rows = ["sidebar-left", "sidebar-right", "list-detail"];
    let count = 0;
    for (const presetKey of [...rows, ...grids])
      for (const mode of ["rearrange", "replace"] as const)
        for (const breakpoint of ["desktop", "tablet", "mobile"] as const) {
          const at = `${presetKey} · ${mode} · ${breakpoint}`;
          o.workspace.setBreakpoint(breakpoint);
          o.apply(presetKey, { mode: "replace" });
          const fresh = box(o.slot("main"));
          o.apply("feed", { mode: "replace" });
          const text = o.put(o.rootId, `loose-${count}`);
          o.style(text, { height: 40 });
          count += 1;
          o.apply(presetKey, { mode });
          const main = box(o.slot("main"));
          const width = { desktop: 1920, tablet: 768, mobile: 390 }[breakpoint];
          expect([main.x, main.width], at).toEqual([fresh.x, fresh.width]);
          // (Under `main`, in the page: an app frame's side column is as high as the screen.)
          expect(box(text), at).toMatchObject(
            presetKey === "app-shell"
              ? { x: main.x, width: main.width, height: 40 }
              : { x: 0, width, height: 40 },
          );
          expect(box(text).y, at).toBeGreaterThanOrEqual(
            main.y + main.height - 0.5,
          );
          // Applied again: the same. In a column it stands where it is, without a place.
          const again = JSON.stringify([o.node(o.rootId), o.node(text)]);
          o.apply(presetKey);
          if (mode === "rearrange")
            expect(JSON.stringify([o.node(o.rootId), o.node(text)]), at).toBe(
              again,
            );
          o.apply("feed");
          expect(lines(text), at).toEqual([]);
          o.workspace.execute(
            removeTargets({ targets: [{ kind: "node", id: text }] }),
          );
        }
    // One placed over the page has no place in the grid.
    const over = o.put(o.rootId, "over");
    o.style(over, { position: "absolute" });
    o.apply("sidebar-left");
    expect(lines(over)).toEqual([]);
    expect(o.node(o.rootId).layout).toMatchObject({ display: set("flex") });
  }, 60_000);

  it("what stands before main stays above it and what stands after below, the same on every breakpoint", async () => {
    let count = 0;
    for (const presetKey of [
      "sidebar-left",
      "sidebar-right",
      "list-detail",
      "app-shell",
      "holy-grail",
      "dashboard",
      "dashboard-widgets",
    ])
      for (const mode of ["rearrange", "replace"] as const)
        for (const keep of [true, false]) {
          const o = await open();
          const project = o.graph.getEntry(o.graph.projectId);
          if (project?.kind !== "project") throw new Error("project");
          o.workspace.showDefinition(project.definitionIds[0]!);
          o.apply("holy-grail");
          if (keep) {
            for (const name of ["header", "footer"])
              o.style(o.put(o.slot(name), `${name}-${count}`), { height: 30 });
          }
          const names = ["first", "title", "after", "last"];
          const ids = names.map((name) => o.put(o.rootId, `${name}-${count}`));
          count += 1;
          for (const id of ids) o.style(id, { height: 20 });
          const [first, title, after, last] = ids as [
            NodeId,
            NodeId,
            NodeId,
            NodeId,
          ];
          const slots = ["header", "nav", "main", "aside", "footer"].map(
            (name) => o.slot(name),
          );
          o.workspace.execute(
            moveNodes({
              ids: [
                first,
                slots[0]!,
                title,
                ...slots.slice(1, 4),
                after,
                slots[4]!,
                last,
              ],
              parent: { kind: "node", id: o.rootId },
              newId: o.workspace.newId,
              asWritten: true,
            }),
          );
          o.apply(presetKey, { mode });
          for (const breakpoint of ["desktop", "tablet", "mobile"] as const) {
            const at = `${presetKey} · ${mode} · ${keep} · ${breakpoint}`;
            o.workspace.setBreakpoint(breakpoint);
            const y = (id: NodeId) => {
              const record = o.workspace.recordsOfNode(id)[0]!;
              return o.workspace.root.getGeometry([record]).get(record)!.y;
            };
            // Beside a side column that runs the full height, in the columns it leaves.
            const [record, mainRecord] = [title, o.slot("main")].map(
              (id) => o.workspace.recordsOfNode(id)[0]!,
            );
            const geometry = o.workspace.root.getGeometry([
              record!,
              mainRecord!,
            ]);
            if (
              ["app-shell", "dashboard"].includes(presetKey) &&
              keep === false
            )
              expect(geometry.get(record!), at).toMatchObject({
                x: geometry.get(mainRecord!)!.x,
                width: geometry.get(mainRecord!)!.width,
              });
            const sequence = [first, title, o.slot("main"), after, last].map(y);
            expect(sequence, at).toEqual(
              [...sequence].sort((left, right) => left - right),
            );
            expect(new Set(sequence).size, at).toBe(sequence.length);
            // A header of its own row stays above the title, a footer between the two after `main`.
            if (o.names().includes("footer")) {
              expect(y(o.slot("footer")), at).toBeGreaterThan(y(after));
              expect(y(last), at).toBeGreaterThan(y(o.slot("footer")));
            }
            if (o.names().includes("header")) {
              expect(y(o.slot("header")), at).toBeGreaterThan(y(first));
              expect(y(title), at).toBeGreaterThan(y(o.slot("header")));
            }
          }
        }
  }, 60_000);

  it("what is put in the body after a preset, moved or deleted there takes the place applying the preset again gives", async () => {
    const LINES = /^grid(Column|Row|Template)|^display$|^flexDirection$/;
    let count = 0;
    for (const presetKey of PRESET_ORDER)
      for (const kept of [false, true]) {
        const o = await open();
        const { graph, workspace } = o;
        if (kept) {
          o.apply("holy-grail");
          for (const name of ["header", "aside"])
            o.put(o.slot(name), `${name}-late-${count}`);
        }
        o.apply(presetKey);
        const arrangement = () =>
          JSON.stringify(
            // (By node: the order in the body is the author's.)
            [o.rootId, ...[...o.node(o.rootId).children].sort()].map((id) => {
              const node = o.node(id);
              return [
                node.layout,
                node.responsive?.tablet?.layout,
                node.responsive?.mobile?.layout,
              ].map((layout) =>
                Object.entries(layout ?? {})
                  .filter(
                    ([key]) =>
                      LINES.test(key) && (id === o.rootId || /^grid/.test(key)),
                  )
                  .sort(([a], [b]) => (a < b ? -1 : 1))
                  .map(([key, write]) => [
                    key,
                    String((write as { value?: unknown }).value).replace(
                      /\s+/g,
                      " ",
                    ),
                  ]),
              );
            }),
          );
        const bare = arrangement();
        const history = () => workspace.history.getSnapshot().applied;
        /** One step; the preset applied again changes nothing. */
        const same = (step: string, act: () => void) => {
          const [at, before] = [history(), arrangement()];
          act();
          expect(history(), step).toBe(at + 1);
          const now = arrangement();
          o.apply(presetKey);
          expect(now, step).toBe(arrangement());
          workspace.undo();
          workspace.undo();
          expect(arrangement(), step).toBe(before);
          workspace.redo();
          expect(arrangement(), step).toBe(now);
        };
        const tag = `${presetKey} · ${kept}`;
        const ids = ["end", "title", "first"].map((name) => ({
          name,
          ...o.heading(`${name}-late-${count}`),
        }));
        count += 1;
        const main = () =>
          o
            .node(o.rootId)
            .children.indexOf(
              o
                .slots()
                .find(({ slotName }) => ["main", "section"].includes(slotName))!
                .nodeId,
            );
        for (const { name, nodeId, entry } of ids)
          same(`${tag} · ${name}`, () =>
            workspace.execute(
              insertNodes({
                parent: { kind: "node", id: o.rootId },
                ...(name === "end"
                  ? {}
                  : { index: name === "title" ? main() : 0 }),
                entries: [entry],
                rootIds: [nodeId],
                newId: workspace.newId,
              }),
            ),
          );
        const [end, title, first] = ids.map(({ nodeId }) => nodeId) as [
          NodeId,
          NodeId,
          NodeId,
        ];
        same(`${tag} · up`, () =>
          workspace.execute(
            moveNodes({
              ids: [end],
              parent: { kind: "node", id: o.rootId },
              index: main(),
              newId: workspace.newId,
            }),
          ),
        );
        // Placed over the page, or moved into a slot: its row goes, and it takes no line along.
        same(`${tag} · over`, () => o.style(title, { position: "absolute" }));
        workspace.execute(
          moveNodes({
            ids: [first],
            parent: { kind: "node", id: o.node(o.rootId).children[main()]! },
            newId: workspace.newId,
          }),
        );
        for (const id of [title, first])
          expect(
            Object.keys(o.node(id).layout ?? {}).filter((key) =>
              /^grid/.test(key),
            ),
            tag,
          ).toEqual([]);
        workspace.execute(
          removeTargets({
            targets: [end, title].map((id) => ({ kind: "node", id })),
          }),
        );
        expect(graph.getEntry(end), tag).toBeUndefined();
        o.apply(presetKey);
        expect(arrangement(), tag).toBe(bare);
      }
  }, 60_000);

  it("the author's own arrangement is left as it is when something is put in it: that is a row across under it", async () => {
    const o = await open();
    o.apply("app-shell");
    // A column of the author's own: no preset has these places.
    o.style(o.rootId, { gridTemplateColumns: "200px 1fr 1fr" });
    const before = JSON.stringify(o.node(o.rootId).layout);
    const text = o.put(o.rootId, "own-place");
    expect(JSON.stringify(o.node(o.rootId).layout)).toBe(before);
    expect(o.node(text).layout).toEqual({
      gridColumnStart: set("1"),
      gridColumnEnd: set("4"),
      gridRowStart: set("3"),
      gridRowEnd: set("4"),
    });
    // Tracks of another size are still the preset's.
    const sized = await open();
    sized.apply("app-shell");
    sized.style(sized.rootId, { gridTemplateColumns: "300px 1fr" });
    const added = sized.put(sized.rootId, "sized");
    expect(sized.node(sized.rootId).layout).toMatchObject({
      gridTemplateColumns: set("300px 1fr"),
    });
    expect(sized.node(added).layout).toMatchObject({
      gridColumnStart: set("2"),
      gridColumnEnd: set("3"),
    });
  });

  it("what is put in without a place stands before the footer; put at the end, or over the page, last", async () => {
    const o = await open();
    o.apply("holy-grail");
    const added = o.put(o.rootId, "no-place");
    expect(o.node(o.rootId).children.slice(-2)).toEqual([
      added,
      o.slot("footer"),
    ]);
    // (In a slot of its own the end is the end.)
    const [first, second] = [
      o.put(o.slot("footer"), "in-footer-1"),
      o.put(o.slot("footer"), "in-footer-2"),
    ];
    expect(o.node(o.slot("footer")).children).toEqual([first, second]);
  });

  it("main is as high as the screen while something stands under it, unless the author set its height", async () => {
    const o = await open();
    o.apply("app-shell");
    const main = o.slot("main");
    const minHeight = () =>
      ({
        ...o.node(main).sizing,
        ...o.node(main).visual,
      }).minHeight;
    const fresh = minHeight();
    const under = o.put(o.rootId, "under");
    expect(minHeight()).toEqual(set("100.0vh"));
    // A height of the author's is not held open by that minimum.
    o.style(main, { height: 400 });
    expect(minHeight()).toEqual(fresh);
    o.apply("dashboard");
    expect(o.node(main).sizing.height).toEqual(set(400));
    o.style(main, { height: "" });
    expect(minHeight()).toEqual(set("100.0vh"));
    o.workspace.execute(
      removeTargets({ targets: [{ kind: "node", id: under }] }),
    );
    expect(minHeight()).toEqual(fresh);
  });

  it("a row with a kept header takes another area as a column, and is a row again without it", async () => {
    const o = await open();
    o.apply("holy-grail");
    const header = o.put(o.slot("header"), "own-header");
    const aside = o.slot("aside");
    o.put(aside, "own-aside");
    o.apply("sidebar-left");
    expect(o.names()).toEqual(["header", "nav", "main", "aside"]);
    expect(o.node(o.rootId).layout).toMatchObject({
      display: set("grid"),
      gridTemplateColumns: set("auto 1fr auto"),
      gridTemplateRows: set("auto 1fr"),
    });
    expect(o.node(aside).layout).toMatchObject({
      gridColumnStart: set("3"),
      gridRowStart: set("2"),
    });
    const again = JSON.stringify(o.node(o.rootId));
    o.apply("sidebar-left");
    expect(JSON.stringify(o.node(o.rootId))).toBe(again);
    o.apply("sidebar-left", {
      into: { [o.slot("header")]: "main", [aside]: "main" },
    });
    expect(o.graph.getEntry(header)).toBeDefined();
    expect(o.names()).toEqual(["nav", "main"]);
    expect(o.node(o.rootId).layout).toMatchObject({
      display: set("flex"),
      flexDirection: set("row"),
    });
    expect(o.node(o.rootId).layout).not.toHaveProperty("gridTemplateRows");
    expect(o.node(o.slot("main")).layout).not.toHaveProperty("gridRowStart");
  });

  it("a side panel kept in a Frame's grid area fills it, and takes an app frame's width again", async () => {
    const o = await open();
    o.apply("app-shell");
    const nav = o.slot("nav");
    o.workspace.execute(renameNode({ id: nav, name: "Mine" }));
    const project = o.graph.getEntry(o.graph.projectId);
    if (project?.kind !== "project") throw new Error("project");
    o.workspace.showDefinition(project.definitionIds[0]!);
    const boxes = (id: NodeId) => {
      const record = o.workspace.recordsOfNode(id)[0]!;
      return o.workspace.root.getGeometry([record]).get(record)!;
    };
    o.apply("holy-grail");
    expect(o.slot("nav")).toBe(nav);
    expect(boxes(nav).width).toBe(200);
    o.apply("app-shell");
    expect(boxes(nav).width).toBe(200);
    o.apply("sidebar-left");
    expect(boxes(o.slot("main")).x).toBeGreaterThanOrEqual(boxes(nav).width);
  });

  it("an app frame's column with the author's content starts below the header and stays on a phone", async () => {
    const o = await open();
    o.apply("holy-grail");
    o.put(o.slot("nav"), "links");
    o.style(o.slot("nav"), { padding: 16 });
    o.apply("app-shell");
    const nav = o.node(o.slot("nav"));
    expect(nav.layout).toMatchObject({
      gridRowStart: set("2"),
      gridRowEnd: set("3"),
    });
    expect(nav.layout).not.toHaveProperty("position");
    expect(nav.visual).not.toHaveProperty("height");
    expect(nav.responsive?.mobile?.layout ?? {}).not.toHaveProperty("display");
    expect(o.node(o.rootId).responsive?.mobile?.layout).toMatchObject({
      display: set("flex"),
      flexDirection: set("column"),
    });

    // The preset's own parts keep the preset's place.
    o.apply("holy-grail", { mode: "replace" });
    o.apply("app-shell");
    const part = o.node(o.slot("nav"));
    expect(part.layout).toMatchObject({
      gridRowStart: set("1"),
      position: set("sticky"),
    });
    expect(part.responsive?.mobile?.layout?.display).toEqual(set("none"));

    // Another header than the preset's: no fixed 56.
    o.apply("holy-grail", { mode: "replace" });
    o.put(o.slot("header"), "tall");
    o.apply("app-shell");
    expect(o.node(o.slot("nav")).layout?.gridRowStart).toEqual(set("2"));
    expect(o.node(o.slot("nav")).visual).not.toHaveProperty("paddingTop");
  });
});
