import { useLocale } from "react-aria-components/I18nProvider";
import type { CSSProperties } from "react";
import { SCHEDULE_DAY_MS } from "../../collections/scheduleSpan";
import { useCatalogLocalized } from "./localizedStrings";
import type { GanttBar, GanttScene } from "./tableTimelineEditing";

const words = {
  en: {
    progress: "Progress",
    start: "Start",
    end: "End",
    duration: "Duration",
    after: "After",
  },
  ko: {
    progress: "진행률",
    start: "시작",
    end: "끝",
    duration: "기간",
    after: "선행 작업",
  },
};

const HOUR_MS = SCHEDULE_DAY_MS / 24;

/** Days when it fills them (a day the clock changed on is still a day), else hours. */
function lastsText(ms: number, locale: string) {
  const days = Math.round(ms / SCHEDULE_DAY_MS);
  const whole = days > 0 && Math.abs(ms - days * SCHEDULE_DAY_MS) <= HOUR_MS;
  return new Intl.NumberFormat(locale, {
    style: "unit",
    unit: whole ? "day" : "hour",
    unitDisplay: "long",
    maximumFractionDigits: 1,
  }).format(whole ? days : ms / HOUR_MS);
}

const line: CSSProperties = { display: "contents" };

/** What the tooltip of a task's bar says (2026-12-29 — shadcn.io `gantt-default`): its name, then a line each. */
export function GanttBarDetail({
  bar,
  scene,
  color,
}: {
  /** The bar's. */
  color: string;
  bar: GanttBar;
  scene: GanttScene;
}) {
  const text = useCatalogLocalized(words);
  const { locale } = useLocale();
  const { progress, predecessors } = bar.task;
  const [start, end] = bar.dates;
  const after = Array.isArray(predecessors)
    ? predecessors.flatMap((key) => {
        const own = scene.tasks.find((task) => task.key === String(key));
        return own ? [own.title] : [];
      })
    : [];
  const rows: [string, string | undefined][] = [
    [text.progress, progress === undefined ? undefined : `${progress}%`],
    [text.start, start],
    [text.end, bar.lasts > 0 ? end : undefined],
    [text.duration, bar.lasts > 0 ? lastsText(bar.lasts, locale) : undefined],
    [text.after, after.join(", ") || undefined],
  ];
  return (
    <span
      data-gantt-tooltip=""
      style={{
        display: "grid",
        gridTemplateColumns: "auto auto",
        columnGap: "var(--spacing-xl)",
        rowGap: "var(--spacing-xs)",
      }}
    >
      <strong style={{ gridColumn: "1 / -1" }}>
        <span
          aria-hidden="true"
          style={{
            display: "inline-block",
            width: "var(--spacing-sm)",
            height: "var(--spacing-sm)",
            marginInlineEnd: "var(--spacing-sm)",
            borderRadius: "50%",
            background: color,
          }}
        />
        {bar.task.title}
      </strong>
      {rows.map(([name, value]) =>
        value === undefined ? null : (
          <span key={name} style={line}>
            <span>{name}</span>
            <span style={{ textAlign: "end" }}>{value}</span>
          </span>
        ),
      )}
    </span>
  );
}
