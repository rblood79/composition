import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, it, expect, vi } from "vitest";
import { I18nProvider } from "../../../../i18n";
import { ComponentsPanelView } from "../ComponentsPanelView";

afterEach(cleanup);
it("shows Korean component names, matches English and shows localized empty results", async () => {
  const add = vi.fn();
  const { container } = render(
    <I18nProvider initialLocale="ko-KR">
      <ComponentsPanelView handleAddElement={add} />
    </I18nProvider>,
  );
  const input = container.querySelector("input")!;
  fireEvent.change(input, { target: { value: "zzzzxyz" } });
  expect(await screen.findByText("컴포넌트를 찾을 수 없습니다")).toBeDefined();
  fireEvent.change(input, { target: { value: "  asset card  " } });
  fireEvent.click(await screen.findByText("에셋 카드"));
  expect(add).toHaveBeenCalledWith("AssetCard", undefined, undefined);
});
