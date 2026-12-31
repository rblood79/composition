import { readsVault } from "../upload/plaintextTokenGate";
import {
  createCollectionEndpointExecutor,
  createCollectionEndpointSubmitter,
} from "./executeCollectionEndpoint";
import type {
  ApiEndpointDefinition,
  CollectionDataServices,
  CollectionState,
  DataTableDefinition,
} from "../types/collection.types";

/** 런타임 값의 존재와 빈 성공을 구분한다. 이 정책은 Canvas와 모든 DOM collection이 공유한다. */
export function resolveCollectionSnapshot<
  Rows extends readonly unknown[] = Record<string, unknown>[],
>(
  table: Pick<DataTableDefinition, "useMockData" | "status" | "error"> & {
    mockData?: Rows;
    runtimeData?: Rows;
  },
): Omit<CollectionState, "data"> & { data: Rows | [] } {
  if (table.useMockData === true)
    return { data: table.mockData ?? [], status: "success" };
  if (table.status === "loading" || table.status === "error") {
    return { data: [], status: table.status, error: table.error };
  }
  return {
    data: table.runtimeData ?? table.mockData ?? [],
    status: table.status ?? "success",
    error: table.error,
  };
}

/**
 * ADR-152 Phase 6 — publish/export data snapshot 의 collection 형. 정의 (`schema` — `id` 포함,
 * `{#id}` · fieldMap · 차트 `#id` 참조가 publish 에서도 풀리도록) + `mockData` + `useMockData` 만.
 * `runtimeData` (빌더 세션의 API 응답, 메모리 전용) · 저장소 메타 (project_id · created_at …) 는
 * 싣지 않는다. (catalog 문서의 실행 경로는 이 투영이 아니라 `catalogRuntimeData` 다 — publish 세션은
 * API 가 채우는 collection 을 스스로 불러오고 그 collection 의 mockData 는 보이지 않는다, 2026-11-26.)
 */
export function toRuntimeCollection(
  table: DataTableDefinition,
): DataTableDefinition {
  const { id, name, schema, mockData, useMockData, keyField } = table;
  return {
    id,
    name,
    ...(schema !== undefined ? { schema } : {}),
    ...(mockData !== undefined ? { mockData } : {}),
    ...(useMockData !== undefined ? { useMockData } : {}),
    // (ADR-313 — the item key reads it in publish too.)
    ...(keyField !== undefined ? { keyField } : {}),
  };
}

/**
 * ADR-218 — export(JSON) 채널 전용 collection 투영. `toRuntimeCollection` 의 정의 필드 +
 * **executionPolicy**(import 복원용). `runtimeData`(API 응답, 세션 캐시)는 **제외** — Preview
 * postMessage 채널만 응답을 싣는다(채널별 projection 분리, R5). secret 원문은 어느 채널에도
 * 실리지 않는다(endpoint 는 `toRuntimeApiEndpoint` 가 `{{secret.NAME}}` 참조만, HC6).
 */
export function toExportCollection(
  table: DataTableDefinition,
): DataTableDefinition {
  const base = toRuntimeCollection(table);
  return {
    ...base,
    ...(table.executionPolicy !== undefined
      ? { executionPolicy: table.executionPolicy }
      : {}),
  };
}

/** 저장소의 관리 메타데이터/서버 비밀 매핑은 runtime envelope에 복사하지 않는다. */
export function toRuntimeApiEndpoint(
  endpoint: ApiEndpointDefinition,
): ApiEndpointDefinition {
  const {
    id,
    name,
    baseUrl,
    credentials,
    path,
    method,
    bodyType,
    bodyTemplate,
    responseMapping,
    executionMode,
    timeout,
    uploadDryRun,
    querySerialization,
  } = endpoint;
  // ADR-356 §6.3 — a row naming a stored secret is not sent from a screen without the vault: left
  // out of the request here (the document keeps the reference), not sent as its text.
  const vaultEntries: string[] = [];
  const sendable = <T extends { key: string; value: string }>(rows: T[]) =>
    rows.filter((row) => {
      if (!readsVault(row.value ?? "")) return true;
      if ((row as { enabled?: boolean }).enabled === false) return false;
      vaultEntries.push(row.key);
      return false;
    });
  const headers = sendable(
    Array.isArray(endpoint.headers)
      ? endpoint.headers
      : Object.entries(endpoint.headers ?? {}).map(([key, value]) => ({
          key,
          value,
          enabled: true,
        })),
  );
  const queryParams = sendable(endpoint.queryParams ?? []);
  return {
    id,
    name,
    baseUrl,
    ...(credentials !== undefined ? { credentials } : {}),
    ...(vaultEntries.length ? { vaultEntries } : {}),
    path,
    method,
    headers,
    queryParams,
    bodyType,
    bodyTemplate,
    responseMapping,
    executionMode,
    timeout,
    ...(uploadDryRun !== undefined ? { uploadDryRun } : {}),
    // (ADR-284 — the views' query format travels to the Preview and the published file.)
    ...(querySerialization !== undefined ? { querySerialization } : {}),
  };
}

/** Preview/Publish의 기존 CollectionDataProvider에 제공하는 동일 snapshot adapter. */
export function createCollectionSnapshotServices(
  tables: DataTableDefinition[],
  endpoints: ApiEndpointDefinition[] = [],
): CollectionDataServices {
  return {
    dataTableService: {
      getDataTables: () => tables,
      getDataTableState: (id) => {
        const table = tables.find((item) => item.id === id || item.name === id);
        return table ? resolveCollectionSnapshot(table) : undefined;
      },
    },
    apiEndpointService: {
      getApiEndpoints: () => endpoints,
      executeApiEndpoint: createCollectionEndpointExecutor(endpoints, tables),
      submitApiEndpoint: createCollectionEndpointSubmitter(endpoints, tables),
    },
  };
}
