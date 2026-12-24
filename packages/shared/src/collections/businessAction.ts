import { businessActionWords } from "./businessActionText";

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
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const isName = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0;
const isNames = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every(isName);
const isAllowedValue = (value: unknown): value is string | number | boolean =>
  typeof value === "string" ||
  typeof value === "boolean" ||
  (typeof value === "number" && Number.isFinite(value));

/**
 * The shape the document check reads — a value that is a business action, or `undefined`. Only the
 * keys above are kept. It gives the verdict of the data-edit schema (`schemas/dataChange.ts`
 * `BusinessActionSchema` — the ops' source) without zod: the document check ships in a published
 * site's first load, and the schema module would bring every data-edit schema and zod with it.
 * The two are held together by `__tests__/businessActionShape.test.ts` — change both.
 */
export function readBusinessAction(value: unknown): BusinessAction | undefined {
  if (!isRecord(value)) return undefined;
  const { id, name, endpointId, required, allowed, refresh } = value;
  const { refusal, confirmation, partial } = value;
  if (!isName(id) || !isName(name) || !isName(endpointId)) return undefined;
  if (required !== undefined && !isNames(required)) return undefined;
  if (refresh !== undefined && !isNames(refresh)) return undefined;
  if (refusal !== undefined && typeof refusal !== "string") return undefined;
  if (confirmation !== undefined && typeof confirmation !== "string")
    return undefined;
  if (partial !== undefined && typeof partial !== "boolean") return undefined;
  if (allowed !== undefined) {
    if (!isRecord(allowed) || !isName(allowed.field)) return undefined;
    const { values } = allowed;
    if (!Array.isArray(values) || !values.length) return undefined;
    if (!values.every(isAllowedValue)) return undefined;
  }
  return {
    id,
    name,
    endpointId,
    ...(required !== undefined ? { required } : {}),
    ...(allowed !== undefined
      ? {
          allowed: {
            field: (allowed as { field: string }).field,
            values: (allowed as { values: (string | number | boolean)[] })
              .values,
          },
        }
      : {}),
    ...(refusal !== undefined ? { refusal } : {}),
    ...(confirmation !== undefined ? { confirmation } : {}),
    ...(partial !== undefined ? { partial } : {}),
    ...(refresh !== undefined ? { refresh } : {}),
  };
}
export interface BusinessActionResult {
  row: Readonly<Record<string, unknown>>;
  ok: boolean;
  reason?: string;
}
/**
 * A business action names its fields by id (like `periods` · `keyField` · `fieldMap`), so renaming a
 * field's key keeps it working. The run reads a row by key: this is the one place an id becomes the
 * key the schema holds now. A `data:field:` prefix is dropped; an id the schema does not hold stays
 * (the document check refuses it before it is stored).
 */
export function resolveBusinessActionFields(
  action: BusinessAction,
  schema: readonly { id?: string; key: string }[],
): BusinessAction {
  const keyOf = (ref: string) => {
    const id = ref.replace(/^data:field:/, "");
    return schema.find((field) => field.id === id)?.key ?? ref;
  };
  return {
    ...action,
    ...(action.required ? { required: action.required.map(keyOf) } : {}),
    ...(action.allowed
      ? { allowed: { ...action.allowed, field: keyOf(action.allowed.field) } }
      : {}),
  };
}
export function businessActionRefusal(
  action: BusinessAction,
  row: Readonly<Record<string, unknown>>,
  language = "en",
): string | undefined {
  const words = businessActionWords(language);
  const missing = action.required?.filter(
    (key) => row[key] === undefined || row[key] === null || row[key] === "",
  );
  if (missing?.length)
    return action.refusal?.trim()
      ? `${action.refusal.trim()}: ${missing.join(", ")}`
      : words.requiredMissing(missing.join(", "));
  if (
    action.allowed &&
    !action.allowed.values.some((value) => value === row[action.allowed!.field])
  )
    return action.refusal?.trim() || words.stateNotAllowed;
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
    /** The site's language (`ProjectEntry.site.lang`) the default words follow; none = English. */
    language?: string;
  },
): Promise<BusinessActionResult[]> {
  const language = services.language ?? "en";
  const words = businessActionWords(language);
  const results = rows.map((row) => ({
    row,
    ok: false,
    reason: businessActionRefusal(action, row, language),
  }));
  if (!action.partial && results.some((result) => result.reason))
    return results.map((result) => ({
      ...result,
      reason: result.reason ?? words.otherRowsBlocked,
    }));
  if (results.every((result) => result.reason !== undefined)) return results;
  if (action.confirmation && !(await services.confirm(action.confirmation)))
    return results.map((result) => ({ ...result, reason: words.cancelled }));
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
