import { useEffect, useMemo, useState } from "react";
import {
  getLocaleMessages,
  loadAllLocaleMessages,
  semanticLabelKeys,
  SUPPORTED_LOCALES,
  type LocaleMessages,
} from "../../../i18n";
import {
  getPaletteItems,
  PALETTE_CATEGORIES,
  type PaletteItem,
} from "./paletteItems";

/** A palette item with its category's key and label (search reads both). */
export type PaletteSearchItem = Omit<PaletteItem, "category"> & {
  category: string;
  categoryKey: string;
};

type PaletteGroups = Partial<Record<string, PaletteSearchItem[]>>;

const groupByCategory = (items: PaletteSearchItem[]): PaletteGroups =>
  Object.groupBy(items, (item) => item.categoryKey);

const listedItems = getPaletteItems().filter(
  // Not page elements: Slot (a layout definition's part) and the Library's card only (the app's
  // toast shape).
  (item) => !item.layoutOnly && !item.libraryOnly,
);

/** Every item the panel lists, in category order. */
export const PALETTE_COMPONENTS: PaletteSearchItem[] = Object.entries(
  PALETTE_CATEGORIES,
).flatMap(([categoryKey, { label }]) =>
  listedItems
    .filter((item) => item.category === categoryKey)
    .map((item) => ({ ...item, category: label, categoryKey })),
);

const PALETTE_GROUPS = groupByCategory(PALETTE_COMPONENTS);

export interface PaletteSearch {
  /** What the palette lists by category: the matches while searching, else every item. */
  groups: PaletteGroups;
  isSearching: boolean;
  /** How many items match (0 when nothing is searched). */
  matchCount: number;
}

export function paletteLabelKey({
  type,
  label,
}: Pick<PaletteItem, "type" | "label">): string {
  if (type.startsWith("chart-"))
    return semanticLabelKeys[label] ?? `chartTerms.${label}`;
  return `components.${type[0].toLowerCase()}${type.slice(1)}`;
}

/**
 * The Components palette under the panel's search — the panel owns the query (one search over
 * its tabs), so the tab row can tell that the palette has matches while another tab is open.
 */
export function usePaletteSearch(searchQuery: string): PaletteSearch {
  // Search matches every language's label. Only the active locale ships up front (one chunk per
  // language), so the others load on the first search.
  const [localeMessages, setLocaleMessages] = useState<LocaleMessages[]>(() =>
    SUPPORTED_LOCALES.map(getLocaleMessages).filter(
      (m): m is LocaleMessages => m !== undefined,
    ),
  );
  const lowerQuery = searchQuery.trim().toLowerCase();
  const isSearching = lowerQuery !== "";
  useEffect(() => {
    if (!isSearching || localeMessages.length === SUPPORTED_LOCALES.length) {
      return;
    }
    let live = true;
    void loadAllLocaleMessages().then((all) => {
      if (live) setLocaleMessages(all);
    });
    return () => {
      live = false;
    };
  }, [isSearching, localeMessages.length]);

  // Tag → i18n key 매핑 (모든 locale 번역으로 검색 가능)
  const i18nLabelsMap = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const comp of PALETTE_COMPONENTS) {
      const labels = (comp.searchLabels ?? []).map((label) =>
        label.toLowerCase(),
      );
      const key = paletteLabelKey(comp);
      for (const messages of localeMessages) {
        const label = messages.strings[key];
        if (typeof label === "string") labels.push(label.toLowerCase());
        const category = messages.strings[semanticLabelKeys[comp.category]];
        if (typeof category === "string") labels.push(category.toLowerCase());
      }
      map.set(comp.type, labels);
    }
    return map;
  }, [localeMessages]);

  // Fuzzy search results (다국어 지원)
  const searchResults = useMemo(() => {
    if (!isSearching) return null;

    const words = lowerQuery.split(/\s+/);

    const scored = PALETTE_COMPONENTS.map((comp) => {
      const lowerLabel = comp.label.toLowerCase();
      const lowerTag = comp.type.toLowerCase();
      const lowerCategory = comp.category.toLowerCase();
      const i18nLabels = i18nLabelsMap.get(comp.type) ?? [];

      let score = 0;

      // Exact match (English)
      if (lowerLabel === lowerQuery || lowerTag === lowerQuery) {
        score += 100;
      }

      // Exact match (i18n)
      if (i18nLabels.some((l) => l === lowerQuery)) {
        score += 100;
      }

      // Starts with query (English)
      if (
        lowerLabel.startsWith(lowerQuery) ||
        lowerTag.startsWith(lowerQuery)
      ) {
        score += 50;
      }

      // Starts with query (i18n)
      if (i18nLabels.some((l) => l.startsWith(lowerQuery))) {
        score += 50;
      }

      // Contains query (English)
      if (lowerLabel.includes(lowerQuery)) {
        score += 30;
      }
      if (lowerTag.includes(lowerQuery)) {
        score += 25;
      }
      if (lowerCategory.includes(lowerQuery)) {
        score += 10;
      }

      // Contains query (i18n)
      if (i18nLabels.some((l) => l.includes(lowerQuery))) {
        score += 30;
      }

      // Multi-word matching

      const allWordsMatch = words.every(
        (word) =>
          lowerLabel.includes(word) ||
          lowerTag.includes(word) ||
          i18nLabels.some((l) => l.includes(word)),
      );
      if (allWordsMatch && words.length > 1) {
        score += 20;
      }

      return { ...comp, score };
    });

    return scored
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score);
  }, [isSearching, lowerQuery, i18nLabelsMap]);

  const groups = useMemo(
    () => (searchResults ? groupByCategory(searchResults) : PALETTE_GROUPS),
    [searchResults],
  );

  return { groups, isSearching, matchCount: searchResults?.length ?? 0 };
}
