import type { PanelFrameGeometry, PanelId } from "../panels/core/types";
import {
  fitClusterToSurface,
  fitTrackSizes,
  panelWorkspaceClusterRows,
  type PanelWorkspaceClusterRelief,
  type PanelWorkspaceClusterRows,
} from "./panelWorkspaceClusterFit";
import {
  PANEL_WORKSPACE_GAP,
  type PanelWorkspaceRect,
  type PanelWorkspaceRegistryEntry,
} from "./panelWorkspaceLayoutV2";
import type {
  PanelWorkspaceClusterV4,
  PanelWorkspaceFit,
  PanelWorkspaceLayoutV4,
  PanelWorkspacePlacementZone,
} from "./panelWorkspaceLayoutV4";
import { PANEL_WORKSPACE_ROUNDING } from "./panelWorkspaceValues";

/**
 * ADR-354 — the clusters of a window share its room. Each cluster stands at its zone's anchor, and
 * the ones on one vertical line (the three zones of the left side, of the middle, of the right)
 * would stand on each other where their heights do not all fit: the window gives each its room
 * instead — the height it is fitted to, and where it stands. What is saved (the arrangement) is
 * not changed by it: a room is worked out each time the arrangement is fitted to a window.
 */

/** Where a cluster stands in the window, as shown. */
export type PanelWorkspaceClusterRoom = PanelFrameGeometry;

type Line = "left" | "middle" | "right";

/** The vertical line a zone stands on: the clusters of one line share the window's height. */
export const panelWorkspaceLineOf = (
  zone: PanelWorkspacePlacementZone,
): Line =>
  zone.endsWith("left") ? "left" : zone.endsWith("right") ? "right" : "middle";
const lineOf = panelWorkspaceLineOf;

/** 0 — at the top of its line · 1 — in the middle · 2 — at the bottom. */
const rankOf = (zone: PanelWorkspacePlacementZone): 0 | 1 | 2 =>
  zone.startsWith("top") ? 0 : zone.startsWith("bottom") ? 2 : 1;

/**
 * How far the outer edge of a column — the top of its first panel, the bottom of its last — may
 * be moved, as heights the column gets lower (`shrink`) and higher (`grow`) by.
 *
 * A cluster's columns stand at its top, so its top edge is the highest column's — a lower one
 * hangs from it, and made higher by its top it would grow downward (the edge taken hold of
 * still, the one across moving): that edge is not the lower column's own (`null`). The highest
 * column's follows the pointer down only while the column stays the highest. In a cluster at
 * the bottom of its line the window's edge is under the highest column, and a column no higher
 * than another ends above it: its bottom goes down as far as that edge.
 *
 * `anchored`: the edge is the window's (the top of a cluster at the top of its line, the bottom
 * of the highest column of one at the bottom). A column is sized against it, the edge across
 * moving — it is given no handle, as the edges that are not the column's own (2026-12-26;
 * before, every column of a cluster not at the top had a handle at its top, a lower column's
 * moved its bottom, and such a column of a cluster at the bottom had none at its bottom).
 */
export function panelWorkspaceOuterEdgeReach(
  zone: PanelWorkspacePlacementZone,
  edge: "top" | "bottom",
  columnHeight: number,
  /** The height of the highest of the cluster's other shown columns — 0 with none. */
  highestBeside: number,
): { shrink: number; grow: number; anchored?: true } | null {
  const rank = rankOf(zone);
  const free = { shrink: Infinity, grow: Infinity };
  if (edge === "top") {
    if (rank === 0) return { ...free, anchored: true };
    if (columnHeight < highestBeside - PANEL_WORKSPACE_ROUNDING) return null;
    return {
      shrink: Math.max(0, columnHeight - highestBeside),
      grow: Infinity,
    };
  }
  if (rank !== 2) return free;
  if (columnHeight > highestBeside + PANEL_WORKSPACE_ROUNDING)
    return { ...free, anchored: true };
  return { shrink: Infinity, grow: Math.max(0, highestBeside - columnHeight) };
}

/**
 * `originOffset` — the place a resizing left a cluster of the middle, from the middle, along each
 * axis. 0 is how no place is saved, so a cluster left exactly at the middle keeps the least number
 * there is — it marks the place and moves no frame (added to the middle it is lost). The place is
 * written, read and let go only here (the saved form is the two numbers, ADR-354 HC3).
 */
