// @vitest-environment jsdom
import userEvent from "@testing-library/user-event";
import { cleanup, render } from "@testing-library/react";
import { afterEach, it, expect, vi } from "vitest";
import { I18nProvider, useI18n } from "../../../../i18n";
import { ImportPreview } from "./ImportPreview";

vi.mock("../../../stores/data", () => {
  const collections = new Map([
    [
      "shops",
      {
        id: "shops",
        name: "Shops",
        keyField: "key",
        schema: [{ id: "key", key: "id", type: "string" }],
        runtimeData: [{ id: "A" }, { id: "A" }],
        useMockData: false,
      },
    ],
  ]);
  return {
    useDataStore: (
      select: (state: { collections: typeof collections }) => unknown,
    ) => select({ collections }),
  };
});

function SwitchLanguage() {
  const { setLocale } = useI18n();
  return <button onClick={() => setLocale("ko-KR")}>한국어</button>;
}
afterEach(cleanup);
it("localizes reference matches, missing values, duplicates and sample status", async () => {
  const view = render(
    <I18nProvider initialLocale="en-US">
      <SwitchLanguage />
      <ImportPreview
        rows={[{ SHOP_ID: "A" }, { SHOP_ID: "B" }]}
        source="json"
        schema={[]}
        collectionId="sales"
        rowCount={0}
        write={async () => true}
        onDone={() => {}}
      />
    </I18nProvider>,
  );
  const user = userEvent.setup();
  await user.click(
    await view.findByRole("button", {
      name: /SHOP_ID Data meaning suggestions/,
    }),
  );
  expect(
    await view.findAllByText(
      "Reference Shops · Matched 1 (50%) · Missing 1 · Duplicates 1 · Sample",
    ),
  ).not.toHaveLength(0);
  await user.keyboard("{Escape}");
  await user.click(view.getByText("한국어"));
  await user.click(
    await view.findByRole("button", { name: /SHOP_ID 데이터 의미 제안/ }),
  );
  expect(
    await view.findAllByText(
      "Shops 참조 · 일치 1 (50%) · 누락 1 · 중복 1 · 표본",
    ),
  ).not.toHaveLength(0);
});
