import { act, fireEvent, waitFor, within } from "@testing-library/react";
import { expect, it } from "vitest";
import { setFields } from "../../../../../../packages/shared/src/catalog/commands/fields";
import { detachInstances } from "../../../../../../packages/shared/src/catalog/commands/components";
import type { NodeId } from "../../../../../../packages/shared/src/catalog/document/types";
import { catalogOwnerDecidedProps } from "../../../../../../packages/shared/src/catalog/runtime/ownerDecidedProps";
import { openAdr280Preview } from "./support/adr280Harness";

// 사용자 지적 2026-12-08: 「gantt 는 RAC 구조로 제작되었지만 EventCalendar 는 Toolbar 로 되지 않고 Frame 으로
// 남아있다」 · 「month, week, day 는 gantt 와 동일하게 select 로 · 년월 · 이동 버튼 2개도 gantt toolbar 의 것과
// 동일하게」 — the header is the Gantt toolbar's parts: a RAC Toolbar of ActionButtons, the period as a
// Calendar header (quiet previous · next around the heading), the view a Select; the size written
// on the EventCalendar root reaches them.
it("EventCalendar 머리줄 = Gantt 툴바와 같은 Toolbar · Calendar 머리 · 보기 Select, root size 가 닿는다", async () => {
  const h = await openAdr280Preview(["EventCalendar"]);
  try {
    const id = h.ids[0] as NodeId;
    const toolbar = () =>
      document.querySelector<HTMLElement>("[role=toolbar]")!;
    await waitFor(() => expect(toolbar()).not.toBeNull());
    expect(toolbar().getAttribute("aria-label")).toBe("Calendar navigation");
    expect(toolbar().getAttribute("aria-orientation")).toBe("horizontal");
    const buttons = () => [...toolbar().querySelectorAll("button")];
    const record = (el: Element) =>
      h.workspace.root.canvasInputs.get(el.getAttribute("data-catalog-id")!);
    const sizes = () =>
      buttons().flatMap((b) => [
        b.getAttribute("data-size"),
        record(b)?.props.size,
      ]);
    // today · previous · next · the period Select's trigger · Calendar · List · Resources · create
    expect(buttons()).toHaveLength(8);
    // (The calendar's M — the toolbar has no size of its own, 사용자 지적 2026-12-08.)
    expect(new Set(sizes())).toEqual(new Set(["M"]));
    // The action buttons are ActionButtons (the toolbar's group context reaches them).
    const today = within(toolbar()).getByRole("button", { name: "Today" });
    expect(record(today)?.bindingId).toBe("actionbutton");
    // The period: Gantt's Calendar header — quiet previous · next around the month heading.
    const previous = within(toolbar()).getByRole("button", {
      name: "Previous month",
    });
    // (RAC Calendar 머리 = `header > div.month` — the Gantt period's DOM.)
    expect(previous.closest("header")).not.toBeNull();
    expect(previous.hasAttribute("data-quiet")).toBe(true);
    expect(
      toolbar().querySelector(".react-aria-CalendarHeading")?.textContent,
    ).toBe("November 2026");
    // The view: a Select showing its value, as the Gantt's scale.
    const trigger = toolbar().querySelector("button[data-picker]")!;
    expect(trigger.textContent).toContain("Month");
    // (The Canvas draws the same value text — the view's name, not the placeholder.)
    const canvasValue = record(trigger)!
      .children.map((child) => h.workspace.root.canvasInputs.get(child))
      .find(
        (child) => child && h.workspace.root.typeOf(child) === "SelectValue",
      );
    expect(canvasValue?.derivedProps?.children).toBe("Month");
    // The view written on the Select: the Canvas's value text and period title follow it — the
    // calendar model's title, as the DOM's heading slot (a week's range, not the month).
    const select = record(trigger.closest(".react-aria-Select")!)!;
    act(() => {
      h.workspace.execute(
        setFields({
          targets: [h.workspace.itemOfRecord(select.id)!.target],
          props: { value: { kind: "set", value: "week" } },
        }),
      );
      h.flush();
    });
    const canvasOf = (type: string) =>
      [...h.workspace.root.canvasInputs.values()].find(
        (r) => h.workspace.root.typeOf(r) === type && r.derivedProps?.children,
      )?.derivedProps?.children;
    await waitFor(() => expect(canvasOf("SelectValue")).toBe("Week"));
    expect(canvasOf("CalendarHeading")).toMatch(/^Nov 22\s–\s28, 2026$/);
    act(() => {
      h.workspace.execute(
        setFields({
          targets: [h.workspace.itemOfRecord(select.id)!.target],
          props: { value: { kind: "set", value: "month" } },
        }),
      );
      h.flush();
    });
    await waitFor(() =>
      expect(canvasOf("CalendarHeading")).toBe("November 2026"),
    );

    act(() => {
      h.workspace.execute(
        setFields({
          targets: [{ kind: "node", id }],
          props: { size: { kind: "set", value: "L" } },
        }),
      );
      h.flush();
    });
    await waitFor(() => expect(new Set(sizes())).toEqual(new Set(["L"])));
    expect(toolbar().getAttribute("data-size")).toBe("L");
    const decided = catalogOwnerDecidedProps(
      h.workspace.root,
      record(toolbar())!,
    );
    expect(decided?.owner).toBe("EventCalendar");
    expect([...decided!.keys]).toEqual(["size"]);

    act(() => {
      h.workspace.execute(
        setFields({
          targets: [{ kind: "node", id }],
          props: { size: { kind: "remove" } },
        }),
      );
      h.flush();
    });
    await waitFor(() => expect(new Set(sizes())).toEqual(new Set(["M"])));
    // The toolbar's own S, then the root's written M — the template root's own value too: written,
    // it still reaches the toolbar over its S (the planner reads the write, not a changed root
    // value); removed, the toolbar's own S again.
    act(() => {
      h.workspace.execute(
        setFields({
          targets: [h.workspace.itemOfRecord(record(toolbar())!.id)!.target],
          props: { size: { kind: "set", value: "S" } },
        }),
      );
      h.flush();
    });
    await waitFor(() => expect(new Set(sizes())).toEqual(new Set(["S"])));
    for (const [write, size] of [
      [{ kind: "set", value: "M" }, "M"],
      [{ kind: "remove" }, "S"],
    ] as const) {
      act(() => {
        h.workspace.execute(
          setFields({
            targets: [{ kind: "node", id }],
            props: { size: write },
          }),
        );
        h.flush();
      });
      await waitFor(() => expect(new Set(sizes())).toEqual(new Set([size])));
    }
    // The view Select in the toolbar drives the calendar (its parts are read past the toolbar).
    fireEvent.click(toolbar().querySelector("button[data-picker]")!);
    fireEvent.click(
      await within(document.body).findByRole("option", { name: "Week" }),
    );
    await waitFor(() =>
      expect(
        within(toolbar()).getByRole("button", { name: "Next period" }),
      ).toBeDefined(),
    );
    expect(
      toolbar().querySelector("button[data-picker]")!.textContent,
    ).toContain("Week");
    // The period Select holds periods only; a list and 「Resources」 are their own toggles (사용자 결정
    // 2026-12-08 — a different kind of choice than the period).
    fireEvent.click(toolbar().querySelector("button[data-picker]")!);
    expect(
      (await within(document.body).findAllByRole("option")).map(
        (option) => option.textContent,
      ),
    ).toEqual(["Month", "Week", "Day", "Several days"]);
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    const resources = within(toolbar()).getByRole("button", {
      name: "Resources",
    });
    // (A week's grid: 「Resources」 splits a day only.)
    expect(resources.hasAttribute("disabled")).toBe(true);
    // The list keeps the period: the week's events in a list, the week's range as its title.
    fireEvent.click(within(toolbar()).getByRole("radio", { name: "List" }));
    await waitFor(() =>
      expect(
        toolbar().querySelector(".react-aria-CalendarHeading")?.textContent,
      ).toMatch(/^Nov 22\s–\s28, 2026$/),
    );
    expect(document.querySelectorAll(".schedule-time-column")).toHaveLength(0);
    // Back to the grid, Day: 「Resources」 on splits the day by resource.
    fireEvent.click(within(toolbar()).getByRole("radio", { name: "Calendar" }));
    fireEvent.click(toolbar().querySelector("button[data-picker]")!);
    fireEvent.click(
      await within(document.body).findByRole("option", { name: "Day" }),
    );
    await waitFor(() => expect(resources.hasAttribute("disabled")).toBe(false));
    fireEvent.click(resources);
    await waitFor(() =>
      expect(resources.getAttribute("aria-pressed")).toBe("true"),
    );
  } finally {
    h.view.unmount();
  }
});

