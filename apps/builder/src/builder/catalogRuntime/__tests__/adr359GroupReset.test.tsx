/**
 * ADR-359 Phase 2 (decision 10) — a choice made in a group's selection row stays with the element,
 * and only 「기본값으로」 takes it off. The group row writes through its own command; the reset must
 * remove the key, not write the shown value again.
 */
import "fake-indexeddb/auto";
import { act, fireEvent, render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { openAdr296 } from "../../../preview/catalog/__tests__/support/adr296Harness";
import { I18nProvider } from "../../../i18n";
import { CatalogPropertiesBody } from "../../panels/properties/catalog/CatalogPropertiesPanel.components";
import { QuickConnectHostContext } from "../../panels/datatable/usage/quickConnectHost";
import { createCatalogQuickConnectHost } from "../../panels/datatable/usage/catalogQuickConnectHost";
import { catalogEditContract } from "../editContract";
import { CatalogWorkspaceProvider } from "../react";
import {
  catalogGroupKeysFields,
  catalogGroupKeysWriteCommand,
} from "../singleSelection";

describe("ADR-359 — 「기본값으로」 on a group's selection row", () => {
  it.each(["RadioGroup", "ToggleButtonGroup", "Tabs"])("%s", async (type) => {
    const h = await openAdr296();
    let ui: ReturnType<typeof render> | undefined;
    try {
      const id = h.add(type);
      const identity = h.workspace.recordsOfNode(id)[0]!;
      const group = catalogGroupKeysFields(h.workspace.root, identity)[0]!;
      const value = group.options.at(-1)!.value;
      h.run(
        catalogGroupKeysWriteCommand(
          h.workspace,
          identity,
          group.key,
          group.many ? [value] : value,
        )!,
      );
      expect(h.node(id).props[group.key]).toBeDefined();
      const target = { kind: "node" as const, id };
      const host = createCatalogQuickConnectHost(
        h.workspace,
        {
          apply: async () => ({ applied: [], inverse: [] }),
          collection: () => undefined,
        },
        (name) => name,
      );
      ui = render(
        <I18nProvider initialLocale="en-US">
          <CatalogWorkspaceProvider workspace={h.workspace}>
            <QuickConnectHostContext.Provider value={host}>
              <CatalogPropertiesBody
                selection={{
                  first: h.workspace.itemsOfNode(id, 1)[0]!,
                  targets: [target],
                  contract: catalogEditContract(
                    h.graph(),
                    h.workspace.readModel,
                    target,
                  ),
                  title: type,
                  named: false,
                  subpartOwner: undefined,
                  graph: h.graph(),
                  workspace: h.workspace,
                  root: h.workspace.root,
                }}
              />
            </QuickConnectHostContext.Provider>
          </CatalogWorkspaceProvider>
        </I18nProvider>,
      );
      const reset = ui.getAllByRole("button", {
        name: /^Reset (Value|Selected)/,
      });
      expect(reset).toHaveLength(1);
      await act(async () => {
        fireEvent.click(reset[0]!);
      });
      expect(h.node(id).props[group.key]).toBeUndefined();
    } finally {
      ui?.unmount();
      h.workspace.dispose();
    }
  });
});
