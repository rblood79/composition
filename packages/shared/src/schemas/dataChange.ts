/**
 * `DataChange` — 데이터 편집의 단일 IR (ADR-152 §2-3, Phase 1c).
 *
 * 사람 UI (DataTableEditor) · import envelope · AI 제안 (ADR-213 `propose_data_change`
 * tool) · agent tool 이 같은 op 목록을 만들고, 적용기 `applyDataChange`
 * (`apps/builder/src/builder/stores/utils/dataChange.ts`) 하나가 파급 · History ·
 * 저장 · Canvas 동기화를 맡는다.
 *
 * **단일 소스**: zod 스키마가 정본이고 JSON Schema (`dataChangeJsonSchema`) 는 여기서
 * 생성한다 — 손으로 쓴 두 번째 JSON Schema 금지 (ADR-213 §결정 2). 필드 · 행 참조는
 * 전부 `fieldId` (v2.1) 다 — key 로 참조하는 op 는 없다.
 *
 * 타입은 builder 의 `DataField` (`apps/builder/src/types/builder/data.types.ts`) 와
 * 필드 단위로 같다 — builder 가 shared 를 import 하므로 shared 쪽이 정의를 둔다.
 */
import { z } from "zod";
import { HIERARCHY_KINDS } from "../collections/fieldReference";
import { VARIABLE_DEF_TYPES } from "../state/variable.types";
import type { FieldEncoding } from "../collections/intake/encoding";
import type {
  FieldAggregate,
  FieldOption,
  FieldOptionColor,
  FieldOptionTone,
  FieldRole,
  FieldUnit,
  FieldVisibility,
  NumberFormatValue,
} from "../catalog/document/types";
import {
  FIELD_AGGREGATES,
  FIELD_OPTION_COLORS,
  FIELD_OPTION_TONES,
  FIELD_ROLES,
  FIELD_VISIBILITIES,
} from "../catalog/document/fieldMeaningValues";

/**
 * The value types a field holds by itself (an AI table spec's choices) — the variables' types
 * (사용자 결정 2026-10-29 「공통 타입으로 맞춰」): `date` is an ISO text whose shape says its
 * precision (a day · a day and time · a time — `state/dateValue.ts`); a text field's kind (an
 * email · a web address · an image address) is its `format`, not a type.
 */
export const DATA_VALUE_FIELD_TYPES = [
  "string",
  "number",
  "boolean",
  "date",
  "array",
  "object",
] as const;
/** A `string` field's kind — the input it gets (an email · a URL keyboard, an image preview). */
export const DATA_FIELD_FORMATS = ["email", "url", "image"] as const;
export type DataFieldFormat = (typeof DATA_FIELD_FORMATS)[number];
/**
 * Every field type — and `reference` (ADR-284 Decision 4): the row's value is a key of another
 * collection's row (`reference`), a view reads that row's fields by a field path — and `page`
 * (ADR-337 사용자 결정 4): the value is a page id (`collections/pageField.ts`).
 */
export const DATA_FIELD_TYPES = [
  ...DATA_VALUE_FIELD_TYPES,
  "reference",
  "page",
] as const;

/** A reference field's target: the collection and the field whose value the key matches. */
export interface DataFieldReference {
  collectionId: string;
  /** The target collection's field id the key is compared with (its `id` field, usually). */
  keyField: string;
  /** ADR-343 — the target's name for the other side of the reference (the related list's name). */
  inverseLabel?: string;
  constraints?: import("../collections/relationConstraints").RelationConstraints;
  /** ADR-351 — set only on a reference to its own collection: the field is a hierarchy. */
  hierarchy?: import("../collections/fieldReference").FieldHierarchy;
}
const DataFieldReferenceSchema = z.object({
  collectionId: z.string(),
  keyField: z.string(),
  inverseLabel: z.string().optional(),
  constraints: z
    .object({
      required: z.boolean().optional(),
      min: z.number().int().nonnegative().optional(),
      max: z.number().int().nonnegative().optional(),
      serverUnique: z.boolean().optional(),
      noOverlap: z.string().min(1).optional(),
    })
    .optional(),
  hierarchy: z
    .object({
      name: z.string().min(1),
      kind: z.enum(HIERARCHY_KINDS),
      hasChildren: z.string().min(1).optional(),
      parentFromRequest: z.literal(true).optional(),
    })
    .optional(),
});