export const savedPlace = (offset: number) =>
  offset === 0 ? Number.MIN_VALUE : offset;
const hasPlace = (cluster: PanelWorkspaceClusterV4, axis: "x" | "y") =>
  (cluster.originOffset?.[axis] ?? 0) !== 0;
/** Whether the place saved along `axis` is away from the middle. */
export const isHeldOffMiddle = (
  cluster: PanelWorkspaceClusterV4,
  axis: "x" | "y",
) => Math.abs(cluster.originOffset?.[axis] ?? 0) > Number.MIN_VALUE;
/** Lets go of the place a cluster keeps down its line (`cluster` is changed). */
export function releasePlaceDown(cluster: PanelWorkspaceClusterV4): void {
  const x = cluster.originOffset?.x ?? 0;
  if (x === 0) delete cluster.originOffset;
  else cluster.originOffset = { x, y: 0 };
}

/**
 * A cluster in the middle whose resizing left it a place of its own — down its line, or across the
 * window. That place is kept: where the window is short, the clusters beside it take what is left,
 * down to their minimums (user decision 2026-12-25 — else a cluster made smaller would give the
 * room back to a squeezed neighbor, and the edge dragged would stand still while the one across
 * moved). Their sizes as arranged are not changed by it.
 */
export const keepsPlaceDown = (cluster: PanelWorkspaceClusterV4) =>
  rankOf(cluster.placementZone) === 1 && hasPlace(cluster, "y");
const keepsPlaceAcross = (cluster: PanelWorkspaceClusterV4) =>
  lineOf(cluster.placementZone) === "middle" && hasPlace(cluster, "x");

/** Where a place kept puts a cluster of `size`, in a window of `room`: as near as it has. */
const keptAt = (room: number, size: number, offset: number) =>
  Math.min(Math.max(0, room - size), Math.max(0, (room - size) / 2 + offset));

/** A shown cluster as it stands on its line — its height settled, its width being settled. */
interface Standing {
  cluster: PanelWorkspaceClusterV4;
  line: Line;
  rank: 0 | 1 | 2;
  y: number;
  height: number;
  width: number;
}

type Shown = Pick<PanelWorkspaceLayoutV4, "visibility">;

/** A cluster's columns that show a panel, each with the panels it shows. */
const shownColumnsOf = (layout: Shown, cluster: PanelWorkspaceClusterV4) =>
  cluster.columns.flatMap((column) => {
    const rows = column.rows.filter(
      (row) => layout.visibility[row.panelId] === true,
    );
    return rows.length > 0 ? [{ column, rows }] : [];
  });

export const shownHeightOf = (
  layout: Shown,
  cluster: PanelWorkspaceClusterV4,
) =>
  Math.max(
    0,
    ...shownColumnsOf(layout, cluster).map(
      ({ rows }) =>
        rows.reduce((sum, row) => sum + row.height, 0) +
        PANEL_WORKSPACE_GAP * (rows.length - 1),
    ),
  );

export const shownWidthOf = (
  layout: Shown,
  cluster: PanelWorkspaceClusterV4,
) => {
  const shown = shownColumnsOf(layout, cluster);
  return (
    shown.reduce((sum, { column }) => sum + column.width, 0) +
    PANEL_WORKSPACE_GAP * Math.max(0, shown.length - 1)
  );
};

/** The clusters of each line that show a panel, from its top to its bottom. */
function clustersByLine(
  layout: Pick<PanelWorkspaceLayoutV4, "clusters" | "visibility">,
): Map<Line, PanelWorkspaceClusterV4[]> {
  const lines = new Map<Line, PanelWorkspaceClusterV4[]>();
  for (const cluster of layout.clusters) {
    if (shownColumnsOf(layout, cluster).length === 0) continue;
    const line = lineOf(cluster.placementZone);
    lines.set(line, [...(lines.get(line) ?? []), cluster]);
  }
  for (const members of lines.values())
    members.sort((a, b) => rankOf(a.placementZone) - rankOf(b.placementZone));
  return lines;
}

