/**
 * ADR-345 §3.1 · §4 — a candidate set's tokens read without installing them: the validator judges a
 * stored set (centring, V11) and the generator side judges its output before the set is ever active —
 * "검증 중 현재 설치 맵과 기본 표를 변경하지 않는다". The reader resolves a `TokenRef` the way
 * `resolveToken` does over the installed maps, but over the snapshot the default theme resolves from
 * this set's tokens (desktop — the Canvas's device).
 */
import { ruleLengthPx, type TokenRef } from "@composition/rendering";
import { createThemeDefinition } from "../../theme/themesCollection";
import { DEFAULT_BASE_TYPOGRAPHY } from "../runtime/fontDefaults";
import {
  resolveThemeSnapshot,
  type ResolvedThemeSnapshot,
} from "../runtime/resolveThemeSnapshot";
import { SPECTRUM2_DESIGN_SYSTEM } from "./spectrum2";
import type { ActiveDesignSystem, DesignSystemTokens } from "./types";

export type CandidateTokenResolver = (
  ref: TokenRef,
) => string | number | undefined;

const TOKEN = /^\{(\w+)\.(.+)\}$/;

/** The default theme resolved from `tokens` (a stand-in set — only the snapshot's seed reads it). */
export function candidateSnapshot(
  tokens: DesignSystemTokens,
): ResolvedThemeSnapshot {
  const stand: ActiveDesignSystem = {
    id: "candidate",
    revision: 0,
    tokens,
    table: SPECTRUM2_DESIGN_SYSTEM.table,
    replacedTypes: new Set(),
    contrastPairs: [],
  };
  return resolveThemeSnapshot(createThemeDefinition("candidate", "Candidate"), {
    baseTypographySeed: DEFAULT_BASE_TYPOGRAPHY,
    designSystem: stand,
  });
}

/** A `TokenRef` reader over a candidate set's tokens — `undefined` for a name the set lacks. */
export function candidateTokenResolver(
  tokens: DesignSystemTokens,
): CandidateTokenResolver {
  const snapshot = candidateSnapshot(tokens);
  const read: CandidateTokenResolver = (ref) => {
    const match = TOKEN.exec(ref);
    if (!match) return undefined;
    const [, category, name] = match as unknown as [string, string, string];
    switch (category) {
      case "color":
        return snapshot.colors.light[
          name === "container" ? "page-background" : name
        ];
      case "spacing":
        return snapshot.spacing[name];
      case "typography":
        return snapshot.typography[name];
      case "radius":
        return snapshot.radius[name];
      case "size":
        return snapshot.size[name];
      case "border":
        return name.startsWith("width.")
          ? snapshot.border[name.slice(6)]
          : undefined;
      case "shadow":
        return snapshot.shadows.light[name];
      case "length":
        return ruleLengthPx(ref, read);
      default:
        return undefined;
    }
  };
  return read;
}
