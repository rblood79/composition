interface ResponseMapping {
  dataPath?: string;
  cursorPath?: string;
  selectedKeysPath?: string;
  totalPath?: string;
  lastPath?: string;
  hasNextPath?: string;
  treeCountPath?: string;
  totalsPath?: string;
  serverTimePath?: string;
}
interface QuerySerialization {
  kind: "suffix" | "body" | "template";
  pageSize?: number;
  pageBase?: number;
  totalHeader?: string;
}
export interface ApiEndpointDefinition {
  responseMapping?: ResponseMapping;
  querySerialization?: QuerySerialization;
}

function mappedItems(
  endpoint: ApiEndpointDefinition,
  result: unknown,
): unknown {
  const dataPath = endpoint.responseMapping?.dataPath;
  const mapped = dataPath ? readPath(result, dataPath) : result;
  return mapped ?? [];
}
function readPath(value: unknown, path: string): unknown {
  return path
    .split(".")
    .reduce<unknown>(
      (current, key) =>
        current !== null && typeof current === "object"
          ? (current as Record<string, unknown>)[key]
          : undefined,
      value,
    );
}

export function readLoadedPage(
  endpoint: ApiEndpointDefinition,
  response: { headers: { get(name: string): string | null } },
  result: unknown,
  cursor?: string,
): {
  items: unknown;
  cursor?: string;
  selectedKeys?: string[] | "all";
  total?: number;
  treeCount?: number;
  totals?: Record<string, unknown>;
  serverTime?: string;
} {
  const cursorPath = endpoint.responseMapping?.cursorPath;
  const next = cursorPath ? readPath(result, cursorPath) : undefined;
  const selectedPath = endpoint.responseMapping?.selectedKeysPath;
  const selected = selectedPath ? readPath(result, selectedPath) : undefined;
  const totalPath =
    endpoint.responseMapping?.totalPath ??
    (
      endpoint.responseMapping as
        { pagination?: { totalPath?: string } } | undefined
    )?.pagination?.totalPath;
  const serialization = endpoint.querySerialization;
  const totalHeader = totalPath
    ? null
    : response.headers.get(serialization?.totalHeader ?? "X-Total-Count");
  const total = totalPath
    ? Number(readPath(result, totalPath))
    : totalHeader === null
      ? NaN
      : Number(totalHeader);
  const items = mappedItems(endpoint, result);
  const pageSize =
    serialization?.kind === "suffix" ? serialization.pageSize : undefined;
  const base = serialization?.pageBase ?? 1;
  const { lastPath, hasNextPath } = endpoint.responseMapping ?? {};
  const last = lastPath ? readPath(result, lastPath) : undefined;
  const hasNext = hasNextPath ? readPath(result, hasNextPath) : undefined;
  const here = cursor === undefined ? base : Number(cursor);
  const numbered =
    !cursorPath &&
    pageSize !== undefined &&
    last !== true &&
    hasNext !== false &&
    Array.isArray(items) &&
    (last === false || hasNext === true || items.length >= pageSize)
      ? String((Number.isFinite(here) ? here : base) + 1)
      : undefined;
  const treeAt = endpoint.responseMapping?.treeCountPath;
  const treeCount = treeAt ? Number(readPath(result, treeAt)) : NaN;
  const clockAt = endpoint.responseMapping?.serverTimePath;
  const clock = clockAt ? readPath(result, clockAt) : undefined;
  const totalsAt = endpoint.responseMapping?.totalsPath;
  const totalsRow = totalsAt ? readPath(result, totalsAt) : undefined;
  return {
    items,
    ...(typeof clock === "string" && clock !== ""
      ? { serverTime: clock }
      : typeof clock === "number" && Number.isFinite(clock)
        ? { serverTime: String(clock) }
        : {}),
    ...(totalsRow !== null &&
    typeof totalsRow === "object" &&
    !Array.isArray(totalsRow)
      ? { totals: totalsRow as Record<string, unknown> }
      : {}),
    ...(Number.isFinite(total) && total >= 0 ? { total } : {}),
    ...(Number.isInteger(treeCount) && treeCount >= 0 ? { treeCount } : {}),
    ...(typeof next === "string" && next !== ""
      ? { cursor: next }
      : typeof next === "number"
        ? { cursor: String(next) }
        : numbered !== undefined
          ? { cursor: numbered }
          : {}),
    ...(selected === "all"
      ? { selectedKeys: "all" as const }
      : Array.isArray(selected)
        ? { selectedKeys: selected.map(String) }
        : {}),
  };
}
