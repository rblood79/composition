/**
 * ADR-345 V5 · ADR-302 G3 — the (glyph · face) pairs of a rule's paint: a variant's `paint.color` and
 * `paint.backgroundColor` condition trees evaluated under the same condition set (ADR-297 — the
 * evaluator the Canvas `resolveCatalogPaint` and the generated CSS read). Both values `{color.*}` = a
 * pair. Out: disabled (WCAG 1.4.3 exception), staticColor (over an image — the face is outside the
 * theme), a transparent face (the glyph stands on its parent — the layer check judges it).
 *
 * No generator and no palette here: `hydrateDesignSystem` takes a set's pairs from its replaced rules
 * (`ActiveDesignSystem.contrastPairs`), the theme resolver warns on them, and the contrast judgement
 * (`contrastChecks.ts`) reads every color model's palette.
 */
import type { ComponentRule } from "../../types/catalog-style.types";
import { CATALOG_LAYER_ROLES } from "../runtime/containerLayer";
import {
  evaluateConditionTree,
  isConditionNode,
  isValueCondition,
  type ConditionSet,
} from "../rule/conditionTree";
import { SPECTRUM2_DESIGN_SYSTEM } from "./spectrum2";
import type { ContrastPair } from "./types";

/**
 * Types whose `color` does not stand on their face — the face is a dot · bar · thumb · line and the
 * `color` is the label beside it (S2 StatusLight's dot and label, Meter · ProgressBar fills, Slider's
 * thumb and fill, separators · placeholders).
 */
export const TEXTLESS_FACE_TYPES: ReadonlySet<string> = new Set([
  "StatusLight",
  "MeterFill",
  "ProgressBarFill",
  "ProgressBarTrack",
  "SliderFill",
  "SliderThumb",
  "Separator",
  "Skeleton",
  "Image",
  // indicator 상자 (`backgroundColor`) 옆의 라벨 (`color`) — 체크 표시는 indicator 의 별도 그래픽
  "Checkbox",
  "Radio",
  "Switch",
]);

const SKIP_FLAGS = new Set(["isDisabled", "isStaticColor", "forcedColors"]);
const SKIP_VALUES = new Set(["staticColor"]);

function collect(
  tree: unknown,
  flags: Set<string>,
  values: Map<string, Set<string>>,
): void {
  if (!isConditionNode(tree)) return;
  for (const [key, child] of Object.entries(tree)) {
    if (key === "default" || key === "domOnly") {
      if (key === "default") collect(child, flags, values);
      continue;
    }
    if (isValueCondition(key)) {
      if (SKIP_VALUES.has(key) || !isConditionNode(child)) continue;
      const set = values.get(key) ?? new Set<string>();
      for (const [value, sub] of Object.entries(child)) {
        set.add(value);
        collect(sub, flags, values);
      }
      values.set(key, set);
      continue;
    }
    if (!SKIP_FLAGS.has(key)) flags.add(key);
    collect(child, flags, values);
  }
}

function combos(
  flags: readonly string[],
  values: ReadonlyMap<string, ReadonlySet<string>>,
): ConditionSet[] {
  let out: Record<string, boolean | string>[] = [{}];
  for (const flag of flags)
    out = out.flatMap((c) => [c, { ...c, [flag]: true }]);
  for (const [key, options] of values)
    out = out.flatMap((c) => [
      c,
      ...[...options].map((v) => ({ ...c, [key]: v })),
    ]);
  return out as ConditionSet[];
}

const TOKEN = /^\{color\.([a-z0-9-]+)\}$/;

/** ADR-303 — the layers a `{color.container}` face can be (pasteboard holds no components — Hub). */
const CONTAINER_LAYERS = CATALOG_LAYER_ROLES.filter(
  (role) => role !== "pasteboard",
);

/**
 * A rule's pairs, one per (glyph · face) — the first condition set that meets it names the state
 * (`variant` + the conditions as JSON). Role names, not values: the judgement resolves each model.
 */
export function ruleContrastPairs(
  type: string,
  rule: Pick<ComponentRule, "variants">,
): ContrastPair[] {
  if (TEXTLESS_FACE_TYPES.has(type)) return [];
  const out = new Map<string, ContrastPair>();
  for (const [variant, spec] of Object.entries(
    (rule.variants ?? {}) as Record<
      string,
      { paint?: Record<string, unknown> }
    >,
  )) {
    const color = spec.paint?.color;
    const background = spec.paint?.backgroundColor;
    // 그림 칠 (premium · genai 그라데이션) 이 보이는 면이면 바탕 색은 보이지 않는다
    if (!color || !background || spec.paint?.backgroundImage) continue;
    const flags = new Set<string>();
    const values = new Map<string, Set<string>>();
    collect(color, flags, values);
    collect(background, flags, values);
    for (const conditions of combos([...flags], values)) {
      const fg = TOKEN.exec(
        String(evaluateConditionTree(color as never, conditions) ?? ""),
      )?.[1];
      const bg = TOKEN.exec(
        String(evaluateConditionTree(background as never, conditions) ?? ""),
      )?.[1];
      if (!fg || !bg || bg === "transparent") continue;
      // ADR-303: `{color.container}` is whichever layer holds it — the pair stands on each layer.
      for (const face of bg === "container" ? CONTAINER_LAYERS : [bg]) {
        const key = pairKey({ foreground: fg, background: face });
        if (!out.has(key))
          out.set(key, {
            type,
            state: `${variant} ${JSON.stringify(conditions)}`,
            foreground: fg,
            background: face,
          });
      }
    }
  }
  return [...out.values()];
}

/** Every pair of a table's rules (`types` = only those), one per (glyph · face) across the table. */
export function tableContrastPairs(
  table: Readonly<Record<string, Pick<ComponentRule, "variants">>>,
  types: Iterable<string> = Object.keys(table),
): ContrastPair[] {
  const out = new Map<string, ContrastPair>();
  for (const type of types) {
    const rule = table[type];
    if (!rule) continue;
    for (const pair of ruleContrastPairs(type, rule)) {
      const key = pairKey(pair);
      if (!out.has(key)) out.set(key, pair);
    }
  }
  return [...out.values()];
}

/** One (glyph role | face role) pair's identity. */
export function pairKey(pair: Pick<ContrastPair, "foreground" | "background">) {
  return `${pair.foreground}|${pair.background}`;
}

let defaultPairs: ReadonlySet<string> | undefined;
/** The pairs of the default table — a set keeps only the new ones (V5 · hydrate). */
export function defaultPairKeys(): ReadonlySet<string> {
  defaultPairs ??= new Set(
    tableContrastPairs(SPECTRUM2_DESIGN_SYSTEM.table).map(pairKey),
  );
  return defaultPairs;
}
