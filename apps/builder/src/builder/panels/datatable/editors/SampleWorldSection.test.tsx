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
import { openConnect } from "../../../catalogRuntime/__tests__/support/sampleConnect";
import {
  checked,
  collectionsOf,
  openWorkspace,
  tables,
} from "../../../catalogRuntime/__tests__/support/sampleWorldHarness";
import { useDataPanelStatusStore } from "../stores/dataPanelStatusStore";
import { useDataTableEditorStore } from "../stores/dataTableEditorStore";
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
const show = () =>
  render(
    <I18nProvider initialLocale="ko-KR">
      <QuickConnectHostContext.Provider value={HOST}>
        <DataTableCreator projectId="p" onClose={() => {}} />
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

  it("a table for a chart is made by itself, beside a world too, as often as asked", async () => {
    const user = userEvent.setup();
    await applyOps(
      buildWorld({ size: "small", refDate: "2026-05-05" }, []).ops,
    );
    for (const count of [15, 16]) {
      show();
      await user.click(await model());
      await screen.findByText(/만들 표 — 8개/);
      await user.click(await screen.findByRole("button", { name: /시세/ }));
      await screen.findByText(/만들 표 — 1개 · 행 30개/);
      expect((await model()).getAttribute("aria-pressed")).toBe("false");
      await user.click(create());
      await waitFor(() => expect(collectionsOf(workspace)).toHaveLength(count));
      cleanup();
    }
    expect(worlds()).toHaveLength(1);
    const made = tables().slice(-2);
    expect(made.map((table) => table.name)).toEqual([
      "원자재 시세",
      "원자재 시세 2",
    ]);
    // (As of the world's day.)
    expect(made[0]!.mockData.at(-1)!.date).toBe("2026-05-05");
    expect(checked().violation).toBe(0);
  });

  describe("opened from a component", () => {
    const connected = async (type: string, chartType?: string) => {
      const site = await openConnect("adr355-screen-connect");
      workspace = site.workspace;
      const id = site.add(type, chartType);
      render(
        <I18nProvider initialLocale="ko-KR">
          <QuickConnectHostContext.Provider value={site.host}>
            <DataTableCreator
              projectId="adr355-screen-connect"
              onClose={() => {}}
              connect={site.target(id)}
            />
          </QuickConnectHostContext.Provider>
        </I18nProvider>,
      );
      return { ...site, id };
    };
    const button = () => screen.getByRole("button", { name: "만들고 연결" });

    it("a table that fits is chosen: its model is made and the component reads it", async () => {
      const user = userEvent.setup();
      const { id, owner } = await connected("Gantt");
      const fit = await screen.findByRole("group", {
        name: "이 컴포넌트에 맞는 표",
      });
      expect(button()).toHaveProperty("disabled", true);
      await user.click(
        within(fit).getByRole("button", { name: /유지 보수 작업/ }),
      );
      expect(
        document
          .querySelector('[data-world-model="operations"]')!
          .getAttribute("aria-pressed"),
      ).toBe("true");
      await screen.findByText(/만들 표 — 22개/);
      const revision = workspace.runtime.graph.revision;
      await user.click(button());
      await waitFor(() => expect(collectionsOf(workspace)).toHaveLength(22));
      expect(workspace.runtime.graph.revision).toBe(revision + 1);
      const table = worlds()[0]!.tables.workOrders!;
      expect(owner(id).binding!.collectionId).toBe(`data:collection:${table}`);
      expect(useDataPanelStatusStore.getState().status?.message).toMatch(
        /만들어 .* 에 연결했습니다/,
      );
      expect(JSON.stringify(useDataTableEditorStore.getState())).toContain(
        table,
      );
    });

    it("a table that is there is connected and none is made", async () => {
      const user = userEvent.setup();
      const { host, id } = await connected("Tree");
      cleanup();
      await applyOps(buildWorld({ size: "small" }, []).ops);
      render(
        <I18nProvider initialLocale="ko-KR">
          <QuickConnectHostContext.Provider value={host}>
            <DataTableCreator
              projectId="adr355-screen-connect"
              onClose={() => {}}
              connect={host.capture(workspace.root.recordsOfSource(id)[0]!)!}
            />
          </QuickConnectHostContext.Provider>
        </I18nProvider>,
      );
      const fit = await screen.findByRole("group", {
        name: "이 컴포넌트에 맞는 표",
      });
      await user.click(
        within(fit).getAllByRole("button", { name: /조직|부대/ })[0]!,
      );
      await screen.findByText("있는 표에 연결합니다");
      await user.click(button());
      const table = worlds()[0]!.tables.orgs!;
      await waitFor(() => expect(host.readBack(id, table)).toBe(true));
      expect(collectionsOf(workspace)).toHaveLength(14);
      expect(useDataPanelStatusStore.getState().status?.message).toMatch(
        /을\(를\) .* 에 연결했습니다/,
      );
    });

    it("a chart no business table is for: its own table, made once", async () => {
      const user = userEvent.setup();
      const { id, host, node } = await connected("Chart", "candlestick");
      const fit = await screen.findByRole("group", {
        name: "이 컴포넌트에 맞는 표",
      });
      // (There is no world to choose: how many days, and up to which.)
      expect(screen.queryByText("업무 세계")).toBeNull();
      expect(screen.queryByRole("button", { name: /산업/ })).toBeNull();
      expect(document.querySelector("[data-world-model]")).toBeNull();
      expect(screen.getByRole("button", { name: /보통/ })).toBeTruthy();
      await user.click(within(fit).getByRole("button", { name: /시세/ }));
      await screen.findByText(/만들 표 — 1개 · 행 60개/);
      await user.click(button());
      await waitFor(() => expect(collectionsOf(workspace)).toHaveLength(1));
      expect(host.readBack(id, tables()[0]!.id)).toBe(true);
      expect(Object.keys(node(id).props)).toEqual(
        expect.arrayContaining(["openField", "highField", "lowField"]),
      );
      cleanup();
      render(
        <I18nProvider initialLocale="ko-KR">
          <QuickConnectHostContext.Provider value={host}>
            <DataTableCreator
              projectId="adr355-screen-connect"
              onClose={() => {}}
              connect={host.capture(workspace.root.recordsOfSource(id)[0]!)!}
            />
          </QuickConnectHostContext.Provider>
        </I18nProvider>,
      );
      await user.click(
        within(
          await screen.findByRole("group", { name: "이 컴포넌트에 맞는 표" }),
        ).getByRole("button", { name: /시세/ }),
      );
      await screen.findByText("있는 표에 연결합니다");
      expect(screen.queryByRole("button", { name: /보통/ })).toBeNull();
      // One a person took a field from is left, and another is made beside it.
      const [broken] = tables();
      await applyOps([
        {
          op: "remove_field",
          collectionId: broken!.id,
          fieldId: broken!.schema.find((field) => field.key === "volume")!.id!,
        } as never,
      ]);
      await screen.findByText(/만들 표 — 1개 · 행 60개/);
      await user.click(button());
      await waitFor(() => expect(collectionsOf(workspace)).toHaveLength(2));
      const other = tables().find((table) => table.id !== broken!.id)!;
      expect(other.name).toBe("원자재 시세 2");
      await waitFor(() => expect(host.readBack(id, other.id)).toBe(true));
    });

    it("a component with no such table is not offered the worlds", async () => {
      await connected("Calendar");
      await new Promise((done) => setTimeout(done, 100));
      expect(screen.queryByText("업무 세계")).toBeNull();
      expect(document.querySelector(".preset-card")).not.toBeNull();
    });
  });
});
