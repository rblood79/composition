import type { ProjectContentV2 } from "@composition/shared/assets";
import { sha256Hex } from "@composition/shared/assets";
import type { BundleRuntime } from "../bundleRuntime";

export const ENTRY_HTML = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>composition Publish</title>
    <script>
      (function () {})();
    </script>
  </head>
  <body></body>
</html>
`;
const text = (value: string) => new TextEncoder().encode(value);

export const runtimeOf = (
  files: Record<string, string> = {},
): BundleRuntime => ({
  buildId: "build",
  files: new Map(
    Object.entries({
      "index.html": ENTRY_HTML,
      "assets/app-1.js": "app",
      "licenses/A.txt": "license",
      ...files,
    }).map(([path, value]) => [path, text(value)]),
  ),
});

type Entries = Record<string, Record<string, unknown>>;

/** A public document holding `entries` (shaped as the catalog's, not validated here). */
export function contentOf(
  entries: Entries = {},
  project: Record<string, unknown> = {},
  extras: Partial<ProjectContentV2> = {},
): ProjectContentV2 {
  const of = (kind: string) =>
    Object.keys(entries).filter((id) => entries[id]!.kind === kind);
  return {
    project: { id: "project:p", name: "Site" },
    document: {
      format: "composition-catalog",
      projectId: "project:p",
      revision: 7,
      entries: {
        "project:p": {
          kind: "project",
          id: "project:p",
          name: "Site",
          pageIds: [],
          apiServerIds: of("apiServer"),
          ...project,
        },
        ...Object.fromEntries(
          Object.entries(entries).map(([id, entry]) => [id, { id, ...entry }]),
        ),
      },
    },
    fontRegistry: { version: 2, faces: [] },
    currentPageId: "project:page:open",
    ...extras,
  };
}

export const server = (own: Record<string, unknown> = {}) => ({
  kind: "apiServer",
  name: "ERP",
  key: "main",
  baseUrl: "https://dev.example/api",
  credentials: "same-origin",
  ...own,
});
export const endpoint = (own: Record<string, unknown> = {}) => ({
  kind: "endpoint",
  name: "Orders",
  method: "GET",
  serverId: "s",
  path: "/orders",
  headers: [],
  queryParams: [],
  bodyType: "none",
  responseMapping: { dataPath: "" },
  executionMode: "client",
  ...own,
});
export const node = (own: Record<string, unknown> = {}) => ({
  kind: "node",
  name: "Hero",
  definitionId: "lib:definition:type-Image",
  children: [],
  props: {},
  visual: {},
  sizing: {},
  descendantOverrides: [],
  ...own,
});
export const row = (key: string, value: string, enabled = true) => ({
  key,
  value,
  enabled,
});
export const hashOf = (value: string) => sha256Hex(text(value));
