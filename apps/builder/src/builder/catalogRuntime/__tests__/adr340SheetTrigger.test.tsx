import { render, cleanup } from "@testing-library/react";
import { Button } from "react-aria-components";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CatalogSheetTrigger } from "../../../../../../packages/shared/src/catalog/runtime/sheetTrigger.components";

afterEach(cleanup);

const draw = (triggerHidden: boolean) => {
  const onOpenChange = vi.fn();
  render(
    <CatalogSheetTrigger
      isOpen
      onOpenChange={onOpenChange}
      triggerHidden={triggerHidden}
    >
      <Button>Menu</Button>
      <div />
    </CatalogSheetTrigger>,
  );
  return onOpenChange;
};

describe("ADR-340 R4 — a Sheet with no trigger on screen", () => {
  it("closes when its trigger is not shown at this width", () => {
    expect(draw(true)).toHaveBeenCalledWith(false);
  });
  it("stays open while its trigger is shown", () => {
    expect(draw(false)).not.toHaveBeenCalled();
  });
});