/**
 * ADR-313 Decision 2 — a field's value notation (the closed kinds of `collections/intake/encoding.ts`;
 * the document validation checks the kind fits the field type).
 */
const FlagNotationSchema = z.union([z.string(), z.number(), z.boolean()]);
const WireSchema = z.enum(["number", "string"]);
export const FieldEncodingSchema: z.ZodType<FieldEncoding> =
  z.discriminatedUnion("kind", [
    z.object({
      kind: z.literal("flag"),
      true: FlagNotationSchema,
      false: FlagNotationSchema,
    }),
    z.object({ kind: z.literal("numberText") }),
    z.object({ kind: z.literal("epochMs"), wire: WireSchema }),
    z.object({ kind: z.literal("epochSec"), wire: WireSchema }),
    z.object({ kind: z.literal("compactDate"), wire: WireSchema }),
    z.object({ kind: z.literal("compactDateTime"), wire: WireSchema }),
    z.object({
      kind: z.literal("dateParts"),
      precision: z.enum(["date", "dateTime"]),
    }),
    z.object({ kind: z.literal("bigInt") }),
  ]);

/** ADR-343 Decision 8 — a limit value: a number or a path of one or two field ids. */
const LimitValueSchema = z.union([
  z.number().finite(),
  z.array(z.string().min(1)).min(1).max(2),
]);
const LimitStepSchema = z.object({
  at: LimitValueSchema,
  as: z.enum(["value", "percent"]).optional(),
});
/** ADR-343 Decision 8 — the limits a value field is read against (the document validation checks them). */
const FieldLimitSchema = z.object({
  max: LimitValueSchema,
  min: LimitValueSchema.optional(),
  warn: LimitStepSchema.optional(),
  action: LimitStepSchema.optional(),
  direction: z.enum(["up", "down"]).optional(),
});
/** ADR-343 Decision 8 — a derived part of a value field's limit. */
const FieldLimitPartSchema = z.object({
  of: z.string().min(1),
  part: z.enum(["level", "remaining", "ratio"]),
});

/** ADR-343 Decision 6 — a related-rows aggregate (the document validation checks the references). */
const FieldRollupSchema = z.object({
  from: z.object({ collectionId: z.string().min(1), field: z.string().min(1) }),
  fn: z.enum([
    "count",
    "sum",
    "mean",
    "median",
    "min",
    "max",
    "uniqueCount",
    "first",
    "last",
  ]),
  field: z.string().min(1).optional(),
  orderBy: z
    .object({
      field: z.string().min(1),
      direction: z.enum(["ascending", "descending"]),
    })
    .optional(),
  where: z.unknown().optional(),
  period: z.string().min(1).optional(),
  asOf: z
    .union([z.string().min(1), z.object({ field: z.string().min(1) })])
    .optional(),
});

export interface DataFieldShape {
  semantic?: { name: string; version?: string; source?: string };
  sharedDefinition?: { collectionId: string; fieldId: string };
  id?: string;
  key: string;
  type: (typeof DATA_FIELD_TYPES)[number];
  /** A `string` field's kind (`DATA_FIELD_FORMATS`). */
  format?: DataFieldFormat;
  label?: string;
  required?: boolean;
  defaultValue?: unknown;
  children?: DataFieldShape[];
  reference?: DataFieldReference;
  /** ADR-343 — a related-rows aggregate (`FieldRollupSchema`). */
  rollup?: z.infer<typeof FieldRollupSchema>;
  /** ADR-343 Decision 8 — the limits of a value field · the part of them a derived field gives. */
  limit?: z.infer<typeof FieldLimitSchema>;
  limitPart?: z.infer<typeof FieldLimitPartSchema>;
  /** ADR-343 Decision 8 — `false` = no 「참고」 mark on the running screen. */
  referenceMark?: false;
  /** ADR-313 — how the source carries the field (`FieldEncodingSchema`). */
  encoding?: FieldEncoding;
  /** ADR-341 — the field's meaning (`catalog/document/fieldMeaningValues.ts` checks it). */
  options?: FieldOption[];
  numberFormat?: NumberFormatValue;
  unit?: FieldUnit;
  aggregate?: FieldAggregate;
  role?: FieldRole;
  visibility?: FieldVisibility;
  filterable?: boolean;
  titleField?: string;
}

