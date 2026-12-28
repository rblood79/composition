import { beforeEach, describe, expect, it, vi } from "vitest";

const showToast = vi.fn();
vi.mock("../../stores/toast", () => ({
  useToastStore: { getState: () => ({ showToast }) },
}));

import { CatalogValidationError } from "../../../../../../packages/shared/src/catalog/document/validation";
import { notifyEditError } from "../operationNotice";

/**
 * Shared field definition — each rule a link met names its reason (not the raw path), and the
 * answer repeats when the same action is refused again (the toast cooldown is for alerts).
 */
describe("shared definition refusal notices", () => {
  beforeEach(() => showToast.mockReset());

  it.each([
    ["SHARED_DEFINITION_CYCLE", "operation.sharedDefinitionCycle"],
    ["SHARED_DEFINITION_MISSING", "operation.sharedDefinitionMissing"],
    ["SHARED_DEFINITION_TYPE", "operation.sharedDefinitionType"],
    ["SHARED_DEFINITION_SHAPE", "operation.sharedDefinitionShape"],
    ["SHARED_DEFINITION_ROW_UNIT", "operation.sharedDefinitionRowUnit"],
    ["BUSINESS_ACTION_FIELD_MISSING", "operation.businessActionField"],
    ["RELATION_CONSTRAINT", "operation.relationConstraint"],
  ])("%s → its own message", (code, key) => {
    notifyEditError(
      new CatalogValidationError(code, "collections.schema.sharedDefinition"),
    );
    expect(showToast.mock.calls[0]![0]).toBe("info");
    expect(showToast.mock.calls[0]![2]).toMatchObject({ messageKey: key });
  });

  it("a refusal asked again is answered again (no cooldown)", () => {
    const refusal = () =>
      new CatalogValidationError(
        "SHARED_DEFINITION_MISSING",
        "collections.schema.sharedDefinition",
      );
    notifyEditError(refusal());
    notifyEditError(refusal());
    expect(showToast).toHaveBeenCalledTimes(2);
    expect(showToast.mock.calls[1]![2]).toMatchObject({ bypassCooldown: true });
  });
});
