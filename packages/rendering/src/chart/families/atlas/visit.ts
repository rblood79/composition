/** ADR-352 Phase 6 — 방문자 조작의 계산. 장면이 쓰는 보기 (`flatView` · `globeView`) 를 그대로 만들어 옮긴다. */
import type { ChartVisitInput, ChartVisitKit } from "../types";
import { bubbleMapView } from "./bubbleMap";
import { choroplethPlace, choroplethView } from "./choropleth";
import { atlasContext, readSpots } from "./common";
import {
  boxCamera,
  homeCamera,
  panCamera,
  pointCamera,
  zoomCamera,
  type FlatView,
  type LonLat,
} from "./flat";
import { greatCircleRuns } from "./greatCircle";
import { globeSceneView, turnGlobe, turnOf } from "./globe";
import { routeEnds, routeMapView } from "./routeMap";

const contextOf = (input: ChartVisitInput) => atlasContext(...input);

function viewOf(input: ChartVisitInput): FlatView {
  const ctx = contextOf(input);
  switch (input[0].chartType) {
    case "bubbleMap":
      return bubbleMapView(ctx);
    case "routeMap":
      return routeMapView(ctx);
    default:
      return choroplethView(ctx);
  }
}

export const visitKit: ChartVisitKit = {
  // (지구본의 자리는 가운데뿐이다 — 배율은 늘 1.)
  home: (...input) =>
    input[0].chartType === "globe"
      ? { zoom: 1, ...turnOf({ ...input[0], visit: undefined }) }
      : homeCamera(viewOf(input)),
  pan: (dx, dy, ...input) => panCamera(viewOf(input), dx, dy),
  zoom: (factor, at, ...input) => zoomCamera(viewOf(input), factor, at),
  focus: (id, ...input) => {
    const ctx = contextOf(input);
    if (input[0].chartType === "globe") {
      const spot = readSpots(ctx).find((own) => `spot-${own.row}` === id);
      return spot && { zoom: 1, longitude: spot.at[0], latitude: spot.at[1] };
    }
    const view = viewOf(input);
    const toBox = (points: readonly LonLat[]) =>
      boxCamera(view, {
        x0: Math.min(...points.map((p) => p[0])),
        x1: Math.max(...points.map((p) => p[0])),
        y0: Math.min(...points.map((p) => p[1])),
        y1: Math.max(...points.map((p) => p[1])),
      });
    switch (input[0].chartType) {
      case "bubbleMap": {
        const spot = readSpots(ctx).find((own) => `spot-${own.row}` === id);
        return spot && pointCamera(view, ...spot.at);
      }
      case "routeMap": {
        const ends = routeEnds(ctx, id);
        if (!ends) return undefined;
        const [from, to] = ends;
        return from[0] === to[0] && from[1] === to[1]
          ? pointCamera(view, ...from)
          : // (휘어 오르는 길까지 — 두 끝의 상자는 한 축의 폭이 0 일 수 있다.)
            toBox([
              ...ends,
              ...greatCircleRuns(from, to, (lon, lat) => [lon, lat]).flat(),
            ]);
      }
      default: {
        const place = choroplethPlace(ctx, id);
        return (
          place &&
          ("box" in place
            ? boxCamera(view, place.box)
            : pointCamera(view, ...place.at))
        );
      }
    }
  },
  turn: (dx, dy, ...input) =>
    turnGlobe(globeSceneView(contextOf(input)), dx, dy),
};
