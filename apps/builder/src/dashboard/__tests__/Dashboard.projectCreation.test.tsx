// @vitest-environment jsdom

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mockGetAllProjects = vi.hoisted(() => vi.fn());

vi.mock("react-router", () => ({
  useNavigate: () => vi.fn(),
  useLocation: () => ({ pathname: "/dashboard", state: null }),
}));

vi.mock("../../builder/catalogRuntime/storage", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  CatalogStorage: class {
    list = mockGetAllProjects;
  },
}));

vi.mock("../../builder/stores/history/historyIndexedDB", () => ({
  historyIndexedDB: {
    clearPageHistory: vi.fn(),
  },
}));

import { I18nProvider } from "../../i18n";
import Dashboard from "../index";

describe("Dashboard project creation entry points", () => {
  beforeEach(() => {
    mockGetAllProjects.mockResolvedValue([]);
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({
        matches: false,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    );
    vi.stubGlobal(
      "requestAnimationFrame",
      vi.fn((callback: FrameRequestCallback) => {
        window.setTimeout(() => callback(0), 0);
        return 1;
      }),
    );
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    document.documentElement.removeAttribute("data-builder-theme");
  });

  it("uses Korean for search, project creation and the name editor", async () => {
    render(
      <I18nProvider initialLocale="ko-KR">
        <Dashboard />
      </I18nProvider>,
    );
    const empty = await screen.findByText("아직 프로젝트가 없습니다");
    expect(screen.getByPlaceholderText("프로젝트 검색")).toBeTruthy();
    fireEvent.click(
      within(empty.parentElement!).getByRole("button", { name: "새 프로젝트" }),
    );
    expect(
      await screen.findByRole("textbox", { name: "프로젝트 이름" }),
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "취소" })).toBeTruthy();
  });

  it("localizes the project count, time and actions without translating a user name", async () => {
    mockGetAllProjects.mockResolvedValue([
      {
        projectId: "project:project:p-1",
        name: "My Book",
        createdAt: Date.now() - 180000,
      },
    ]);
    render(
      <I18nProvider initialLocale="ko-KR">
        <Dashboard />
      </I18nProvider>,
    );
    expect(await screen.findByText("My Book")).toBeTruthy();
    expect(screen.getByText("3분 전")).toBeTruthy();
    expect(screen.getByText("최근 30일 동안 편집한 프로젝트 1개")).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "My Book 프로젝트 작업" }),
    ).toBeTruthy();
  });

  // "New project" 헤더 버튼은 f94723db1 (2026-08-28) 로 <header> 에서 <main> 의 toolbar 로 옮겨졌다 — 진입점 2곳 유지
  it.each([
    ["toolbar", "toolbar"],
    ["empty state", "empty"],
  ] as const)(
    "shows the project name editor from the %s button when no projects exist",
    async (_entryPoint, surface) => {
      render(
        <I18nProvider initialLocale="en-US">
          <Dashboard />
        </I18nProvider>,
      );

      const emptyTitle = await screen.findByText("No projects yet");
      const actionSurface =
        surface === "toolbar"
          ? screen
              .getByRole("main")
              .querySelector<HTMLElement>(".dashboard-toolbar")
          : emptyTitle.parentElement;
      if (!actionSurface)
        throw new Error("Project creation surface is required");

      fireEvent.click(
        within(actionSurface).getByRole("button", {
          name: "New project",
        }),
      );

      const projectNameInput = await screen.findByRole("textbox", {
        name: "Project name",
      });
      await waitFor(() => {
        expect(document.activeElement).toBe(projectNameInput);
      });
      expect(screen.queryByText("No projects yet")).toBeNull();
    },
  );
});