/** A cluster's panels, column by column — for comparing two clusters by them. */
export const panelWorkspaceClusterPanels = (cluster: PanelWorkspaceClusterV4) =>
  JSON.stringify(
    cluster.columns.map((column) => column.rows.map((row) => row.panelId)),
  );

export const panelWorkspaceClusterHolds = (
  cluster: PanelWorkspaceClusterV4,
  panelId: PanelId,
) =>
  cluster.columns.some((column) =>
    column.rows.some((row) => row.panelId === panelId),
  );

/**
 * Where the shown clusters stand down the window, at the sizes they have. A cluster at the top
 * or the bottom stands at that edge. One in the middle of its line stands at the middle moved
 * by what its resizing left (`originOffset`), as near to that as the window and the clusters
 * above and under it leave room — the displacement is kept as saved, so a higher window shows
 * it there again.
 */
function standingOf(
  layout: Pick<PanelWorkspaceLayoutV4, "clusters" | "visibility">,
  surfaceRect: PanelWorkspaceRect,
): Standing[] {
  return [...clustersByLine(layout)].flatMap(([line, members]) => {
    const heights = new Map(
      members.map((cluster) => [cluster, shownHeightOf(layout, cluster)]),
    );
    const heightAt = (rank: 0 | 2) => {
      const cluster = members.find(
        (member) => rankOf(member.placementZone) === rank,
      );
      return cluster ? heights.get(cluster)! + PANEL_WORKSPACE_GAP : 0;
    };
    return members.map((cluster) => {
      const height = heights.get(cluster)!;
      const rank = rankOf(cluster.placementZone);
      const free = Math.max(0, surfaceRect.height - height);
      const least = heightAt(0);
      const most = Math.max(least, free - heightAt(2));
      return {
        cluster,
        line,
        rank,
        y:
          rank === 0
            ? 0
            : rank === 2
              ? free
              : Math.min(
                  most,
                  Math.max(least, free / 2 + (cluster.originOffset?.y ?? 0)),
                ),
        height,
        width: shownWidthOf(layout, cluster),
      };
    });
  });
}

/** Whether two clusters stand at one height (of different lines: side by side there). */
export const panelWorkspaceMeets = (
  a: { y: number; height: number },
  b: { y: number; height: number },
) =>
  Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y) >
  PANEL_WORKSPACE_ROUNDING;

/**
 * The clusters that have the window's width together: two that meet from the left to the right,
 * or three through one in the middle (which meets the two at whatever heights).
 */
function pathsAcross(stand: readonly Standing[]): Standing[][] {
  const of = (line: Line) => stand.filter((member) => member.line === line);
  const [lefts, middles, rights] = [of("left"), of("middle"), of("right")];
  const paths: Standing[][] = [];
  for (const left of lefts)
    for (const right of rights)
      if (panelWorkspaceMeets(left, right)) paths.push([left, right]);
  for (const left of lefts)
    for (const middle of middles)
      if (panelWorkspaceMeets(left, middle)) paths.push([left, middle]);
  for (const middle of middles)
    for (const right of rights)
      if (panelWorkspaceMeets(middle, right)) paths.push([middle, right]);
  for (const left of lefts)
    for (const middle of middles)
      for (const right of rights)
        if (
          panelWorkspaceMeets(left, middle) &&
          panelWorkspaceMeets(middle, right)
        )
          paths.push([left, middle, right]);
  return paths;
}

/**
 * Fits the clusters (of an arrangement in its normal form — `clusters` is changed) to the window:
 * each as the window alone fits it, and then to the room the window has for it among the others.
 *
 * - Height: the clusters of one line share the window's — the lowest gives first, down to its
 *   minimum, then the one above it (user decision 2026-12-25, as the rows of a column), and where
 *   not even the minimums fit, all of them by the same share (user decision 2026-12-25).
 * - Width: clusters of different lines that stand at one height share the window's — the widest
 *   gives first (user decision 2026-12-25), and the same share under the minimums. A cluster in
 *   the middle is held by the ones it meets on both sides, whatever heights it meets them at.
 *
 * Returns where each shown cluster stands. `"columns"`: only the columns are decided (nothing
 * returned). `"places"`: the clusters are taken as fitted already, and only where they stand is
 * worked out.
 */
