/** Shared execution contract for a collection action, independent of its calling screen. */
export interface BusinessAction {
  id: string;
  name: string;
  endpointId: string;
  required?: string[];
  allowed?: { field: string; values: (string | number | boolean)[] };
  refusal?: string;
  confirmation?: string;
  partial?: boolean;
  refresh?: string[];
}
export interface BusinessActionResult {
  row: Readonly<Record<string, unknown>>;
  ok: boolean;
  reason?: string;
}
export function businessActionRefusal(
  action: BusinessAction,
  row: Readonly<Record<string, unknown>>,
): string | undefined {
  const missing = action.required?.filter(
    (key) => row[key] === undefined || row[key] === null || row[key] === "",
  );
  if (missing?.length)
    return `${action.refusal?.trim() || "필수 입력 없음"}: ${missing.join(", ")}`;
  if (
    action.allowed &&
    !action.allowed.values.some((value) => value === row[action.allowed!.field])
  )
    return action.refusal?.trim() || "현재 상태에서는 실행할 수 없습니다";
  return undefined;
}
export async function executeBusinessAction(
  action: BusinessAction,
  rows: readonly Readonly<Record<string, unknown>>[],
  services: {
    confirm: (message: string) => Promise<boolean>;
    submit: (
      endpointId: string,
      row: Readonly<Record<string, unknown>>,
    ) => Promise<void>;
    reload: (collectionId: string) => Promise<void>;
  },
): Promise<BusinessActionResult[]> {
  const results = rows.map((row) => ({
    row,
    ok: false,
    reason: businessActionRefusal(action, row),
  }));
  if (!action.partial && results.some((result) => result.reason))
    return results.map((result) => ({
      ...result,
      reason: result.reason ?? "다른 항목의 실행 조건을 확인하세요",
    }));
  if (results.every((result) => result.reason !== undefined)) return results;
  if (action.confirmation && !(await services.confirm(action.confirmation)))
    return results.map((result) => ({ ...result, reason: "실행 취소" }));
  for (const result of results) {
    if (result.reason !== undefined) continue;
    try {
      await services.submit(action.endpointId, result.row);
      result.ok = true;
    } catch (error) {
      result.reason = error instanceof Error ? error.message : String(error);
    }
  }
  // Refresh also after a server rejection: its current state may have changed.
  for (const collection of action.refresh ?? [])
    await services.reload(collection);
  return results;
}
