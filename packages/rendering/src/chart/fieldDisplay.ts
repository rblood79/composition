import type { ChartProps } from "./types";

interface Choice {
  rank: number;
  label: string;
}
interface ChartFieldDisplay {
  dimension?: ReadonlyMap<string, Choice>;
  series?: ReadonlyMap<string, Choice>;
  formatOptions?: Intl.NumberFormatOptions;
}

function choices(raw: unknown): ReadonlyMap<string, Choice> | undefined {
  if (!Array.isArray(raw)) return;
  const index = new Map<string, Choice>();
  raw.forEach((pair, rank) => {
    if (
      Array.isArray(pair) &&
      typeof pair[0] === "string" &&
      typeof pair[1] === "string"
    )
      index.set(pair[0], { rank, label: pair[1] });
  });
  return index;
}

// The resolver appends one display entry after the measure constraints. The row
// selection path reads the same index as the grid, including after a label edit.
const cache = new WeakMap<readonly string[], ChartFieldDisplay>();
export function chartFieldDisplayOf(
  props: Pick<ChartProps, "dataFieldRules">,
): ChartFieldDisplay | undefined {
  const rules = props.dataFieldRules;
  if (!rules?.length) return;
  const known = cache.get(rules);
  if (known) return known;
  const display: ChartFieldDisplay = {};
  try {
    const raw = JSON.parse(rules[rules.length - 1]!);
    display.dimension = choices(raw?.dimensionChoices);
    display.series = choices(raw?.seriesChoices);
    if (raw?.formatOptions && typeof raw.formatOptions === "object") {
      new Intl.NumberFormat("en-US", raw.formatOptions);
      display.formatOptions = raw.formatOptions;
    }
  } catch {
    // Invalid runtime-only metadata follows the ordinary chart defaults.
  }
  cache.set(rules, display);
  return display;
}
