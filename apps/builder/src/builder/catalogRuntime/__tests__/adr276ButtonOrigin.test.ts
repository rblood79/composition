import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { setFields } from "../../../../../../packages/shared/src/catalog/commands";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import {
  REUSABLE_ORIGIN_DEFINITIONS,
  REUSABLE_ORIGIN_TEMPLATES,
} from "../../../../../../packages/shared/src/catalog/document/generated/reusableOriginLibrary";
import {
  LIBRARY_CONTRACT_VERSION,
  type EntryId,
  type NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import type { CatalogConsumerNode } from "../../../../../../packages/shared/src/catalog/runtime/compositionRoot";
import { catalogAbsentByValue } from "../../../../../../packages/shared/src/catalog/runtime/presence";
import { catalogTextKey } from "../canvasText";
import { catalogPaletteInsertCommand } from "../paletteInsert";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { catalogHasOwnText } from "../textBinding";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

/**
 * ADR-276 — the palette Button origin is the IconButton template (`Button > Icon{icon} +
 * Text{label}`) with two omission rules: an unfilled `{icon}` draws no glyph, an empty `label`
 * has no Text node (`presentWhen: "nonEmptyText"`). Label and icon are the instance's `label` ·
 * `icon` props; the nested Button positions of other origins keep their text as `label`.
 */
const PROJECT = "project:project:adr276" as EntryId<"project">;
const BODY = "project:node:home-body" as NodeId;
const LABEL = "lib:template:component-button__label";
const ICON = "lib:template:component-button__icon";

async function open() {
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({ projectId: PROJECT, name: "ADR-276" }),
      await buildCodeCatalogLibrary(),
    ),
    new CatalogStorage(indexedDB, `adr276-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1920, height: 1080 },
      autosaveSchedule: () => {},
    },
  );
  const host = {
    graph: workspace.runtime.graph,
    get records() {
      return workspace.root.domInputs;
    },
    selection: () => workspace.session.getSnapshot().selection,
    itemOfRecord: (identity: string) => workspace.itemOfRecord(identity),
    pageContent: () => ({ kind: "node" as const, id: BODY }),
    newId: workspace.newId,
  };
  const add = (type: string, props?: Record<string, unknown>) => {
    const command = catalogPaletteInsertCommand(host, type, props);
    if (!command) throw new Error(`no place for ${type}`);
    return workspace.execute(command).plan.selectAfter![0] as NodeId;
  };
  /** The drawn records of a template source inside an instance, in document order. */
  const parts = (instance: NodeId, sourceId: string): CatalogConsumerNode[] =>
    [...workspace.root.domInputs.values()].filter(
      (record) =>
        record.sourceId === sourceId && record.instancePath.includes(instance),
    );
  const write = (id: NodeId, props: Record<string, string | undefined>) =>
    workspace.execute(
      setFields({
        targets: [{ kind: "node", id }],
        props: Object.fromEntries(
          Object.entries(props).map(([key, value]) => [
            key,
            value === undefined
              ? { kind: "remove" as const }
              : { kind: "set" as const, value },
          ]),
        ),
        label: "edit",
      }),
    );
  return { workspace, add, parts, write };
}

describe("ADR-276 Button origin template", () => {
  it("raises the library contract (an older document is refused, not converted)", () => {
    // (43 at the time; ADR-277 raised it to 44 — the Table origin's starter, 2026-10-21.)
    expect(LIBRARY_CONTRACT_VERSION).toBeGreaterThanOrEqual(43);
  });

  it("is the IconButton template: Icon{icon} + Text{label}, no own children string", () => {
    const root = REUSABLE_ORIGIN_TEMPLATES.find(
      (template) => template.id === "lib:template:component-button",
    )!;
    expect(root.children).toEqual([ICON, LABEL]);
    expect(root.props.children).toBeUndefined();
    const icon = REUSABLE_ORIGIN_TEMPLATES.find((t) => t.id === ICON)!;
    const label = REUSABLE_ORIGIN_TEMPLATES.find((t) => t.id === LABEL)!;
    expect(icon.props).toMatchObject({ slot: "icon", iconName: "{icon}" });
    expect(label.props).toMatchObject({ slot: "label", children: "{label}" });
    expect(label.presentWhen).toBe("nonEmptyText");
    const definition = REUSABLE_ORIGIN_DEFINITIONS.find(
      (d) => d.id === "lib:definition:origin-component-button",
    )!;
    expect(definition.accepts).toMatchObject({
      label: "string",
      icon: "string",
    });
    expect(definition.defaults.label).toBe("Button");
    expect(definition.defaults.icon).toBeUndefined();
    const toggle = REUSABLE_ORIGIN_TEMPLATES.find(
      (template) => template.id === "lib:template:component-togglebutton",
    )!;
    expect(toggle.children).toEqual([
      "lib:template:component-togglebutton__icon",
      "lib:template:component-togglebutton__label",
    ]);
    expect(toggle.props.children).toBeUndefined();
  });

  it("keeps every nested Button position's text as its label (none loses its words)", () => {
    // The value each position showed before ADR-276 (its own `children` then) — the oracle is
    // the library before the change, copied here (breakdown §2b).
    const expected: Record<string, string> = {
      // (2026-11-14: a Pagination's pages are ToggleButtons; its step buttons are ActionButtons.)
      "lib:template:component-buttongroup__1": "Cancel",
      "lib:template:component-buttongroup__2": "Save",
      // (A Card's Footer Button — user 2026-10-25 「card(origin) - footer - slot 에 button 추가」.)
      "lib:template:component-card__footer-button": "Action",
      "lib:template:component-carousel__autoplay": "Pause",
      "lib:template:component-carousel__controls-next": "Next",
      "lib:template:component-carousel__controls-previous": "Previous",
      "lib:template:component-cascader__2": "",
      "lib:template:component-command__button": "Open commands",
      "lib:template:component-imagecropper__cropper__button": "Choose image",
      "lib:template:component-numberfield__2_2": "",
      "lib:template:component-numberfield__2_3": "",
      "lib:template:component-searchfield__2_3": "",
      "lib:template:component-select__2": "",
      "lib:template:component-calendarmonthpicker__trigger": "",
      "lib:template:component-calendaryearpicker__trigger": "",
      "lib:template:component-dialog__1": "Open Dialog",
      "lib:template:component-dialog__2_3_1": "Close",
      "lib:template:component-popover__trigger": "Open Popover",
      "lib:template:component-tooltip__trigger": "Hover me",
      "lib:template:component-fieldbutton": "",
      "lib:template:component-togglebuttongroup__1": "Toggle 1",
      "lib:template:component-togglebuttongroup__2": "Toggle 2",
      // 295 후속 C9 — S2 Toast's action Button.
      "lib:template:component-toast__action": "Action",
      "lib:template:component-previewtrigger__trigger": "Preview",
      "lib:template:component-sheet__trigger": "Open Sheet",
      "lib:template:component-sheet__close": "Close",
      // (S2 체크리스트 §4.1 2026-11-22 — FileTrigger > Button: the label was FileTrigger's `children`.)
      "lib:template:component-filetrigger__button": "Select files",
      // (S2 체크리스트 §9.3 2026-11-23 — S2 AlertDialog: its trigger and its three buttons, their words
      //  the origin's props.)
      "lib:template:component-alertdialog__trigger": "Publish",
      "lib:template:component-appheader--navigation__primary": "New",
      "lib:template:component-appheader--search__primary": "New",
      "lib:template:component-alertdialog__cancel": "{cancelLabel}",
      "lib:template:component-alertdialog__secondary": "{secondaryActionLabel}",
      "lib:template:component-alertdialog__primary": "{primaryActionLabel}",
      // (§9.3 2026-11-23 — S2 CustomDialog's trigger, FullscreenDialog's trigger · Cancel · Save.)
      "lib:template:component-customdialog__trigger": "Open dialog",
      "lib:template:component-fullscreendialog__trigger": "Open Fullscreen",
      "lib:template:component-fullscreendialog__cancel": "Cancel",
      "lib:template:component-fullscreendialog__save": "Save Changes",
      // S2 체크리스트 §9.3 (6-7): S2 ProductCard's Footer Button.
      "lib:template:component-productcard__button": "Buy now",
      // (ADR-332 2026-12-04 — the opened dialogs are origin parts: the EventCalendar's event editor,
      //  GanttNav's 「Add task」 dialog and the timeline Table's task editor.)
      "lib:template:component-event-editor__remove": "Delete",
      "lib:template:component-event-editor__close": "Close",
      "lib:template:component-event-editor__save": "Save",
      "lib:template:gantt-nav__create__modal__close": "Close",
      "lib:template:gantt-nav__create__modal__save": "Add task",
      "lib:template:gantt-task-editor__add-end": "Add end date",
      "lib:template:gantt-task-editor__remove-end": "Remove end date",
      "lib:template:gantt-task-editor__delete": "Delete schedule",
      "lib:template:gantt-task-editor__close": "Close",
      "lib:template:gantt-task-editor__save": "Save",
      "lib:template:component-eventcalendar__display-grid": "Calendar",
      "lib:template:component-eventcalendar__display-list": "List",
      "lib:template:component-eventcalendar__resources": "Resources",
    };
    const nested = REUSABLE_ORIGIN_TEMPLATES.filter(
      (template) =>
        template.definitionId === "lib:definition:origin-component-button" ||
        template.definitionId ===
          "lib:definition:origin-component-togglebutton",
    );
    // 32 Button + 7 ToggleButton positions (§9.3 AlertDialog's four, Custom · FullscreenDialog's four,
    // ProductCard's 「Buy now」); the 9 state
    // variants carry no text of their own.
    // (2026-11-14: the Toolbar's three and a Pagination's step buttons are ActionButtons — S2's action
    //  group. 2026-11-18: a ContextualHelp's trigger is S2's quiet ActionButton. 2026-11-19: a
    //  Pagination's pages are ActionButtons too — page navigation, not a toggle; its 「Rows per page」 is a
    //  Select origin instance. 2026-11-22: a FileTrigger's Button — S2 `FileTrigger > Button`.)
    //  2026-11-27: ADR-322 — a Cascader's open Button (Select's trigger, `label: ""`).)
    // ADR-323 월·목록 전환과 오늘 버튼. 2026-12-03: EventCalendar 머리줄의 이전 · 다음 · 일정 만들기 ·
    //  보기 넷 (+7) 과 GanttNav 의 여섯 (+6). 2026-12-04: GanttNav 의 메뉴 (⋯) · 일정 추가 버튼 삭제 (−2),
    //  남은 넷은 S2 Toolbar 의 ActionButton (−4). ADR-332: 대화상자 원본의 버튼 (+10). 2026-12-08:
    //  EventCalendar 머리줄도 Gantt 와 같은 Toolbar — 오늘 · 이전 · 다음 · 일정 만들기는 ActionButton (−4),
    //  보기 여섯은 Select 의 ListBoxItem (−6). 같은 날: 보기 = 기간 Select + 달력 · 목록 ToggleButton 둘 +
    //  「자원별」 ToggleButton (+3).
    //  ADR-340: App header 두 원본의 주요 버튼 (+2).
    //  ADR-349: Carousel 이전 · 다음 · 자동 재생 (+3), Command 열기 (+1), ImageCropper 파일 선택 (+1).
    expect(nested).toHaveLength(60);
    const labels = Object.fromEntries(
      nested
        .filter((template) => !template.displayState)
        .map((template) => [template.id, template.props.label]),
    );
    expect(labels).toEqual(expected);
    for (const template of nested)
      expect(template.props.children).toBeUndefined();
  });

  it("draws a new Button as its Text child, hides the unfilled icon, and edits both as props", async () => {
    const { add, parts, write, workspace } = await open();
    const button = add("Button");
    const [label] = parts(button, LABEL);
    expect(label?.props.children).toBe("Button");
    expect(catalogAbsentByValue(label!)).toBe(false);
    const [icon] = parts(button, ICON);
    expect(icon?.hidden).toBe(true);
    // The root record has no text of its own — the double-click edits the Text child.
    const root = [...workspace.root.domInputs.values()].find(
      (record) => record.sourceId === button,
    )!;
    expect(root.props.children).toBeUndefined();
    expect(
      catalogHasOwnText(
        workspace.runtime.graph.library,
        workspace.root.domInputs,
        root.id,
        catalogTextKey,
      ),
    ).toBe(false);
    // Label: one prop, one step; the icon: a glyph, then none again (no child commands).
    write(button, { label: "Saved" });
    expect(parts(button, LABEL)[0]?.props.children).toBe("Saved");
    write(button, { icon: "star" });
    expect(parts(button, ICON)[0]).toMatchObject({
      props: { iconName: "star" },
    });
    expect(parts(button, ICON)[0]?.hidden).toBeUndefined();
    expect(parts(button, LABEL)).toHaveLength(1);
    expect(parts(button, LABEL)[0]?.props.children).toBe("Saved");
    write(button, { icon: undefined });
    expect(parts(button, ICON)[0]?.hidden).toBe(true);
    expect(parts(button, LABEL)[0]?.props.children).toBe("Saved");
    // icon-only (user decision 2): an empty label has no Text node.
    write(button, { label: "" });
    expect(catalogAbsentByValue(parts(button, LABEL)[0]!)).toBe(true);
    expect(workspace.runtime.graph.getEntry(button)).toMatchObject({
      children: [],
    });
  });

  it("sizes the Text child by the Button's size (the part rule, not a fixed template value)", async () => {
    const { add, parts, write } = await open();
    const button = add("Button");
    const medium = parts(button, LABEL)[0]!.visual.fontSize;
    write(button, { size: "XL" });
    const large = parts(button, LABEL)[0]!.visual.fontSize;
    expect(typeof medium).toBe("number");
    expect(large as number).toBeGreaterThan(medium as number);
  });

  it("keeps a glyph-only host's trigger without a Text and a worded host's words", async () => {
    const { add, parts } = await open();
    const numberField = add("NumberField");
    for (const record of parts(numberField, LABEL))
      expect(catalogAbsentByValue(record)).toBe(true);
    const select = add("Select");
    for (const record of parts(select, LABEL))
      expect(catalogAbsentByValue(record)).toBe(true);
    // (A worded host of Buttons — a Pagination holds ActionButtons · ToggleButtons since 2026-11-14.)
    const group = add("ButtonGroup");
    expect(parts(group, LABEL).map((record) => record.props.children)).toEqual([
      "Cancel",
      "Save",
    ]);
    const tooltip = add("Tooltip");
    expect(parts(tooltip, LABEL).map((r) => r.props.children)).toEqual([
      "Hover me",
    ]);
  });
});
