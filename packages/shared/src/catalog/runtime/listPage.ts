/** ADR-310 Phase 7 — a paged list's page and the steps it allows (absent count = unknown). */
export interface CatalogListPage {
  readonly page: number;
  readonly count?: number;
  readonly size?: number;
  readonly canPrevious: boolean;
  readonly canNext: boolean;
}
