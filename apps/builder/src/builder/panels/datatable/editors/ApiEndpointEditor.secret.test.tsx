// @vitest-environment jsdom
/** The Auth tab's secret: never in a `value` attribute, saved for the endpoint's origin. */
import { onServer } from "../../../stores/utils/__tests__/support/testApiServer";
import "fake-indexeddb/auto";
import { cleanup, fireEvent, render, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

(Element.prototype as { getAnimations?: () => Animation[] }).getAnimations ??=
  () => [];

vi.mock("../../../stores/data", () => ({
  useDataStore: (selector: (s: Record<string, unknown>) => unknown) =>
    selector({
      applyDataChange: vi.fn(),
      executeApiEndpoint: vi.fn(),
      loadingApis: new Set(),
      apiRuns: new Map(),
      collections: new Map(),
      apiServers: new Map(),
    }),
}));

import { I18nProvider } from "@/i18n";
import type { ApiEndpoint } from "../../../../types/builder/data.types";
import { listSecretNames } from "../utils/secretVault";
import { ApiEndpointEditor } from "./ApiEndpointEditor";

afterEach(cleanup);

it("saves the typed secret for the endpoint origin without a value attribute", async () => {
  const endpoint = {
    id: "ep1",
    project_id: "p",
    name: "orders",
    method: "GET",
    ...onServer("https://api.test"),
    path: "/orders",
    headers: [
      { key: "Authorization", value: "Bearer {{secret.K}}", enabled: true },
    ],
    queryParams: [],
    bodyType: "none",
    responseMapping: { dataPath: "" },
    timeout: 30000,
  } as unknown as ApiEndpoint;
  const view = render(
    <I18nProvider initialLocale="en-US">
      <ApiEndpointEditor endpoint={endpoint} onClose={() => {}} />
    </I18nProvider>,
  );
  fireEvent.click(view.getByRole("tab", { name: "Auth" }));
  const input = view.container.querySelector<HTMLInputElement>(
    'input[type="password"]',
  )!;
  fireEvent.change(input, { target: { value: "FAKE-SECRET" } });
  expect(input.getAttribute("value")).toBeNull();
  const save = view.getByRole("button", { name: /^Save$/ });
  expect(save).toHaveProperty("disabled", false);
  fireEvent.click(save);
  await waitFor(() => expect(input.value).toBe(""));
  expect(await listSecretNames("p", "https://api.test/x")).toEqual(["K"]);
  expect(await listSecretNames("p", "https://other.test")).toEqual([]);
});
