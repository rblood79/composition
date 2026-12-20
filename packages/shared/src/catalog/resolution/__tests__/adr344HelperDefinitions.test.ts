import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { documentOf, node } from "../../commands/__tests__/fixture";
import { CatalogGraph } from "../../document/graph";
import { buildCatalogLibrary } from "../../document/library";
import {
  LIBRARY_CONTRACT_VERSION,
  type LibraryDefinition,
  type LibraryTemplateNode,
  type NodeId,
} from "../../document/types";
import { resolveCatalogNode, type ResolvedCatalogNode } from "../resolver";

const names = [
  "frame",
  "ContextualHelp",
  "ActionButton",
  "Icon",
  "Gantt",
  "Toolbar",
] as const;
function graphOf(template: boolean, variant: "help" | "info") {
  const definitions: LibraryDefinition[] = names.map((name) => ({
    id: `lib:definition:${name}`,
    name,
    mode: "native",
    bindingId: "box",
    accepts: { variant: "string", iconName: "string", orientation: "string" },
    defaults: {},
    visual: {},
    stateRules: {},
  }));
  const specs = [
    ["root", "frame", ["help", "schedule", "looseIcon", "looseToolbar"], {}],
    ["help", "ContextualHelp", ["button"], { variant }],
    ["button", "ActionButton", ["glyph"], {}],
    ["glyph", "Icon", [], { iconName: "authored" }],
    ["schedule", "Gantt", ["toolbar"], {}],
    ["toolbar", "Toolbar", [], { orientation: "vertical" }],
    ["looseIcon", "Icon", [], { iconName: "authored" }],
    ["looseToolbar", "Toolbar", [], {}],
  ] as const;
  const templates: LibraryTemplateNode[] = template
    ? specs.map(([id, type, children, props]) => ({
        id: `lib:template:${id}`,
        definitionId: `lib:definition:${type}`,
        children: children.map((id) => `lib:template:${id}` as const),
        props,
        visual: {},
      }))
    : [];
  if (template)
    definitions.push({
      id: "lib:definition:Wrapper",
      name: "Wrapper",
      mode: "composite",
      templateRootId: "lib:template:root",
      accepts: {},
      defaults: {},
      visual: {},
      stateRules: {},
    });
  const library = buildCatalogLibrary({
    contractVersion: LIBRARY_CONTRACT_VERSION,
    revision: "helper-definitions",
    bindingIds: ["box"],
    actionOpCodes: [],
    definitions,
    templates,
    tokens: [],
  });
  const nodes = template
    ? [node("root", "lib:definition:Wrapper")]
    : specs.map(([id, type, children, props]) =>
        node(id, `lib:definition:${type}`, {
          children: children.map((id) => `project:node:${id}` as NodeId),
          props: Object.fromEntries(
            Object.entries(props).map(([key, value]) => [
              key,
              { kind: "set", value },
            ]),
          ),
        }),
      );
  return new CatalogGraph(documentOf(nodes, ["root"]), library);
}
const find = (
  root: ResolvedCatalogNode,
  name: string,
): ResolvedCatalogNode | undefined =>
  root.sourceId.endsWith(`:${name}`)
    ? root
    : root.children.map((child) => find(child, name)).find(Boolean);

describe("이미 해석한 definition을 owner/template helper가 공유한다", () => {
  // (The fixture sets no site language — the toolbar's name would follow the machine's.)
  beforeAll(() => vi.stubGlobal("navigator", { language: "en-US" }));
  afterAll(() => vi.unstubAllGlobals());
  it.each([false, true])(
    "template=%s — 같은 Icon/Toolbar definition의 재조회와 context 의미",
    (template) => {
      for (const variant of ["help", "info"] as const) {
        const graph = graphOf(template, variant);
        const reads = { Icon: 0, Toolbar: 0 };
        const originalGet = Map.prototype.get;
        const get = vi.spyOn(Map.prototype, "get").mockImplementation(function (
          this: Map<unknown, unknown>,
          key: unknown,
        ) {
          if (key === "lib:definition:Icon") reads.Icon++;
          if (key === "lib:definition:Toolbar") reads.Toolbar++;
          return originalGet.call(this, key);
        });
        let resolved: ResolvedCatalogNode;
        try {
          resolved = resolveCatalogNode(graph, "project:node:root")!;
        } finally {
          get.mockRestore();
        }
        expect(find(resolved, "glyph")).toMatchObject({
          definitionId: "lib:definition:Icon",
          props: {
            iconName: variant === "info" ? "info" : "circle-question-mark",
          },
        });
        expect(find(resolved, "toolbar")).toMatchObject({
          definitionId: "lib:definition:Toolbar",
          props: {
            catalogScheduleNavigation: "Gantt",
            "aria-label": "Gantt navigation",
          },
          layout: { alignSelf: "flex-start" },
        });
        expect(find(resolved, "looseIcon")?.props.iconName).toBe("authored");
        expect(
          find(resolved, "looseToolbar")?.props.catalogScheduleNavigation,
        ).toBeUndefined();
        // 역할마다 두 record × 추가 helper 13곳의 이미 읽은 definition 조회 26회를 없앤다.
        expect(reads).toEqual({
          Icon: template ? 21 : 23,
          Toolbar: template ? 21 : 23,
        });
      }
    },
  );
});