/**
 * ADR-341 — the meaning keys' shapes. The closed sets and the cross-field checks are the document
 * validation's (`fieldMeaningProblem`); this keeps the keys through the AI path (`z.object` drops
 * unknown keys).
 */
const FieldOptionSchema = z.object({
  value: z.union([z.string(), z.number()]),
  label: z.string().optional(),
  tone: z
    .enum(FIELD_OPTION_TONES as [FieldOptionTone, ...FieldOptionTone[]])
    .optional(),
  color: z
    .enum(FIELD_OPTION_COLORS as [FieldOptionColor, ...FieldOptionColor[]])
    .optional(),
  inactive: z.boolean().optional(),
});
const FieldUnitSchema = z.union([
  z.object({ text: z.string().min(1) }),
  z.object({ fieldId: z.string().min(1) }),
]);
const FieldAggregateSchema = z.enum(
  FIELD_AGGREGATES as [FieldAggregate, ...FieldAggregate[]],
);
const FieldRoleSchema = z.enum(FIELD_ROLES as [FieldRole, ...FieldRole[]]);
const FieldVisibilitySchema = z.enum(
  FIELD_VISIBILITIES as [FieldVisibility, ...FieldVisibility[]],
);
const NumberFormatSchema = z.record(z.string(), z.unknown());

const SemanticSchema = z.object({
  name: z.string().min(1),
  version: z.string().optional(),
  source: z.string().optional(),
});
const SharedDefinitionSchema = z.object({
  collectionId: z.string().min(1),
  fieldId: z.string().min(1),
});

export const DataFieldSchema: z.ZodType<DataFieldShape> = z.object({
  semantic: SemanticSchema.optional(),
  sharedDefinition: SharedDefinitionSchema.optional(),
  id: z.string().optional(),
  key: z.string(),
  type: z.enum(DATA_FIELD_TYPES),
  format: z.enum(DATA_FIELD_FORMATS).optional(),
  label: z.string().optional(),
  required: z.boolean().optional(),
  defaultValue: z.unknown().optional(),
  get children() {
    return z.array(DataFieldSchema).optional();
  },
  reference: DataFieldReferenceSchema.optional(),
  rollup: FieldRollupSchema.optional(),
  limit: FieldLimitSchema.optional(),
  limitPart: FieldLimitPartSchema.optional(),
  referenceMark: z.literal(false).optional(),
  encoding: FieldEncodingSchema.optional(),
  options: z.array(FieldOptionSchema).optional(),
  numberFormat: NumberFormatSchema.optional() as z.ZodType<
    NumberFormatValue | undefined
  >,
  unit: FieldUnitSchema.optional(),
  aggregate: FieldAggregateSchema.optional(),
  role: FieldRoleSchema.optional(),
  visibility: FieldVisibilitySchema.optional(),
  filterable: z.boolean().optional(),
  titleField: z.string().min(1).optional(),
});

/**
 * `update_field.patch` — `null` 은 "키 제거" (label 을 지우는 undo 를 직렬화 뒤에도
 * 되살리기 위해; `undefined` 는 JSON 에서 사라진다). `id` 는 바꿀 수 없다.
 */
