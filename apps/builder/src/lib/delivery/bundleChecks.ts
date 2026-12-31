/**
 * ADR-356 §7 — what a delivered folder would not run, told before it is exported. Reads the public document
 * the export made (never the open one) and changes nothing. `blocked` items stop the export; `notices` do not.
 *
 * An item says where, never the value: a credential's text does not reach the screen or the record.
 */
import type {
  ApiServerEntry,
  CatalogDocument,
  CatalogEntry,
  EndpointEntry,
  NodeEntry,
} from "../../../../../packages/shared/src/catalog/document/types";
import { catalogActionsDeep } from "../../../../../packages/shared/src/catalog/document/interactionActions";
import { isPropVar } from "../../../../../packages/shared/src/catalog/document/valueType";
import { catalogPropVarValue } from "../../../../../packages/shared/src/catalog/runtime/stateTemplate";
import { initialValues } from "./bundleInitialValues";
import { resolveStateTemplate } from "../../../../../packages/shared/src/state/template";
import { apiServerAddressProblem } from "../../../../../packages/shared/src/collections/apiServerAddress";
import {
  credentialGrade,
  findPlaintextTokens,
  readsVault,
} from "../../../../../packages/shared/src/upload/plaintextTokenGate";
import {
  type FontRegistryV2,
  publishedFontRegistry,
} from "@composition/shared";
import {
  findAssetRefs,
  type ProjectContentV2,
} from "@composition/shared/assets";
import { writtenCredentials } from "../../utils/data/vaultAuth";

export type BundleBlockId =
  | "document"
  | "serverRun"
  | "missingAsset"
  | "credential"
  | "vaultBody"
  | "serverAddress";
export type BundleNoticeId =
  | "servers"
  | "vault"
  | "suspect"
  | "plain"
  | "uploadCookies"
  | "outsideAddress"
  | "ownFonts"
  | "outsideFonts"
  | "removedFont"
  | "unsetRules"
  | "variables"
  | "siteSettings";

/** Where an item is — what a press on it opens (absent = nothing to open). */
export type BundleCheckTarget =
  { kind: "node"; id: string } | { kind: "endpoint"; id: string };

export interface BundleCheckItem {
  /** What it is about, in the author's names (`Orders`, `Orders · X-Auth-Token`). */
  label: string;
  target?: BundleCheckTarget;
}
export interface BundleCheckGroup<Id extends string> {
  id: Id;
  items: BundleCheckItem[];
}
export interface BundleChecks {
  blocked: BundleCheckGroup<BundleBlockId>[];
  notices: BundleCheckGroup<BundleNoticeId>[];
}

export interface BundleCheckInput {
  content: ProjectContentV2;
  /** Asset refs whose bytes this browser does not have. */
  missingAssets: ReadonlySet<string>;
  /** Families left out for their outside address (`publishedFontRegistry`). */
  outsideFonts: readonly string[];
  /** Rules without a target. */
  unsetRules: number;
  /** Why the document does not open, if it does not. */
  documentError?: string;
}

/** Props whose address the page itself asks for (a link's `href` is followed by the visitor). */
const REQUESTED_KEY =
  /^(?:src|srcset|url|image|poster|background|icon|avatar|thumbnail|ping|action|formaction)$|(?:src|url|image)$/i;
