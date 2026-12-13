// ADR-291 G5 — a mock query server for the two request formats a view can go as, written on its
// own (plain filter · sort · group over raw rows — not the evaluator) so the local run has an
// independent oracle:
//   body   — POST, JSON `{ where, sort, group, page, total }` (ADR-291 Decision 6).
//   suffix — GET, json-server parameters (`field`, `field_ne`, `field_like`, `field_gte` …,
//            `_sort` · `_order`, `_page` · `_limit`; the whole count as `X-Total-Count`).
// Library: `answerBody(rows, body)` · `answerSuffix(rows, params)`. CLI:
//   node apps/builder/scripts/mock-query-server.mjs <rows.json> [port=5199]
//   POST http://127.0.0.1:5199/query  · GET http://127.0.0.1:5199/rows?city=Seoul&_page=1&_limit=50
import { createServer } from "node:http";
import { readFileSync } from "node:fs";

const collator = new Intl.Collator("en", {
  usage: "search",
  sensitivity: "base",
});
const same = (a, b) => collator.compare(String(a), String(b)) === 0;
const has = (haystack, needle) =>
  String(haystack)
    .toLocaleLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .includes(
      String(needle)
        .toLocaleLowerCase()
        .normalize("NFD")
        .replace(/\p{M}/gu, ""),
    );
const empty = (v) =>
  v === null ||
  v === undefined ||
  v === "" ||
  (Array.isArray(v) && v.length === 0);
const day = (v) => (typeof v === "string" ? v.slice(0, 10) : v);
const num = (v) => (typeof v === "number" ? v : Number(v));
const compare = (a, b) => {
  if (typeof a === "number" && typeof b === "number") return a - b;
  if (typeof a === "number" || typeof b === "number") return num(a) - num(b);
  return String(a) < String(b) ? -1 : String(a) > String(b) ? 1 : 0;
};

/** One condition of the body tree against a row. */
function holds(condition, row) {
  const values = condition.fields.map((key) => row[key]);
  const v = condition.value;
  const list = v instanceof Set ? [...v] : Array.isArray(v) ? v : [v];
  return values.some((cell) => {
    switch (condition.op) {
      case "equals":
        return same(cell, v);
      case "notEquals":
        return !same(cell, v);
      case "contains":
        return Array.isArray(cell)
          ? cell.some((x) => same(x, v))
          : has(cell ?? "", v);
      case "notContains":
        return Array.isArray(cell)
          ? !cell.some((x) => same(x, v))
          : !has(cell ?? "", v);
      case "startsWith":
        return String(cell ?? "")
          .toLowerCase()
          .startsWith(String(v).toLowerCase());
      case "endsWith":
        return String(cell ?? "")
          .toLowerCase()
          .endsWith(String(v).toLowerCase());
      case "notStartsWith":
        return !String(cell ?? "")
          .toLowerCase()
          .startsWith(String(v).toLowerCase());
      case "notEndsWith":
        return !String(cell ?? "")
          .toLowerCase()
          .endsWith(String(v).toLowerCase());
      case "oneOf":
        return list.some((x) => same(cell, x));
      case "containsAny":
        return (
          Array.isArray(cell) && list.some((x) => cell.some((y) => same(x, y)))
        );
      case "containsAll":
        return (
          Array.isArray(cell) && list.every((x) => cell.some((y) => same(x, y)))
        );
      case "gte":
        return compare(cell, v) >= 0;
      case "gt":
        return compare(cell, v) > 0;
      case "lte":
        return compare(cell, v) <= 0;
      case "lt":
        return compare(cell, v) < 0;
      case "between":
        return compare(cell, list[0]) >= 0 && compare(cell, list[1]) <= 0;
      case "before":
        return day(cell) < day(v);
      case "after":
        return day(cell) > day(v);
      case "exists":
        return !empty(cell);
      case "notExists":
        return empty(cell);
      default:
        throw new Error(`mock server: unknown comparison ${condition.op}`);
    }
  });
}
function holdsGroup(group, row) {
  if (!group) return true;
  if (!("items" in group)) return holds(group, row);
  const results = group.items.map((item) => holdsGroup(item, row));
  return group.op === "or" ? results.some(Boolean) : results.every(Boolean);
}
// (ADR-315 Phase 2 — `sort` is one entry or a list: the first, then the next among its equal rows.)
function sorted(rows, sort) {
  const sorts = (Array.isArray(sort) ? sort : sort ? [sort] : []).filter(
    Boolean,
  );
  if (!sorts.length) return rows;
  return [...rows].sort((a, b) => {
    for (const entry of sorts) {
      const order =
        (entry.direction === "descending" ? -1 : 1) *
        compare(a[entry.field], b[entry.field]);
      if (order) return order;
    }
    return 0;
  });
}
function aggregate(fn, rows, field) {
  if (fn === "count") return rows.length;
  const cells = rows.map((row) => row[field]).filter((cell) => !empty(cell));
  if (fn === "min")
    return cells.length
      ? cells.reduce((m, c) => (compare(c, m) < 0 ? c : m))
      : null;
  if (fn === "max")
    return cells.length
      ? cells.reduce((m, c) => (compare(c, m) > 0 ? c : m))
      : null;
  // (ADR-342 §4.3 — the unit companions: SQL `COUNT(DISTINCT col)` · `COUNT(col)`; an empty value —
  //  null · "" — is no value.)
  if (fn === "uniqueCount")
    return new Set(cells.map((cell) => String(cell))).size;
  if (fn === "valueCount") return cells.length;
  const numbers = cells.map(num).filter(Number.isFinite);
  const sum = numbers.reduce((t, c) => t + c, 0);
  if (fn === "sum") return sum;
  if (fn === "mean") return numbers.length ? sum / numbers.length : null;
  throw new Error(`mock server: unknown aggregate ${fn}`);
}
/**
 * ADR-342 §4.3 — an aggregate over a hierarchy's scope: `leaves` = the matched rows no row names as
 * its parent (a row with no child in the data — not "no matching child"), `top` = the matched rows
 * with no parent. `every` = all the rows the hierarchy has (the leaves are told against them).
 */
