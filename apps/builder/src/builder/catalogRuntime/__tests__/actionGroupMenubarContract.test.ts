import { expect, it } from "vitest";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { resolveCapabilities } from "../../../../../../packages/shared/src/interactions/capabilityRegistry";
import { openAdr296 } from "../../../preview/catalog/__tests__/support/adr296Harness";
import { getAiCatalogEntry } from "../../../services/ai/catalog/componentCatalog";
import { evaluateVisibility } from "../../panels/properties/generic/evaluateVisibility";
import { createCatalogAiWriteHost } from "../aiHost";
import { catalogCreationEditFields } from "../creationContract";
import { catalogEditContract } from "../editContract";

it("keeps menu-only fields out of action group creation, AI and interactions", () => {
  const group = catalogCreationEditFields("ActionButtonGroup").map(
    (f) => f.key,
  );
  const ai = getAiCatalogEntry("ActionButtonGroup")!.props.map((f) => f.name);
  for (const key of ["catalogMenubar", "menubarLoop"]) {
    expect(group).not.toContain(key);
    expect(ai).not.toContain(key);
  }
  expect(group).toContain("orientation");
  expect(ai).toContain("isDisabled");
  expect(
    Object.values(resolveCapabilities("ActionButtonGroup")).some(
      (action) => action.prop === "menubarLoop",
    ),
  ).toBe(false);
  expect(resolveCapabilities("Toolbar").toggleMenubarLoop).toBeDefined();
});

it.each([true, false])(
  "loads old group menu fields without offering them and keeps the Menubar option (loop=%s)",
  async (loop) => {
    const h = await openAdr296();
    try {
      const group = h.add("ActionButtonGroup", {
        catalogMenubar: true,
        menubarLoop: loop,
      });
      const toolbar = h.add("Toolbar");
      const menu = h.add("Menubar", { menubarLoop: loop });
      const fields = (id: typeof group) =>
        catalogEditContract(h.graph(), h.workspace.readModel, {
          kind: "node",
          id,
        }).fields;
      const saved = h.graph().exportDocument();
      const restored = new CatalogGraph(saved, h.library);
      expect(restored.getEntry(group)).toMatchObject({
        props: {
          catalogMenubar: { value: true },
          menubarLoop: { value: loop },
        },
      });
      expect(restored.exportDocument()).toEqual(saved);
      expect(fields(group).map((f) => f.key)).not.toContain("menubarLoop");
      for (const id of [toolbar, menu]) {
        const fieldsForId = fields(id);
        const field = fieldsForId.find((f) => f.key === "menubarLoop")!;
        const values = Object.fromEntries(
          fieldsForId.map((f) => [f.key, f.currentValue]),
        );
        expect(evaluateVisibility(field.visibleWhen, values)).toBe(id === menu);
        if (id === menu) expect(field.currentValue).toBe(loop);
      }
      const host = createCatalogAiWriteHost(h.workspace);
      const props = { menubarLoop: !loop };
      const refused = { ok: false, error: "PROP_NOT_ACCEPTED: menubarLoop" };
      expect(
        await host.create({ type: "ActionButtonGroup", parentId: null, props }),
      ).toMatchObject(refused);
      expect(
        await host.update(h.workspace.recordsOfNode(group)[0]!, { props }),
      ).toMatchObject(refused);
    } finally {
      h.workspace.dispose();
    }
  },
);
