import {
  getReusableOriginId,
  resolveComponentRule,
  type PropContract,
} from "@composition/shared";
import {
  CODE_CATALOG_SUPPORTED_TYPES,
  catalogTypeDefinition,
  catalogTypeDefinitionId,
} from "../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import { instanceContract } from "../../../../../packages/shared/src/catalog/document/library";
import {
  REUSABLE_ORIGIN_DEFINITIONS,
  REUSABLE_ORIGIN_TEMPLATES,
} from "../../../../../packages/shared/src/catalog/document/generated/reusableOriginLibrary";
import type {
  CatalogReader,
  LibraryDefinition,
} from "../../../../../packages/shared/src/catalog/document/types";
import { readDefinitionProp } from "../../../../../packages/shared/src/catalog/resolution/fieldSource";
import {
  deriveOptions,
  UNIVERSAL_STYLE_CONTRACTS,
  type ResolvedField,
} from "../../../../../packages/shared/src/catalog/outputs/editFields";
import {
  catalogContractDefault,
  catalogSemanticContracts,
} from "./editContract";
import { catalogCreationProps, catalogPlacementDecides } from "./paletteInsert";

const definitions = new Map<string, LibraryDefinition>(
  REUSABLE_ORIGIN_DEFINITIONS.map((definition) => [definition.id, definition]),
);
const templates = new Map(
  REUSABLE_ORIGIN_TEMPLATES.map((node) => [String(node.id), node]),
);

/**
 * The code-catalog types whose definition id is not `lib:definition:type-<Type>` (`Text` ·
 * `Heading` → `lib:definition:heading` — `catalogTypeDefinitionId`): an origin rooted at one (the
 * Heading origin, ADR-254) reads its root's accepts through it.
 */
const CODE_CATALOG_TYPE_BY_ID = new Map<string, string>(
  CODE_CATALOG_SUPPORTED_TYPES.map((type) => [
    catalogTypeDefinitionId(type),
    type,
  ]),
);

function definitionOf(id: string): LibraryDefinition | undefined {
  const existing = definitions.get(id);
  if (existing) return existing;
  const type = id.startsWith("lib:definition:type-")
    ? id.slice("lib:definition:type-".length)
    : CODE_CATALOG_TYPE_BY_ID.get(id);
  if (!type) return undefined;
  const definition = catalogTypeDefinition(type);
  definitions.set(id, definition);
  return definition;
}

/**
 * The props a library definition's instance takes — its own `accepts` and its template root's
 * (what the document's validator reads: a Slider origin takes `minValue` through its root).
 */
export function catalogDefinitionAccepts(
  definitionId: string,
): Readonly<Record<string, unknown>> {
  const definition = definitionOf(definitionId);
  if (!definition) return {};
  return instanceContract(definition, definitionOf, (id) => templates.get(id))
    .accepts;
}

/** The props a palette type's instance takes (its origin's, else its code-catalog definition's). */
export function catalogTypeAccepts(
  type: string,
): Readonly<Record<string, unknown>> {
  const reusableId = getReusableOriginId(type);
  const definition =
    (reusableId && definitions.get(`lib:definition:origin-${reusableId}`)) ||
    catalogTypeDefinition(type);
  return instanceContract(definition, definitionOf, (id) => templates.get(id))
    .accepts;
}

/**
 * Whether the palette's entry for a type places that type (the Menu entry places a MenuTrigger —
 * its Menu is in the trigger's Popover).
 */
export function catalogPalettePlacesType(type: string): boolean {
  const reusableId = getReusableOriginId(type);
  const definition =
    reusableId && definitions.get(`lib:definition:origin-${reusableId}`);
  if (!definition || definition.mode !== "composite") return true;
  const root = templates.get(String(definition.templateRootId)) as
    { definitionId?: string } | undefined;
  const rootDefinition = root?.definitionId
    ? definitionOf(root.definitionId)
    : undefined;
  return !rootDefinition || rootDefinition.name === type;
}

/** The library alone — an origin's values before a project changes them. */
export const CATALOG_LIBRARY_ORIGINS = {
  projectId: "project:project:none",
  revision: 0,
  library: {
    definitions: { get: definitionOf },
    templates: { get: (id: string) => templates.get(id) },
  },
  getEntry: () => undefined,
  ownerOf: () => undefined,
  referrersOf: () => new Set<string>(),
  instancesOf: () => new Set<string>(),
  definitionOfTemplateRoot: () => undefined,
} as unknown as CatalogReader;

/**
 * 생성 시점의 편집 계약. 실제 instance validator와 동일한 library 정의·template 계약을 읽는다.
 *
 * 각 칸의 기준값은 그 키를 적지 않고 만든 요소가 갖는 값이다 (ADR-359 Phase 2) — 생성이 적는 초기값, 원본이 주는
 * 값 (`readDefinitionProp`), 계약의 기본값 순서. `reader` 가 열린 프로젝트면 그 프로젝트가 바꾼 원본의 값이고,
 * 없으면 기준 라이브러리의 값이다. 놓을 때 정해지는 값 (`catalogPlacementDecides`) 은 기준값이 없다. 놓는 자리가
 * 주는 값 (Form · 그룹 안) 은 여기서 알 수 없다.
 */
export function catalogCreationEditFields(
  type: string,
  reader: CatalogReader = CATALOG_LIBRARY_ORIGINS,
): ResolvedField[] {
  const reusableId = getReusableOriginId(type);
  const definition =
    (reusableId && definitions.get(`lib:definition:origin-${reusableId}`)) ||
    catalogTypeDefinition(type);
  const accepted = instanceContract(definition, definitionOf, (id) =>
    templates.get(id),
  );
  const rule = resolveComponentRule(type);
  const contracts = catalogSemanticContracts(definition.id, type);
  const known = reader.library.definitions.get(definition.id) !== undefined;
  const written = known
    ? catalogCreationProps(reader, definition.id, type)
    : {};
  const origin = (key: string): unknown => {
    const write = written[key];
    if (write?.kind === "set") return write.value;
    return known
      ? readDefinitionProp(reader, definition.id, key)
      : definition.defaults[key];
  };
  const resting = (key: string, contract: PropContract): unknown => {
    if (contract.kind === "binding" || catalogPlacementDecides(type, key))
      return undefined;
    return (
      origin(key) ??
      catalogContractDefault(
        contract,
        rule,
        (sibling) => origin(sibling) ?? contracts[sibling]?.default,
      )
    );
  };
  const fields: ResolvedField[] = Object.entries(contracts)
    .filter(
      ([key, contract]) =>
        contract.kind === "binding" || key in accepted.accepts,
    )
    .map(([key, contract]) => {
      const value = resting(key, contract);
      const choices = accepted.propChoices?.[key];
      return {
        ...contract,
        key,
        label: contract.label ?? key,
        section: contract.section ?? "content",
        origin: "semantic",
        isOverridden: false,
        baseValue: value,
        currentValue: value,
        options: choices
          ? choices.map((value) => ({
              value: String(value),
              label: String(value),
            }))
          : deriveOptions(contract, rule, { type }, key),
      };
    });
  for (const [key, contract] of Object.entries(UNIVERSAL_STYLE_CONTRACTS)) {
    fields.push({
      ...contract,
      key,
      label: contract.label ?? key,
      section: contract.section ?? "appearance",
      origin: "style",
      isOverridden: false,
      baseValue: undefined,
      currentValue: undefined,
    });
  }
  return fields;
}