function inScope(members, tree, every) {
  if (!tree) return members;
  const empty = (value) =>
    value === null || value === undefined || value === "";
  if (tree.scope === "top") return members.filter((row) => empty(row[tree.by]));
  const parents = new Set(every.map((row) => String(row[tree.by] ?? "")));
  const idOf = (row) => String(row.id);
  return members.filter((row) => !parents.has(idOf(row)));
}
function grouped(rows, group, every = rows) {
  const buckets = new Map();
  for (const row of rows) {
    const key = JSON.stringify(group.by.map((field) => row[field] ?? null));
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(row);
  }
  return [...buckets.entries()].map(([key, members]) => {
    const out = Object.fromEntries(
      group.by.map((field, index) => [field, JSON.parse(key)[index]]),
    );
    for (const a of group.aggregates)
      out[a.as] = aggregate(a.fn, inScope(members, a.tree, every), a.field);
    return out;
  });
}

/** The body format: `{ items, total, cursor? }` (the cursor is the next offset). */
export function answerBody(rows, body = {}) {
  // (ADR-315 5g — `keys`: rows by key, an exact match of the key field's value — no folding.)
  const keyed = (row) =>
    !body.keys
      ? true
      : body.keys.only
        ? body.keys.only.some((value) => row[body.keys.field] === value)
        : !body.keys.except.some((value) => row[body.keys.field] === value);
  // (ADR-315 5g — `groupOf`: the rows this server's grouping by `by` puts in `values`' group —
  //  the same equality `grouped` uses.)
  const ofGroup = (row) =>
    !body.groupOf ||
    JSON.stringify(body.groupOf.by.map((field) => row[field] ?? null)) ===
      JSON.stringify(body.groupOf.values);
  // (ADR-342 — `childrenOf`: the rows whose `field` names `parent` (`null` = the top level — an
  //  empty value); `levels: "all"` = every row of every level. Another hierarchy's field is its own.)
  const ofParent = (row) => {
    const of = body.childrenOf;
    if (!of || of.levels === "all") return true;
    const value = row[of.field];
    const none = value === null || value === undefined || value === "";
    return of.parent === null
      ? none
      : !none && String(value) === String(of.parent);
  };
  let out = rows.filter(
    (row) =>
      keyed(row) &&
      ofGroup(row) &&
      ofParent(row) &&
      holdsGroup(body.where, row),
  );
  out = sorted(out, body.sort);
  if (body.group) out = grouped(out, body.group, rows);
  const total = out.length;
  const offset = body.page?.cursor !== undefined ? Number(body.page.cursor) : 0;
  const limit = body.page?.limit;
  const items =
    limit === undefined ? out.slice(offset) : out.slice(offset, offset + limit);
  const next =
    limit !== undefined && offset + limit < total
      ? String(offset + limit)
      : undefined;
  return {
    items,
    ...(body.total ? { total } : {}),
    ...(next !== undefined ? { cursor: next } : {}),
  };
}

/**
 * ADR-342 §4.2 — a `body` server that declares `treeFilter`: a level's answer is the children of
 * the parent that match the condition or have a matching descendant, and a row's child-presence
 * flag (`kids`) counts the kept children. The Oracle `CONNECT BY PRIOR` walk of the breakdown, in
 * plain code: the kept keys are the matching rows and every ancestor of one — never a per-level
 * `WHERE` (that cannot reach a match under a parent that does not match).
 */
