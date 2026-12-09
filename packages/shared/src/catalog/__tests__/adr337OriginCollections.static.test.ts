import { describe, expect, it } from "vitest";
import { buildCodeCatalogLibrary } from "../document/codeCatalogLibrary";
import { COLLECTION_TYPE_TABLE } from "../document/collectionItems";

/**
 * ADR-337 — a list inside an origin can be connected to data only where a binding has a place: an
 * owned node. A repeating collection (`COLLECTION_TYPE_TABLE` `repeat`) nested in an origin is
 * therefore one of:
 *
 * 1. inside a slot — the author's content (RAC · S2 take it as children: a SideNavPanel's SideNav),
 *    owned once the origin is placed (`ownSlotContents`);
 * 2. a picker's list — the binding is the picker's (RAC · S2 take `items` on the Select · ComboBox ·
 *    MenuTrigger; the inner list reads it — the table's `pickers`);
 * 3. a list its component fills at run time (the closed list below — no author data).
 *
 * Why: the SideNavPanel's SideNav was a fixed template position — Properties' Data source, AI and
 * the placing defaults could not connect it (`FIELD_NOT_PATCHABLE`, 2026-12-09). A new origin that
 * fixes a collection the same way fails here.
 */
const RUNTIME_FILLED: Readonly<Record<string, string>> = {
  "lib:template:component-filterbar__comparisonmenu__list":
    "FilterBar's comparisons (ADR-320 — the field type's operators)",
  "lib:template:component-filterbar__actionmenu__list":
    "FilterBar's chip actions (ADR-320)",
  "lib:template:component-filterbar__savedmenu__list":
    "FilterBar's saved presets (ADR-320 — the bar's own value)",
  "lib:template:component-filterbar__rowmenu__list":
    "FilterBar builder row actions (ADR-320)",
  "lib:template:component-filterbar__groupmenu__list":
    "FilterBar builder group actions (ADR-320)",
  "lib:template:component-filterbar__builderdialog__tree":
    "FilterBar's condition tree (ADR-320 — the bar's filter tree)",
  "lib:template:component-filterbar__fieldmenu__list":
    "FilterBar's fields (ADR-320 — the scope's schema)",
  "lib:template:component-filterbar__fieldmenu__sublist":
    "FilterBar's reference fields (ADR-320)",
  "lib:template:component-eventcalendar__day-list-events":
    "EventCalendar's day list — the calendar's own events (ADR-323)",
  "lib:template:gantt-task-editor__color":
    "Gantt task editor's color choices (ADR-332 — fixed swatches)",
  "lib:template:component-cascader__trail":
    "Cascader's drill trail — its open levels (ADR-326)",
  "lib:template:component-calendarmonthpicker__listbox":
    "the calendar's month choices",
  "lib:template:component-calendaryearpicker__listbox":
    "the calendar's year choices",
  "lib:template:column-filter__values":
    "a Table column filter's values — the column's data (ADR-315 · 332)",
  "lib:template:component-table__column-menu__list":
    "a Table column's menu (ADR-332)",
  "lib:template:component-table__row-menu__list":
    "a Table row's menu (ADR-332)",
  "lib:template:component-gantt__column-menu__list":
    "a Gantt column's menu (ADR-332)",
  "lib:template:component-gantt__row-menu__list":
    "a Gantt row's menu (ADR-332)",
};

describe("ADR-337 — origin collections have a place for a binding", () => {
  it("a repeating collection nested in an origin is a slot's, a picker's or a run-time list", async () => {
    const library = await buildCodeCatalogLibrary();
    const rows = COLLECTION_TYPE_TABLE.filter((row) => row.repeat);
    const owners = new Map(rows.map((row) => [row.owner, row]));
    const typeOf = (definitionId: string): string => {
      const definition = library.definitions.get(definitionId as never) as
        { name: string; templateRootId?: string } | undefined;
      if (!definition) return "";
      const root = definition.templateRootId
        ? (library.templates.get(definition.templateRootId as never) as
            { definitionId: string } | undefined)
        : undefined;
      return root && root.definitionId !== definitionId
        ? typeOf(root.definitionId)
        : definition.name;
    };
    const parentOf = new Map<string, string>();
    for (const [id, template] of library.templates)
      for (const child of (template as { children?: readonly string[] })
        .children ?? [])
        parentOf.set(child, id as string);
    const unplaced: string[] = [];
    for (const [id, template] of library.templates) {
      const type = typeOf((template as { definitionId: string }).definitionId);
      const row = owners.get(type);
      if (!row || !parentOf.has(id as string)) continue;
      if (RUNTIME_FILLED[id as string]) continue;
      let placed = false;
      for (
        let at = parentOf.get(id as string);
        at && !placed;
        at = parentOf.get(at)
      ) {
        const ancestor = library.templates.get(at as never) as
          { slot?: unknown; definitionId: string } | undefined;
        if (ancestor?.slot) placed = true;
        else if (
          ancestor &&
          row.pickers?.includes(typeOf(ancestor.definitionId))
        )
          placed = true;
      }
      if (!placed) unplaced.push(`${type} @ ${id as string}`);
    }
    expect(unplaced).toEqual([]);
  });

  it("the run-time list is closed (every entry is still an origin position)", async () => {
    const library = await buildCodeCatalogLibrary();
    expect(
      Object.keys(RUNTIME_FILLED).filter(
        (id) => !library.templates.has(id as never),
      ),
    ).toEqual([]);
    expect(Object.keys(RUNTIME_FILLED)).toHaveLength(18);
  });
});
