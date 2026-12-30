// @vitest-environment jsdom
/** ADR-355 — the creation screen's business worlds: what is made is what was shown (breakdown §12). */
import "fake-indexeddb/auto";
import {
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { I18nProvider } from "@/i18n";
import { loadFormulaEngine } from "../../../../../../../packages/shared/src/collections/formula/engine";
import {
  applyOps,
  buildWorld,
  worlds,
} from "../../../catalogRuntime/__tests__/support/sampleWorldBuild";
import {
  collectionsOf,
  openWorkspace,
  tables,
} from "../../../catalogRuntime/__tests__/support/sampleWorldHarness";
import { useDataPanelStatusStore } from "../stores/dataPanelStatusStore";
import { useDataTableEditorStore } from "../stores/dataTableEditorStore";
import type { QuickConnectTarget } from "../types/editorTypes";
import {
  QuickConnectHostContext,
  type QuickConnectHost,
} from "../usage/quickConnectHost";
import { DataTableCreator } from "./DataTableCreator";

const HOST = { planColumns: () => null } as unknown as QuickConnectHost;

let workspace: Awaited<ReturnType<typeof openWorkspace>>;
beforeAll(async () => {
  await loadFormulaEngine();
  await import("./SampleWorldSection");
});
beforeEach(async () => {
  workspace = await openWorkspace("adr355-screen");
});
afterEach(() => {
  cleanup();
  useDataPanelStatusStore.setState({ status: null });
});
const show = (connect?: QuickConnectTarget) =>
  render(
    <I18nProvider initialLocale="ko-KR">
      <QuickConnectHostContext.Provider value={HOST}>
        <DataTableCreator projectId="p" onClose={() => {}} connect={connect} />
      </QuickConnectHostContext.Provider>
    </I18nProvider>,
  );
const model = () => screen.findByRole("button", { name: /운용 · 정비/ });
const create = () => screen.getByRole("button", { name: /^(생성|만들기)$/ });

describe("ADR-355 — a business world from the creation screen", () => {
  it("shows the tables, makes them in one step and opens the model's first", async () => {
    const user = userEvent.setup();
    show();
    expect(create()).toHaveProperty("disabled", true);
    await user.click(await model());
    const summary = await screen.findByText(/만들 표 — 22개 · 행 [\d]+개/);
    const rows = Number(/행 (\d+)개/.exec(summary.textContent!)![1]);
    expect(screen.queryByLabelText("테이블 이름")).toBeNull();
    const revision = workspace.runtime.graph.revision;
    await user.click(create());
    await waitFor(() => expect(collectionsOf(workspace)).toHaveLength(22));
    expect(workspace.runtime.graph.revision).toBe(revision + 1);
    expect(
      tables().reduce((sum, table) => sum + table.mockData.length, 0),
    ).toBe(rows);
    const [world] = worlds();
    const now = new Date();
    expect(world!.input).toMatchObject({
      size: "medium",
      locale: "ko",
      refDate: [
        now.getFullYear(),
        String(now.getMonth() + 1).padStart(2, "0"),
        String(now.getDate()).padStart(2, "0"),
      ].join("-"),
    });
    await waitFor(() =>
      expect(useDataPanelStatusStore.getState().status?.message).toBe(
        "표 22개를 만들었습니다.",
      ),
    );
    expect(JSON.stringify(useDataTableEditorStore.getState())).toContain(
      world!.tables.placements!,
    );
  });

  it("joins the world there is, with its own inputs", async () => {
    const user = userEvent.setup();
    await applyOps(
      buildWorld(
        { industry: "manufacturing", seed: 7, refDate: "2026-05-05" },
        [],
      ).ops,
    );
    show();
    await user.click(await model());
    await screen.findByText(/만들 표 — 8개/);
    expect(screen.getByText("2026-05-05")).toBeTruthy();
    const reused = document.querySelector<HTMLElement>(
      '[data-world-group="worldReusedTables"]',
    )!;
    expect(within(reused).getByText(/\+ 열린 작업 수/)).toBeTruthy();
    await user.click(create());
    await waitFor(() => expect(collectionsOf(workspace)).toHaveLength(22));
    expect(worlds()).toHaveLength(1);
  });

  it("says why it cannot join, and makes a new world instead", async () => {
    const user = userEvent.setup();
    const made = buildWorld({}, []);
    await applyOps(made.ops);
    const { collectionId, fieldIds } = made.tables.components!;
    await applyOps([
      {
        op: "set_cell",
        collectionId,
        rowIndex: 2,
        fieldId: fieldIds.hours!,
        value: 1,
      },
    ]);
    show();
    await user.click(await model());
    expect((await screen.findByRole("alert")).textContent).toBe(
      `「${made.tables.components!.name}」 표의 「사용 시간」 값이 1개 행에서 다릅니다.`,
    );
    expect(create()).toHaveProperty("disabled", true);
    await user.click(screen.getByRole("button", { name: /넣을 곳/ }));
    await user.click(
      await screen.findByRole("option", { name: "새 벌로 만들기" }),
    );
    await screen.findByText(/만들 표 — 22개/);
    await user.click(create());
    await waitFor(() => expect(worlds()).toHaveLength(2));
  });

  it("a model already there cannot be chosen; a preset takes the choice's place", async () => {
    const user = userEvent.setup();
    await applyOps(buildWorld({}, []).ops);
    const view = show();
    await user.click(await model());
    await screen.findByText(/만들 표/);
    await user.click(
      document.querySelector(
        "#creator-presets .preset-card, [data-section-id='creator-presets'] .preset-card",
      )!,
    );
    await waitFor(() => expect(screen.queryByText(/만들 표/)).toBeNull());
    expect(create()).toHaveProperty("disabled", false);
    view.unmount();
    workspace = await openWorkspace("adr355-screen-there");
    const { OPERATIONS } = await import("../presets/world/operations");
    await applyOps(buildWorld({}, [OPERATIONS]).ops);
    show();
    expect(await model()).toHaveProperty("disabled", true);
    expect((await model()).textContent).toContain("추가됨");
  });

  it("a preset lets the model go and keeps the industry chosen", async () => {
    const user = userEvent.setup();
    show();
    await model();
    await user.click(screen.getByRole("button", { name: /산업/ }));
    await user.click(await screen.findByRole("option", { name: "제조업" }));
    await user.click(await model());
    await screen.findByText(/만들 표/);
    await user.click(
      document.querySelector(
        "[data-section-id='creator-presets'] .preset-card",
      )!,
    );
    await waitFor(() => expect(screen.queryByText(/만들 표/)).toBeNull());
    expect(screen.getByRole("button", { name: /산업/ }).textContent).toContain(
      "제조업",
    );
  });

  it("is not offered while connecting a component (Phase 5)", async () => {
    show({
      elementId: "e",
      elementLabel: "Table 1",
      binding: {},
    } as QuickConnectTarget);
    await new Promise((done) => setTimeout(done, 50));
    expect(screen.queryByText("업무 세계")).toBeNull();
  });
});
