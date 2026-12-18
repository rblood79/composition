import type { CatalogDataField } from "../catalog/document/types";

type Source = {
  readonly id?: string;
  readonly schema?: readonly CatalogDataField[];
};
const raw = (id: string) => id.replace(/^data:(collection|field):/, "");
const keys = [
  "type",
  "options",
  "unit",
  "aggregate",
  "role",
  "required",
] as const;

export function shareableDefinition(definition: CatalogDataField): boolean {
  return (
    !!definition.semantic &&
    !definition.reference &&
    !definition.rollup &&
    !definition.limitPart &&
    !definition.formula &&
    !definition.children &&
    !(definition.unit && "fieldId" in definition.unit)
  );
}

/** 원본 컬렉션의 정의를 읽는다. 저장된 필드나 행은 변경하지 않는다. */
export function sharedDefinitionSources<T extends Source>(
  sources: readonly T[],
): readonly T[] {
  if (!sources.some((s) => s.schema?.some((f) => f.sharedDefinition)))
    return sources;
  const resolved = new Map<CatalogDataField, CatalogDataField>();
  const visiting = new Set<CatalogDataField>();
  const read = (field: CatalogDataField): CatalogDataField => {
    if (!field.sharedDefinition) return field;
    const held = resolved.get(field);
    if (held) return held;
    if (visiting.has(field)) throw new Error("SHARED_DEFINITION_CYCLE");
    // (The consuming field is judged too: a derived field keeps its own value, a shared unit or
    //  aggregate rule would land on a result it does not describe.)
    if (
      field.reference ||
      field.rollup ||
      field.limitPart ||
      field.formula ||
      field.children
    )
      throw new Error("SHARED_DEFINITION_SHAPE");
    visiting.add(field);
    const ref = field.sharedDefinition;
    const source = sources.find(
      (s) => raw(s.id ?? "") === raw(ref.collectionId),
    );
    const target = source?.schema?.find(
      (f) => raw(f.id ?? f.key) === raw(ref.fieldId),
    );
    if (!target?.semantic) throw new Error("SHARED_DEFINITION_MISSING");
    const definition = read(target);
    if (definition.type !== field.type)
      throw new Error("SHARED_DEFINITION_TYPE");
    if (
      definition.reference ||
      definition.rollup ||
      definition.limitPart ||
      definition.formula ||
      definition.children
    )
      throw new Error("SHARED_DEFINITION_SHAPE");
    if (definition.unit && "fieldId" in definition.unit)
      throw new Error("SHARED_DEFINITION_ROW_UNIT");
    const next = { ...field };
    for (const key of keys) {
      delete next[key];
      if (definition[key] !== undefined)
        Object.assign(next, { [key]: definition[key] });
    }
    visiting.delete(field);
    resolved.set(field, next);
    return next;
  };
  return sources.map((source) => ({
    ...source,
    schema: source.schema?.map(read),
  }));
}

export function sharedDefinitionProblem(
  sources: readonly Source[],
): { code: string; at: string } | undefined {
  try {
    sharedDefinitionSources(sources);
  } catch (error) {
    return {
      code:
        error instanceof Error ? error.message : "SHARED_DEFINITION_INVALID",
      at: "collections.schema.sharedDefinition",
    };
  }
}
