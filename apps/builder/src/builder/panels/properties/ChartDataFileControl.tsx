import { useState, type ReactNode } from "react";
import { Button as RACButton } from "react-aria-components/Button";
import { FileTrigger } from "react-aria-components/FileTrigger";
import { chartColumnsOfRows, type ChartRow } from "@composition/rendering";
import { useI18n } from "@/i18n";
import { parseJsonLossless } from "../../../../../../packages/shared/src/collections/intake/parseJsonLossless";
import {
  CHART_FILE_LIMITS,
  checkChartFileRows,
  type ChartFileRows,
} from "../../../../../../packages/shared/src/components/chart/source/fileRows";
import {
  CHART_FILE_TEXT,
  type ChartFileText,
} from "../../../../../../packages/shared/src/components/chart/source/fileText";
import {
  primeChartFile,
  type ChartFileState,
} from "../../../../../../packages/shared/src/components/chart/source/fileStore";
import { assetStorageEnabled } from "../../config/assetStorage";
import "./ChartDataFileControl.css";

/** 처음 고른 열 — 행 key · 가로 · 값. 나머지는 사용자가 더한다 (게시하면 고른 열의 모든 행이 나간다). */
export function firstChartFileColumns(
  rows: readonly ChartRow[],
  chartType: string,
): string[] {
  const columns = chartColumnsOfRows(rows);
  const key = columns.find((c) => c.key === "id" || c.key === "key");
  const numbers = columns.filter((c) => c.type === "number" && c !== key);
  const date = columns.find((c) => c.type === "date");
  const own =
    chartType === "scatter"
      ? numbers.length >= 2
        ? numbers.slice(0, 2)
        : [date, numbers[0]]
      : [date, numbers[0]];
  return [key, ...own].flatMap((c) => (c ? [c.key] : []));
}

/** 고른 열만 남긴 행 — 고르지 않은 열은 저장하기 전에 없앤다. */
export function publicChartFileRows(
  rows: readonly ChartRow[],
  columns: readonly string[],
): ChartRow[] {
  return rows.map((row) =>
    Object.fromEntries(columns.map((key) => [key, row[key] ?? null])),
  );
}

/** 넣을 파일을 읽고 검사한다. */
export async function readChartFileInput(
  file: Pick<File, "size" | "text">,
): Promise<ChartFileRows | ChartFileText> {
  if (file.size > CHART_FILE_LIMITS.bytes) return "bytes";
  let value: unknown;
  try {
    value = parseJsonLossless(await file.text());
  } catch {
    return "json";
  }
  return checkChartFileRows(value);
}

/**
 * ADR-352 Phase 4 (G4c) — 차트의 데이터 파일: 고르기 → 공개할 열 → 연결 (한 step). 파일은 자산 저장소에, 문서에는 참조만
 * 들어간다.
 */
export default function ChartDataFileControl({
  asset,
  file,
  chartType,
  columnsField,
  onConnect,
}: {
  asset: string | undefined;
  /** 연결한 파일의 지금 상태. */
  file: ChartFileState | undefined;
  chartType: string;
  /** 여러 개를 고르는 칸 (첫 화면 모듈이라 값으로 받는다). */
  columnsField: (
    value: readonly string[],
    options: readonly { value: string; label: string }[],
    onChange: (next: string[]) => void,
  ) => ReactNode;
  onConnect: (ref: string | undefined) => void;
}) {
  const { t, locale } = useI18n();
  const text = CHART_FILE_TEXT[locale?.startsWith("ko") ? "ko-KR" : "en-US"];
  const [draft, setDraft] = useState<
    (ChartFileRows & { name: string; chosen: string[] }) | null
  >(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // (바꿀 때는 지금 공개한 열로 시작한다 — 새 파일에 있는 것만.)
  const held = file?.status === "ready" ? file.columns : [];
  const choose = async (own: File | undefined) => {
    if (!own) return;
    setFailed(null);
    setDraft(null);
    setBusy(true);
    const read = await readChartFileInput(own);
    setBusy(false);
    if (typeof read === "string") setFailed(text[read]);
    else {
      const kept = held.filter((key) => read.columns.includes(key));
      setDraft({
        ...read,
        name: own.name,
        chosen: kept.length
          ? kept
          : firstChartFileColumns(read.rows, chartType),
      });
    }
  };
  const connect = async () => {
    if (!draft) return;
    const rows = publicChartFileRows(draft.rows, draft.chosen);
    const types = chartColumnsOfRows(rows).map((c) => c.type);
    if (chartType === "line" && !types.includes("date"))
      return setFailed(t("chart.dataFileNeedsDate"));
    const body = JSON.stringify(rows);
    const stored = new File([body], draft.name.replace(/\.[^.]*$/, ".json"), {
      type: "application/json",
    });
    if (stored.size > CHART_FILE_LIMITS.bytes) return setFailed(text.bytes);
    if (!assetStorageEnabled()) return setFailed(t("chart.dataFileFailed"));
    setBusy(true);
    try {
      const { storeUploadedFile } =
        await import("../../../lib/assets/assetWriter");
      const { ref } = await storeUploadedFile(stored);
      primeChartFile(ref, { rows, columns: draft.chosen });
      setDraft(null);
      setFailed(null);
      onConnect(ref);
    } catch (error) {
      console.warn("[assets] 데이터 파일 저장 실패", error);
      setFailed(t("chart.dataFileFailed"));
    } finally {
      setBusy(false);
    }
  };
  const count = (rows: number, columns: number) =>
    `${rows.toLocaleString(locale)} ${t("chart.dataFileRows")} · ${columns} ${t("chart.dataFileColumns")}`;
  const said =
    failed ??
    (busy
      ? text.pending
      : draft
        ? t("chart.dataFilePublic")
        : file?.status === "ready"
          ? count(file.rows.length, file.columns.length)
          : file?.status === "failed"
            ? text[file.reason]
            : null);
  return (
    <fieldset
      className="properties-aria chart-data-file"
      data-chart-data-file={draft ? "draft" : asset ? "connected" : "none"}
    >
      <legend className="fieldset-legend">{t("chart.dataFile")}</legend>
      {draft ? (
        <>
          {columnsField(
            draft.chosen,
            draft.columns.map((key) => ({ value: key, label: key })),
            (chosen) => setDraft({ ...draft, chosen }),
          )}
          <div className="chart-data-file-actions">
            <RACButton
              className="control-button"
              data-variant="primary"
              isDisabled={busy || draft.chosen.length === 0}
              onPress={() => void connect()}
            >
              {t("chart.dataFileConnect")}
            </RACButton>
            <RACButton
              className="control-button"
              onPress={() => {
                setDraft(null);
                setFailed(null);
              }}
            >
              {t("chart.dataFileCancel")}
            </RACButton>
          </div>
        </>
      ) : (
        <div className="chart-data-file-actions">
          <FileTrigger
            acceptedFileTypes={["application/json", ".json"]}
            onSelect={(files) => void choose(files?.[0] ?? undefined)}
          >
            <RACButton className="control-button" isDisabled={busy}>
              {t(asset ? "chart.dataFileReplace" : "chart.dataFileChoose")}
            </RACButton>
          </FileTrigger>
          {asset ? (
            <RACButton
              className="control-button"
              onPress={() => onConnect(undefined)}
            >
              {t("chart.dataFileRemove")}
            </RACButton>
          ) : null}
        </div>
      )}
      {said ? (
        <span slot="description" role={failed ? "alert" : "status"}>
          {draft && !failed
            ? `${count(draft.rows.length, draft.chosen.length)} — ${said}`
            : said}
        </span>
      ) : null}
    </fieldset>
  );
}
