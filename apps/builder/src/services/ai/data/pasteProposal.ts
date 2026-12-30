/**
 * 붙여넣기 → 데이터 proposal (순수) — ADR-213 Phase 5 `data.importPaste` 와 Phase 6 AI-2
 * `understand_paste` 가 같이 쓴다. 규칙 파서만 (모델 0):
 *
 * - cURL → `define_endpoint` (ADR-212 Phase 4 가 같은 파서 `utils/data/curlCommand`)
 * - JSON 배열/객체 · 탭/쉼표 표 → `create_collection` (스키마는 `detectColumns` 추론) 또는
 *   기존 collection 에 `insert_rows`
 *
 * 실패는 reason 코드 — 호출자가 문구를 붙이거나 (AI-2) 모델 폴백으로 넘긴다.
 */
import { pickApiServer } from "../../../utils/data/apiServer";
import {
  vaultCredentials,
  type TakenSecret,
} from "../../../utils/data/vaultCredentials";
import type { ApiServer } from "../../../types/builder/data.types";
import type { DataOp } from "@composition/shared";
import {
  columnsToSchema,
  detectColumns,
} from "../../../builder/panels/datatable/utils/columnDetector";
import {
  parsePastedRows,
  pastedRowsSource,
  type PastedRowsParseReason,
} from "../../../builder/panels/datatable/utils/pasteRows";
import { intakeRows } from "../../../builder/panels/datatable/utils/intakeRows";
import type { IntakeField } from "../../../../../../packages/shared/src/collections/intake/normalizeRows";
import {
  curlToEndpointDraft,
  looksLikeCurl,
  parseCurlCommand,
} from "../../../utils/data/curlCommand";

export interface PasteProposalOptions {
  /** 새 테이블/endpoint 이름 — rows 는 `collectionId` 가 없으면 필수 */
  name?: string;
  /** 있으면 기존 collection 에 행 추가 */
  collectionId?: string;
  /** ADR-356 — the project's API servers: a cURL's address is one of them, or adds one. */
  servers?: readonly ApiServer[];
  /** The vault's names — a cURL's credentials take new ones. */
  secretNames?: Iterable<string>;
  collections: readonly {
    id: string;
    name: string;
    /** ADR-313 — the target's fields: pasted rows are read into their stored values. */
    schema?: readonly IntakeField[];
  }[];
}

export type PasteProposal =
  | {
      kind: "rows";
      format: "json" | "table";
      ops: DataOp[];
      rows: Record<string, unknown>[];
      /** 새 테이블이면 추론 스키마, 기존이면 null */
      schema: { key: string; type: string }[] | null;
      target: { id: string; name: string } | null;
    }
  | {
      kind: "endpoint";
      ops: DataOp[];
      draft: ReturnType<typeof curlToEndpointDraft>;
      /** Taken out of the ops: the caller stores them for `draft.origin` once the change applies. */
      secrets: TakenSecret[];
    }
  | {
      kind: "error";
      reason:
        | `paste-${PastedRowsParseReason}`
        | "curl-unparsable"
        | "name-required"
        | "collection-not-found";
    };

function resolveCollection(
  ref: string,
  collections: PasteProposalOptions["collections"],
) {
  return (
    collections.find((c) => c.id === ref) ??
    collections.find((c) => c.name.toLowerCase() === ref.toLowerCase()) ??
    null
  );
}

export function buildPasteProposal(
  text: string,
  options: PasteProposalOptions,
): PasteProposal {
  if (looksLikeCurl(text)) {
    const parsed = parseCurlCommand(text);
    if (!parsed) return { kind: "error", reason: "curl-unparsable" };
    let written: ReturnType<typeof curlToEndpointDraft>;
    try {
      written = curlToEndpointDraft(parsed, options.name?.trim() || undefined);
    } catch {
      return { kind: "error", reason: "curl-unparsable" };
    }
    const { request: draft, secrets } = vaultCredentials(written, {
      taken: options.secretNames,
    });
    const picked = pickApiServer(
      `${draft.origin}${draft.path}`,
      options.servers ?? [],
    )!;
    const { origin: _origin, ...endpoint } = draft;
    return {
      kind: "endpoint",
      draft,
      secrets,
      ops: [
        ...(picked.create
          ? [{ op: "define_api_server" as const, server: picked.create }]
          : []),
        {
          op: "define_endpoint",
          endpoint: { ...endpoint, server: picked.key, path: picked.path },
        },
      ],
    };
  }

  const parsed = parsePastedRows(text);
  if (!parsed.ok) return { kind: "error", reason: `paste-${parsed.reason}` };

  // (ADR-313 Decision 4 — the rows in the schema's values, by the source kind the paste told.)
  const source = pastedRowsSource(parsed.format);
  if (options.collectionId) {
    const target = resolveCollection(options.collectionId, options.collections);
    if (!target) return { kind: "error", reason: "collection-not-found" };
    const rows = intakeRows(parsed.rows, target.schema ?? [], source)
      .rows as Record<string, unknown>[];
    return {
      kind: "rows",
      format: parsed.format,
      rows,
      schema: null,
      target,
      ops: [{ op: "insert_rows", collectionId: target.id, rows }],
    };
  }

  const name = options.name?.trim() ?? "";
  if (!name) return { kind: "error", reason: "name-required" };
  const schema = columnsToSchema(detectColumns(parsed.rows, source));
  const rows = intakeRows(parsed.rows, schema, source).rows as Record<
    string,
    unknown
  >[];
  return {
    kind: "rows",
    format: parsed.format,
    rows,
    schema: schema.map((f) => ({ key: f.key, type: f.type })),
    target: null,
    ops: [
      {
        op: "create_collection",
        name,
        schema,
        rows,
        source: "manual",
      },
    ],
  };
}