export function fitPanelWorkspaceClustersToRooms(
  clusters: PanelWorkspaceClusterV4[],
  entries: ReadonlyMap<PanelId, PanelWorkspaceRegistryEntry>,
  visibility: Partial<Record<PanelId, boolean>>,
  surfaceRect: PanelWorkspaceRect,
  usedColumnIds: Set<string>,
  fit: Exclude<PanelWorkspaceFit, false> = true,
): Map<string, PanelWorkspaceClusterRoom> {
  const isShown = (row: { panelId: PanelId }) =>
    visibility[row.panelId] === true;
  const layout = { clusters, visibility };
  const shownColumns = (cluster: PanelWorkspaceClusterV4) =>
    shownColumnsOf(layout, cluster);
  const heightOf = (cluster: PanelWorkspaceClusterV4) =>
    shownHeightOf(layout, cluster);
  const widthOf = (cluster: PanelWorkspaceClusterV4) =>
    shownWidthOf(layout, cluster);
  const minimumHeightOf = (cluster: PanelWorkspaceClusterV4) =>
    Math.max(
      0,
      ...shownColumns(cluster).map(
        ({ rows }) =>
          rows.reduce(
            (sum, row) =>
              sum +
              Math.min(
                entries.get(row.panelId)?.minHeight ?? 0,
                surfaceRect.height,
              ),
            0,
          ) +
          PANEL_WORKSPACE_GAP * (rows.length - 1),
      ),
    );
  const minimumWidthOf = (cluster: PanelWorkspaceClusterV4) => {
    const shown = shownColumns(cluster);
    return (
      shown.reduce(
        (sum, { rows }) =>
          sum +
          Math.min(
            surfaceRect.width,
            Math.max(
              ...rows.map((row) => entries.get(row.panelId)?.minWidth ?? 0),
            ),
          ),
        0,
      ) +
      PANEL_WORKSPACE_GAP * Math.max(0, shown.length - 1)
    );
  };
  /**
   * Fits a cluster to a room of its own — its height (`width` the window's) or its width. Its
   * hidden panels and columns stay as the window fitted them (they have no part in the room),
   * and a width fitted leaves every height as it is: the heights are the line's, settled.
   */
  const fitToRoom = (
    cluster: PanelWorkspaceClusterV4,
    room: { height: number } | { width: number },
  ): void => {
    const heights = cluster.columns.flatMap((column) =>
      column.rows.flatMap((row) =>
        "width" in room || !isShown(row) ? [[row, row.height] as const] : [],
      ),
    );
    const widths = cluster.columns.flatMap((column) =>
      column.rows.some(isShown) ? [] : [[column, column.width] as const],
    );
    fitClusterToSurface(cluster, entries, visibility, {
      width: "width" in room ? Math.max(1, room.width) : surfaceRect.width,
      height: "height" in room ? Math.max(1, room.height) : surfaceRect.height,
    });
    for (const [row, own] of heights) row.height = own;
    for (const [column, own] of widths) column.width = own;
  };

  const lines = clustersByLine(layout);
  const roomFor = (members: readonly PanelWorkspaceClusterV4[]) =>
    surfaceRect.height - PANEL_WORKSPACE_GAP * (members.length - 1);

  /**
   * The width the clusters `cluster` may meet across the window need at their minimums, with
   * the gaps to them: the most of any way across — one of each other line. Two clusters may
   * meet unless one stands at the top of its line and the other at the bottom of its (which of
   * them do meet is by their heights, and the fit changes those: a window with no width for a
   * column more does not give one by how high the panels happen to be).
   */
  const neededBeside = (cluster: PanelWorkspaceClusterV4): number => {
    const mayMeet = (a: PanelWorkspaceClusterV4, b: PanelWorkspaceClusterV4) =>
      Math.abs(rankOf(a.placementZone) - rankOf(b.placementZone)) < 2;
    const own = lineOf(cluster.placementZone);
    const beside = (line: Line) =>
      line === own
        ? []
        : (lines.get(line) ?? []).filter((other) => mayMeet(other, cluster));
    const needs = (other: PanelWorkspaceClusterV4) =>
      minimumWidthOf(other) + PANEL_WORKSPACE_GAP;
    const [lefts, middles, rights] = [
      beside("left"),
      beside("middle"),
      beside("right"),
    ];
    const most = (members: readonly PanelWorkspaceClusterV4[]) =>
      Math.max(0, ...members.map(needs));
    if (own === "middle") return most(lefts) + most(rights);
    // (From a side: the ones of the other side, alone or past one in the middle they may meet.)
    const far = own === "left" ? rights : lefts;
    return Math.max(
      most(far),
      ...middles.map(
        (middle) =>
          needs(middle) + most(far.filter((other) => mayMeet(middle, other))),
      ),
    );
  };

  // 1. Columns. Each cluster as the window alone decides — then, on a line with no room for its
  //    clusters' minimums, one more panel at a time goes on in the next column of its cluster
  //    (panels opened without room before any other, then the move that lowers a minimum the
  //    most, the upper cluster's first): a cluster is not squeezed under its minimums while a
  //    column beside can hold them. The minimums are counted as the columns then stand — not by
  //    a height the cluster was first given. A column more is made only where the cluster's
  //    minimum widths then fit beside the clusters it may meet across the window, at theirs
  //    (`neededBeside`).
  const fitColumns = (): void => {
    const rowsOf = new Map<
      PanelWorkspaceClusterV4,
      PanelWorkspaceClusterRows
    >();
    for (const cluster of clusters) {
      const rows = panelWorkspaceClusterRows(
        cluster,
        entries,
        visibility,
        surfaceRect,
        usedColumnIds,
        { widthRoom: () => surfaceRect.width - neededBeside(cluster) },
      );
      rows.settle();
      rowsOf.set(cluster, rows);
    }
    for (const members of lines.values()) {
      if (members.length < 2) continue;
      // (A panel opened without room stands beside where the line has no room for its
      //  cluster at the panels' own heights — before the clusters on the line are squeezed for
      //  it. From the top: what the others take is counted as their columns then stand.)
      for (const member of members)
        rowsOf
          .get(member)!
          .settleWithin(
            members.reduce(
              (left, other) =>
                other === member
                  ? left
                  : left - rowsOf.get(other)!.ownHeight() - PANEL_WORKSPACE_GAP,
              surfaceRect.height,
            ),
          );
      const room = roomFor(members);
      const minimums = () =>
        members.reduce(
          (sum, member) => sum + rowsOf.get(member)!.minimumHeight(),
          0,
        );
      const ownHeights = () =>
        members.reduce(
          (sum, member) => sum + rowsOf.get(member)!.ownHeight(),
          0,
        );
      // (A line divided among its clusters already is not sent on again, as a column is not.)
      while (
        minimums() > room &&
        ownHeights() > room + PANEL_WORKSPACE_ROUNDING
      ) {
        let best: PanelWorkspaceClusterRelief | null = null;
        for (const member of members) {
          const relief = rowsOf.get(member)!.relief();
          if (
            relief &&
            (!best ||
              (relief.opened && !best.opened) ||
              (relief.opened === best.opened && relief.gain > best.gain))
          )
            best = relief;
        }
        if (!best) break;
        best.apply();
      }
    }
    for (const rows of rowsOf.values()) rows.order();
  };

  // 2. Heights. Each cluster to the window — and on a line with more of them than fit, to the
  //    height the line has for it: the lowest gives first. On a line with one keeping its place
  //    (and room for every minimum) that one gives last, and the clusters above and under it
  //    have what its place leaves them — fitting in the line or not.
  const fitHeights = (): void => {
    for (const cluster of clusters)
      fitClusterToSurface(cluster, entries, visibility, surfaceRect);
    for (const members of lines.values()) {
      if (members.length < 2) continue;
      const room = roomFor(members);
      const minimums = members.map(minimumHeightOf);
      const fit = (member: PanelWorkspaceClusterV4, height: number) => {
        if (height < heightOf(member)) fitToRoom(member, { height });
      };
      const kept = members.find(keepsPlaceDown);
      if (kept && minimums.reduce((sum, minimum) => sum + minimum, 0) <= room) {
        const others = members.filter((member) => member !== kept);
        const leastAt = (rank: 0 | 2) => {
          const other = others.find(
            (member) => rankOf(member.placementZone) === rank,
          );
          return other ? minimumHeightOf(other) + PANEL_WORKSPACE_GAP : 0;
        };
        const [above, below] = [leastAt(0), leastAt(2)];
        fit(kept, surfaceRect.height - above - below);
        const height = heightOf(kept);
        const y = Math.min(
          surfaceRect.height - height - below,
          Math.max(
            above,
            keptAt(surfaceRect.height, height, kept.originOffset!.y),
          ),
        );
        for (const member of others)
          fit(
            member,
            (rankOf(member.placementZone) === 0
              ? y
              : surfaceRect.height - y - height) - PANEL_WORKSPACE_GAP,
          );
        continue;
      }
      const heights = members.map(heightOf);
      if (
        heights.reduce((sum, height) => sum + height, 0) <=
        room + PANEL_WORKSPACE_ROUNDING
      )
        continue;
      fitTrackSizes(heights, minimums, Math.max(0, room)).forEach(
        (height, index) => fit(members[index]!, height),
      );
    }
  };

  // 3. Places down the window — `standingOf`.
  // 4. Widths. Clusters that meet from the left to the right — two of them, or three through one
  //    in the middle — have the window's width together. Where they have more, the widest gives
  //    first, down to its minimum (one keeping its place last); where not even the minimums fit,
  //    each by the same share. The clusters beside one keeping its place have, before that, what
  //    its place leaves them. A width only gets less here, so what a path was given holds when
  //    the next is fitted.
  const fitWidths = (stand: readonly Standing[]): void => {
    const paths = pathsAcross(stand);
    if (paths.length === 0) return;
    const minimums = new Map(
      stand.map((member) => [member, minimumWidthOf(member.cluster)]),
    );
    const asFitted = new Map(stand.map((member) => [member, member.width]));
    // (The clusters beside one keeping its place first: what that place leaves them. Its place
    //  is as near to the one saved as their minimums let it.)
    for (const kept of stand) {
      if (!keepsPlaceAcross(kept.cluster)) continue;
      const beside = stand.filter(
        (member) =>
          member.line !== "middle" && panelWorkspaceMeets(member, kept),
      );
      const leastAt = (line: Line) =>
        Math.max(
          0,
          ...beside
            .filter((member) => member.line === line)
            .map((member) => minimums.get(member)! + PANEL_WORKSPACE_GAP),
        );
      const x = Math.max(
        leastAt("left"),
        Math.min(
          surfaceRect.width - leastAt("right") - kept.width,
          keptAt(surfaceRect.width, kept.width, kept.cluster.originOffset!.x),
        ),
      );
      for (const member of beside) {
        const left =
          (member.line === "left" ? x : surfaceRect.width - x - kept.width) -
          PANEL_WORKSPACE_GAP;
        member.width = Math.min(
          member.width,
          Math.max(minimums.get(member)!, left),
        );
      }
    }
    const shares = new Map<Standing, number>();
    for (const path of paths) {
      const room = surfaceRect.width - PANEL_WORKSPACE_GAP * (path.length - 1);
      let over = path.reduce((sum, member) => sum + member.width, 0) - room;
      if (over <= PANEL_WORKSPACE_ROUNDING) continue;
      for (const member of path.toSorted(
        (a, b) =>
          Number(keepsPlaceAcross(a.cluster)) -
            Number(keepsPlaceAcross(b.cluster)) ||
          asFitted.get(b)! - asFitted.get(a)!,
      )) {
        const given = Math.min(
          Math.max(0, member.width - minimums.get(member)!),
          over,
        );
        member.width -= given;
        over -= given;
      }
      if (over <= PANEL_WORKSPACE_ROUNDING) continue;
      const share =
        Math.max(0, room) /
        path.reduce((sum, member) => sum + minimums.get(member)!, 0);
      for (const member of path)
        shares.set(member, Math.min(shares.get(member) ?? 1, share));
    }
    for (const [member, share] of shares)
      member.width = Math.floor(minimums.get(member)! * share);
    for (const member of stand) {
      if (member.width >= asFitted.get(member)!) continue;
      fitToRoom(member.cluster, { width: member.width });
      member.width = widthOf(member.cluster);
    }
  };

  // 5. Places across the window. A cluster at the left or the right stands at that edge. One in
  //    the middle stands at the middle (moved by `originOffset`), as near to that as the
  //    clusters it meets on either side leave room.
  const places = (
    stand: readonly Standing[],
  ): Map<string, PanelWorkspaceClusterRoom> => {
    const rooms = new Map<string, PanelWorkspaceClusterRoom>();
    for (const member of stand) {
      const { cluster, y, width, height } = member;
      const [least, most] = reachAcross(stand, member, surfaceRect);
      rooms.set(cluster.id, {
        x:
          member.line === "left"
            ? 0
            : member.line === "right"
              ? Math.max(0, surfaceRect.width - width)
              : Math.min(
                  most,
                  Math.max(
                    least,
                    Math.max(0, surfaceRect.width - width) / 2 +
                      (cluster.originOffset?.x ?? 0),
                  ),
                ),
        y,
        width,
        height,
      });
    }
    return rooms;
  };

  // (Fitted already: only where the clusters stand.)
  if (fit === "places") return places(standingOf(layout, surfaceRect));

  fitColumns();
  // (The columns alone — the arrangement as the window shows it, every size as arranged: what a
  //  panel dropped is put into, `panelWorkspaceZoneDrop.ts`.)
  if (fit === "columns") return new Map();
  fitHeights();
  const stand = standingOf(layout, surfaceRect);
  fitWidths(stand);
  return places(stand);
}