// 2026-12-08: an ActionButton's unfilled count Badge `{badge}` (a number prop) failed the detached
// copy's type check — no ActionButton detached. Its unfilled `{icon}` (text) stays: no glyph either way.
it("palette ActionButton 을 detach 해도 빈 Icon · Badge 는 그려지지 않는다", async () => {
  const h = await openAdr280Preview(["ActionButton"]);
  try {
    const id = h.ids[0] as NodeId;
    const button = () =>
      document.querySelector<HTMLElement>(".react-aria-ActionButton")!;
    await waitFor(() => expect(button()).not.toBeNull());
    const before = button().innerHTML;
    act(() => {
      h.workspace.execute(
        detachInstances({ ids: [id], newId: h.workspace.newId }),
      );
      h.flush();
    });
    await waitFor(() => expect(button()).not.toBeNull());
    expect(button().querySelector("svg")).toBeNull();
    expect(
      button().querySelector(".react-aria-Badge, [class*=Badge]"),
    ).toBeNull();
    expect(button().textContent).toBe("Action");
    const shown = [...h.workspace.root.canvasInputs.values()].filter(
      (record) =>
        !record.hidden &&
        ["Icon", "Badge"].includes(h.workspace.root.typeOf(record)),
    );
    expect(shown).toEqual([]);
    expect(before).not.toBe("");
  } finally {
    h.view.unmount();
  }
});
