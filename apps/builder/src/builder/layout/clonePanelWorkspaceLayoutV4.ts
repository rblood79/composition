import type {
  PanelWorkspaceClosedPlaceV4,
  PanelWorkspaceLayoutV4,
} from "./panelWorkspaceLayoutV4";

const cloneClosedPlace = (
  place: PanelWorkspaceClosedPlaceV4,
): PanelWorkspaceClosedPlaceV4 => ({
  ...place,
  with: [...place.with],
  ...(place.moved ? { moved: place.moved.map((item) => ({ ...item })) } : {}),
  ...(place.shown ? { shown: [...place.shown] } : {}),
});

export function clonePanelWorkspaceLayoutV4(
  layout: PanelWorkspaceLayoutV4,
): PanelWorkspaceLayoutV4 {
  return {
    version: 4,
    ...(layout.migrationSource
      ? { migrationSource: { ...layout.migrationSource } }
      : {}),
    visibility: { ...layout.visibility },
    railOrder: {
      left: [...layout.railOrder.left],
      right: [...layout.railOrder.right],
      bottom: [...layout.railOrder.bottom],
    },
    clusters: layout.clusters.map((cluster) => ({
      id: cluster.id,
      placementZone: cluster.placementZone,
      ...(cluster.originOffset
        ? { originOffset: { ...cluster.originOffset } }
        : {}),
      columns: cluster.columns.map((column) => ({
        id: column.id,
        width: column.width,
        rows: column.rows.map((row) => ({
          ...row,
          ...(row.sentBack
            ? {
                sentBack: {
                  panels: row.sentBack.panels.map((item) => ({ ...item })),
                  ...(row.sentBack.places
                    ? {
                        places: row.sentBack.places.map((item) => ({
                          panelId: item.panelId,
                          closedHere: cloneClosedPlace(item.closedHere),
                        })),
                      }
                    : {}),
                  ...(row.sentBack.short !== undefined
                    ? { short: row.sentBack.short }
                    : {}),
                  shown: [...row.sentBack.shown],
                },
              }
            : {}),
          ...(row.closedHere
            ? { closedHere: cloneClosedPlace(row.closedHere) }
            : {}),
        })),
      })),
    })),
    clusterFocusOrder: [...layout.clusterFocusOrder],
  };
}
