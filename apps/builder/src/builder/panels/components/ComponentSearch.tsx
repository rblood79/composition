import { useSemanticLabel } from "@/i18n";
import { useEffect } from "react";
import { SearchField } from "../../components/ui/SearchField";
import { useRecentSearches } from "../../hooks/useRecentSearches";
import "./ComponentSearch.css";

interface ComponentSearchProps {
  query: string;
  onSearchChange: (query: string) => void;
}

/** The Components panel's search field — the panel owns the query (one search over its tabs). */
export function ComponentSearch({
  query,
  onSearchChange,
}: ComponentSearchProps) {
  const textLabel = useSemanticLabel();
  const { addSearch } = useRecentSearches();

  // 검색 기록 저장 (debounce: 1초 후 저장)
  useEffect(() => {
    if (!query.trim()) return;

    const timeoutId = setTimeout(() => {
      addSearch(query);
    }, 1000);

    return () => clearTimeout(timeoutId);
  }, [query, addSearch]);

  return (
    <SearchField
      className="component-search-field"
      appearance="control"
      value={query}
      onChange={onSearchChange}
      placeholder={textLabel("Search components…")}
      aria-label={textLabel("Search components")}
    />
  );
}
