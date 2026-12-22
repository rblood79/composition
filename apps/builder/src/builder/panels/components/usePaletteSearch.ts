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

export interface PaletteSearch {
  /** Every listed item, in palette order. */
  allComponents: PaletteSearchItem[];
  /** The items of each category, in category order. */
  componentGroups: Record<string, PaletteItem[]>;
  /** The matches by category — `null` when nothing matches or nothing is searched. */
  filteredGroups: Partial<Record<string, PaletteSearchItem[]>> | null;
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
  const isSearching = searchQuery.trim() !== "";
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

  // 컴포넌트 그룹 — ADR-912 6 registry collapse §2-5 #1: catalog entry.panel 파생.
  // getPaletteItems() 가 단일 source(catalog 파생 + PALETTE_ONLY overlay), 정적 배열 제거.
  // category 순서 = PALETTE_CATEGORIES 키 순서.
  const componentGroups = useMemo(() => {
    const groups: Record<string, PaletteItem[]> = {};
    for (const key of Object.keys(PALETTE_CATEGORIES)) groups[key] = [];
    for (const item of getPaletteItems()) {
      // (Slot — a layout definition's part, not a page element.)
      if (item.layoutOnly) continue;
      // (The Library's card only — the app's toast shape, not a page element.)
      if (item.libraryOnly) continue;
      (groups[item.category] ??= []).push(item);
    }
    return groups;
  }, []);

  const allComponents = useMemo(() => {
    return Object.entries(componentGroups).flatMap(
      ([categoryKey, components]) => {
        const config =
          PALETTE_CATEGORIES[categoryKey as keyof typeof PALETTE_CATEGORIES];
        return components.map((comp) => ({
          ...comp,
          category: config.label,
          categoryKey,
        }));
      },
    );
  }, [componentGroups]);

  // Tag → i18n key 매핑 (모든 locale 번역으로 검색 가능)
  const i18nLabelsMap = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const comp of allComponents) {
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
  }, [allComponents, localeMessages]);

  // Fuzzy search results (다국어 지원)
  const searchResults = useMemo(() => {
    if (!searchQuery.trim()) return null;

    const lowerQuery = searchQuery.trim().toLowerCase();
    const words = lowerQuery.split(/\s+/);

    const scored = allComponents.map((comp) => {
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
  }, [searchQuery, allComponents, i18nLabelsMap]);

  // Group search results by category
  const filteredGroups = useMemo(() => {
    if (!searchResults?.length) return null;

    return Object.groupBy(searchResults, (comp) => comp.categoryKey);
  }, [searchResults]);

  return {
    allComponents,
    componentGroups,
    filteredGroups,
    isSearching,
    matchCount: searchResults?.length ?? 0,
  };
}