export const DataFieldPatchSchema = z.object({
  semantic: SemanticSchema.nullable().optional(),
  sharedDefinition: SharedDefinitionSchema.nullable().optional(),
  key: z.string().optional(),
  type: z.enum(DATA_FIELD_TYPES).optional(),
  format: z.enum(DATA_FIELD_FORMATS).nullable().optional(),
  label: z.string().nullable().optional(),
  required: z.boolean().nullable().optional(),
  defaultValue: z.unknown().nullable().optional(),
  get children() {
    return z.array(DataFieldSchema).nullable().optional();
  },
  reference: DataFieldReferenceSchema.nullable().optional(),
  rollup: FieldRollupSchema.nullable().optional(),
  limit: FieldLimitSchema.nullable().optional(),
  limitPart: FieldLimitPartSchema.nullable().optional(),
  referenceMark: z.literal(false).nullable().optional(),
  encoding: FieldEncodingSchema.nullable().optional(),
  options: z.array(FieldOptionSchema).nullable().optional(),
  numberFormat: NumberFormatSchema.nullable().optional(),
  unit: FieldUnitSchema.nullable().optional(),
  aggregate: FieldAggregateSchema.nullable().optional(),
  role: FieldRoleSchema.nullable().optional(),
  visibility: FieldVisibilitySchema.nullable().optional(),
  filterable: z.boolean().nullable().optional(),
  titleField: z.string().min(1).nullable().optional(),
});

/** ADR-343 Decision 4 — a collection's period (the document validation checks the fields · flags). */
export const BusinessActionSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  endpointId: z.string().min(1),
  required: z.array(z.string().min(1)).optional(),
  allowed: z
    .object({
      field: z.string().min(1),
      values: z.array(z.union([z.string(), z.number(), z.boolean()])).min(1),
    })
    .optional(),
  refusal: z.string().optional(),
  confirmation: z.string().optional(),
  partial: z.boolean().optional(),
  refresh: z.array(z.string().min(1)).optional(),
});
const CollectionPeriodSchema = z.object({
  id: z.string().min(1),
  start: z.string().min(1),
  end: z.string().min(1),
  endIncluded: z.literal(true).optional(),
  asOfServer: z.literal(true).optional(),
  dateOnly: z.literal(true).optional(),
  label: z.string().optional(),
});

const RowSchema = z.record(z.string(), z.unknown());
const RowsSchema = z.array(RowSchema);
const SourceSchema = z.enum(["manual", "api"]);

/** ADR-356 — an API server the endpoints name by `key` (its id is the store's). */
export const ApiServerDraftSchema = z.object({
  id: z.string().optional(),
  /** Lowercase letters · digits · hyphens — a delivered app's environment file names it by this. */
  key: z.string(),
  name: z.string().optional(),
  /** `http(s)://…`, or a path of the app's own origin (`/api`). No user:password, query or `{{ }}`. */
  baseUrl: z.string(),
  credentials: z.enum(["same-origin", "include"]).optional(),
});

