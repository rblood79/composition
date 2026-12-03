import { describe, expect, it } from "vitest";
import { CatalogGraph } from "../../../../../../../packages/shared/src/catalog/document/graph";
import { createG1Fixture } from "../../../../../../../packages/shared/src/catalog/document/fixture";
import type {
  NodeEntry,
  NodeId,
} from "../../../../../../../packages/shared/src/catalog/document/types";
import {
  catalogInstanceOverrideCount,
  catalogInstanceOverrideRows,
  OVERRIDE_ROOT_GROUP,
} from "./catalogOverrideRows";

/**
 * The Overrides menu (2026-12-03): the closed trigger counts with `catalogInstanceOverrideCount`,
 * the open menu lists `catalogInstanceOverrideRows` — every override kind, the same number.
 */
describe("Component section Overrides — count = rows", () => {
  it("counts every kind the menu lists (root whole field · position patch · hidden · state · breakpoint · replace)", () => {
    const { document, library } = createG1Fixture();
    const card = "project:node:cardA" as NodeId;
    const replacement: NodeEntry = {
      kind: "node",
      id: "project:node:rep" as NodeId,
      definitionId: "lib:definition:text",
      children: [],
      props: {},
      visual: {},
      sizing: {},
      descendantOverrides: [],
    };
    const cardA = document.entries[card] as NodeEntry;
    const entries = {
      ...document.entries,
      [replacement.id]: replacement,
      [card]: {
        ...cardA,
        fills: [
          {
            kind: "color",
            id: "f1",
            enabled: true,
            opacity: 1,
            blendMode: "normal",
            color: "#00ff00ff",
          },
        ],
        descendantOverrides: [
          {
            kind: "patch",
            address: {
              instances: [card],
              templatePath: ["lib:template:cardRoot", "lib:template:cardText"],
            },
            visual: { color: { kind: "set", value: "#ff0000" } },
            enabled: false,
            stateRules: { hover: { opacity: { kind: "set", value: 0.5 } } },
            responsive: {
              tablet: {
                sizing: { width: { kind: "set", value: 240 } },
                layout: { display: { kind: "set", value: "flex" } },
                visual: { fontSize: { kind: "set", value: 12 } },
              },
            },
          },
          {
            kind: "replace",
            address: {
              instances: [card],
              templatePath: [
                "lib:template:cardRoot",
                "lib:template:badgeInstance",
              ],
            },
            replacementId: replacement.id,
          },
        ],
      } as NodeEntry,
    };
    const graph = new CatalogGraph({ ...document, entries }, library);
    const t = (key: string) => key.split(".").at(-1)!;
    const rows = catalogInstanceOverrideRows(graph, card, t);
    expect(rows.map((row) => [row.group === OVERRIDE_ROOT_GROUP, row.label]))
      .toMatchInlineSnapshot(`
        [
          [
            true,
            "overrideFill",
          ],
          [
            false,
            "Text.color",
          ],
          [
            false,
            "Text.overrideHidden",
          ],
          [
            false,
            "Text.hover.opacity",
          ],
          [
            false,
            "Text.tablet.fontSize",
          ],
          [
            false,
            "Text.tablet.width",
          ],
          [
            false,
            "Text.tablet.display",
          ],
          [
            false,
            "Box → Text",
          ],
        ]
      `);
    expect(catalogInstanceOverrideCount(graph, card)).toBe(rows.length);
    // Ids stay distinct (they key the menu items).
    expect(new Set(rows.map((row) => row.id)).size).toBe(rows.length);
  });
});
