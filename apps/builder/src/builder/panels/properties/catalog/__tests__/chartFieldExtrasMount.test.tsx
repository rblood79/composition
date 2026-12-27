import { act, cleanup, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { I18nProvider } from "@/i18n";
import { CatalogWorkspaceProvider } from "@/builder/catalogRuntime/react";
import { openAdr296 } from "../../../../../preview/catalog/__tests__/support/adr296Harness";
import { createCatalogQuickConnectHost } from "../../../datatable/usage/catalogQuickConnectHost";
import { QuickConnectHostContext } from "../../../datatable/usage/quickConnectHost";
import { CatalogPropertiesBody } from "../CatalogPropertiesPanel.components";
import { useCatalogPropertiesSelection } from "../CatalogPropertiesPanel.runtime";

// 차트 전용 칸은 차트를 골랐을 때만 돈다 — 패널 본문에서 부르면 모든 요소의 선택마다 돌았다
// (성능 ratchet `useChartPropertyExtras.tsx#(anonymous)` 30 → 90, ADR-352 Phase 4 의 파일 구독).
const calls = vi.hoisted(() => ({ n: 0 }));
vi.mock("../../useChartPropertyExtras", async (load) => {
  const actual = await load<Record<string, unknown>>();
  return Object.fromEntries(
    Object.entries(actual).map(([name, value]) => [
      name,
      typeof value === "function"
        ? (...args: unknown[]) => {
            calls.n += 1;
            return (value as (...a: unknown[]) => unknown)(...args);
          }
        : value,
    ]),
  );
});

afterEach(cleanup);

function Properties() {
  return <CatalogPropertiesBody selection={useCatalogPropertiesSelection()} />;
}

it("차트가 아닌 요소의 선택은 차트 전용 칸을 돌리지 않는다", async () => {
  const h = await openAdr296();
  try {
    const select = (id: ReturnType<typeof h.add>) =>
      act(() => {
        calls.n = 0;
        h.workspace.selectRecords([h.workspace.root.recordsOfSource(id)[0]!]);
      });
    const first = h.add("Button");
    const second = h.add("Button");
    const text = h.add("Text");
    const chart = h.add("Chart");
    select(first);
    const ui = render(
      <I18nProvider initialLocale="en-US">
        <CatalogWorkspaceProvider workspace={h.workspace}>
          <QuickConnectHostContext.Provider
            value={createCatalogQuickConnectHost(
              h.workspace,
              {
                apply: async () => ({ applied: [], inverse: [] }),
                collection: () => undefined,
              },
              (name) => name,
            )}
          >
            <Properties />
          </QuickConnectHostContext.Provider>
        </CatalogWorkspaceProvider>
      </I18nProvider>,
    );
    expect(ui.container.querySelector(".section")).not.toBeNull();
    expect(calls.n).toBe(0);
    for (const id of [second, text]) {
      select(id);
      expect(calls.n).toBe(0);
    }
    select(chart);
    expect(calls.n).toBeGreaterThan(0);
    expect(
      ui.container.querySelector('[data-section-id="chartType"]'),
    ).not.toBeNull();
    // 차트에서 돌아와도 같다.
    select(first);
    expect(calls.n).toBe(0);
    expect(
      ui.container.querySelector('[data-section-id="chartType"]'),
    ).toBeNull();
  } finally {
    cleanup();
    h.workspace.dispose();
  }
});