export function answerTreeFilter(rows, body, { key, field, kids }) {
  const byKey = new Map(rows.map((row) => [String(row[key]), row]));
  const kept = new Set();
  for (const row of rows) {
    if (!holdsGroup(body.where, row)) continue;
    let at = row;
    while (at && !kept.has(String(at[key]))) {
      kept.add(String(at[key]));
      const up = at[field];
      at =
        up === null || up === undefined || up === ""
          ? undefined
          : byKey.get(String(up));
    }
  }
  const survivors = rows
    .filter((row) => kept.has(String(row[key])))
    .map((row) => ({
      ...row,
      [kids]: rows.some(
        (child) =>
          kept.has(String(child[key])) &&
          String(child[field] ?? "") === String(row[key]),
      ),
    }));
  // (The level asked: the page · sort · childrenOf of `answerBody`, over the kept rows alone.)
  return answerBody(survivors, { ...body, where: undefined });
}

/** json-server parameters: `{ items, headers }` with `X-Total-Count`. */
export function answerSuffix(rows, params, keyParams) {
  const list =
    params instanceof URLSearchParams ? [...params.entries()] : [...params];
  const byKey = new Map();
  for (const [key, value] of list)
    byKey.set(key, [...(byKey.get(key) ?? []), value]);
  let out = rows.filter((row) =>
    [...byKey.entries()].every(([key, values]) => {
      if (key.startsWith("_")) return true;
      // (ADR-315 5g — the key parameters: the rows of those keys · without them, exact text.)
      if (keyParams && key === keyParams.only)
        return values.includes(String(row[keyParams.field]));
      if (keyParams && key === keyParams.except)
        return !values.includes(String(row[keyParams.field]));
      // (json-server `q` — the text anywhere in the row: its own search over every field.)
      if (key === "q")
        return values.every((v) =>
          Object.values(row).some((cell) => has(cell ?? "", v)),
        );
      const match = /^(.*?)(_ne|_like|_gte|_gt|_lte|_lt)?$/.exec(key);
      const field = match[1];
      const cell = row[field];
      switch (match[2]) {
        case "_ne":
          return values.every((v) => !same(cell, v));
        case "_like":
          return values.some((v) => has(cell ?? "", v));
        case "_gte":
          return values.every((v) => compare(cell, v) >= 0);
        case "_gt":
          return values.every((v) => compare(cell, v) > 0);
        case "_lte":
          return values.every((v) => compare(cell, v) <= 0);
        case "_lt":
          return values.every((v) => compare(cell, v) < 0);
        default:
          return values.some((v) => same(cell, v));
      }
    }),
  );
  const sortField = byKey.get("_sort")?.[0];
  if (sortField) {
    // (json-server: `_sort=a,b&_order=asc,desc` — comma lists, in order.)
    const orders = (byKey.get("_order")?.[0] ?? "").split(",");
    out = sorted(
      out,
      sortField.split(",").map((field, index) => ({
        field,
        direction: orders[index] === "desc" ? "descending" : "ascending",
      })),
    );
  }
  const total = out.length;
  const page = byKey.get("_page")?.[0];
  const limit = byKey.get("_limit")?.[0];
  if (limit !== undefined) {
    const size = Number(limit);
    const start = (Math.max(1, Number(page ?? 1)) - 1) * size;
    out = out.slice(start, start + size);
  }
  return { items: out, headers: { "X-Total-Count": String(total) } };
}

if (
  process.argv[1] &&
  import.meta.url.endsWith(process.argv[1].split("/").pop())
) {
  const [, , file, port = "5199"] = process.argv;
  if (!file) {
    console.error("usage: node mock-query-server.mjs <rows.json> [port]");
    process.exit(1);
  }
  const rows = JSON.parse(readFileSync(file, "utf8"));
  createServer((request, response) => {
    const url = new URL(request.url, "http://127.0.0.1");
    const send = (status, payload, headers = {}) => {
      response.writeHead(status, {
        "content-type": "application/json",
        "access-control-allow-origin": "*",
        "access-control-expose-headers": "X-Total-Count",
        ...headers,
      });
      response.end(JSON.stringify(payload));
    };
    if (request.method === "POST" && url.pathname === "/query") {
      let text = "";
      request.on("data", (chunk) => (text += chunk));
      request.on("end", () =>
        send(200, answerBody(rows, text ? JSON.parse(text) : {})),
      );
      return;
    }
    if (request.method === "GET" && url.pathname === "/rows") {
      const { items, headers } = answerSuffix(rows, url.searchParams);
      send(200, items, headers);
      return;
    }
    send(404, { error: "not found" });
  }).listen(Number(port), "127.0.0.1", () =>
    console.log(
      `mock query server: ${rows.length} rows on http://127.0.0.1:${port}`,
    ),
  );
}