export const ApiEndpointDraftSchema = z.object({
  id: z.string().optional(),
  name: z.string(),
  description: z.string().optional(),
  method: z.enum(["GET", "POST", "PUT", "DELETE", "PATCH"]),
  /** Its API server's `key` (`define_api_server` adds one). */
  server: z.string(),
  /** Under the server's address. */
  path: z.string(),
  headers: z
    .array(
      z.object({ key: z.string(), value: z.string(), enabled: z.boolean() }),
    )
    .optional(),
  queryParams: z
    .array(
      z.object({
        key: z.string(),
        value: z.string(),
        type: z.enum(["string", "number", "boolean"]),
        required: z.boolean(),
      }),
    )
    .optional(),
  bodyType: z
    .enum(["json", "form-data", "x-www-form-urlencoded", "none"])
    .optional(),
  bodyTemplate: z.string().optional(),
  dataPath: z.string().optional(),
  /** `useAsyncList` — the response's next cursor (`responseMapping.cursorPath`; `""` clears it). */
  cursorPath: z.string().optional(),
  /** `useAsyncList` load `selectedKeys` (`responseMapping.selectedKeysPath`; `""` clears it). */
  selectedKeysPath: z.string().optional(),
  /** ADR-284 — the query's whole count in the response (`responseMapping.totalPath`; `""` clears it). */
  totalPath: z.string().optional(),
  /** S2 Form `validationErrors` — a submit response's field errors (`responseMapping.errorsPath`; `""` clears it). */
  errorsPath: z.string().optional(),
  /**
   * ADR-322 Phase 6 (사용자 결정 4) — item keys unique across the hierarchy
   * (`responseMapping.keysUnique`; `false` clears it).
   */
  keysUnique: z.boolean().optional(),
  /**
   * ADR-342 — where the response says it is the last page · has a next one · carries a totals row ·
   * the server's clock · the whole row count of a hierarchy (`responseMapping.*`; `""` clears it).
   */
  lastPath: z.string().optional(),
  hasNextPath: z.string().optional(),
  totalsPath: z.string().optional(),
  serverTimePath: z.string().optional(),
  treeCountPath: z.string().optional(),
  /** ADR-284 Decision 6 — the views' query format (`null` clears it — local only). */
  querySerialization: z
    .object({
      kind: z.enum(["suffix", "body", "none"]),
      suffixes: z.record(z.string(), z.string()).optional(),
      sortParam: z.string().optional(),
      orderParam: z.string().optional(),
      multiSort: z.boolean().optional(),
      searchParam: z.string().optional(),
      extendedAggregates: z.boolean().optional(),
      // (ADR-315 Phase 5 증분 5g — rows by key: `body.keys` · the suffix key parameters.)
      keyRows: z.boolean().optional(),
      keyOnlyParam: z.string().optional(),
      keyExceptParam: z.string().optional(),
      groupRows: z.boolean().optional(),
      facets: z.boolean().optional(),
      // (The page parameters · the total's header — `serializer`'s own keys the panel never wrote.)
      pageParam: z.string().optional(),
      limitParam: z.string().optional(),
      pageSize: z.number().int().positive().optional(),
      totalHeader: z.string().optional(),
      // (ADR-342 Decision 6 — the query format's settings and the server-kind preset's name.)
      sortStyle: z.enum(["pair", "joined", "none"]).optional(),
      pageBase: z.union([z.literal(0), z.literal(1)]).optional(),
      referencePaths: z.literal("dot").optional(),
      listStyle: z.enum(["repeat", "comma"]).optional(),
      oneOfLimit: z.number().int().positive().optional(),
      preset: z.string().optional(),
      // (Decision 7 — the one 「as of」 time's parameter · now's text · notation.)
      asOfParam: z.string().optional(),
      asOfNowValue: z.string().optional(),
      asOfEncoding: z.string().optional(),
      // (Decision 4 · 5 · 7 — a hierarchy's requests the server answers.)
      childRows: z.boolean().optional(),
      childParentParams: z.record(z.string(), z.string()).optional(),
      childTemplateField: z.string().optional(),
      childTopParam: z
        .object({
          name: z.string().min(1),
          value: z.union([z.string(), z.record(z.string(), z.string())]),
        })
        .optional(),
      childTopValue: z.string().optional(),
      wholeTree: z.boolean().optional(),
      wholeTreeParam: z.string().optional(),
      wholeTreeValue: z.string().optional(),
      treeFilter: z.boolean().optional(),
      treeAggregates: z.boolean().optional(),
      unitStates: z.boolean().optional(),
      periodTimeZone: z.boolean().optional(),
    })
    .nullable()
    .optional(),
  /**
   * The Auth tab's preset — which entry of `headers` · `queryParams` is the credential's (`null`
   * clears it: the tab reads the request again). The entry itself travels in those rows.
   */
  auth: z
    .discriminatedUnion("type", [
      z.object({ type: z.literal("none") }).strict(),
      z
        .object({ type: z.enum(["bearer", "basic"]), secretName: z.string() })
        .strict(),
      z
        .object({
          type: z.literal("apiKey"),
          in: z.enum(["header", "query"]),
          name: z.string(),
          secretName: z.string(),
        })
        .strict(),
    ])
    .nullable()
    .optional(),
  targetCollectionId: z.string().optional(),
  /** ADR-201 Phase 4 — preview FileUpload 전송 dry-run 토글 (false = 실전송). */
  uploadDryRun: z.boolean().optional(),
});

