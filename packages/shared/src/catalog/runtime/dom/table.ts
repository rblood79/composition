// ADR-353 Phase 2 — the `table` DOM family: Table.
// What a document that uses one of these types installs (`domFamilies.ts` names the keys); Builder ·
// Preview install every family (`domFullInstall.ts`). Add a key here and in `CATALOG_DOM_FAMILY_KEYS`.
import { type CatalogDomFamily } from "../domInstall";
import { CatalogTable, CatalogTableCell } from "../domRegistry.components";
import { TableMenuOrigins } from "../tableMenuOrigin.components";
import {
  CatalogColumnMenuButton,
  CatalogSortIndicator,
  catalogColumnChildren,
  catalogResizableTracks,
} from "../tableOperationsDom";
import { Button } from "react-aria-components/Button";
import {
  Cell,
  Column,
  Column as RacColumn,
  Row,
  Row as RacRow,
  TableBody as RacTableBody,
  TableContext,
  TableFooter as RacTableFooter,
  TableHeader as RacTableHeader,
  TableLoadMoreItem,
} from "react-aria-components/Table";

export const DOM_FAMILY: CatalogDomFamily = {
  name: "table",
  internal: {
    // ADR-256 Phase 5i: RAC Table from its node tree (the reference's `Table > TableHeader > Column`,
    // `TableBody > Row > Cell`); a bound Table's rows are its projected records (`catalogBoundRows`).
    table: CatalogTable,
    tableheader: RacTableHeader,
    column: RacColumn,
    tablebody: RacTableBody,
    // (ADR-315 Phase 5 증분 5c — the totals row's footer: RAC's, its rows outside selection · sort.)
    tablefooter: RacTableFooter,
    row: RacRow,
    // ADR-315 Phase 5 — the expand button of a grouped · nested row in its Table's `treeColumn`.
    cell: CatalogTableCell,
  },
  slotContexts: {
    Table: TableContext,
  },
  parts: {
    CatalogColumnMenuButton,
    CatalogSortIndicator,
    RacCell: Cell,
    RacColumn: Column,
    RacRow: Row,
    RacTableDragButton: Button,
    TableLoadMoreItem,
    TableMenuOrigins,
    catalogColumnChildren,
    catalogResizableTracks,
  },
};
