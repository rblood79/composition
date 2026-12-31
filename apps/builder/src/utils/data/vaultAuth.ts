/**
 * ADR-356 §6.4 — a request's written credentials, taken out: the vault keeps the values and the
 * definition their references, so a pasted cURL · address leaves no credential in the document.
 */
import type { ApiEndpointDraft } from "@composition/shared";
import { credentialGrade } from "../../../../../packages/shared/src/upload/plaintextTokenGate";
import { requestBodyFormat } from "./requestBody";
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

/**
 * A JSON body's written values rewritten in place, by the key each is under (an array's items: the
 * array's). Read as text, not parsed and written again: the rest of the body — a number past 2^53,
 * the author's spacing — goes as it came. A number's reference keeps no quotes, as the number had none.
 */
function mapJsonText(
  body: string,
  read: (name: string, value: string) => string | undefined,
): string {
  const stack: { object: boolean; key: string; atKey: boolean }[] = [];
  return body.replace(
    /"(?:[^"\\]|\\.)*"|-?\d[\d.eE+-]*|[{}[\]:,]/g,
    (token) => {
      const top = stack.at(-1);
      if (token === "{" || token === "[") {
        stack.push({
          object: token === "{",
          key: top?.key ?? "",
          atKey: token === "{",
        });
        return token;
      }
      if (token === "}" || token === "]") {
        stack.pop();
        return token;
      }
      if (token === ":") return token;
      if (token === ",") {
        if (top?.object) top.atKey = true;
        return token;
      }
      const quoted = token.startsWith('"');
      let value = token;
      if (quoted)
        try {
          value = JSON.parse(token) as string;
        } catch {
          return token;
        }
      if (top?.object && top.atKey) {
        top.key = value;
        top.atKey = false;
        return token;
      }
      const reference = read(top?.key ?? "", value);
      if (reference === undefined) return token;
      return quoted ? `"${reference}"` : reference;
    },
  );
}

function visit<T extends Request>(
  request: T,
  take: (
    name: string,
    value: string,
    place: { template: boolean; body?: boolean },
  ) => string | undefined,
): T {
  const next: T = { ...request };
  next.headers = request.headers?.map((row) => {
    const reference = take(row.key, row.value, { template: false });
    return reference === undefined ? row : { ...row, value: reference };
  });
  next.queryParams = request.queryParams?.map((row) => {
    const reference = take(row.key, row.value, { template: true });
    return reference === undefined ? row : { ...row, value: reference };
  });
  const at = request.path.indexOf("?");
  if (at >= 0) {
    // (Written in the path: moved to the query rows, where a screen without the vault leaves it out.)
    const moved: NonNullable<ApiEndpointDraft["queryParams"]> = [];
    const hash = request.path.indexOf("#", at);
    const end = hash < 0 ? request.path.length : hash;
    const query = mapQuery(request.path.slice(at + 1, end), (name, value) => {
      const reference = take(name, value, { template: true });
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
    const read = (name: string, value: string) =>
      take(name, value, { template: true, body: true });
    const format = requestBodyFormat(body);
    if (format === "json") next.bodyTemplate = mapJsonText(body, read);
    else if (format === "form")
      next.bodyTemplate = mapQuery(
        body,
        (name, value) => read(name, value) ?? value,
      );
    else next.bodyTemplate = read("", body) ?? body;
  }
  return next;
}

export function writtenCredentials(request: Request): WrittenCredentials {
  const out: WrittenCredentials = { credentials: [], suspects: [] };
  visit(request, (name, value, place) => {
    const grade = credentialGrade(name, value, place);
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
  const next = visit(request, (key, value, place) => {
    const grade = credentialGrade(key, value, place);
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