const OUTSIDE = /^\s*(?:https?:)?\/\//i;
const CSS_OUTSIDE = /url\(\s*["']?((?:https?:)?\/\/[^"')\s]+)/gi;
const IMAGE_ADDRESS =
  /^\s*(?:https?:)?\/\/\S+\.(?:png|jpe?g|gif|webp|avif|svg)(?:[?#]\S*)?\s*$/i;

/** An address without what may be a secret in it: no user, no query. */
function shownAddress(address: string): string {
  try {
    const url = new URL(address.trim(), "https://x");
    return `${url.host}${url.pathname}`;
  } catch {
    return address.trim().split(/[?#]/)[0]!;
  }
}

function outsideAddresses(
  node: NodeEntry,
  values: ReturnType<typeof initialValues>,
): string[] {
  const found = new Set<string>();
  const collect = (text: string, requested?: string) => {
    if (requested && OUTSIDE.test(text)) found.add(shownAddress(text));
    for (const match of text.matchAll(CSS_OUTSIDE))
      found.add(shownAddress(match[1]!));
  };
  const visit = (current: unknown, requested?: string): void => {
    if (requested && isPropVar(current)) {
      for (const env of values(node.id)) {
        const resolved = catalogPropVarValue(requested, current, env);
        if (typeof resolved === "string") collect(resolved, requested);
      }
    } else if (typeof current === "string") {
      if (requested && current.includes("{{")) {
        for (const env of values(node.id))
          collect(resolveStateTemplate(current, env), requested);
      } else collect(current, requested);
    } else if (Array.isArray(current)) {
      for (const item of current) visit(item, requested);
    } else if (current && typeof current === "object")
      for (const [key, item] of Object.entries(current))
        // (a write is `{ kind, value }` — it is under its prop's name)
        visit(
          item,
          REQUESTED_KEY.test(key)
            ? key
            : key === "value"
              ? requested
              : undefined,
        );
  };
  visit(node);
  return [...found];
}

const isTemplate = (value: string) => value.includes("{{");

export function checkBundle(input: BundleCheckInput): BundleChecks {
  const { content } = input;
  const document = content.document as CatalogDocument;
  const entries = Object.values(document.entries);
  const values = initialValues(document);
  const blocked = new Map<BundleBlockId, BundleCheckItem[]>();
  const notices = new Map<BundleNoticeId, BundleCheckItem[]>();
  const add = <Id extends string>(
    to: Map<Id, BundleCheckItem[]>,
    id: Id,
    label: string,
    target?: BundleCheckTarget,
  ) => {
    const items = to.get(id) ?? [];
    if (
      !items.some(
        (item) => item.label === label && item.target?.id === target?.id,
      )
    )
      items.push({ label, ...(target ? { target } : {}) });
    to.set(id, items);
  };

  const nodeLabel = (node: NodeEntry): string => {
    if (node.name) return node.name;
    const definition = document.entries[node.definitionId];
    return definition?.kind === "definition"
      ? definition.name
      : node.definitionId.replace(/^.*[:-]/, "");
  };
  const place = (
    entry: CatalogEntry,
  ): { label: string; target?: BundleCheckTarget } => {
    if (entry.kind === "node")
      return {
        label: nodeLabel(entry),
        target: { kind: "node", id: entry.id },
      };
    if (entry.kind === "endpoint")
      return { label: entry.name, target: { kind: "endpoint", id: entry.id } };
    return { label: "name" in entry && entry.name ? entry.name : entry.kind };
  };

  if (input.documentError !== undefined)
    add(blocked, "document", input.documentError);

  if (input.missingAssets.size) {
    const missing = (value: unknown) =>
      [...findAssetRefs(value)].some((ref) => input.missingAssets.has(ref));
    for (const entry of entries)
      if (missing(entry)) {
        const { label, target } = place(entry);
        add(blocked, "missingAsset", label, target);
      }
    for (const face of (content.fontRegistry as FontRegistryV2 | undefined)
      ?.faces ?? [])
      if (missing(face)) add(blocked, "missingAsset", face.family);
  }

  const servers = new Map(
    entries
      .filter((entry): entry is ApiServerEntry => entry.kind === "apiServer")
      .map((entry) => [entry.id as string, entry]),
  );
  for (const server of servers.values()) {
    const problem = apiServerAddressProblem(server.baseUrl);
    // (an address with a user or a query may hold a credential: only the server's name is shown)
    if (problem)
      add(blocked, "serverAddress", `${server.name} (${server.key})`);
    else
      add(
        notices,
        "servers",
        `${server.key} — ${server.baseUrl || "/"} · ${server.credentials}`,
      );
  }

  const endpoints = entries.filter(
    (entry): entry is EndpointEntry => entry.kind === "endpoint",
  );
  for (const endpoint of endpoints) {
    const target = { kind: "endpoint", id: endpoint.id } as const;
    const at = (name: string) =>
      name ? `${endpoint.name} · ${name}` : endpoint.name;
    if (endpoint.executionMode === "server")
      add(blocked, "serverRun", endpoint.name, target);
    const written = writtenCredentials({
      path: endpoint.path,
      headers: [...endpoint.headers],
      queryParams: [...endpoint.queryParams],
      bodyType: endpoint.bodyType,
      bodyTemplate: endpoint.bodyTemplate,
    });
    for (const name of [
      ...written.credentials,
      ...bodyCredentials(JSON.stringify(endpoint.serverConfig ?? {})),
    ])
      add(blocked, "credential", at(name), target);
    for (const name of written.suspects)
      add(notices, "suspect", at(name), target);
    if (
      readsVault(endpoint.path) ||
      (endpoint.bodyType !== "none" && readsVault(endpoint.bodyTemplate ?? ""))
    )
      add(blocked, "vaultBody", endpoint.name, target);
    const rows = [...endpoint.headers, ...endpoint.queryParams];
    if (rows.some((row) => readsVault(row.value)))
      add(notices, "vault", endpoint.name, target);
    const told = new Set([...written.credentials, ...written.suspects]);
    const plain = rows
      .filter(
        ({ key, value }) =>
          key.trim() && value.trim() && !told.has(key) && !isTemplate(value),
      )
      .map(({ key }) => key);
    if (plain.length) add(notices, "plain", at(plain.join(", ")), target);
  }

  const byId = new Map(endpoints.map((entry) => [entry.id as string, entry]));
  for (const entry of entries) {
    if (entry.kind === "interaction") {
      for (const action of catalogActionsDeep(entry.actions)) {
        if (action.opcode !== "callEndpoint" || typeof action.body !== "string")
          continue;
        const endpoint = byId.get(action.endpointId);
        const name = endpoint?.name ?? entry.kind;
        const target =
          endpoint && ({ kind: "endpoint", id: endpoint.id } as const);
        for (const field of bodyCredentials(action.body))
          add(
            blocked,
            "credential",
            field ? `${name} · ${field}` : name,
            target,
          );
        if (readsVault(action.body)) add(blocked, "vaultBody", name, target);
      }
    } else if (
      entry.kind === "projectVariable" ||
      entry.kind === "stateVariable"
    ) {
      const value = entry.defaultValue;
      if (
        value !== undefined &&
        value !== null &&
        (typeof value === "object"
          ? findPlaintextTokens(value).length > 0
          : credentialGrade(entry.name, String(value)))
      )
        add(notices, "variables", entry.name);
    } else if (entry.kind === "collection") {
      const addresses = new Set<string>();
      for (const row of entry.mockData)
        for (const value of Object.values(row))
          if (typeof value === "string" && IMAGE_ADDRESS.test(value))
            addresses.add(shownAddress(value).split("/")[0]!);
      if (addresses.size)
        add(
          notices,
          "outsideAddress",
          `${entry.name} — ${[...addresses].join(", ")}`,
        );
    } else if (entry.kind === "project" && entry.site) {
      if (entry.site.access && entry.site.access.kind !== "none")
        add(notices, "siteSettings", "access");
      if (entry.site.redirects?.length)
        add(notices, "siteSettings", "redirects");
    }
    if (entry.kind === "node") {
      const { label, target } = place(entry);
      for (const address of outsideAddresses(entry, values))
        add(notices, "outsideAddress", `${label} — ${address}`, target);
      // (the upload's endpoint: a page at another address sends no cookie with `same-origin`)
      //   (the prop holds the API's store id — the document's without its prefix)
      const upload = byId.get(
        `data:endpoint:${(entry.props.endpoint as { value?: unknown } | undefined)?.value}`,
      );
      const uploadServer = upload && servers.get(upload.serverId);
      if (
        uploadServer?.credentials === "same-origin" &&
        /^https?:/i.test(uploadServer.baseUrl)
      )
        add(notices, "uploadCookies", `${label} · ${upload!.name}`, target);
    }
    // (the same reader the published fonts go through)
    if (publishedFontRegistry({ version: 2, faces: [] }, entry).removed > 0) {
      const { label, target } = place(entry);
      add(notices, "removedFont", label, target);
    }
  }

  const own = (content.fontRegistry as FontRegistryV2 | undefined)?.faces ?? [];
  for (const face of own)
    add(
      notices,
      "ownFonts",
      [face.family, face.weight, face.style].filter(Boolean).join(" "),
    );
  for (const family of input.outsideFonts) add(notices, "outsideFonts", family);
  if (input.unsetRules > 0)
    add(notices, "unsetRules", String(input.unsetRules));

  const listed = <Id extends string>(
    from: Map<Id, BundleCheckItem[]>,
    order: readonly Id[],
  ) =>
    order.flatMap((id) => {
      const items = from.get(id);
      return items ? [{ id, items }] : [];
    });
  return {
    blocked: listed(blocked, BLOCK_ORDER),
    notices: listed(notices, NOTICE_ORDER),
  };
}

/** The names of the written credentials in a request body (`""`: the body itself is one). */
function bodyCredentials(body: string): string[] {
  return writtenCredentials({
    path: "",
    headers: [],
    queryParams: [],
    bodyType: "json",
    bodyTemplate: body,
  }).credentials;
}

const BLOCK_ORDER: readonly BundleBlockId[] = [
  "document",
  "credential",
  "serverRun",
  "vaultBody",
  "serverAddress",
  "missingAsset",
];
const NOTICE_ORDER: readonly BundleNoticeId[] = [
  "servers",
  "vault",
  "suspect",
  "plain",
  "variables",
  "uploadCookies",
  "outsideAddress",
  "ownFonts",
  "outsideFonts",
  "removedFont",
  "unsetRules",
  "siteSettings",
];

export const countItems = (groups: readonly { items: unknown[] }[]): number =>
  groups.reduce((sum, group) => sum + group.items.length, 0);