/**
 * Where a cluster's left edge may stand — from, to: beside the clusters of the left it meets,
 * and short of the ones of the right, inside the window.
 */
function reachAcross(
  stand: readonly Standing[],
  member: Standing,
  surfaceRect: PanelWorkspaceRect,
): [least: number, most: number] {
  const least = Math.max(
    0,
    ...stand
      .filter(
        (left) => left.line === "left" && panelWorkspaceMeets(left, member),
      )
      .map((left) => left.width + PANEL_WORKSPACE_GAP),
  );
  return [
    least,
    Math.max(
      least,
      Math.min(
        Math.max(0, surfaceRect.width - member.width),
        ...stand
          .filter(
            (right) =>
              right.line === "right" && panelWorkspaceMeets(member, right),
          )
          .map(
            (right) =>
              surfaceRect.width -
              right.width -
              PANEL_WORKSPACE_GAP -
              member.width,
          ),
      ),
    ),
  ];
}

/**
 * The width the window has for a cluster, as `layout` (fitted) shows it: the window's, less what
 * the clusters it meets across the window take. A boundary moved takes width that is free — it
 * does not push the clusters beside its own.
 */
export function panelWorkspaceWidthRoom(
  layout: Pick<PanelWorkspaceLayoutV4, "clusters" | "visibility">,
  clusterId: string,
  surfaceRect: PanelWorkspaceRect,
): number {
  const stand = standingOf(layout, surfaceRect);
  const member = stand.find(({ cluster }) => cluster.id === clusterId);
  if (!member) return surfaceRect.width;
  return Math.min(
    surfaceRect.width,
    ...pathsAcross(stand)
      .filter((path) => path.includes(member))
      .map((path) =>
        path.reduce(
          (room, other) =>
            other === member ? room : room - other.width - PANEL_WORKSPACE_GAP,
          surfaceRect.width,
        ),
      ),
  );
}

/**
 * The height the window has for a cluster, as `layout` (fitted) shows it: the window's, less
 * what the other clusters shown on its line take.
 */
export function panelWorkspaceLineRoom(
  layout: Pick<PanelWorkspaceLayoutV4, "clusters" | "visibility">,
  clusterId: string,
  surfaceRect: PanelWorkspaceRect,
): number {
  const cluster = layout.clusters.find(
    (candidate) => candidate.id === clusterId,
  );
  if (!cluster) return surfaceRect.height;
  let room = surfaceRect.height;
  for (const member of layout.clusters) {
    if (
      member === cluster ||
      lineOf(member.placementZone) !== lineOf(cluster.placementZone) ||
      shownColumnsOf(layout, member).length === 0
    )
      continue;
    room -= shownHeightOf(layout, member) + PANEL_WORKSPACE_GAP;
  }
  return room;
}