const collectionRef = { collectionId: z.string().min(1) };

/**
 * ADR-214 Phase 1 — 프로젝트 변수 정의 (id 없는 `VariableDef`). `define_variable` 은
 * "변수 `variableId` 의 정의를 `definition` 으로 둔다" — `null` 은 제거 (`DataFieldPatchSchema`
 * 의 null=제거 규약과 같다). 생성은 `variableId` 생략 (적용기가 발급해 `applied` 에 싣는다).
 * 페이지 · 요소 변수는 canonical 노드 `state` 축이라 이 op 의 대상이 아니다.
 */
export const VariableDefinitionSchema = z.object({
  name: z.string().min(1),
  type: z.enum(VARIABLE_DEF_TYPES),
  defaultValue: z.unknown().optional(),
  persist: z.boolean().optional(),
});

/** ADR-218 — 실행 정책 (auto/manual/interval). */
export const ExecutionPolicySchema = z.object({
  mode: z.enum(["auto", "manual", "interval"]),
  intervalSec: z.number().int().positive().optional(),
});
export type ExecutionPolicyShape = z.infer<typeof ExecutionPolicySchema>;

export const DataOpSchema = z.discriminatedUnion("op", [
  z.object({
    op: z.literal("create_collection"),
    /**
     * 생략하면 적용기가 발급한다. 채우는 두 경우 — undo 가 삭제된 collection 을 **같은 id**
     * 로 되살릴 때 (바인딩 참조 보존) · 같은 change 의 `bind_element.collectionId` 가 이 id 를
     * 가리켜야 할 때 (ADR-013 생성+연결 묶음 — reducer 가 `op.id` 를 채택하고 중복은 거부,
     * binding preflight 는 reduce 뒤 결과 collections 를 대조하므로 별도 예약 API 없이 성립).
     */
    id: z.string().optional(),
    projectId: z.string().optional(),
    name: z.string().min(1),
    description: z.string().optional(),
    schema: z.array(DataFieldSchema),
    rows: RowsSchema.optional(),
    source: SourceSchema.optional(),
    /** ADR-313 Decision 6 — the key field's id. */
    keyField: z.string().min(1).optional(),
    /** ADR-341 Decision 3 — the title field's id. */
    titleField: z.string().min(1).optional(),
    /** ADR-343 Decision 4 — the periods. */
    periods: z.array(CollectionPeriodSchema).optional(),
    actions: z.array(BusinessActionSchema).optional(),
  }),
  z.object({ op: z.literal("delete_collection"), ...collectionRef }),
  z.object({
    op: z.literal("update_collection"),
    ...collectionRef,
    patch: z.object({
      name: z.string().min(1).optional(),
      description: z.string().nullable().optional(),
      /** ADR-313 Decision 6 — the key field's id (`null` clears it). */
      keyField: z.string().min(1).nullable().optional(),
      /** ADR-341 Decision 3 — the title field's id (`null` = the guess). */
      titleField: z.string().min(1).nullable().optional(),
      /** ADR-343 Decision 4 — the periods (`null` clears them). */
      periods: z.array(CollectionPeriodSchema).nullable().optional(),
      actions: z.array(BusinessActionSchema).nullable().optional(),
    }),
  }),
  z.object({
    op: z.literal("add_field"),
    ...collectionRef,
    field: DataFieldSchema,
    index: z.number().int().min(0).optional(),
  }),
  z.object({
    op: z.literal("update_field"),
    ...collectionRef,
    fieldId: z.string().min(1),
    /** `key` 변경 = rename — 적용기가 행 (mockData · runtimeData) 도 같이 옮긴다. */
    patch: DataFieldPatchSchema,
    /**
     * ADR-341 Decision 4 — a choice's value changed (`from` → `to`): the applier rewrites the mock
     * rows' values in the same command (an API row is the server's — untouched). The inverse swaps.
     */
    renameOptionValues: z
      .array(
        z.object({
          from: z.union([z.string(), z.number()]),
          to: z.union([z.string(), z.number()]),
        }),
      )
      .optional(),
  }),
  z.object({
    op: z.literal("remove_field"),
    ...collectionRef,
    fieldId: z.string().min(1),
  }),
  z.object({
    op: z.literal("set_cell"),
    ...collectionRef,
    rowIndex: z.number().int().min(0),
    fieldId: z.string().min(1),
    value: z.unknown(),
  }),
  z.object({
    op: z.literal("insert_rows"),
    ...collectionRef,
    rows: RowsSchema.min(1),
    at: z.number().int().min(0).optional(),
  }),
  z.object({
    op: z.literal("remove_rows"),
    ...collectionRef,
    rowIndexes: z.array(z.number().int().min(0)).min(1),
  }),
  z.object({
    op: z.literal("replace_rows"),
    ...collectionRef,
    rows: RowsSchema,
  }),
  z.object({
    op: z.literal("set_source"),
    ...collectionRef,
    source: SourceSchema,
    endpointId: z.string().optional(),
  }),
  /**
   * ADR-218 — collection 실행 정책 설정. `policy: null` = manual 로 초기화(필드 제거).
   * 역연산 = 이전 정책(없었으면 null).
   */
  z.object({
    op: z.literal("set_execution_policy"),
    ...collectionRef,
    policy: ExecutionPolicySchema.nullable(),
  }),
  /**
   * ADR-213 Phase 4 — API endpoint 정의. `endpoint.id` 가 있고 store 에 있으면 그 정의를
   * 바꾸고, 없으면 생성 (적용기가 id 를 발급해 `applied` 에 싣는다). 생성의 역연산은
   * `delete_endpoint` (사람 전용 — tool 스키마에서 제외).
   */
  z.object({
    op: z.literal("define_endpoint"),
    endpoint: ApiEndpointDraftSchema,
  }),
  z.object({ op: z.literal("delete_endpoint"), endpointId: z.string().min(1) }),
  /**
   * ADR-356 — an API server's address · cookies rule. An `id` or a `key` the project has edits that
   * one, else it is added. Removing one (a person's only) is refused while an endpoint names it.
   */
  z.object({
    op: z.literal("define_api_server"),
    server: ApiServerDraftSchema,
  }),
  z.object({ op: z.literal("delete_api_server"), serverId: z.string().min(1) }),
  z.object({
    op: z.literal("bind_element"),
    elementId: z.string().min(1),
    /** `null` = 바인딩 해제 (ADR-213 Phase 2 — inverse 와 사람 UI 의 "연결 끊기" 가 같은 op). */
    collectionId: z.string().min(1).nullable(),
    fieldMap: z
      .object({ value: z.string().optional(), icon: z.string().optional() })
      .optional(),
    /**
     * inverse 전용 — 적용 전 `props.dataBinding` · `x-composition.dataBinding` 원본
     * 스냅샷. 있으면 `collectionId` 를 해석하지 않고 그대로 되돌린다 (legacy 형태
     * 보존). tool 노출 스키마 (`dataChangeJsonSchema`) 에서는 제거된다.
     */
    restore: z
      .object({
        props: z.unknown().optional(),
        extension: z.unknown().optional(),
      })
      .optional(),
  }),
  z.object({
    op: z.literal("define_variable"),
    variableId: z.string().min(1).optional(),
    definition: VariableDefinitionSchema.nullable(),
  }),
]);

