/**
 * ADR-353 Decision 2 · 3 — what a type's code reads from the library by a constant id · name: an
 * origin (a definition · a template) or a rule row. They are not reachable from a document's
 * references, so the code that reads them declares them here;
 * the dependency table carries the declaration and a load checks that the library it made holds
 * them (`missingOpenedOrigins` — `dependencyTable.ts`). Build-time data: the generator reads this
 * module; the Publish core reads the table.
 *
 * What is NOT declared: a dialog · menu · editor that stands as a child position of its owner's
 * origin template (a Table's column menu · column filter, a Gantt's editors, an EventCalendar's
 * editor, a FilterBar's menus — ADR-332). Those come with the owner's template tree, and the code
 * finds them among the records already resolved (`dialogIdentity.ts` names are record prefixes,
 * not library reads).
 */
import { GANTT_TASK_TEMPLATE } from "../document/ganttOrigins";
import type { CatalogDependencyTable } from "./dependencyTable";

export const CATALOG_OPENED_ORIGINS: CatalogDependencyTable["opened"] = {
  // `compositionRoot.ts` `ownDerivedOf` — an open modal's underlay is the Modal rule's
  // (`library.rules.get("Modal")`), and a Dialog under a DialogTrigger is a modal without a Modal
  // node (`overlayLayout.ts` — the implicit dialog): its scope holds no Modal definition.
  Dialog: { rules: ["Modal"] },
  // `resolver.ts` — a Gantt's Table projects the origin's task row for a task added while running,
  // even where the document removed that sample row (`projectTemplate(node, GANTT_TASK_TEMPLATE…)`).
  // Its bars are colored with the Badge rule's fills (`rule/ganttBarColors.ts` — below).
  Gantt: { templates: [GANTT_TASK_TEMPLATE], rules: ["Badge"] },

  // ── ADR-353 Phase 3 — rule rows a type's code reads besides the ones its definition is made from.
  //    A Publish document installs the rows of its scope: a row read by name from another type's code
  //    is in the scope only when declared here (`adr353DefinitionScope.test.tsx` draws every
  //    definition with only its scope's rows — an undeclared read throws there). ──
  // `rule/ganttBarColors.ts` `ganttBarColor` — a task bar · a schedule event takes a Badge color
  // name: the timeline column of a Table (`tableTimelineColumn.components.tsx`), an EventCalendar's
  // events (`rule/eventCalendarColors.ts`).
  Table: { rules: ["Badge"] },
  EventCalendar: { rules: ["Badge"] },
  // `resolvers/resolveCatalogRuleCanvasBox.ts` `catalogCalendarCellSize` — a calendar draws its grid
  // itself (`runtime/dom/delegated.date.ts`): the cell size is the CalendarGrid rule's.
  Calendar: { rules: ["CalendarGrid"] },
  RangeCalendar: { rules: ["CalendarGrid"] },
  // `document/rulePartRules.ts` `catalogSelectPlaceholderColor` — the value's placeholder color is
  // the Select rule's (`compositionRoot.ts` `ownDerivedOf`).
  SelectValue: { rules: ["Select"] },
  // `runtime/presence.ts` `catalogSwitchThumbBaseline` — the thumb's resting place is the Switch
  // rule's track.
  SwitchIndicator: { rules: ["Switch"] },
  // `runtime/presence.ts` `catalogListBoxDescriptionColor` — an item's description color is the
  // ListBox rule's.
  ListBoxItem: { rules: ["ListBox"] },
  // `runtime/sideNav.ts` `catalogSideNavPartLayout` — an item is laid out with the SideNav rule's
  // part sizes.
  SideNavItem: { rules: ["SideNav"] },
  // `components/Button.tsx` — a pending button (`isPending`, `document/buttonPending.ts`) draws the
  // shared ProgressCircle over its label, and that component reads the ProgressCircle rule.
  Button: { rules: ["ProgressCircle"] },
  ActionButton: { rules: ["ProgressCircle"] },
};

/**
 * ADR-353 Phase 3 — rule rows the Preview · Publish shell reads whatever the document holds: every
 * scoped document installs them with the core data. The toast region is the app's (a rule's toast Do,
 * and every failed Do's notice — `catalogPreviewInteractions.ts` `showToast`), drawn with the Toast
 * rule (`components/ToastRegion.lazy.tsx` · `document/toastChrome.ts`).
 */
export const CATALOG_SHELL_RULES: readonly string[] = ["Toast"];
