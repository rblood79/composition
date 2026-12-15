import { render, screen, fireEvent } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { I18nProvider } from "react-aria";
import { CellProvenanceExplanation } from "../../../../../../packages/shared/src/catalog/runtime/cellProvenance.components";

describe("계산 근거 팝오버", () => {
  it("셀에서 열어 출처와 제외 건수를 확인한다", async () => {
    render(
      <I18nProvider locale="ko-KR">
        <CellProvenanceExplanation
          value={{
            source: "local",
            operation: "sum",
            collectionId: "leases",
            field: "qty",
            included: 2,
            excluded: 1,
            completeness: "complete",
          }}
        />
      </I18nProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "계산 근거" }));
    expect(
      await screen.findByRole("dialog", { name: "계산 근거" }),
    ).toBeTruthy();
    expect(screen.getByText("포함 2 · 제외 1")).toBeTruthy();
    expect(screen.getByText("조회 완료")).toBeTruthy();
  });
});
