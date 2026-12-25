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
  Gantt: { templates: [GANTT_TASK_TEMPLATE] },
};
