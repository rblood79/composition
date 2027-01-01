/**
 * ADR-352 Phase 4 (G4c) — what the Canvas draws of a Chart's data file: its index, or why there is none. The record is
 * noted as a reader of the file (as an image's — ADR-270), so a finished load draws only the Charts that read it.
 */
import type { ChartLargeIndex } from "@composition/rendering";
import { chartFileIndex } from "../../../../../packages/shared/src/components/chart/source/fileIndex";
import { readChartFile } from "../../../../../packages/shared/src/components/chart/source/fileStore";
import { CHART_FILE_TEXT } from "../../../../../packages/shared/src/components/chart/source/fileText";
import { componentLocaleOf } from "../../../../../packages/shared/src/i18n/chartStateText";
import {
  noteImageRead,
  picturesUnread,
} from "../workspace/canvas/skia/imageCache";

export function chartFileDrawing(
  props: Readonly<Record<string, unknown>>,
  locale?: string,
): { index: ChartLargeIndex } | { text: string } {
  const ref = String(props.dataAsset);
  const text = CHART_FILE_TEXT[componentLocaleOf(locale)];
  // (An illustration reads no file and says so the same way each time — ADR-311.)
  if (picturesUnread()) return { text: text.pending };
  noteImageRead(ref);
  const file = readChartFile(ref);
  if (file.status !== "ready")
    return { text: text[file.status === "failed" ? file.reason : "pending"] };
  const index = chartFileIndex(props, file.rows);
  return typeof index === "string" ? { text: text[index] } : { index };
}
