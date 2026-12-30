/**
 * ADR-356 §6.4 — a request's written credentials, taken out: the vault keeps the values and the
 * definition their references, so a pasted cURL · address leaves no credential in the document.
 */
import type { ApiEndpointDraft } from "@composition/shared";
import { credentialGrade } from "../../../../../packages/shared/src/upload/plaintextTokenGate";
import { detectAuthPreset } from "../../builder/panels/datatable/editors/authPreset";

export interface TakenSecret {
  name: string;
  value: string;
}

type Request = Pick<
  ApiEndpointDraft,
  "path" | "headers" | "queryParams" | "bodyType" | "bodyTemplate"
>;

/** Where written credentials are in a request (names only). */
export interface WrittenCredentials {
  /** Known as credentials. */
  credentials: string[];
  /** Only look like ones. */
  suspects: string[];
}

const upper = (text: string) =>
  text
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toUpperCase();

/** `a=1&token=x` rewritten pair by pair (`undefined` = the pair goes). */
function mapQuery(
  query: string,
  read: (name: string, value: string) => string | undefined,
): string {
  const decode = (text: string) => {
    try {
      return decodeURIComponent(text.replace(/\+/g, " "));
    } catch {
      return text;
    }
  };
  return query
    .split("&")
    .flatMap((pair) => {
      const at = pair.indexOf("=");
      if (at < 0) return [pair];
      const value = decode(pair.slice(at + 1));
      const next = read(decode(pair.slice(0, at)), value);
      if (next === undefined) return [];
      return [next === value ? pair : `${pair.slice(0, at)}=${next}`];
    })
    .join("&");
}

/** Every text (· number) of a JSON body under its key; the body's own form is kept when none goes. */
function mapJson(
  value: unknown,
  read: (name: string, value: string) => string,
  name = "",
): unknown {
  if (typeof value === "string" || typeof value === "number") {
    const text = String(value);
    const next = read(name, text);
    return next === text ? value : next;
  }
  if (Array.isArray(value))
    return value.map((item) => mapJson(item, read, name));
  if (value !== null && typeof value === "object")
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [
        key,
        mapJson(item, read, key),
      ]),
    );
  return value;
}

function visit<T extends Request>(
  request: T,
  take: (name: string, value: string, template: boolean) => string | undefined,
): T {
  const next: T = { ...request };
  next.headers = request.headers?.map((row) => {
    const reference = take(row.key, row.value, false);
    return reference === undefined ? row : { ...row, value: reference };
  });
  next.queryParams = request.queryParams?.map((row) => {
    const reference = take(row.key, row.value, true);
    return reference === undefined ? row : { ...row, value: reference };
  });
  const at = request.path.indexOf("?");
  if (at >= 0) {
    // (Written in the path: moved to the query rows, where a screen without the vault leaves it out.)
    const moved: NonNullable<ApiEndpointDraft["queryParams"]> = [];
    const hash = request.path.indexOf("#", at);
    const end = hash < 0 ? request.path.length : hash;
    const query = mapQuery(request.path.slice(at + 1, end), (name, value) => {
      const reference = take(name, value, true);
      if (reference === undefined) return value;
      moved.push({
        key: name,
        value: reference,
        type: "string",
        required: true,
      });
      return undefined;
    });
    if (moved.length) {
      next.path = `${request.path.slice(0, at)}${query ? `?${query}` : ""}${request.path.slice(end)}`;
      next.queryParams = [...(next.queryParams ?? []), ...moved];
    }
  }
  const body = request.bodyTemplate;
  if (body) {
    let taken = false;
    const read = (name: string, value: string) => {
      const reference = take(name, value, true);
      if (reference === undefined) return value;
      taken = true;
      return reference;
    };
    let json: unknown;
    try {
      json = JSON.parse(body);
    } catch {
      json = undefined;
    }
    if (json !== undefined) {
      const read2 = mapJson(json, read);
      if (taken) next.bodyTemplate = JSON.stringify(read2, null, 2);
    } else if (body.includes("=") && !/^\s*[{[<]/.test(body)) {
      const mapped = mapQuery(body, read);
      if (taken) next.bodyTemplate = mapped;
    }
  }
  return next;
}

export function writtenCredentials(request: Request): WrittenCredentials {
  const out: WrittenCredentials = { credentials: [], suspects: [] };
  visit(request, (name, value, template) => {
    const grade = credentialGrade(name, value, { template });
    if (grade)
      out[grade === "credential" ? "credentials" : "suspects"].push(name);
    return undefined;
  });
  return out;
}

/**
 * The request with its credentials as `{{secret.NAME}}` references, and what each name holds. The
 * Auth setting is read from the result, as the Auth tab writes it. `taken` = the vault's names.
 */
export function vaultCredentials<T extends Request & { name?: string }>(
  request: T,
  options: { taken?: Iterable<string>; suspects?: boolean; name?: string } = {},
): { request: T & Pick<ApiEndpointDraft, "auth">; secrets: TakenSecret[] } {
  const names = new Set(options.taken);
  const secrets: TakenSecret[] = [];
  const next = visit(request, (key, value, template) => {
    const grade = credentialGrade(key, value, { template });
    if (!grade || (grade === "suspect" && !options.suspects)) return undefined;
    const scheme =
      /^\s*(bearer|basic|token|apikey|api-key|digest)\s+(\S[\s\S]*)$/i.exec(
        value,
      );
    const secret = scheme ? scheme[2]! : value;
    let name = secrets.find((item) => item.value === secret)?.name;
    if (!name) {
      const base =
        [upper(options.name ?? request.name ?? ""), upper(key)]
          .filter(Boolean)
          .join("_") || "SECRET";
      name = base;
      for (let index = 2; names.has(name); index += 1)
        name = `${base}_${index}`;
      names.add(name);
      secrets.push({ name, value: secret });
    }
    return `${scheme ? `${scheme[1]} ` : ""}{{secret.${name}}}`;
  });
  if (!secrets.length) return { request, secrets };
  const auth = detectAuthPreset(next.headers ?? [], next.queryParams ?? []);
  return {
    request: {
      ...next,
      ...(auth.type !== "none" && auth.secretName ? { auth } : {}),
    },
    secrets,
  };
}