export type DataOp = z.infer<typeof DataOpSchema>;
export type DataOpKind = DataOp["op"];
export type DataFieldPatch = z.infer<typeof DataFieldPatchSchema>;
export type ApiServerDraft = z.infer<typeof ApiServerDraftSchema>;
export type ApiEndpointDraft = z.infer<typeof ApiEndpointDraftSchema>;
export type VariableDefinition = z.infer<typeof VariableDefinitionSchema>;

export const DATA_OP_KINDS = DataOpSchema.options.map(
  (option) => option.shape.op.value,
) as readonly DataOpKind[];

/**
 * 사람 UI 전용 — ADR-213 tool 스키마에서 제외 (`dataChangeJsonSchema({ excludeOps })`).
 *
 * `define_variable` (ADR-214) 은 삭제 (`definition: null`) 가 같은 op 라 분리 노출이 불가하고,
 * 변수의 AI 쓰기 경로는 ADR-214 범위 밖 (ADR-213 후속 판정 — `list_variables` 읽기부터) 이라
 * 전체를 사람 전용으로 둔다.
 */
export const HUMAN_ONLY_DATA_OPS: readonly DataOpKind[] = [
  "delete_collection",
  "remove_field",
  "remove_rows",
  // 행 전체를 갈아 끼운다 — 빈 목록이면 `remove_rows` 와 같다. 쓰는 곳은 사람의 파일 가져오기뿐.
  "replace_rows",
  "delete_endpoint",
  "delete_api_server",
  "define_variable",
  // ADR-218 — 실행 정책은 사람 UI(Settings 데이터 소스) 전용. AI 자동 폴링 설정 차단.
  "set_execution_policy",
];

