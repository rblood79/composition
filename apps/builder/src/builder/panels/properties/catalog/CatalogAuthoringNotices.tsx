/**
 * ADR-327 Phase 6 — a Chart's · a Table's notices before a run, in the section their cause is edited
 * in (`catalogRuntime/authoringNotices.ts` holds the judgments; here only the words). Shown only
 * while the cause holds — a status line, as the Table's 「loads every row」 line
 * (`CatalogTableWholeRowsNotice`).
 */
import { useI18n } from "../../../../i18n";
import { catalogSideNavBreakpointCollapsed } from "../../../../../../../packages/shared/src/catalog/runtime/sideNav";
import { VIEW_LOCAL_LOAD_CAP } from "../../../../../../../packages/shared/src/collections/view/loadCap";
import {
  chartAuthoringNotices,
  tableScopeSearchBlockers,
} from "../../../catalogRuntime/authoringNotices";
import {
  useCatalogStepReading,
  useCatalogWorkspace,
} from "../../../catalogRuntime/react.runtime";

/** A Chart's key Column · rows notices — the end of its Collection section (the Key field's). */
export function CatalogChartAuthoringNotices({
  identity,
}: {
  identity: string;
}) {
  const { t, formatNumber } = useI18n();
  const workspace = useCatalogWorkspace();
  const notices = useCatalogStepReading(workspace, () =>
    chartAuthoringNotices(workspace, identity),
  );
  const lines: [string, string][] = [
    ...notices.key.map((code): [string, string] => [
      code,
      code === "duplicate"
        ? t("chartNotice.keyDuplicate")
        : code === "none"
          ? t("chartNotice.keyNone")
          : t("chartNotice.keyDiffers", {
              chart: notices.keyColumn ?? "",
              table: notices.tableKeyColumn ?? "",
            }),
    ]),
    ...(notices.rows
      ? [
          [
            notices.rows,
            notices.rows === "incomplete"
              ? t("chartNotice.rowsIncomplete")
              : t("chartNotice.rowsRefused", {
                  cap: formatNumber(VIEW_LOCAL_LOAD_CAP),
                }),
          ] as [string, string],
        ]
      : []),
  ];
  return (
    <>
      {lines.map(([code, text]) => (
        <p
          key={code}
          className="datatable-api-hint"
          role="status"
          data-chart-authoring-notice={code}
        >
          {text}
        </p>
      ))}
    </>
  );
}

/** A scoped Table's search that stays its own — the end of its State section (「Search text」). */
export function CatalogTableSearchNotice({ identity }: { identity: string }) {
  const { t } = useI18n();
  const workspace = useCatalogWorkspace();
  const blockers = useCatalogStepReading(workspace, () =>
    tableScopeSearchBlockers(workspace, identity),
  );
  if (!blockers.length) return null;
  return (
    <p
      className="datatable-api-hint"
      role="status"
      data-table-search-notice={blockers.join(" ")}
    >
      {t("dataView.tableSearchOwn", { columns: blockers.join(", ") })}
    </p>
  );
}

/**
 * ADR-304 Decision 4 — an App frame's `nav` panel folds at tablet by the breakpoint, not by a written
 * `isCollapsed`, so that field stays empty while the Canvas shows it folded: one status line says so.
 */
export function CatalogSideNavBreakpointNotice({
  identity,
}: {
  identity: string;
}) {
  const { t } = useI18n();
  const workspace = useCatalogWorkspace();
  const folds = useCatalogStepReading(workspace, () => {
    const record = workspace.root.canvasInputs.get(identity);
    const entry = record
      ? workspace.runtime.graph.getEntry(record.sourceId as never)
      : undefined;
    const props =
      entry?.kind === "node" ? (entry.props as Record<string, unknown>) : {};
    return catalogSideNavBreakpointCollapsed(
      props,
      record?.slot?.name,
      "tablet",
    );
  });
  if (!folds) return null;
  return (
    <p
      className="datatable-api-hint"
      role="status"
      data-sidenav-breakpoint-notice
    >
      {t("sideNavNotice.tabletFolds")}
    </p>
  );
}
