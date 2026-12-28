import { beforeEach, describe, expect, it, vi } from "vitest";

const showToast = vi.fn();
vi.mock("../../stores/toast", () => ({
  useToastStore: { getState: () => ({ showToast }) },
}));

import { CatalogValidationError } from "../../../../../../packages/shared/src/catalog/document/validation";
import { notifyEditError } from "../operationNotice";

/**
 * ADR-347 R2 — a limit unit · reference key refusal names its field and units: the notice reads the
 * params the check put on the refusal, not the words of its message (a rewording leaves it whole).
 */
describe("ADR-347 refusal notices read the refusal's params", () => {
  beforeEach(() => showToast.mockReset());

  it("a limit unit refusal → field · value unit · step unit", () => {
    const params = { field: "tanks.qty", value: "kg", limit: "L" };
    notifyEditError(
      new CatalogValidationError(
        "LIMIT_UNIT_MISMATCH",
        "data:collection:tanks.qty.limit.max · kg · L",
        params,
      ),
    );
    expect(showToast.mock.calls[0]![0]).toBe("info");
    expect(showToast.mock.calls[0]![2]).toMatchObject({
      messageKey: "operation.limitUnitMismatch",
      messageParams: params,
    });
  });

  it("a reference key refusal → its field", () => {
    notifyEditError(
      new CatalogValidationError(
        "REFERENCE_KEY_FIELD",
        "data:collection:tanks.wh.reference",
        { field: "tanks.wh" },
      ),
    );
    expect(showToast.mock.calls[0]![2]).toMatchObject({
      messageParams: { field: "tanks.wh" },
    });
  });

  it("a message alone is not taken apart", () => {
    notifyEditError(
      new CatalogValidationError(
        "LIMIT_UNIT_MISMATCH",
        "data:collection:tanks.qty.limit.max · kg · L",
      ),
    );
    expect(showToast.mock.calls[0]![2]).not.toHaveProperty("messageParams");
  });
});
