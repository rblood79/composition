export interface CascaderEntry {
  readonly pathId: string;

  readonly levelKey: string;
  readonly key: string;
  readonly name: string;

  readonly names: readonly string[];
  readonly parentPathId: string | null;
  readonly depth: number;
  readonly hasChildren: boolean;
  readonly isDisabled: boolean;

  readonly pickable: boolean;

  readonly duplicate: boolean;
}

export interface CascaderSourceItem {
  readonly levelKey?: string;
  readonly key: string;
  readonly name: string;
  readonly isDisabled?: boolean;
  readonly children?: readonly CascaderSourceItem[];

  readonly hasChildItems?: boolean;
}

export interface CascaderTable {
  readonly entries: readonly CascaderEntry[];
  readonly byPathId: ReadonlyMap<string, CascaderEntry>;

  readonly byKey: ReadonlyMap<string, readonly CascaderEntry[]>;

  readonly byParent: ReadonlyMap<string | null, readonly CascaderEntry[]>;

  readonly duplicatePathIds: ReadonlySet<string>;
}

const PATH_SEPARATOR = "\u001f";

export function cascaderTable(
  items: readonly CascaderSourceItem[],
  options: {
    readonly anyLevel?: boolean;
    readonly conflicts?: ReadonlySet<string>;
  } = {},
): CascaderTable {
  type Entry = CascaderEntry & { duplicate: boolean };
  const entries: Entry[] = [];
  const byPathId = new Map<string, Entry>();
  const byKey = new Map<string, Entry[]>();
  const byParent = new Map<string | null, Entry[]>();
  const duplicatePathIds = new Set<string>();
  const walk = (
    level: readonly CascaderSourceItem[],
    parent: { pathId: string; names: string[] } | null,
    depth: number,
  ) => {
    const siblings: Entry[] = [];
    byParent.set(parent?.pathId ?? null, siblings);
    const taken = new Map<string, number>();
    for (const item of level) {
      const levelKey = item.levelKey ?? item.key;

      const segment = levelKey.replace(/[%#\u001e\u001f]/g, encodeURIComponent);
      const base = parent
        ? `${parent.pathId}${PATH_SEPARATOR}${segment}`
        : segment;
      const seen = taken.get(base) ?? 0;
      taken.set(base, seen + 1);
      const pathId = seen === 0 ? base : `${base}#${seen}`;
      const names = parent ? [...parent.names, item.name] : [item.name];
      const children = item.children ?? [];
      const hasChildren = children.length > 0 || item.hasChildItems === true;
      const entry: Entry = {
        pathId,
        levelKey,
        key: item.key,
        name: item.name,
        names,
        parentPathId: parent?.pathId ?? null,
        depth,
        hasChildren,
        pickable: options.anyLevel === true || !hasChildren,
        duplicate: false,
        isDisabled: item.isDisabled === true,
      };
      entries.push(entry);
      byPathId.set(pathId, entry);
      const sameKey = byKey.get(entry.key);
      if (sameKey) sameKey.push(entry);
      else byKey.set(entry.key, [entry]);
      siblings.push(entry);
      if (children.length) walk(children, { pathId, names }, depth + 1);
    }
  };
  walk(items, null, 0);
  for (const [key, group] of byKey) {
    const conflict = options.conflicts?.has(key);
    if (!conflict && group.length === 1) continue;
    const candidates = conflict
      ? group
      : group.filter((entry) => entry.pickable);
    if (!conflict && candidates.length < 2) continue;
    for (const entry of candidates) {
      entry.duplicate = true;
      duplicatePathIds.add(entry.pathId);
    }
  }
  return { entries, byPathId, byKey, byParent, duplicatePathIds };
}

export type CascaderValueMatch =
  | { readonly kind: "item"; readonly entry: CascaderEntry }
  | { readonly kind: "missing"; readonly key: string }
  | { readonly kind: "duplicate"; readonly key: string }
  | { readonly kind: "branch"; readonly key: string };

export function cascaderValueMatch(
  table: CascaderTable,
  key: string,
): CascaderValueMatch {
  const found = table.byKey.get(key) ?? [];
  const pickable = found.filter((entry) => entry.pickable);
  if (pickable.length === 1 && !pickable[0]!.duplicate)
    return { kind: "item", entry: pickable[0]! };
  if (pickable.length) return { kind: "duplicate", key };
  return found.length ? { kind: "branch", key } : { kind: "missing", key };
}
export function selectTable(
  tables: { id: string; name: string; parent: string | null }[][],
  window: number,
  sample: number,
  startKeys: string[],
) {
  const keys = new Set(startKeys);
  const anyLevel = false;

  type Row = { id: string; name: string; parent: string | null };
  const rowsOf = (depth: number) => (tables[depth] ?? []) as Row[];

  const kept = tables.map(() => new Set<Row>());
  {
    for (let depth = tables.length - 1; depth >= 0; depth -= 1) {
      const below =
        depth + 1 < tables.length ? kept[depth + 1]! : new Set<Row>();
      const parents = new Set([...below].map((row) => row.parent));
      for (const row of rowsOf(depth))
        if (keys.has(row.id) || parents.has(row.id)) kept[depth]!.add(row);
    }
  }

  const parentIndex = tables.map(
    (_, depth) => new Set(rowsOf(depth + 1).map((row) => row.parent)),
  );
  const level = (
    depth: number,
    parentKey: string | null,
  ): CascaderSourceItem[] => {
    const table = rowsOf(depth);
    const windowed = table.filter(
      (row, index) => index < window || kept[depth]!.has(row),
    );
    const own =
      depth === 0
        ? windowed
        : windowed.filter((row) => row.parent === parentKey);
    const shown =
      depth === 0
        ? own
        : own.filter((row, index) => index < sample || kept[depth]!.has(row));
    return shown.map((row) => {
      const children = level(depth + 1, row.id);
      return {
        key: row.id,
        levelKey: row.id,
        name: row.name,
        children,
        ...(!children.length && parentIndex[depth]!.has(row.id)
          ? { hasChildItems: true }
          : {}),
      };
    });
  };
  return cascaderTable(level(0, null), { anyLevel });
}
