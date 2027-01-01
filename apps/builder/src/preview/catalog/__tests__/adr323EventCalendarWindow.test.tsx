import { catalogBoundRows } from "../../../../../../packages/shared/src/catalog/runtime/dataBinding";
import { localCalendarRows } from "../../../../../../packages/shared/src/catalog/runtime/eventCalendarLocal";
import { act, fireEvent, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { NodeId } from "../../../../../../packages/shared/src/catalog/document/types";
import { catalogBindingRef } from "../../../builder/catalogRuntime/dataBinding";
import { catalogBindingCommand } from "../../../builder/catalogRuntime/dataBindingCommand";
import { openAdr280Preview } from "./support/adr280Harness";

const records = [
  {
    id: "cross",
    title: "Across both edges",
    start: "2026-10-25",
    end: "2026-12-08",
  },
  { id: "last", title: "Just inside", start: "2026-12-05T23:50:00Z" },
  {
    id: "before",
    title: "Ends at opening",
    start: "2026-10-29",
    end: "2026-11-01",
  },
  { id: "after", title: "Starts at closing", start: "2026-12-06" },
];

afterEach(() => vi.restoreAllMocks());

/** The calendar's view Select (the Gantt scale's pattern — 2026-12-08): its trigger. */
const viewTrigger = (h: { view: { container: HTMLElement } }) =>
  h.view.container.querySelector<HTMLElement>(
    ".react-aria-EventCalendar [role=toolbar] button[data-picker]",
  )!;
/**
 * Pick a view with the header's controls (2026-12-08): a period in the Select; 「Agenda」 = the
 * display toggle's List; 「Resources」 = Day with the 「Resources」 toggle on.
 */
async function pickView(h: { view: { container: HTMLElement } }, name: string) {
  const toolbar = within(
    h.view.container.querySelector<HTMLElement>(
      ".react-aria-EventCalendar [role=toolbar]",
    )!,
  );
  if (name === "Agenda") {
    fireEvent.click(toolbar.getByRole("radio", { name: "List" }));
    return;
  }
  if (name === "Resources") {
    await pickView(h, "Day");
    fireEvent.click(toolbar.getByRole("button", { name: "Resources" }));
    return;
  }
  fireEvent.click(viewTrigger(h));
  fireEvent.click(await within(document.body).findByRole("option", { name }));
}
/** The view the Select shows. */
const pickedView = (h: { view: { container: HTMLElement } }) =>
  viewTrigger(h).querySelector(".react-aria-SelectValue")?.textContent?.trim();

async function calendar(
  mode: "local" | "body" | "suffix",
  total = records.length,
  dates = ["2026-11-23"],
  timeZone = "UTC",
  rows: Array<
    (typeof records)[number] & { code?: string; room?: string }
  > = records,
  fieldMap: Record<string, string> = {},
  extraSchema: Array<{
    id: string;
    key: string;
    type: string;
    formula?: string;
    reference?: object;
    options?: object[];
  }> = [],
  others: object[] = [],
  periods: object[] = [],
) {
  const h = await openAdr280Preview(dates.map(() => "EventCalendar"));
  const requests: { query: string; body?: Record<string, unknown> }[] = [];
  vi.spyOn(globalThis, "fetch").mockImplementation(async (request, init) => {
    const url = new URL(String(request));
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    requests.push({ query: url.search, body });
    const second = url.searchParams.get("cursor") === "next";
    return new Response(
      JSON.stringify({
        items: second ? rows.slice(2) : rows.slice(0, 2),
        total,
        next: second ? null : "next",
      }),
      { headers: { "content-type": "application/json" } },
    );
  });
  act(() => {
    for (const [i, date] of dates.entries()) {
      const id = h.ids[i] as NodeId;
      h.declare(id, { defaultDate: date, timeZone, locale: "en-US" });
      h.workspace.execute(
        catalogBindingCommand(
          [{ kind: "node", id }],
          catalogBindingRef({
            source: "dataTable",
            collectionId: "events",
            name: "Events",
            fieldMap: {
              start: "start",
              end: "end",
              title: "title",
              ...fieldMap,
            },
          })!,
        ),
      );
    }
    h.session.receive({
      type: "CATALOG_DATA",
      version: 1,
      collections: [
        {
          id: "events",
          name: "Events",
          keyField: "id",
          periods,
          schema: [
            ...extraSchema,
            { id: "code", key: "code", type: "string" },
            { id: "room", key: "room", type: "string" },
            { id: "title", key: "title", type: "string" },
            { id: "start", key: "start", type: "date" },
            { id: "end", key: "end", type: "date" },
            { id: "id", key: "id", type: "string" },
          ],
          mockData: mode === "local" ? rows : [],
          runtimeData: [],
          useMockData: mode === "local",
        },
        ...others,
      ],
      variables: [],
      apiEndpoints:
        mode === "local"
          ? []
          : [
              {
                id: "events-api",
                name: "events-api",
                targetCollection: "Events",
                baseUrl: "https://example.test",
                path: "/events?cursor={{ cursor }}",
                method: mode === "body" ? "POST" : "GET",
                responseMapping: {
                  dataPath: "items",
                  cursorPath: "next",
                  totalPath: "total",
                },
                querySerialization: { kind: mode },
              },
            ],
    } as never);
    h.flush();
  });
  const titles = () =>
    [
      ...new Set(
        [
          ...h.view.container.querySelectorAll(
            ".schedule-band .schedule-title",
          ),
        ].map((b) => b.textContent),
      ),
    ].sort();
  return { h, requests, titles };
}

describe("EventCalendar의 기간 조회", () => {
  it.each(["Month", "Week", "Day"])(
    "빈 %s 보기에서 폼으로 만들고 같은 행을 편집한다",
    async (view) => {
      const { h } = await calendar(
        "local",
        0,
        ["2026-11-23"],
        "America/New_York",
        [],
      );
      try {
        if (view !== "Month") await pickView(h, view);
        const button = await h.view.findByRole(
          "button",
          { name: "Create event" },
          { timeout: 5000 },
        );
        fireEvent.click(button);
        const dialog = within(await h.view.findByRole("dialog"));
        fireEvent.change(dialog.getByRole("textbox", { name: "Title" }), {
          target: { value: "New appointment" },
        });
        const before = h.session.editSeq();
        fireEvent.click(dialog.getByRole("button", { name: "Save" }));
        await waitFor(() =>
          expect(h.session.collectionItems("events")).toHaveLength(1),
        );
        const item = () =>
          h.session.collectionItems("events")[0] as Record<string, unknown>;
        expect(item()).toMatchObject({
          title: "New appointment",
          start: expect.stringMatching(/T0[45]:00:00.000Z$/),
        });
        expect(h.session.editSeq()).toBe(before + 1);
        if (view === "Month") {
          await pickView(h, "Agenda");
          const option = await h.view.findByRole("row", {
            name: /New appointment/,
          });
          fireEvent.click(option);
          if (!h.view.queryByRole("dialog"))
            fireEvent.keyDown(option, { key: "Enter", code: "Enter" });
        } else {
          fireEvent.click(
            await h.view.findByRole("button", { name: /New appointment/ }),
          );
        }
        const edit = within(await h.view.findByRole("dialog"));
        fireEvent.change(edit.getByRole("textbox", { name: "Title" }), {
          target: { value: "Renamed" },
        });
        fireEvent.click(edit.getByRole("button", { name: "Save" }));
        await waitFor(() => expect(item().title).toBe("Renamed"));
        expect(h.session.editSeq()).toBe(before + 2);
      } finally {
        h.view.unmount();
      }
    },
  );
  it("이미 읽은 로컬 월 안에서는 주·일을 바꿔도 같은 일정 노드를 다시 만들지 않는다", async () => {
    const { h } = await calendar("local", 0, ["2026-11-23"], "UTC", [
      {
        id: "meeting",
        title: "Monday review",
        start: "2026-11-23T09:00:00Z",
        end: "2026-11-23T10:00:00Z",
      },
    ]);
    try {
      await waitFor(() =>
        expect(
          h.view.container.querySelector(".schedule-band .schedule-title")
            ?.textContent,
        ).toBe("Monday review"),
      );
      const refresh = vi.spyOn(h.session.root!, "refreshNodes");
      for (const view of ["Week", "Day"]) {
        await pickView(h, view);
        await h.view.findByRole("button", { name: /Monday review/ });
      }
      expect(
        refresh.mock.calls.some(([ids]) => ids.has(h.ids[0] as NodeId)),
      ).toBe(false);
    } finally {
      h.view.unmount();
    }
  });

  it("처음 방문하는 주에도 노드를 다시 만들지 않고, 승인된 이동만 양쪽 주에 반영한다", async () => {
    const rows = [
      {
        id: "a",
        title: "First",
        start: "2026-11-23T09:00:00Z",
        end: "2026-11-23T10:00:00Z",
      },
      {
        id: "b",
        title: "Future",
        start: "2026-12-14T09:00:00Z",
        end: "2026-12-14T10:00:00Z",
      },
    ];
    const { h } = await calendar(
      "local",
      rows.length,
      ["2026-11-23"],
      "UTC",
      rows,
    );
    try {
      await waitFor(() =>
        expect(
          h.view.container.querySelector(".schedule-band .schedule-title")
            ?.textContent,
        ).toBe("First"),
      );
      await pickView(h, "Week");
      const step = (direction: "Next" | "Previous", count: number) => {
        for (let i = 0; i < count; i++)
          fireEvent.click(
            h.view.getByRole("button", { name: direction + " period" }),
          );
      };
      const events = () =>
        [
          ...h.view.container.querySelectorAll(
            ".schedule-time-event .schedule-title",
          ),
        ].map((el) => el.textContent);
      const refresh = vi.spyOn(h.session.root!, "refreshNodes");
      const record = [...h.session.root!.domInputs.values()].find(
        (node) => node.ruleId === "EventCalendar",
      )!;
      const index = () => localCalendarRows(h.session.root!, record.id);
      const unchanged = index()?.entries.get("b");
      expect(unchanged).toBeDefined();
      expect(unchanged?.span).toBeUndefined();
      step("Next", 3);
      expect(unchanged?.span?.ok).toBe(true);
      expect(events()).toEqual(["Future"]);
      step("Previous", 3);
      expect(events()).toEqual(["First"]);
      expect(refresh).not.toHaveBeenCalled();
      act(() => {
        expect(
          h.session.updateMany(
            "events",
            [{ key: "a", fields: { start: "bad date" } }],
            { atomic: true },
          ).ok,
        ).toBe(false);
      });
      expect(events()).toEqual(["First"]);
      act(() => {
        expect(
          h.session.updateMany(
            "events",
            [
              {
                key: "a",
                fields: {
                  start: "2026-12-14T11:00:00Z",
                  end: "2026-12-14T12:00:00Z",
                },
              },
            ],
            { atomic: true },
          ).ok,
        ).toBe(true);
      });
      expect(events()).toEqual([]);
      expect(index()?.entries.get("b")).toBe(unchanged);
      refresh.mockClear();
      step("Next", 3);
      expect(events().sort()).toEqual(["First", "Future"]);
      expect(refresh).not.toHaveBeenCalled();
      fireEvent.click(h.view.getByRole("button", { name: /First,/ }));
      const form = within(await h.view.findByRole("dialog"));
      fireEvent.change(form.getByRole("textbox", { name: "Title" }), {
        target: { value: "Renamed" },
      });
      fireEvent.click(form.getByRole("button", { name: "Save" }));
      expect(events().sort()).toEqual(["Future", "Renamed"]);
      expect(h.session.collectionItems("events")).toHaveLength(2);
    } finally {
      h.view.unmount();
    }
  });

  it("주를 넘기면 일정 Button 요소를 다시 쓰고, 남은 일정은 순서가 바뀌어도 자기 요소와 focus를 지킨다", async () => {
    const rows = [
      {
        id: "a",
        title: "First",
        start: "2026-11-23T09:00:00Z",
        end: "2026-11-23T10:00:00Z",
      },
      {
        id: "c",
        title: "Second",
        start: "2026-11-23T11:00:00Z",
        end: "2026-11-23T12:00:00Z",
      },
      {
        id: "b",
        title: "Future",
        start: "2026-11-30T09:00:00Z",
        end: "2026-11-30T10:00:00Z",
      },
    ];
    const { h } = await calendar(
      "local",
      rows.length,
      ["2026-11-23"],
      "UTC",
      rows,
    );
    try {
      await waitFor(() =>
        expect(
          h.view.container.querySelectorAll(".schedule-band"),
        ).toHaveLength(3),
      );
      await pickView(h, "Week");
      const event = (title: string) =>
        h.view.getByRole("button", { name: new RegExp("^" + title + ",") });
      const step = (direction: "Next" | "Previous") =>
        fireEvent.click(
          h.view.getByRole("button", { name: direction + " period" }),
        );
      const first = event("First");
      step("Next");
      expect(event("Future")).toBe(first);
      step("Previous");
      expect(event("First")).toBe(first);
      const second = event("Second");
      act(() => second.focus());
      act(() => {
        expect(
          h.session.updateMany(
            "events",
            [
              {
                key: "a",
                fields: {
                  start: "2026-11-23T13:00:00Z",
                  end: "2026-11-23T14:00:00Z",
                },
              },
            ],
            { atomic: true },
          ).ok,
        ).toBe(true);
      });
      expect(
        [
          ...h.view.container.querySelectorAll(
            ".schedule-time-event .schedule-title",
          ),
        ].map((el) => el.textContent),
      ).toEqual(["Second", "First"]);
      expect(event("First")).toBe(first);
      expect(event("Second")).toBe(second);
      expect(document.activeElement).toBe(second);

      // 한 일정을 끄는 동안 다른 손가락으로 다른 일정을 탭해도 그 일정의 편집 폼이 열리지 않는다.
      const dialogTitle = async () =>
        (
          within(await h.view.findByRole("dialog")).getByRole("textbox", {
            name: "Title",
          }) as HTMLInputElement
        ).value;
      // 편집 폼은 lazy 다 — 한 번 열어 둬야 「열리지 않음」 을 바로 판정할 수 있다.
      fireEvent.keyDown(second, { key: "Enter" });
      fireEvent.keyUp(second, { key: "Enter" });
      expect(await dialogTitle()).toBe("Second");
      fireEvent.keyDown(h.view.getByRole("dialog"), { key: "Escape" });
      await waitFor(() => expect(h.view.queryByRole("dialog")).toBeNull());
      // jsdom 에는 pointer capture 가 없다.
      for (const el of [first, second])
        Object.assign(el, {
          hasPointerCapture: () => false,
          setPointerCapture: () => {},
          releasePointerCapture: () => {},
        });
      const one = {
        pointerId: 1,
        pointerType: "touch",
        isPrimary: true,
        button: 0,
      };
      const two = { ...one, pointerId: 2, isPrimary: false };
      const tap = () => {
        fireEvent.pointerDown(second, { ...two, buttons: 1 });
        fireEvent.pointerUp(second, two);
        fireEvent.click(second, { detail: 1 });
      };
      const seq = h.session.editSeq();
      fireEvent.pointerDown(first, {
        ...one,
        buttons: 1,
        clientX: 10,
        clientY: 10,
      });
      fireEvent.pointerMove(first, {
        ...one,
        buttons: 1,
        clientX: 10,
        clientY: 70,
      });
      expect(first.style.transform).not.toBe("");
      tap();
      await act(async () => {});
      expect(h.view.queryByRole("dialog")).toBeNull();
      // 끄는 동안 누르기 시작한 탭은, 끌기를 먼저 놓은 뒤에 떼도 열지 않는다.
      fireEvent.pointerDown(second, { ...two, buttons: 1 });
      fireEvent.pointerUp(first, { ...one, clientX: 10, clientY: 70 });
      await act(async () => {});
      expect(h.session.editSeq()).toBe(seq + 1);
      fireEvent.pointerUp(second, two);
      fireEvent.click(second, { detail: 1 });
      await act(async () => {});
      expect(h.view.queryByRole("dialog")).toBeNull();
      // 끌기가 끝난 뒤의 탭은 연다.
      tap();
      expect(await dialogTitle()).toBe("Second");
      fireEvent.keyDown(h.view.getByRole("dialog"), { key: "Escape" });
      await waitFor(() => expect(h.view.queryByRole("dialog")).toBeNull());

      // 같은 일정을 끄는 동안 다른 포인터가 그 Button 을 눌러도 (끄는 중의 Enter 가 RAC 의 press 를
      // 끝낸 뒤라 RAC 가 새 press 로 받는다), 끌기가 끝난 뒤 떼는 것으로 열지 않는다.
      const saved = h.session.editSeq();
      fireEvent.pointerDown(first, {
        ...one,
        buttons: 1,
        clientX: 10,
        clientY: 10,
      });
      fireEvent.pointerMove(first, {
        ...one,
        buttons: 1,
        clientX: 10,
        clientY: 70,
      });
      fireEvent.keyDown(first, { key: "Enter" });
      fireEvent.keyUp(first, { key: "Enter" });
      fireEvent.pointerDown(first, { ...two, buttons: 1 });
      fireEvent.pointerUp(first, { ...one, clientX: 10, clientY: 70 });
      await act(async () => {});
      expect(h.session.editSeq()).toBe(saved + 1);
      fireEvent.pointerUp(first, two);
      fireEvent.click(first, { detail: 1 });
      await act(async () => {});
      expect(h.view.queryByRole("dialog")).toBeNull();
    } finally {
      h.view.unmount();
    }
  });

  it("누르거나 끄는 중인 Button이 다른 일정을 그리게 되면 그 입력을 버리고 그 일정의 자리·높이로 그린다", async () => {
    const rows = [
      {
        id: "a",
        title: "First",
        start: "2026-11-23T09:00:00Z",
        end: "2026-11-23T10:00:00Z",
      },
      {
        id: "b",
        title: "Future",
        start: "2026-11-30T09:00:00Z",
        end: "2026-11-30T10:00:00Z",
      },
    ];
    const { h } = await calendar(
      "local",
      rows.length,
      ["2026-11-23"],
      "UTC",
      rows,
    );
    try {
      await waitFor(() =>
        expect(
          h.view.container.querySelectorAll(".schedule-band"),
        ).toHaveLength(2),
      );
      await pickView(h, "Week");
      const event = (title: string) =>
        h.view.getByRole("button", { name: new RegExp("^" + title + ",") });
      // First 와 Future 가 주를 맞바꾼다. `swapped` 면 Future (90 분) 가 이 주에 있다.
      const exchange = (swapped: boolean) =>
        act(() => {
          const [a, b] = swapped
            ? ["2026-11-30", "2026-11-23"]
            : ["2026-11-23", "2026-11-30"];
          expect(
            h.session.updateMany(
              "events",
              [
                {
                  key: "a",
                  fields: { start: a + "T09:00:00Z", end: a + "T10:00:00Z" },
                },
                {
                  key: "b",
                  fields: {
                    start: b + "T09:00:00Z",
                    end: b + (swapped ? "T10:30:00Z" : "T10:00:00Z"),
                  },
                },
              ],
              { atomic: true },
            ).ok,
          ).toBe(true);
        });
      const opened = async () =>
        (
          within(await h.view.findByRole("dialog")).getByRole("textbox", {
            name: "Title",
          }) as HTMLInputElement
        ).value;
      const close = async () => {
        fireEvent.keyDown(h.view.getByRole("dialog"), { key: "Escape" });
        await waitFor(() => expect(h.view.queryByRole("dialog")).toBeNull());
      };
      const first = event("First");
      const hour = first.style.height;
      // 편집 폼은 lazy 다 — 한 번 열어 둬야 「열리지 않음」 을 바로 판정할 수 있다.
      fireEvent.keyDown(first, { key: "Enter" });
      fireEvent.keyUp(first, { key: "Enter" });
      expect(await opened()).toBe("First");
      await close();

      // 키보드: First 에서 누르기 시작한 Enter 는, 떼기 전에 Button 이 Future 를 그리게 되면
      // Future 를 열지 않는다.
      fireEvent.keyDown(first, { key: "Enter" });
      exchange(true);
      expect(event("Future")).toBe(first);
      // 그 사이의 휠 버튼 입력 (RAC 가 받지 않는 pointerdown) 이 누른 일정을 바꾸지 않는다.
      const wheel = {
        pointerId: 2,
        pointerType: "mouse",
        isPrimary: true,
        button: 1,
      };
      fireEvent.pointerDown(first, { ...wheel, buttons: 4 });
      fireEvent.pointerUp(first, wheel);
      fireEvent.keyUp(first, { key: "Enter" });
      await act(async () => {});
      expect(h.view.queryByRole("dialog")).toBeNull();
      // 그 Button 에서 새로 누르면 지금 그리는 일정을 연다.
      fireEvent.keyDown(first, { key: "Enter" });
      fireEvent.keyUp(first, { key: "Enter" });
      expect(await opened()).toBe("Future");
      await close();
      exchange(false);
      expect(event("First")).toBe(first);

      // jsdom 에는 pointer capture 가 없다.
      Object.assign(first, {
        hasPointerCapture: () => false,
        setPointerCapture: () => {},
        releasePointerCapture: () => {},
      });
      const at = {
        pointerId: 1,
        pointerType: "mouse",
        isPrimary: true,
        button: 0,
        buttons: 1,
      };

      // 끄는 중에 Enter 를 눌렀다 떼도 편집 폼이 열리지 않고, 놓으면 옮긴 기간을 쓴다.
      const dragged = h.session.editSeq();
      fireEvent.pointerDown(first, { ...at, clientX: 10, clientY: 10 });
      fireEvent.pointerMove(first, { ...at, clientX: 10, clientY: 70 });
      expect(first.style.transform).not.toBe("");
      fireEvent.keyDown(first, { key: "Enter" });
      fireEvent.keyUp(first, { key: "Enter" });
      await act(async () => {});
      expect(h.view.queryByRole("dialog")).toBeNull();
      fireEvent.pointerUp(first, {
        ...at,
        buttons: 0,
        clientX: 10,
        clientY: 70,
      });
      await act(async () => {});
      expect(h.session.editSeq()).toBe(dragged + 1);
      expect(h.view.queryByRole("dialog")).toBeNull();
      expect(event("First")).toBe(first);
      // 그 끌기 뒤의 첫 보조기기 click 도 연다 — 끌기 뒤 click 을 삼키는 상태가 남지 않는다.
      fireEvent.click(first);
      expect(await opened()).toBe("First");
      await close();
      // 끄는 중에 Enter 를 다시 눌러 쥔 채 마우스를 놓고 Enter 를 떼도, 저장만 하고 열지 않는다.
      const again = h.session.editSeq();
      fireEvent.pointerDown(first, { ...at, clientX: 10, clientY: 10 });
      fireEvent.pointerMove(first, { ...at, clientX: 10, clientY: 70 });
      fireEvent.keyDown(first, { key: "Enter" });
      fireEvent.keyUp(first, { key: "Enter" });
      fireEvent.keyDown(first, { key: "Enter" });
      fireEvent.pointerUp(first, {
        ...at,
        buttons: 0,
        clientX: 10,
        clientY: 70,
      });
      await act(async () => {});
      expect(h.session.editSeq()).toBe(again + 1);
      fireEvent.keyUp(first, { key: "Enter" });
      await act(async () => {});
      expect(h.view.queryByRole("dialog")).toBeNull();
      exchange(false);

      // Enter 를 누른 채 끌고 마우스를 먼저 놓아도 편집 폼이 열리지 않는다 (옮긴 기간은 쓴다).
      // RAC 는 누르는 중의 pointerdown 으로 입력 종류만 바꿔 두고, 그 뒤의 click 으로 press 를 끝낸다.
      const held = h.session.editSeq();
      fireEvent.keyDown(first, { key: "Enter" });
      fireEvent.pointerDown(first, { ...at, clientX: 10, clientY: 10 });
      fireEvent.pointerMove(first, { ...at, clientX: 10, clientY: 70 });
      fireEvent.pointerUp(first, {
        ...at,
        buttons: 0,
        clientX: 10,
        clientY: 70,
      });
      await act(async () => {});
      fireEvent.click(first, { detail: 1 });
      await act(async () => {});
      expect(h.session.editSeq()).toBe(held + 1);
      expect(h.view.queryByRole("dialog")).toBeNull();
      fireEvent.keyUp(first, { key: "Enter" });
      await act(async () => {});
      expect(h.view.queryByRole("dialog")).toBeNull();
      // 끌지 않은 Enter 는 그대로 연다.
      fireEvent.keyDown(first, { key: "Enter" });
      fireEvent.keyUp(first, { key: "Enter" });
      expect(await opened()).toBe("First");
      await close();
      exchange(false);

      // 포인터: 끄는 동안 Button 이 Future (90 분) 를 그리게 되면 끌기를 쓰지 않고 끝낸다.
      fireEvent.pointerDown(first, { ...at, clientX: 10, clientY: 10 });
      fireEvent.pointerMove(first, { ...at, clientX: 10, clientY: 70 });
      expect(first.style.transform).not.toBe("");
      exchange(true);
      expect(event("Future")).toBe(first);
      expect(first.style.transform).toBe("");
      expect(parseFloat(first.style.height)).toBeCloseTo(
        parseFloat(hour) * 1.5,
      );
      const before = h.session.editSeq();
      fireEvent.pointerUp(first, {
        ...at,
        buttons: 0,
        clientX: 10,
        clientY: 70,
      });
      await act(async () => {});
      expect(h.session.editSeq()).toBe(before);
      expect(h.view.queryByRole("dialog")).toBeNull();
    } finally {
      h.view.unmount();
    }
  });

  it("읽기 전용 달력에서 일정을 누른 채 Button이 다른 일정을 그리게 되면, 포인터가 나갔다 들어와도 그 일정을 열지 않는다", async () => {
    const rows = [
      {
        id: "a",
        title: "First",
        start: "2026-11-23T09:00:00Z",
        end: "2026-11-23T10:00:00Z",
      },
      {
        id: "b",
        title: "Future",
        start: "2026-11-30T09:00:00Z",
        end: "2026-11-30T10:00:00Z",
      },
    ];
    const { h } = await calendar(
      "local",
      rows.length,
      ["2026-11-23"],
      "UTC",
      rows,
    );
    try {
      act(() => {
        h.declare(h.ids[0] as NodeId, { isReadOnly: true });
        h.flush();
      });
      await waitFor(() =>
        expect(
          h.view.container.querySelectorAll(".schedule-band"),
        ).toHaveLength(2),
      );
      await pickView(h, "Week");
      const event = (title: string) =>
        h.view.getByRole("button", { name: new RegExp("^" + title + ",") });
      const first = event("First");
      const title = async () =>
        (
          within(await h.view.findByRole("dialog")).getByRole("textbox", {
            name: "Title",
          }) as HTMLInputElement
        ).value;
      const close = async () => {
        fireEvent.click(h.view.getByRole("button", { name: "Close" }));
        await waitFor(() => expect(h.view.queryByRole("dialog")).toBeNull());
      };
      const at = {
        pointerId: 1,
        pointerType: "mouse",
        isPrimary: true,
        button: 0,
      };
      const press = () => {
        fireEvent.pointerDown(first, { ...at, buttons: 1 });
        return () => {
          fireEvent.pointerUp(first, at);
          fireEvent.click(first, { detail: 1 });
        };
      };
      // 편집 폼은 lazy 다 — 한 번 열어 둬야 「열리지 않음」 을 바로 판정할 수 있다.
      press()();
      expect(await title()).toBe("First");
      await close();

      // First 와 Future 가 주를 맞바꾼다. `swapped` 면 Future 가 이 주에 있다.
      const exchange = (swapped: boolean) =>
        act(() => {
          const [a, b] = swapped
            ? ["2026-11-30", "2026-11-23"]
            : ["2026-11-23", "2026-11-30"];
          expect(
            h.session.updateMany(
              "events",
              [
                {
                  key: "a",
                  fields: { start: a + "T09:00:00Z", end: a + "T10:00:00Z" },
                },
                {
                  key: "b",
                  fields: { start: b + "T09:00:00Z", end: b + "T10:00:00Z" },
                },
              ],
              { atomic: true },
            ).ok,
          ).toBe(true);
        });
      const release = press();
      exchange(true);
      expect(event("Future")).toBe(first);
      fireEvent.pointerLeave(first, { ...at, buttons: 1 });
      fireEvent.pointerEnter(first, { ...at, buttons: 1 });
      // 누르는 중의 둘째 포인터 (RAC 가 받지 않는 pointerdown) 도 누른 일정을 바꾸지 않는다.
      fireEvent.pointerDown(first, {
        ...at,
        pointerId: 2,
        pointerType: "touch",
        buttons: 1,
      });
      release();
      await act(async () => {});
      expect(h.view.queryByRole("dialog")).toBeNull();
      // 새로 누르면 지금 그리는 일정을 연다.
      press()();
      expect(await title()).toBe("Future");
      await close();

      // 앞서 Enter 로 Future 를 연 적이 있어도, First 를 포인터로 누른 채 시작한 입력은
      // Button 이 Future 로 바뀐 뒤 Enter 를 떼는 것으로 Future 를 다시 열지 않는다.
      fireEvent.keyDown(first, { key: "Enter" });
      fireEvent.keyUp(first, { key: "Enter" });
      expect(await title()).toBe("Future");
      await close();
      exchange(false);
      expect(event("First")).toBe(first);
      const lift = press();
      fireEvent.keyDown(first, { key: "Enter" });
      exchange(true);
      expect(event("Future")).toBe(first);
      fireEvent.keyUp(first, { key: "Enter" });
      await act(async () => {});
      expect(h.view.queryByRole("dialog")).toBeNull();
      lift();
      await act(async () => {});
      expect(h.view.queryByRole("dialog")).toBeNull();
    } finally {
      h.view.unmount();
    }
  });

  it("시간대·필드 매핑이 바뀌면 이미 방문한 주의 일정도 새 기간을 사용한다", async () => {
    const rows = [
      {
        id: "edge",
        title: "Midnight",
        start: "2026-11-29T00:30:00Z",
        end: "2026-11-29T01:30:00Z",
      },
    ];
    const { h } = await calendar("local", 1, ["2026-11-23"], "UTC", rows);
    try {
      await waitFor(() =>
        expect(h.view.container.querySelector(".schedule-band")).toBeTruthy(),
      );
      await pickView(h, "Week");
      const visible = () =>
        h.view.container.querySelectorAll(".schedule-time-event").length;
      expect(visible()).toBe(0);
      const owner = h.ids[0] as NodeId;
      act(() => {
        h.declare(owner, { timeZone: "America/Los_Angeles" });
        h.flush();
      });
      await waitFor(() => expect(visible()).toBe(1));
      act(() => {
        h.workspace.execute(
          catalogBindingCommand(
            [{ kind: "node", id: owner }],
            catalogBindingRef({
              source: "dataTable",
              collectionId: "events",
              name: "Events",
              fieldMap: { value: "id", title: "title", start: "end" },
            })!,
          ),
        );
        h.flush();
      });
      await waitFor(() =>
        expect(
          h.view.getByRole("button", {
            name: /Midnight, 2026-11-29T01:30:00Z/,
          }),
        ).toBeDefined(),
      );
      act(() => {
        h.declare(owner, { timeZone: "UTC" });
        h.flush();
      });
      await waitFor(() => expect(visible()).toBe(0));
    } finally {
      h.view.unmount();
    }
  });

  it("그날 목록에서 연 일정이 그날에서 사라지면 (삭제) 목록도 닫고, 제자리 편집 뒤에는 목록을 둔다", async () => {
    const { h } = await calendar("local", 3, ["2026-11-23"], "UTC", [
      { id: "a", title: "Alpha", start: "2026-11-18" },
      { id: "b", title: "Beta", start: "2026-11-18" },
      { id: "c", title: "Gamma", start: "2026-11-18" },
    ]);
    try {
      const list = () =>
        h.view
          .queryAllByRole("dialog")
          .find((d) => !within(d).queryByRole("textbox", { name: "Title" }));
      const editFrom = async (name: string) => {
        if (!list()) {
          const cell = await waitFor(() => {
            const el = h.view.container.querySelector<HTMLElement>(
              '[data-schedule-day="2026-11-18"]',
            );
            expect(el).not.toBeNull();
            return el!;
          });
          fireEvent.click(cell);
        }
        const row = await waitFor(() =>
          within(list()!).getByRole("row", { name: new RegExp(name) }),
        );
        fireEvent.click(row);
        if (!h.view.queryByRole("textbox", { name: "Title" }))
          fireEvent.keyDown(row, { key: "Enter", code: "Enter" });
        return within(
          (await h.view.findByRole("textbox", { name: "Title" })).closest(
            "[role=dialog]",
          ) as HTMLElement,
        );
      };
      const renamed = await editFrom("Alpha");
      fireEvent.change(renamed.getByRole("textbox", { name: "Title" }), {
        target: { value: "Alpha 2" },
      });
      fireEvent.click(renamed.getByRole("button", { name: "Save" }));
      await waitFor(() =>
        expect(h.view.queryByRole("textbox", { name: "Title" })).toBeNull(),
      );
      // 제자리 편집 — 연 행이 그날에 남아 목록은 그대로다.
      expect(list()).toBeDefined();
      const removed = await editFrom("Beta");
      fireEvent.click(removed.getByRole("button", { name: "Delete" }));
      await waitFor(() =>
        expect(h.session.collectionItems("events")).toHaveLength(2),
      );
      // 연 행이 지워졌다 — 그 행으로 돌아갈 focus 가 body 로 빠지지 않게 목록도 닫는다.
      await waitFor(() => expect(h.view.queryAllByRole("dialog")).toEqual([]));
    } finally {
      h.view.unmount();
    }
  });
  it("반복 일정의 종료 필드 템플릿을 적용해 다음 달에 걸친 행도 조회한다", async () => {
    const { h } = await calendar("local", 1, ["2026-11-23"], "UTC", [
      {
        id: "span",
        title: "Long event",
        start: "2026-11-23",
        end: "2026-12-16",
      },
    ]);
    try {
      await waitFor(() =>
        expect(h.view.container.querySelector(".schedule-band")).toBeTruthy(),
      );
      const owner = h.ids[0] as NodeId;
      const sample = [...h.workspace.root.domInputs.values()].find(
        (n) => n.ruleId === "EventCalendarEvent",
      )!;
      act(() => {
        h.declare(sample.sourceId as NodeId, { end: "{end}" });
        h.workspace.execute(
          catalogBindingCommand(
            [{ kind: "node", id: owner }],
            catalogBindingRef({
              source: "dataTable",
              collectionId: "events",
              name: "Events",
              fieldMap: { start: "start", title: "title" },
            })!,
          ),
        );
        h.flush();
      });
      await pickView(h, "Week");
      const refresh = vi.spyOn(h.session.root!, "refreshNodes");
      for (let i = 0; i < 3; i++)
        fireEvent.click(h.view.getByRole("button", { name: "Next period" }));
      // 여러 날 일정은 보이는 열을 가로지르는 Button 하나다 (열마다 나누지 않는다).
      expect(
        h.view.getAllByRole("button", { name: "Long event" }),
      ).toHaveLength(1);
      expect(refresh).not.toHaveBeenCalled();
    } finally {
      h.view.unmount();
    }
  });

  // 머리줄의 이전 · 다음은 Calendar 의 이동 버튼 (시트가 그리는 plain RAC Button) 이 아니라 머리
  // Toolbar 의 ActionButton 자신의 모양이다 — Canvas 와 같다 (2026-12-08 — Gantt 툴바와 같은 RAC Toolbar).
  it("머리줄의 이전 · 다음 버튼은 Toolbar 의 ActionButton 크기로 그려진다", async () => {
    const { h } = await calendar("local");
    try {
      for (const name of ["Previous month", "Next month", "Today"]) {
        const button = await h.view.findByRole("button", { name });
        expect(button.classList.contains("react-aria-ActionButton"), name).toBe(
          true,
        );
        expect(button.closest("[role=toolbar]"), name).not.toBeNull();
        expect(button.dataset.size, name).toBe("M");
      }
    } finally {
      h.view.unmount();
    }
  });

  it("읽기 전용 전환은 만들기 버튼을 숨기고 열린 편집 폼의 쓰기도 막는다", async () => {
    const { h } = await calendar("local");
    try {
      fireEvent.click(
        await h.view.findByRole("button", { name: "Create event" }),
      );
      await h.view.findByRole("dialog");
      const before = h.session.editSeq();
      act(() => {
        h.declare(h.ids[0] as NodeId, { isReadOnly: true });
        h.flush();
      });
      await waitFor(() =>
        expect(h.view.queryByRole("button", { name: "Save" })).toBeNull(),
      );
      fireEvent.click(h.view.getByRole("button", { name: "Close" }));
      expect(h.view.queryByRole("button", { name: "Create event" })).toBeNull();
      expect(h.session.editSeq()).toBe(before);
    } finally {
      h.view.unmount();
    }
  });
  it("편집 폼의 부품은 palette 의 TextField · Switch · Button 과 같은 catalog 모양이다 (사용자 보고 2026-12-04)", async () => {
    const h = await openAdr280Preview(["EventCalendar", "TextField"]);
    const paletteInput = h.view.container.querySelector<HTMLElement>(
      ".react-aria-TextField .react-aria-Input",
    )!;
    expect(paletteInput).toBeTruthy();
    try {
      fireEvent.click(
        await h.view.findByRole("button", { name: "Create event" }),
      );
      const dialog = await h.view.findByRole("dialog");
      expect(
        dialog.querySelectorAll(".react-aria-Label").length,
      ).toBeGreaterThan(0);
      for (const label of dialog.querySelectorAll(
        ".react-aria-TextField .react-aria-Label, .react-aria-DateField .react-aria-Label, .react-aria-DatePicker .react-aria-Label",
      ))
        expect(
          label.parentElement!.classList.contains("react-aria-FieldLabel"),
        ).toBe(true);
      for (const input of dialog.querySelectorAll<HTMLElement>(
        ".react-aria-Input",
      )) {
        expect(input.dataset.variant).toBe(paletteInput.dataset.variant);
        expect(input.dataset.size).toBe(paletteInput.dataset.size);
      }
      // (The all-day Switch and the start · end pickers, as the Gantt's — 사용자 결정 2026-12-10.)
      const allDay = dialog.querySelector<HTMLElement>(".react-aria-Switch")!;
      expect(allDay.dataset.size).toBe("M");
      expect(
        allDay.querySelector(".react-aria-SwitchButton .indicator"),
      ).not.toBeNull();
      for (const name of ["Start", "End"])
        expect(within(dialog).getByRole("group", { name })).toBeTruthy();
      expect(
        within(dialog)
          .getAllByRole("button")
          // (A picker's calendar button is the picker's own.)
          .filter((button) => !button.closest(".react-aria-DatePicker"))
          .map((button) => [
            button.textContent?.trim(),
            button.dataset.variant,
          ]),
      ).toEqual([
        ["Close", "secondary"],
        ["Save", "accent"],
      ]);
    } finally {
      h.view.unmount();
    }
  });
  it("저장이 거절되면 일정·편집 횟수·When을 보존하고, 재시도 성공 때 한 번씩 기록한다", async () => {
    const { h } = await calendar("local", 0, ["2026-11-23"], "UTC", []);
    try {
      act(() =>
        h.rule(h.ids[0] as NodeId, "onEventChange", {
          opcode: "toast",
          message: "saved",
        }),
      );
      fireEvent.click(
        await h.view.findByRole("button", { name: "Create event" }),
      );
      const form = within(await h.view.findByRole("dialog"));
      fireEvent.change(form.getByRole("textbox", { name: "Title" }), {
        target: { value: "Check" },
      });
      const seq = h.session.editSeq();
      const write = vi
        .spyOn(h.session, "append")
        .mockReturnValueOnce({ ok: false, reason: "computed" });
      fireEvent.click(form.getByRole("button", { name: "Save" }));
      expect(h.toasts).toEqual([]);
      expect(h.session.editSeq()).toBe(seq);
      expect(h.session.collectionItems("events")).toHaveLength(0);
      fireEvent.click(form.getByRole("button", { name: "Save" }));
      await waitFor(() => expect(h.toasts).toEqual(["saved"]));
      expect(write).toHaveBeenCalledTimes(2);
      expect(h.session.editSeq()).toBe(seq + 1);
    } finally {
      h.view.unmount();
    }
  });
  it("규칙의 날짜·보기 Do는 같은 달력의 기간 조회와 머리 선택을 바꾼다", async () => {
    const { h } = await calendar("local");
    try {
      const owner = h.ids[0] as NodeId;
      act(() =>
        h.rule(owner, "onPeriodChange", {
          opcode: "capability",
          target: { nodeId: owner },
          capabilityId: "setCalendarView",
          value: "day",
        }),
      );
      fireEvent.click(
        await h.view.findByRole("button", { name: "Next month" }),
      );
      await waitFor(() => expect(pickedView(h)).toBe("Day"));
      expect(
        h.view.container.querySelectorAll(".schedule-time-column"),
      ).toHaveLength(1);
      act(() =>
        h.rule(owner, "onViewChange", {
          opcode: "capability",
          target: { nodeId: owner },
          capabilityId: "goToDate",
          value: "2027-02-04",
        }),
      );
      await pickView(h, "Week");
      await waitFor(() =>
        expect(
          h.view.container.querySelector(".react-aria-CalendarHeading")
            ?.textContent,
        ).toMatch(/Feb/),
      );
    } finally {
      h.view.unmount();
    }
  });
  it("주 보기의 빈 시간을 누르면 onSlotSelect 규칙이 돌고 그 시간의 새 일정 폼이 열린다 ('Create event' 버튼은 돌리지 않는다)", async () => {
    const { h } = await calendar("local", 0, ["2026-11-23"], "UTC", []);
    try {
      act(() =>
        h.rule(h.ids[0] as NodeId, "onSlotSelect", {
          opcode: "toast",
          message: "slot",
        }),
      );
      // 머리줄의 만들기 버튼은 빈 시간을 고른 것이 아니다.
      fireEvent.click(
        await h.view.findByRole("button", { name: "Create event" }),
      );
      const form = await h.view.findByRole("dialog");
      await waitFor(() =>
        expect(form.contains(document.activeElement)).toBe(true),
      );
      fireEvent.keyDown(document.activeElement!, { key: "Escape" });
      await waitFor(() => expect(h.view.queryByRole("dialog")).toBeNull());
      expect(h.toasts).toEqual([]);
      await pickView(h, "Week");
      const slots = await waitFor(() => {
        const found = h.view.container.querySelector<HTMLElement>(
          ".schedule-empty-slots",
        );
        expect(found).toBeTruthy();
        return found!;
      });
      // jsdom 에는 pointer capture 가 없다.
      Object.assign(slots, {
        hasPointerCapture: () => false,
        setPointerCapture: () => {},
        releasePointerCapture: () => {},
      });
      const at = {
        pointerId: 1,
        pointerType: "mouse",
        isPrimary: true,
        button: 0,
        clientX: 10,
        clientY: 10,
      };
      fireEvent.pointerDown(slots, { ...at, buttons: 1 });
      fireEvent.pointerUp(slots, { ...at, buttons: 0 });
      await act(async () => {});
      await waitFor(() => expect(h.toasts).toEqual(["slot"]));
      expect(await h.view.findByRole("dialog")).toBeTruthy();
    } finally {
      h.view.unmount();
    }
  });

  it("기간의 양 끝을 편집 기록 한 건으로 바꾸고, 한 필드라도 거절되면 원래 기간을 보존한다", async () => {
    const { h, titles } = await calendar("local");
    try {
      await waitFor(() => expect(titles()).toContain("Across both edges"));
      const item = () =>
        (h.session.collectionItems("events") as typeof records).find(
          (row) => row.id === "cross",
        );
      const initial = { ...item() };
      const before = h.session.editSeq();
      const move = { start: "2026-11-12", end: "2026-11-18" };
      for (const [fields, skipped] of [
        [{ start: move.start, end: "invalid date" }, { unread: 1 }],
        [{ start: move.start, removedEnd: move.end }, { unknown: 1 }],
        [{ ...move, id: "replacement" }, { keyField: 1 }],
      ] as const) {
        const result = h.session.updateMany(
          "events",
          [{ key: "cross", fields }],
          { atomic: true },
        );
        expect(result).toMatchObject({ ok: false, written: [], skipped });
        expect(result.reason).toBeTruthy();
        expect(h.session.editSeq()).toBe(before);
        expect(item()).toEqual(initial);
      }
      expect(
        h.session.updateMany(
          "events",
          [
            { key: "cross", fields: move },
            { key: "deleted", fields: move },
          ],
          { atomic: true },
        ),
      ).toMatchObject({ ok: false, written: [], skipped: { missing: 2 } });
      expect(h.session.editSeq()).toBe(before);
      expect(item()).toEqual(initial);
      act(() => {
        expect(
          h.session.updateMany("events", [{ key: "cross", fields: move }], {
            atomic: true,
          }),
        ).toMatchObject({
          ok: true,
          seq: before + 1,
          written: [
            { key: "cross", field: "start" },
            { key: "cross", field: "end" },
          ],
        });
      });
      expect(item()).toMatchObject(move);
      expect(h.session.editSeq()).toBe(before + 1);
    } finally {
      h.view.unmount();
    }
  });
  it("실제 보기 버튼이 주·일·N일·자원별 기간을 다시 조회하고 표시한다", async () => {
    const rows = [
      {
        id: "meeting",
        title: "Review",
        start: "2026-11-23T09:00:00Z",
        end: "2026-11-23T11:00:00Z",
      },
    ];
    const { h, requests } = await calendar(
      "body",
      rows.length,
      ["2026-11-23"],
      "UTC",
      rows,
    );
    try {
      await waitFor(() =>
        expect(h.view.container.querySelector(".schedule-band")).toBeTruthy(),
      );
      for (const [name, count] of [
        ["Week", 7],
        ["Day", 1],
        ["Several days", 3],
        ["Resources", 1],
      ] as const) {
        await pickView(h, name);
        await waitFor(() =>
          expect(
            h.view.container.querySelectorAll(".schedule-time-column"),
          ).toHaveLength(count),
        );
        expect(h.view.getByRole("button", { name: /Review/ })).toBeDefined();
      }
      fireEvent.click(h.view.getByRole("button", { name: "Next period" }));
      await waitFor(() =>
        expect(h.view.queryByRole("button", { name: /Review/ })).toBeNull(),
      );
      expect(
        new Set(requests.map((req) => JSON.stringify(req.body?.where))).size,
      ).toBeGreaterThan(2);
    } finally {
      h.view.unmount();
    }
  });

  it.each(["local", "body", "suffix"] as const)(
    "%s의 월 창은 경계를 가로지르는 행과 마지막 날의 행을 표시한다",
    async (mode) => {
      const { h, titles, requests } = await calendar(mode);
      try {
        await waitFor(
          () => expect(titles()).toEqual(["Across both edges", "Just inside"]),
          { timeout: 5000 },
        );
        if (mode === "local") expect(requests).toEqual([]);
        else {
          expect(requests, JSON.stringify(requests)).toHaveLength(2);
          for (const request of requests) {
            if (mode === "body")
              expect(JSON.stringify(request.body?.where)).toContain("end");
            else expect(request.query).not.toMatch(/start|end/);
          }
        }
        fireEvent.click(h.view.getByRole("button", { name: "Next month" }));
        await waitFor(() => expect(titles()).toContain("Starts at closing"));
        if (mode === "body")
          await waitFor(() =>
            expect(
              requests.some((r) =>
                JSON.stringify(r.body?.where)?.includes("2027-01"),
              ),
            ).toBe(true),
          );
      } finally {
        h.view.unmount();
      }
    },
  );
  it.each(["local", "body", "suffix"] as const)(
    "%s에서 오프셋이 26시간 다른 창의 첫날과 마지막 날을 보존한다",
    async (mode) => {
      for (const [zone, start, end, day] of [
        [
          "Pacific/Kiritimati",
          "2026-10-30T22:05:00-12:00",
          "2026-10-30T22:15:00-12:00",
          "2026-11-01",
        ],
        [
          "Etc/GMT+12",
          "2026-12-07T01:45:00+14:00",
          "2026-12-07T01:55:00+14:00",
          "2026-12-05",
        ],
      ] as const) {
        const rows = [{ id: "edge", title: "Date line", start, end }];
        const { h } = await calendar(
          mode,
          rows.length,
          ["2026-11-23"],
          zone,
          rows,
        );
        try {
          await waitFor(() =>
            expect(
              h.view.container
                .querySelector(".schedule-band")
                ?.closest<HTMLElement>("[data-schedule-day]")?.dataset
                .scheduleDay,
            ).toBe(day),
          );
        } finally {
          h.view.unmount();
        }
      }
    },
  );
  it("같은 Collection의 서로 다른 달력이 각자 마지막 쪽의 일정을 표시한다", async () => {
    const { h, requests } = await calendar("body", records.length, [
      "2026-11-23",
      "2026-12-15",
    ]);
    try {
      await waitFor(() => {
        const views = [...h.view.container.querySelectorAll(".schedule-grid")];
        expect(views).toHaveLength(2);
        expect(views[0]!.textContent).toContain("Just inside");
        expect(views[0]!.textContent).not.toContain("Starts at closing");
        expect(views[1]!.textContent).toContain("Starts at closing");
      });
      const windows = requests
        .filter((r) => r.query === "?cursor=next")
        .map((r) => JSON.stringify(r.body?.where));
      expect(windows.some((w) => w?.includes("2026-12-09"))).toBe(true);
      expect(windows.some((w) => w?.includes("2027-01"))).toBe(true);
    } finally {
      h.view.unmount();
    }
  });
  it("커서가 먼저 끝난 전량 조회는 일부 일정만 보여주지 않는다", async () => {
    const { h, titles } = await calendar("suffix", records.length + 1);
    try {
      await waitFor(() =>
        expect(h.session.viewFailures.get("events")).toBe("incomplete"),
      );
      await waitFor(() => expect(h.view.getByRole("alert")).toBeDefined());
      expect(titles()).toEqual([]);
    } finally {
      h.view.unmount();
    }
  });
  it("전량 로드가 상한을 넘으면 사유를 남기고 일정을 비운다", async () => {
    const { h, titles } = await calendar("suffix", 10_001);
    try {
      await waitFor(() =>
        expect(h.session.viewRefusals.get("events")).toBe(10_001),
      );
      await waitFor(() =>
        expect(h.view.getByRole("alert").textContent).toMatch(/load|기간/),
      );
      expect(titles()).toEqual([]);
    } finally {
      h.view.unmount();
    }
  });
});

const booking = {
  id: "A",
  title: "Booking",
  start: "2026-11-23T09:00:00Z",
  end: "2026-11-23T10:00:00Z",
};
const bookings = [
  { ...booking, code: "B", room: "Room1" },
  { ...booking, id: "B", title: "Other", code: "C", room: "Room2" },
];

async function openBooking(
  h: Awaited<ReturnType<typeof calendar>>["h"],
  name = /Booking/,
) {
  const button = await h.view.findByRole("button", { name });
  fireEvent.keyDown(button, { key: "Enter" });
  fireEvent.keyUp(button, { key: "Enter" });
  return within(await h.view.findByRole("dialog"));
}

describe("EventCalendar의 편집 대상과 동시 변경", () => {
  it("집계 결과에 원본 행의 id가 남아도 편집할 저장 key를 부여하지 않는다", () => {
    const rows = catalogBoundRows(
      {
        collectionId: "data:collection:events",
        fieldMap: { start: "data:field:start" },
        query: {
          queries: [
            {
              where: { id: "all", op: "and", items: [] },
              groupBy: [["data:field:id"], ["data:field:start"]],
            },
          ],
          names: [],
          values: {},
        },
      },
      [
        {
          id: "events",
          name: "Events",
          useMockData: true,
          mockData: [booking],
          schema: [
            { id: "id", key: "id", type: "string" },
            { id: "start", key: "start", type: "date" },
          ],
        },
      ],
    );
    expect(rows).toHaveLength(1);
    expect(rows![0]?.dateAxis?.start).toBe(booking.start);
    expect(rows![0]?.scheduleStoreKey).toBeUndefined();
  });

  it.each(["local", "body"] as const)(
    "%s · 표시 key가 다른 행의 id여도 원본 일정만 수정하고 삭제한다",
    async (mode) => {
      const { h } = await calendar(mode, 2, ["2026-11-23"], "UTC", bookings, {
        value: "code",
      });
      try {
        await pickView(h, "Week");
        const form = await openBooking(h);
        fireEvent.change(form.getByRole("textbox", { name: "Title" }), {
          target: { value: "Renamed A" },
        });
        fireEvent.click(form.getByRole("button", { name: "Save" }));
        expect(h.session.itemByStoreKey("events", "A")).toMatchObject({
          title: "Renamed A",
        });
        const edited = await openBooking(h, /Renamed A/);
        const remove = edited.getByRole("button", { name: "Delete" });
        fireEvent.keyDown(remove, { key: "Enter" });
        fireEvent.keyUp(remove, { key: "Enter" });
        await waitFor(() => expect(h.view.queryByRole("dialog")).toBeNull());
        expect(h.session.itemByStoreKey("events", "A")).toBeUndefined();
        expect(h.session.itemByStoreKey("events", "B")).toMatchObject({
          title: "Other",
        });
      } finally {
        h.view.unmount();
      }
    },
  );

  it("계산 필드가 있는 두 행의 id가 같아도 선택한 행에만 쓴다", async () => {
    const { h } = await calendar(
      "local",
      2,
      ["2026-11-23"],
      "UTC",
      [bookings[0]!, { ...bookings[1]!, id: "A" }],
      { value: "code" },
      [{ id: "constant", key: "constant", type: "number", formula: "1 + 1" }],
    );
    try {
      await pickView(h, "Week");
      const form = await openBooking(h, /Other/);
      fireEvent.change(form.getByRole("textbox", { name: "Title" }), {
        target: { value: "Second" },
      });
      fireEvent.click(form.getByRole("button", { name: "Save" }));
      expect(h.session.collectionItems("events")).toMatchObject([
        { title: "Booking" },
        { title: "Second" },
      ]);
    } finally {
      h.view.unmount();
    }
  });

  it("폼이 열린 사이 변경된 기간은 제목을 저장해도 보존한다", async () => {
    const { h } = await calendar("local", 1, ["2026-11-23"], "UTC", [booking]);
    try {
      await pickView(h, "Week");
      const form = await openBooking(h);
      const moved = {
        start: "2026-11-24T13:00:00Z",
        end: "2026-11-24T14:00:00Z",
      };
      act(() => {
        expect(
          h.session.updateMany("events", [{ key: "A", fields: moved }], {
            atomic: true,
          }).ok,
        ).toBe(true);
        h.flush();
      });
      const write = vi.spyOn(h.session, "updateMany");
      fireEvent.change(form.getByRole("textbox", { name: "Title" }), {
        target: { value: "Renamed" },
      });
      fireEvent.click(form.getByRole("button", { name: "Save" }));
      expect(write.mock.calls[0]?.[1]).toEqual([
        { key: "A", fields: { title: "Renamed" } },
      ]);
      expect(h.session.collectionItems("events")[0]).toMatchObject({
        ...moved,
        title: "Renamed",
      });
    } finally {
      h.view.unmount();
    }
  });

  it("시작 시각을 바꾸면 다른 편집자가 바꾼 최신 끝 시각과 함께 저장한다", async () => {
    const { h } = await calendar("local", 1, ["2026-11-23"], "UTC", [booking]);
    try {
      await pickView(h, "Week");
      const form = await openBooking(h);
      const end = "2026-11-23T12:00:00Z";
      act(() => {
        h.session.updateMany("events", [{ key: "A", fields: { end } }], {
          atomic: true,
        });
        h.flush();
      });
      const start = within(form.getByRole("group", { name: "Start" }));
      fireEvent.keyDown(start.getByRole("spinbutton", { name: /hour/i }), {
        key: "ArrowUp",
      });
      fireEvent.click(form.getByRole("button", { name: "Save" }));
      expect(h.session.collectionItems("events")[0]).toMatchObject({
        start: "2026-11-23T10:00:00.000Z",
        end,
      });
    } finally {
      h.view.unmount();
    }
  });

  it("종료 시각이 시작보다 빠르면 저장하지 않는다", async () => {
    const { h } = await calendar("local", 1, ["2026-11-23"], "UTC", [booking]);
    try {
      await pickView(h, "Week");
      const form = await openBooking(h);
      const before = h.session.collectionItems("events")[0];
      const end = within(form.getByRole("group", { name: "End" }));
      const hour = end.getByRole("spinbutton", { name: /hour/i });
      for (let i = 0; i < 3; i++) fireEvent.keyDown(hour, { key: "ArrowDown" });
      const write = vi.spyOn(h.session, "updateMany");
      fireEvent.click(form.getByRole("button", { name: "Save" }));
      expect(write).not.toHaveBeenCalled();
      expect(h.session.collectionItems("events")[0]).toEqual(before);
      expect(h.view.queryByRole("dialog")).not.toBeNull();
    } finally {
      h.view.unmount();
    }
  });

  it("시작일 달력 팝업의 시각 칸이 시각을 바꾸고, 종일이면 시각 칸이 없다", async () => {
    const { h } = await calendar("local", 1, ["2026-11-23"], "UTC", [booking]);
    try {
      await pickView(h, "Week");
      const form = await openBooking(h);
      const start = within(form.getByRole("group", { name: "Start" }));
      // (`hidden`: the page behind an open popover is out of the accessibility tree.)
      const hour = () =>
        start.getByRole("spinbutton", { name: /hour/i, hidden: true })
          .textContent;
      const openPopover = async () => {
        fireEvent.click(start.getByRole("button"));
        const grid = await within(document.body).findByRole("grid");
        return grid.closest<HTMLElement>("[role=dialog]")!;
      };
      const before = hour();
      const popover = await openPopover();
      const time = within(popover).getByRole("spinbutton", { name: /hour/i });
      expect(time.textContent).toBe(before);
      fireEvent.keyDown(time, { key: "ArrowDown" });
      await waitFor(() => expect(hour()).not.toBe(before));
      fireEvent.keyDown(popover, { key: "Escape" });
      await waitFor(() =>
        expect(within(document.body).queryByRole("grid")).toBeNull(),
      );
      fireEvent.click(form.getByRole("switch", { name: "All day" }));
      expect(
        within(await openPopover()).queryByRole("spinbutton", {
          name: /hour/i,
        }),
      ).toBeNull();
    } finally {
      h.view.unmount();
    }
  });

  it("포인터로 옮긴 자원을 키보드 편집 폼에서도 변경할 수 있다", async () => {
    const { h } = await calendar("local", 2, ["2026-11-23"], "UTC", bookings, {
      resource: "room",
    });
    try {
      await pickView(h, "Resources");
      const button = await h.view.findByRole("button", { name: /Booking/ });
      Object.assign(button, {
        hasPointerCapture: () => false,
        setPointerCapture: () => {},
        releasePointerCapture: () => {},
      });
      const column = button.parentElement!;
      vi.spyOn(column, "getBoundingClientRect").mockReturnValue({
        ...column.getBoundingClientRect(),
        width: 100,
      });
      const pointer = {
        pointerId: 1,
        pointerType: "mouse",
        isPrimary: true,
        button: 0,
        clientY: 20,
      };
      fireEvent.pointerDown(button, { ...pointer, buttons: 1, clientX: 10 });
      fireEvent.pointerMove(button, { ...pointer, buttons: 1, clientX: 110 });
      fireEvent.pointerUp(button, { ...pointer, buttons: 0, clientX: 110 });
      await waitFor(() =>
        expect(h.session.collectionItems("events")[0]).toMatchObject({
          room: "Room2",
        }),
      );
      const form = await openBooking(h);
      fireEvent.change(form.getByRole("textbox", { name: "Resource" }), {
        target: { value: "Room1" },
      });
      fireEvent.click(form.getByRole("button", { name: "Save" }));
      expect(h.session.collectionItems("events")).toMatchObject([
        { room: "Room1" },
        { room: "Room2" },
      ]);
    } finally {
      h.view.unmount();
    }
  });

  // (The resource of a reference field is its target's key: the column and the form read its name,
  //  the writes keep the key.)
  const people = (rows: object[]) => ({
    id: "people",
    name: "People",
    keyField: "p-id",
    titleField: "p-name",
    useMockData: true,
    schema: [
      { id: "p-id", key: "no", type: "string" },
      { id: "p-name", key: "name", type: "string" },
    ],
    mockData: rows,
  });
  const WHO = {
    id: "who",
    key: "who",
    type: "reference",
    reference: { collectionId: "people", keyField: "p-id", constraints: {} },
  };
  const staff = [
    { no: "E-1", name: "Mina" },
    { no: "E-2", name: "Joon" },
    { no: "E-3", name: "Sora" },
  ];
  const columnNames = (h: Awaited<ReturnType<typeof calendar>>["h"]) =>
    [
      ...h.view.container.querySelectorAll<HTMLElement>(
        ".react-aria-EventCalendar [role=group][aria-label]",
      ),
    ].map((column) => column.getAttribute("aria-label"));

  it.each(["local", "body"] as const)(
    "%s · 참조로 적은 자원은 열과 편집 폼에 이름으로 보이고 key 로 저장한다",
    async (mode) => {
      const { h } = await calendar(
        mode,
        2,
        ["2026-11-23"],
        "UTC",
        [
          { ...bookings[0]!, who: "E-1" },
          { ...bookings[1]!, who: "E-9" },
        ] as never,
        { resource: "who" },
        [WHO],
        [people(staff)],
      );
      try {
        await pickView(h, "Resources");
        await h.view.findByRole("button", { name: /Booking/ });
        // (E-9 is no row of People: its key is all there is.)
        expect(columnNames(h)).toEqual(expect.arrayContaining(["Mina", "E-9"]));
        expect(columnNames(h)).not.toContain("E-1");
        const form = await openBooking(h);
        const field = form.getByRole("textbox", { name: "Resource" });
        expect(field).toHaveProperty("value", "Mina");
        fireEvent.change(field, { target: { value: "Joon" } });
        expect(field).toHaveProperty("value", "Joon");
        fireEvent.click(form.getByRole("button", { name: "Save" }));
        expect(h.session.itemByStoreKey("events", "A")).toMatchObject({
          who: "E-2",
        });
        await waitFor(() => expect(columnNames(h)).toContain("Joon"));
      } finally {
        h.view.unmount();
      }
    },
  );

  it("자원 이름을 그대로 두면 저장하지 않고, 같은 이름이 둘이면 key 를 바꾸지 않는다", async () => {
    const { h } = await calendar(
      "local",
      2,
      ["2026-11-23"],
      "UTC",
      [
        { ...bookings[0]!, who: "E-1" },
        { ...bookings[1]!, who: "E-2" },
      ] as never,
      { resource: "who" },
      [WHO],
      [people([staff[0]!, { no: "E-2", name: "Mina" }])],
    );
    try {
      await pickView(h, "Resources");
      await h.view.findByRole("button", { name: /Booking/ });
      expect(columnNames(h).filter((name) => name === "Mina")).toHaveLength(2);
      const form = await openBooking(h);
      const field = form.getByRole("textbox", { name: "Resource" });
      fireEvent.change(field, { target: { value: "Min" } });
      fireEvent.change(field, { target: { value: "Mina" } });
      fireEvent.click(form.getByRole("button", { name: "Save" }));
      expect(h.session.itemByStoreKey("events", "A")).toMatchObject({
        who: "E-1",
      });
    } finally {
      h.view.unmount();
    }
  });

  it.each([
    ["실행 중 추가한 사람", "Lena", "E-7"],
    ["실행 중 바꾼 이름", "Joon Park", "E-2"],
    ["사번을 그대로 적음", "E-3", "E-3"],
    ["없는 이름", "Nobody", undefined],
    ["바꾸기 전 이름", "Joon", undefined],
    ["두 사람의 이름", "Mina", undefined],
  ])("자원 · %s 「%s」 → %s", async (_, typed, stored) => {
    const { h } = await calendar(
      "local",
      2,
      ["2026-11-23"],
      "UTC",
      [
        { ...bookings[0]!, who: "E-3" },
        { ...bookings[1]!, who: "E-2" },
      ] as never,
      { resource: "who" },
      [WHO],
      [people([...staff, { no: "E-4", name: "Mina" }])],
    );
    try {
      act(() => {
        h.session.append("people", { no: "E-7", name: "Lena" });
        h.session.updateMany("people", [
          { key: "E-2", fields: { name: "Joon Park" } },
        ]);
        h.flush();
      });
      await pickView(h, "Resources");
      await waitFor(() => expect(columnNames(h)).toContain("Joon Park"));
      const form = await openBooking(h);
      fireEvent.change(form.getByRole("textbox", { name: "Resource" }), {
        target: { value: typed },
      });
      fireEvent.click(form.getByRole("button", { name: "Save" }));
      expect(h.session.itemByStoreKey("events", "A")).toMatchObject({
        who: stored ?? "E-3",
      });
      // (No one row has it: the form stays open with its error — no key that points at nothing.)
      if (stored)
        await waitFor(() => expect(h.view.queryByRole("dialog")).toBeNull());
      else expect(h.view.queryByRole("dialog")).not.toBeNull();
    } finally {
      h.view.unmount();
    }
  });

  const LINE = {
    id: "line",
    key: "line",
    label: "Line",
    type: "string",
    options: [
      { value: "a", label: "Line A" },
      { value: "b", label: "Line B" },
      { value: "c", label: "Old line", inactive: true },
    ],
  };
  const ruled = (constraints: object) => ({
    ...WHO,
    label: "Person",
    reference: { ...WHO.reference, constraints },
  });
  const failedText = (h: Awaited<ReturnType<typeof calendar>>["h"]) =>
    within(h.view.getByRole("dialog")).queryByRole("alert")?.textContent;

  it.each([
    ["없는 이름", ruled({}), "Nobody", "Person: No row has this name."],
    [
      "필수 자원을 비움",
      ruled({ required: true }),
      "",
      "Person: Enter a value.",
    ],
    [
      "겹치는 일정이 있는 사람",
      ruled({ noOverlap: "span" }),
      "Joon",
      "Person: Another event is already in this period.",
    ],
    ["겹침 규칙이 없는 사람", ruled({}), "Joon", undefined],
    ["비어 있는 사람", ruled({ noOverlap: "span" }), "Sora", undefined],
    [
      "선택지에 없는 글자",
      LINE,
      "Line Z",
      "Line: Use one of the field's choices.",
    ],
    [
      "쓰지 않는 선택지",
      LINE,
      "Old line",
      "Line: This choice is no longer in use.",
    ],
    ["선택지의 이름", LINE, "Line B", undefined],
  ])("편집 폼 · %s", async (_, field, typed, message) => {
    const choice = field === LINE;
    const { h } = await calendar(
      "local",
      2,
      ["2026-11-23"],
      "UTC",
      [
        { ...bookings[0]!, who: "E-1", line: "a" },
        { ...bookings[1]!, who: "E-2", line: "a" },
      ] as never,
      { resource: choice ? "line" : "who" },
      [field],
      [people(staff)],
      [{ id: "span", start: "start", end: "end" }],
    );
    try {
      await pickView(h, "Week");
      const form = await openBooking(h);
      fireEvent.change(form.getByRole("textbox", { name: "Resource" }), {
        target: { value: typed },
      });
      const before = h.session.itemByStoreKey("events", "A");
      fireEvent.click(form.getByRole("button", { name: "Save" }));
      if (message) {
        expect(failedText(h)).toBe(message);
        expect(h.session.itemByStoreKey("events", "A")).toEqual(before);
      } else {
        expect(h.session.itemByStoreKey("events", "A")).toMatchObject(
          choice ? { line: "b" } : { who: typed === "Joon" ? "E-2" : "E-3" },
        );
        await waitFor(() => expect(h.view.queryByRole("dialog")).toBeNull());
      }
    } finally {
      h.view.unmount();
    }
  });

  it("새 일정에서 필수 자원을 비우면 이유를 보이고, 채우면 저장한다", async () => {
    const { h } = await calendar(
      "local",
      0,
      ["2026-11-23"],
      "UTC",
      [],
      { resource: "who" },
      [ruled({ required: true })],
      [people(staff)],
    );
    try {
      fireEvent.click(
        await h.view.findByRole("button", { name: "Create event" }),
      );
      const form = within(await h.view.findByRole("dialog"));
      fireEvent.click(form.getByRole("button", { name: "Save" }));
      expect(failedText(h)).toBe("Person: Enter a value.");
      expect(h.session.collectionItems("events")).toHaveLength(0);
      fireEvent.change(form.getByRole("textbox", { name: "Resource" }), {
        target: { value: "Mina" },
      });
      fireEvent.click(form.getByRole("button", { name: "Save" }));
      expect(h.session.collectionItems("events")).toMatchObject([
        { who: "E-1" },
      ]);
    } finally {
      h.view.unmount();
    }
  });
});
