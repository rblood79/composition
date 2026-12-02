/**
 * ADR-325 Decision 6 · ADR-327 Decision 9 — what an endpoint declares of its answer's end. An
 * answer is known to be whole by its total, or by pages the endpoint declares (the last one names
 * no next). An endpoint that declares neither may be cut at the server's default size: a Chart
 * drawing it says 「일부만일 수 있음」. Read by the session (`answerComplete`) and the Builder's Chart
 * panel (the notice before a run).
 */
interface EndpointEndShape {
  responseMapping?: object;
  querySerialization?: object;
}
const part = (value: object | undefined): Record<string, unknown> =>
  (value ?? {}) as Record<string, unknown>;
const text = (value: unknown): boolean =>
  typeof value === "string" && value !== "";

/** A full suffix page predicts a next page number. Only the next response can prove there are more rows. */
export function catalogEndpointInfersNextPage(
  endpoint: EndpointEndShape,
): boolean {
  const format = part(endpoint.querySerialization);
  return (
    !text(part(endpoint.responseMapping).cursorPath) &&
    format.kind === "suffix" &&
    format.pageSize !== undefined
  );
}

/** The endpoint names its next page: the response's cursor, or a numbered page's size. */
export function catalogEndpointDeclaresPages(
  endpoint: EndpointEndShape,
): boolean {
  return (
    text(part(endpoint.responseMapping).cursorPath) ||
    catalogEndpointInfersNextPage(endpoint)
  );
}

/** The endpoint says where its answer holds the query's whole count (a path · a header it names). */
export function catalogEndpointDeclaresTotal(
  endpoint: EndpointEndShape,
): boolean {
  const mapping = part(endpoint.responseMapping);
  const pagination = mapping.pagination as { totalPath?: unknown } | undefined;
  return (
    text(mapping.totalPath) ||
    text(pagination?.totalPath) ||
    text(part(endpoint.querySerialization).totalHeader)
  );
}
