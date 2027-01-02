import { describe, expect, it } from "vitest";
import { CATALOG_STATE_PROVIDERS } from "../../document/stateProviders";
import { CATALOG_RAC_SLOT_CONSUMERS } from "../../racSlotContract";
import { catalogExecutionIssues } from "../executionConformance";

describe("ADR-359 — this build answers what the definitions declare", () => {
  it("has no difference", () => {
    expect(catalogExecutionIssues()).toEqual([]);
  });

  it("reports a state key the installed side no longer gives", () => {
    const table = CATALOG_STATE_PROVIDERS as Record<string, readonly string[]>;
    const own = table.Button!;
    table.Button = [...own, "isNew"];
    try {
      expect(catalogExecutionIssues()).toEqual(["state:Button"]);
    } finally {
      table.Button = own;
    }
  });

  it("reports a slot receiver the installed side no longer has", () => {
    const table = CATALOG_RAC_SLOT_CONSUMERS as unknown as Record<
      string,
      string
    >;
    const own = table.Menu!;
    delete table.Menu;
    try {
      expect(catalogExecutionIssues()).toEqual(["slot:Menu"]);
    } finally {
      table.Menu = own;
    }
  });
});