/** 적용기 내부 (inverse) 전용 필드 — tool 입력 스키마에서 뺀다 (ADR-213 HC2). */
export const INTERNAL_DATA_OP_FIELDS: Readonly<
  Record<string, readonly string[]>
> = {
  bind_element: ["restore"],
};

export const DATA_CHANGE_ORIGINS = ["user", "import", "ai", "agent"] as const;
export type DataChangeOrigin = (typeof DATA_CHANGE_ORIGINS)[number];

export const DataChangeSchema = z.object({
  ops: z.array(DataOpSchema).min(1),
  origin: z.enum(DATA_CHANGE_ORIGINS),
  label: z.string().optional(),
});

export type DataChange = z.infer<typeof DataChangeSchema>;

export function parseDataChange(input: unknown): DataChange {
  return DataChangeSchema.parse(input);
}

/**
 * JSON Schema (draft 2020-12) — zod 스키마에서 생성. `excludeOps` 로 tool 에 노출하지
 * 않을 op 를 뺀 변형을 만든다 (ADR-213: `HUMAN_ONLY_DATA_OPS` 제외). `omitOrigin` 은
 * 모델 대면 변형 — origin 은 executor 가 stamp 한다 (HC2). `omitFields` 는 op 별 내부
 * 필드 (`INTERNAL_DATA_OP_FIELDS`) 를 뺀다.
 */
export function dataChangeJsonSchema(options?: {
  excludeOps?: readonly DataOpKind[];
  omitOrigin?: boolean;
  omitFields?: Readonly<Record<string, readonly string[]>>;
}): Record<string, unknown> {
  const exclude = new Set(options?.excludeOps ?? []);
  const omitFields = options?.omitFields ?? {};
  const ops = DataOpSchema.options
    .filter((option) => !exclude.has(option.shape.op.value))
    .map((option) => {
      const fields = omitFields[option.shape.op.value];
      if (!fields || fields.length === 0) return option;
      const mask = Object.fromEntries(fields.map((f) => [f, true as const]));
      return (option as z.ZodObject<z.ZodRawShape>).omit(mask as never);
    });
  const schema = z.object({
    ops: z.array(z.discriminatedUnion("op", ops as never)).min(1),
    ...(options?.omitOrigin ? {} : { origin: z.enum(DATA_CHANGE_ORIGINS) }),
    label: z.string().optional(),
  });
  return z.toJSONSchema(schema) as Record<string, unknown>;
}

/**
 * 모델 대면 `propose_data_change` 입력 스키마 — 사람 전용 op 제외 · origin 없음 · 내부
 * 필드 없음. Anthropic / Ollama 어댑터가 같은 이 파생을 쓰고 executor 만 origin 을 stamp 한다.
 */
export function modelFacingDataChangeJsonSchema(): Record<string, unknown> {
  return dataChangeJsonSchema({
    excludeOps: HUMAN_ONLY_DATA_OPS,
    omitOrigin: true,
    omitFields: INTERNAL_DATA_OP_FIELDS,
  });
}
