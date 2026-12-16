// @vitest-environment jsdom

import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { I18nProvider } from "../../../../i18n";
import { CatalogDefinitionsSection } from "./CatalogDefinitionsSection";

const { workspace, openDefinition } = vi.hoisted(() => ({
  workspace: { runtime: { graph: {} } },
  openDefinition: vi.fn(),
}));

vi.mock("../../../catalogRuntime/react", () => ({
  useCatalogWorkspace: () => workspace,
  useCatalogSession: (select: (state: { definitionView: string }) => string) =>
    select({ definitionView: "layout-1" }),
}));
vi.mock("../../../catalogRuntime/useCatalogLayouts", () => ({
  useCatalogLayouts: () => [
    { id: "layout-1", name: "Layout", usage: "layout" },
  ],
}));
vi.mock("../../../catalogRuntime/commandRunner", () => ({
  useCatalogCommandRunner: () => vi.fn(),
}));
vi.mock("../../../catalogRuntime/openView", () => ({
  openCatalogPage: openDefinition,
}));

afterEach(cleanup);

it("열린 Layout 행을 다시 누르면 본문을 재선택하고 이름 입력은 건드리지 않는다", () => {
  render(
    <I18nProvider>
      <CatalogDefinitionsSection usage="layout" />
    </I18nProvider>,
  );
  const label = screen.getByText("Layout");
  fireEvent.click(label);
  expect(openDefinition).toHaveBeenCalledWith(workspace, "layout-1");

  fireEvent.doubleClick(label);
  openDefinition.mockClear();
  fireEvent.click(screen.getByRole("textbox"));
  expect(openDefinition).not.toHaveBeenCalled();
});
