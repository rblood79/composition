import { Icon } from "../../components/Icon";

import { type ElementType } from "react";

import {
  deriveDelegatingInternalRenderers,
  deriveDelegatingRacRenderers,
} from "./renderFacetDeclaration";
export { RESIZABLE_TABLE_STYLE } from "./domRegistry.base";

/**
 * The internal renderers (a binding's `source.renderer` → the component that draws it). `icon` is every
 * document's; the rest come with their DOM family (ADR-353 — `dom/<family>.ts`, added by
 * `installCatalogInternalRenderers`). Nothing here imports a family.
 */
const internalRenderers: Record<string, ElementType | undefined> = {
  icon: Icon,
};

/** ADR-353 — adds a family's internal renderers (`domInstall.ts` calls it; idempotent). */
export function installCatalogInternalRenderers(
  entries: Readonly<Record<string, ElementType>>,
): void {
  Object.assign(internalRenderers, entries);
}

export const INTERNAL_RENDERERS: Readonly<
  Record<string, ElementType | undefined>
> = internalRenderers;

/**
 * ADR-234 Phase 3 — internal renderer 중 RAC collection item 을 그대로 감싸 render props (`style` ·
 * `children` 함수) 를 RAC 에 넘기는 것. 상태 변형 층을 rac source 와 같은 함수 경로로 겹친다.
 */
export const RENDER_PROPS_INTERNAL_RENDERERS: ReadonlySet<string> = new Set([
  "tab",
  "tag",
  "listboxitem",
  "gridlistitem",
  "breadcrumb",
]);

export const DELEGATING_INTERNAL_RENDERERS: ReadonlySet<string> =
  deriveDelegatingInternalRenderers();

export const DELEGATING_RAC_RENDERERS: ReadonlySet<string> =
  deriveDelegatingRacRenderers();
