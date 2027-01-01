/**
 * DataTableCreator - DataTable 생성 패널 컴포넌트
 *
 * ADR-212 Phase 1 (Main 아트보드) — 이름 + "시작 방법" 6 진입: 빈 테이블 · 프리셋 · 붙여넣기 ·
 * CSV / JSON · API 에서 · AI 로 설명. 붙여넣기 · 파일은 규칙 파서 (`parsePastedRows` ·
 * Papa.parse · JSON) 가 행을 읽고 `detectColumns` 가 스키마를 잡아 미리보기 뒤 만든다.
 * "API 에서" 는 API 생성 패널로, "AI 로 설명" 은 AI 패널 입력창에 초안을 넣고 넘긴다
 * (ADR-213 `create_table_from_description` — 전송은 사용자).
 *
 * 쓰기는 전부 `createDataTable` (152 적용기 wrapper, HC1). 생성 결과는 `role=status`.
 *
 * Preset 카테고리는 탭이 아니라 **카테고리당 Section** 이다. 패널 폭(387px)에 5개 라벨이
 * 들어가지 않아 탭 줄이 가로 스크롤되면서 2개가 상시 숨는 문제가 있었고, 같은 일을 하는
 * ComponentList(카테고리별 컴포넌트 팔레트)가 이미 Section 계열이다.
 *
 * @see presets/dataTablePresets.ts (카탈로그) · @composition/sample-data (생성기, ADR-220) — DATATABLE_PRESET_SYSTEM.md 는 없다 (stale 참조 정리 2026-09-16)
 */

import { apiServerAt } from "../../../../utils/data/apiServer";
import type { IntakeSource } from "../../../../../../../packages/shared/src/collections/intake/normalizeRows";
import { CATALOG_COLLECTION_ROW_LIMIT } from "../../../../../../../packages/shared/src/catalog/document/types";
import { intakeRows } from "../utils/intakeRows";
import {
  ArrowLeftRight,
  BadgeCheck,
  BookUser,
  Building2,
  ChefHat,
  Contact,
  Cpu,
  CreditCard,
  Database,
  Factory,
  FileText,
  FileUp,
  Folder,
  Globe,
  Image,
  Key,
  Layers,
  LayoutTemplate,
  ListChecks,
  Lock,
  Mail,
  MessageSquare,
  Newspaper,
  Package,
  Quote,
  Receipt,
  Settings,
  ShoppingBasket,
  ShoppingCart,
  Sparkles,
  Star,
  Table2,
  Tag,
  User,
  Users,
  Wrench,
  X,
  Braces,
} from "lucide-react";
import Papa from "papaparse";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { chunkLazy } from "../../../../../../../packages/shared/src/chunk/chunkLazy";
import { PartBoundary } from "../../../components/feedback/PartBoundary";
import { Button } from "react-aria-components/Button";
import { DropZone } from "react-aria-components/DropZone";
import { FileTrigger } from "react-aria-components/FileTrigger";
import { isFileDropItem } from "react-aria-components/useDrop";
import { Radio, RadioGroup } from "react-aria-components/RadioGroup";
import { useDataTableI18n } from "../useDataTableI18n";
import { Section } from "../../../components/panel/Section";
import { PropertyCheckbox } from "../../../components/property/PropertyCheckbox";
import { PropertyFieldset } from "../../../components/property/PropertyFieldset";
import { PropertyNumberInput } from "../../../components/property/PropertyNumberInput";
import { ACTION_ICONS } from "../../../config/actionIcons";
import { setPanelWorkspacePanelVisibility } from "../../../layout/panelWorkspaceVisibility";
import { useDataStore } from "../../../stores/data";
import { globalToast } from "../../../stores/toast";
import { setAiComposerDraft } from "../../ai/aiComposerDraft";
import { getPresetsByCategory } from "../presets/dataTablePresets";
import { presetName } from "../presets/presetNames";
import { resolvePresetTranslate } from "../presets/presetStrings";
import type { DataTablePreset } from "../presets/types";
import {
  PRESET_CATEGORIES,
  resolvePresetSchema,
  type PresetTranslate,
} from "../presets/types";
import { withPresetHierarchy } from "../utils/hierarchyDeclaration";
import { withKeyField, withOwnTable } from "../utils/ownTableReference";
import { announceDataPanelStatus } from "../stores/dataPanelStatusStore";
import { useDataTableEditorStore } from "../stores/dataTableEditorStore";
import type { QuickConnectTarget } from "../types/editorTypes";
import { useQuickConnectHost } from "../usage/quickConnectHost";
import {
  applyColumnChoice,
  columnsToSchema,
  detectColumns,
} from "../utils/columnDetector";
import type { ColumnChoice } from "../utils/encodingChoices";
import {
  applyImportSuggestion,
  importPlanOfColumns,
  importSuggestions,
} from "../utils/importSuggestions";
import { ColumnIntakeTable } from "./ColumnIntakeTable";
import {
  SchemaImportSection,
  type SchemaImportDraft,
} from "./SchemaImportSection";
import { parsePastedRows, pastedRowsSource } from "../utils/pasteRows";
import {
  targetHasBinding,
  unmatchedColumnKeys,
  type QuickConnectMade,
  type QuickConnectPrecheck,
} from "../utils/quickConnectPlan";
import { ToggleButton } from "react-aria-components/ToggleButton";
import { Input } from "react-aria-components/Input";
import { TextArea } from "react-aria-components/TextArea";
import type { DataTableCreate } from "../../../../types/builder/data.types";
import type { SampleWorldDraft } from "./SampleWorldSection";
import "./DataTableCreator.css";
import { iconEditProps, iconProps } from "../../../../utils/ui/uiConstants";

// ============================================
// Icon Mapping
// ============================================

const iconMap: Record<string, React.ComponentType<{ size?: number }>> = {
  User,
  Key,
  Lock,
  Mail,
  Building2,
  Layers,
  Folder,
  Package,
  Tag,
  ShoppingCart,
  Cpu,
  Wrench,
  FileText,
  Users,
  Database,
  Settings,
  Factory,
  Contact,
  Newspaper,
  CreditCard,
  Image,
  BookUser,
  BadgeCheck,
  ShoppingBasket,
  Star,
  MessageSquare,
  ListChecks,
  ChefHat,
  Quote,
  ArrowLeftRight,
  Receipt,
};

// ============================================
// Types
// ============================================

// ADR-355 — the sample worlds' definitions are large: read when the samples are shown.
const SampleWorldSection = chunkLazy(() => import("./SampleWorldSection"));

export type CreatorMethod =
  "empty" | "preset" | "paste" | "file" | "schema" | "api" | "ai";

const METHODS: {
  id: CreatorMethod;
  labelKey: string;
  label: string;
  icon: typeof Table2;
}[] = [
  { id: "empty", labelKey: "methodEmpty", label: "Empty table", icon: Table2 },
  {
    id: "preset",
    labelKey: "methodPreset",
    label: "Preset",
    icon: LayoutTemplate,
  },
  {
    id: "paste",
    labelKey: "methodPaste",
    label: "Paste",
    icon: ACTION_ICONS.paste,
  },
  { id: "file", labelKey: "methodFile", label: "CSV / JSON", icon: FileUp },
  // ADR-313 Decision 7 — an api-docs (OpenAPI) · JSON Schema file → the table's columns (no network).
  { id: "schema", labelKey: "methodSchema", label: "Schema", icon: Braces },
  { id: "api", labelKey: "methodApi", label: "From API", icon: Globe },
  { id: "ai", labelKey: "methodAi", label: "Describe to AI", icon: Sparkles },
];

interface DataTableCreatorProps {
  projectId: string;
  onClose: () => void;
  /** 열릴 때의 시작 방법 (기본 프리셋 — 종전 탭 기본값 유지) */
  initialMethod?: CreatorMethod;
  /**
   * ADR-013 — Properties Data 행에서 열렸을 때의 연결 대상. 있으면 empty/preset/paste/file 은
   * 생성 + 대상 연결을 `createAndBindDataTable` 1회 (History 1) 로 끝낸다. API/AI 인계는
   * 연결 모드 미지원 — 사유를 표시하고 사용자가 「연결 없이 계속」 을 눌러야 일반 생성으로
   * 넘어간다 (문맥을 조용히 버리지 않는다). 일반 Data 패널에서 열면 undefined.
   */
  connect?: QuickConnectTarget;
}

/** 실행 직전 검증 실패 → 사용자 문구 키 (무변경 중단) */
const PRECHECK_MESSAGE_KEY: Record<
  Exclude<QuickConnectPrecheck, { ok: true }>["reason"],
  string
> = {
  missing: "connectTargetMissing",
  context: "connectTargetContext",
  "binding-changed": "connectBindingChanged",
};

/** The column a new table's rows are keyed by: the one chosen, else the one read as the key. */
function ownKeyColumn(
  columns: readonly { key: string }[],
  chosen: string | null,
): string | undefined {
  return (
    chosen ??
    ["id", "key", "value"].find((key) =>
      columns.some((column) => column.key === key),
    )
  );
}

/** 붙여넣기 · 파일에서 읽은 행 + 감지 스키마 (미리보기 · 생성 입력) */
interface ImportedRows {
  rows: Record<string, unknown>[];
  format: string;
  /** ADR-313 — the source kind the input told (JSON · CSV / tab text). */
  source: IntakeSource;
}

function rowsFromFileText(name: string, text: string): ImportedRows | null {
  const trimmed = text.trim();
  if (trimmed === "") return null;
  if (/\.json$/i.test(name) || /^[[{]/.test(trimmed)) {
    const parsed = parsePastedRows(trimmed);
    return parsed.ok
      ? { rows: parsed.rows, format: "json", source: "json" }
      : null;
  }
  // (ADR-313 §2.3 — a CSV cell has no type: kept as text, the column's type is detected.)
  const result = Papa.parse<Record<string, unknown>>(trimmed, {
    header: true,
    skipEmptyLines: true,
  });
  if (!result.data.length) return null;
  return { rows: result.data, format: "csv", source: "text" };
}

// ============================================
// Component
// ============================================

export function DataTableCreator({
  projectId,
  onClose,
  initialMethod = "preset",
  connect,
}: DataTableCreatorProps) {
  const { localize, t, i18n } = useDataTableI18n();
  /** preset 문구 해소기 — preset 카탈로그 (lazy 표), locale 은 provider 의 것 (밖이면 en) */
  const locale = i18n?.locale;
  const tr = useMemo<PresetTranslate>(
    () => resolvePresetTranslate(locale),
    [locale],
  );
  const createDataTable = useDataStore((state) => state.createDataTable);
  const applyDataChange = useDataStore((state) => state.applyDataChange);
  // ADR-313 — the 「Schema」 method's draft (columns · key · endpoint draft).
  const [schemaDraft, setSchemaDraft] = useState<SchemaImportDraft | null>(
    null,
  );
  const openApiCreator = useDataTableEditorStore(
    (state) => state.openApiCreator,
  );
  const openTableEditor = useDataTableEditorStore(
    (state) => state.openTableEditor,
  );

  const [method, setMethod] = useState<CreatorMethod>(initialMethod);
  const [tableName, setTableName] = useState("");
  // preset
  const [selectedPreset, setSelectedPreset] = useState<DataTablePreset | null>(
    null,
  );
  // ADR-355 — a world's models instead of one preset; another `worldCleared` lets them go.
  const [worldDraft, setWorldDraft] = useState<SampleWorldDraft | null>(null);
  const [worldCleared, setWorldCleared] = useState(0);
  const handleWorldDraft = useCallback((draft: SampleWorldDraft | null) => {
    setWorldDraft(draft);
    if (draft) setSelectedPreset(null);
  }, []);
  const [sampleCount, setSampleCount] = useState(10);
  // 생성 조건 (randomuser `?seed=` · mockaroo Blank %) — preset 에만
  const [seed, setSeed] = useState("");
  const [blankPercent, setBlankPercent] = useState(0);
  // 개발용 — 최악 데이터 (`/evaluate` §최악 데이터 점검). production 에서는 보이지 않는다
  const [worstCase, setWorstCase] = useState(false);
  // paste · file
  const [pasteText, setPasteText] = useState("");
  const [fileRows, setFileRows] = useState<
    (ImportedRows & { fileName: string }) | null
  >(null);
  // ai
  const [aiDescription, setAiDescription] = useState("");
  // 처리 중 중복 실행 차단 (연속 클릭) — 저장 await 동안 버튼을 잠근다
  const [isSubmitting, setIsSubmitting] = useState(false);
  // ADR-013 §4 — Table 재연결: 기존 컬럼은 보존이 기본, 전면 교체는 명시적 선택.
  // ADR-277 (사용자 결정 3): binding 이 없던 Table 의 첫 연결은 열을 schema 로 교체한다 — 스위치
  //   대신 안내만 (starter 열 Name · Type · Status 의 key 는 schema 와 맞지 않아 칸이 빈다).
  const [replaceColumns, setReplaceColumns] = useState(false);
  const firstConnect = connect != null && !targetHasBinding(connect);
  const quickConnect = useQuickConnectHost();
  const columnPlan = useMemo(
    () => (connect ? quickConnect.planColumns(connect) : null),
    [connect, quickConnect],
  );
  // 요청 수명 — 닫기/모드 교체로 언마운트된 뒤 도착한 완료 응답이 패널 상태를 덮지 않게
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const handlePresetSelect = useCallback((preset: DataTablePreset) => {
    setSelectedPreset(preset);
    setSampleCount(preset.defaultSampleCount);
    setWorldDraft(null);
    setWorldCleared((count) => count + 1);
  }, []);

  /** 붙여넣기 · 파일의 현재 입력 → 원본 행 + 원본 종류 */
  const importedSource = useMemo(() => {
    let source: ImportedRows | null = null;
    if (method === "paste") {
      const parsed = parsePastedRows(pasteText);
      source = parsed.ok
        ? {
            rows: parsed.rows,
            format: parsed.format,
            source: pastedRowsSource(parsed.format),
          }
        : null;
    } else if (method === "file") {
      source = fileRows;
    }
    return source;
  }, [method, pasteText, fileRows]);
  /** ADR-313 §2.5 — the detected columns (types · candidates · key candidates). */
  const detected = useMemo(
    () =>
      importedSource
        ? detectColumns(importedSource.rows, importedSource.source)
        : [],
    [importedSource],
  );
  // ADR-313 Decision 7 — the preview's choices (a candidate is never applied by itself) and the key
  // field, fresh for each input.
  const [choices, setChoices] = useState<Record<string, ColumnChoice>>({});
  const [keyColumn, setKeyColumn] = useState<string | null>(null);
  // (The name rules' suggestions — the same judgment and the same choice as the schema file and the
  // existing table's import; nothing is linked before the author takes it.)
  const [accepted, setAccepted] = useState<Record<string, string>>({});
  const collections = useDataStore((state) => state.collections);
  const ownKey = ownKeyColumn(detected, keyColumn);
  const suggestions = useMemo(
    () =>
      importedSource
        ? importSuggestions(
            importPlanOfColumns(
              detected,
              importedSource.rows,
              importedSource.source,
            ),
            [...collections.values()].filter(
              (target) => target.system !== "pages",
            ),
            ownKey
              ? { keyColumn: ownKey, keyFieldId: ownKey, collectionId: "" }
              : undefined,
          )
        : [],
    [importedSource, detected, collections, ownKey],
  );
  const [choicesOf, setChoicesOf] = useState(detected);
  if (choicesOf !== detected) {
    setChoicesOf(detected);
    setChoices({});
    setAccepted({});
    setKeyColumn(null);
  }
  /** The schema with the choices and the rows read by it (the preview and the create see the same). */
  const imported = useMemo(() => {
    if (!importedSource) return null;
    const schema = columnsToSchema(
      detected.map((column) => applyColumnChoice(column, choices[column.key])),
    );
    // (ADR-313 Decision 4 — the rows stored are the schema's values, read by the source kind's rule;
    // the key field is counted by the column key until the fields get their ids on create.)
    const intake = intakeRows(
      importedSource.rows,
      schema.map((field) => ({ ...field, id: field.key })),
      importedSource.source,
      keyColumn ?? undefined,
    );
    return {
      ...importedSource,
      // (The accepted suggestions are applied after the rows were read — by the column's own type.)
      schema: schema.map((field) =>
        applyImportSuggestion(
          field,
          suggestions.find(
            (item) =>
              item.sourceKey === field.key && item.id === accepted[field.key],
          ),
        ),
      ),
      rows: intake.rows as Record<string, unknown>[],
      report: intake.report,
    };
  }, [importedSource, detected, choices, keyColumn, suggestions, accepted]);

  const readImportFile = useCallback(
    (file: File) => {
      file
        .text()
        .then((text) => {
          const rows = rowsFromFileText(file.name, text);
          setFileRows(rows ? { ...rows, fileName: file.name } : null);
          if (!rows) {
            globalToast.error(
              localize("fileUnreadable", "Could not read rows."),
            );
          }
          if (!tableName.trim()) {
            setTableName(file.name.replace(/\.[^.]+$/, ""));
          }
        })
        .catch((error) => {
          console.error("파일 읽기 실패:", error);
        });
    },
    [tableName, localize],
  );

  const canCreate = (() => {
    switch (method) {
      case "empty":
        return true;
      case "preset":
        return selectedPreset !== null || worldDraft !== null;
      case "paste":
      case "file":
        return imported !== null && imported.rows.length > 0;
      case "schema":
        return schemaDraft !== null;
      case "api":
        return true;
      case "ai":
        return aiDescription.trim().length > 0;
    }
  })();

  /**
   * 연결 모드 — 만들기와 연결 한 step (ADR-013). 실행 직전 대상 · 문맥 · 바인딩 무변경을 보고 하나라도 어긋나면 아무것도
   * 만들지 않는다. 연결된 표를 돌려준다 (undefined = 알리고 멈췄다).
   */
  const connectNow = useCallback(
    async (
      run: { input: DataTableCreate } | { make: () => QuickConnectMade },
    ) => {
      if (!connect) return undefined;
      const precheck = quickConnect.precheck(connect, projectId);
      if (!precheck.ok) {
        globalToast.error(localize(PRECHECK_MESSAGE_KEY[precheck.reason], ""));
        return undefined;
      }
      const table = await quickConnect.execute({
        ...run,
        target: connect,
        projectId,
        replaceColumns,
      });
      if (!mountedRef.current) return undefined;
      if (!quickConnect.readBack(connect.elementId, table.id)) {
        // 적용기는 성공했는데 대상이 새 collection 을 가리키지 않는다 — 성공으로 알리지 않는다
        globalToast.error(localize("connectReadBackFailed", ""));
        return undefined;
      }
      announceDataPanelStatus(
        t(
          // (The tables as they were when this began.)
          "make" in run && collections.has(table.id)
            ? "tableConnected"
            : "tableCreatedAndConnected",
          { name: table.name, target: connect.elementLabel },
        ),
        { tone: "success" },
      );
      return table;
    },
    [
      connect,
      quickConnect,
      projectId,
      replaceColumns,
      collections,
      localize,
      t,
    ],
  );

  // 생성 핸들러
  const handleCreate = useCallback(async () => {
    if (isSubmitting) return;
    try {
      if (method === "api") {
        // 연결 모드에서는 「연결 없이 계속」 — 일반 생성으로 명시적 전환 (자동 연결 없음)
        openApiCreator(projectId);
        return;
      }
      if (method === "ai") {
        const name = tableName.trim();
        setAiComposerDraft(
          t("aiDraft", { name: name || "", description: aiDescription.trim() }),
        );
        setPanelWorkspacePanelVisibility("ai", true);
        onClose();
        return;
      }
      if (method === "preset" && worldDraft && connect) {
        setIsSubmitting(true);
        const table = await connectNow({
          make: () => worldDraft.build().connection!,
        });
        if (table) openTableEditor(table.id);
        return;
      }
      if (method === "preset" && worldDraft) {
        setIsSubmitting(true);
        // (Made from the document now, and again if it changed while the formula engine loaded.)
        let made = worldDraft.build().made;
        const change = () => ({
          change: { ops: made.ops, origin: "user" as const },
        });
        await applyDataChange(change().change, {
          rebuild: () => {
            made = worldDraft.build().made;
            return change();
          },
        });
        if (!mountedRef.current) return;
        const tables = Object.values(made.tables);
        announceDataPanelStatus(
          t("worldCreated", {
            count: tables.filter((table) => table.created).length,
          }),
          { tone: "success" },
        );
        openTableEditor(made.tables[worldDraft.firstTable]!.collectionId);
        return;
      }
      // 생성 입력 — 방법별 draft 하나로 정규화 (일반 생성과 연결 모드가 같은 값을 쓴다)
      let draft:
        | {
            name: string;
            schema: ReturnType<typeof resolvePresetSchema>;
            mockData: Record<string, unknown>[];
            keyField?: string;
          }
        | undefined;
      if (method === "empty") {
        draft = {
          name: tableName.trim() || localize("newTable", "New Table"),
          // Main 아트보드 — id 필드 하나로 시작, 나머지는 격자에서
          schema: [{ key: "id", type: "string", required: true }],
          mockData: [],
        };
      } else if (method === "preset" && selectedPreset) {
        // 여기서 해소한 문구가 사용자 테이블에 굳는다 — 이후에는 사용자
        // 데이터라 다시 번역하지 않는다 (presets/types.ts `PresetTranslate`).
        const sampleData = selectedPreset.generateSampleData(sampleCount, tr, {
          seed: seed.trim() || undefined,
          blankRate: blankPercent / 100,
          worstCase,
        });
        draft = {
          name: tableName.trim() || presetName(selectedPreset, locale),
          ...withPresetHierarchy(
            resolvePresetSchema(selectedPreset.schema, tr),
            selectedPreset.hierarchy,
          ),
          mockData: sampleData,
        };
      } else if ((method === "paste" || method === "file") && imported) {
        draft = {
          name:
            tableName.trim() ||
            (method === "file" && fileRows
              ? fileRows.fileName.replace(/\.[^.]+$/, "")
              : localize("newTable", "New Table")),
          // (ADR-313 — the fields get their ids here so the key field can name one.)
          ...withKeyField(imported.schema, keyColumn),
          mockData: imported.rows,
        };
      }
      if (method === "schema" && schemaDraft) {
        const name = tableName.trim() || localize("newTable", "New Table");
        const withIds = withKeyField(schemaDraft.schema, schemaDraft.keyColumn);
        if (schemaDraft.endpoint && !connect) {
          // (사용자 결정 2 — the table and its API definition in one change; nothing runs.)
          setIsSubmitting(true);
          const id = crypto.randomUUID();
          // (ADR-356 — the document's server: the project's with that address, else a new one.)
          const { baseUrl, ...endpoint } = schemaDraft.endpoint;
          const server = apiServerAt(baseUrl, [
            ...useDataStore.getState().apiServers.values(),
          ]);
          await applyDataChange({
            ops: [
              ...(server.create
                ? [{ op: "define_api_server" as const, server: server.create }]
                : []),
              {
                op: "create_collection",
                id,
                projectId,
                name,
                schema: withOwnTable(withIds.schema, id),
                rows: [],
                source: "api",
                ...(withIds.keyField ? { keyField: withIds.keyField } : {}),
              },
              { op: "set_source", collectionId: id, source: "api" },
              {
                op: "define_endpoint",
                endpoint: {
                  ...endpoint,
                  server: server.key,
                  name: endpoint.name || name,
                  headers: [],
                  bodyType: "none",
                  targetCollectionId: id,
                },
              },
            ],
            origin: "user",
          });
          if (!mountedRef.current) return;
          announceDataPanelStatus(t("tableCreated", { name }), {
            tone: "success",
          });
          openTableEditor(id);
          return;
        }
        draft = { name, ...withIds, mockData: [] };
      }
      if (!draft) {
        onClose();
        return;
      }
      const input = { ...draft, project_id: projectId, useMockData: true };
      setIsSubmitting(true);
      const created = connect
        ? await connectNow({ input })
        : await createDataTable(input);
      if (!created || !mountedRef.current) return;
      if (!connect)
        announceDataPanelStatus(t("tableCreated", { name: created.name }), {
          tone: "success",
        });
      // 만들면 이 자리가 편집기로 바뀐다 (Main 아트보드)
      openTableEditor(created.id);
    } catch (error) {
      console.error("DataTable 생성 실패:", error);
      if (!mountedRef.current) return;
      globalToast.error(
        t("createFailed", {
          message: worldDraft?.explain(error) ?? (error as Error).message,
        }),
      );
    } finally {
      if (mountedRef.current) setIsSubmitting(false);
    }
  }, [
    isSubmitting,
    method,
    tableName,
    selectedPreset,
    worldDraft,
    sampleCount,
    seed,
    blankPercent,
    worstCase,
    imported,
    keyColumn,
    schemaDraft,
    applyDataChange,
    fileRows,
    aiDescription,
    projectId,
    connect,
    connectNow,
    createDataTable,
    openApiCreator,
    openTableEditor,
    onClose,
    locale,
    tr,

    localize,
    t,
  ]);

  // 아이콘 렌더링 헬퍼
  const renderIcon = (iconName: string, size = 20) => {
    const IconComponent = iconMap[iconName];
    return IconComponent ? (
      <IconComponent size={size} />
    ) : (
      <Database size={size} />
    );
  };

  const previewFields = imported?.schema ?? [];
  // 현재 입력이 만들 schema (컬럼 대조 표시용) — preset 은 라벨 해소 전 key 만 필요
  const draftSchemaForPlan: readonly { key: string }[] | null =
    method === "preset" && selectedPreset
      ? selectedPreset.schema
      : method === "preset" && worldDraft
        ? worldDraft.fields
        : method === "paste" || method === "file"
          ? (imported?.schema ?? null)
          : method === "empty"
            ? [{ key: "id" }]
            : null;

  return (
    <div className="datatable-creator" data-method={method}>
      <div className="datatable-creator-body">
        <Section
          id="table-creator"
          title={localize("table", "Table")}
          collapsible={false}
        >
          {/* (A world names its own tables.) */}
          {!(method === "preset" && worldDraft) && (
            <>
              <PropertyFieldset legend={localize("tableName", "Table Name")}>
                <Input
                  className="react-aria-Input"
                  type="text"
                  value={tableName}
                  onChange={(e) => setTableName(e.target.value)}
                  placeholder={localize("newTable", "New Table")}
                  aria-label={localize("tableName", "Table Name")}
                />
              </PropertyFieldset>
              <p className="creator-form-hint">
                {localize(
                  "tableNameHint",
                  "Display name. Bindings reference the id, so you can rename it later.",
                )}
              </p>
            </>
          )}
          {connect && (
            <p
              className="creator-form-hint creator-connect-target"
              role="note"
              data-connect-target={connect.elementId}
            >
              {t("connectTarget", { name: connect.elementLabel })}
            </p>
          )}
          {/* Table 첫 연결 (ADR-277) — 기존 열 (starter) 은 schema 열로 교체된다: 안내만 */}
          {connect &&
            columnPlan &&
            columnPlan.existing.length > 0 &&
            firstConnect && (
              <p
                className="creator-form-hint"
                role="note"
                data-column-plan
                data-column-mode="replace"
              >
                {t("connectColumnsReplacedFirst", {
                  count: columnPlan.existing.length,
                  keys: columnPlan.existing.map((c) => c.key).join(", "),
                })}
              </p>
            )}
          {/* Table 재연결 — 기존 컬럼 보존 (기본) · 새 schema 와 어긋나는 key 표시 · 교체는 명시적 */}
          {connect &&
            columnPlan &&
            columnPlan.existing.length > 0 &&
            !firstConnect && (
              <>
                <p className="creator-form-hint" role="note" data-column-plan>
                  {t("connectColumnsKept", {
                    count: columnPlan.existing.length,
                  })}
                  {draftSchemaForPlan &&
                    unmatchedColumnKeys(columnPlan, draftSchemaForPlan).length >
                      0 &&
                    ` ${t("connectColumnsUnmatched", {
                      keys: unmatchedColumnKeys(
                        columnPlan,
                        draftSchemaForPlan,
                      ).join(", "),
                    })}`}
                </p>
                <PropertyCheckbox
                  label={localize(
                    "connectReplaceColumns",
                    "Replace columns with the new schema",
                  )}
                  isSelected={replaceColumns}
                  onChange={setReplaceColumns}
                />
              </>
            )}
          {/* legend 「Start from」 + 방법 격자. 이름은 legend가 준다. */}
          <fieldset className="properties-aria creator-start-from">
            <legend className="fieldset-legend">
              {localize("startMethod", "How to start")}
            </legend>
            <RadioGroup
              className="creator-methods"
              aria-label={localize("startMethod", "How to start")}
              value={method}
              onChange={(value) => setMethod(value as CreatorMethod)}
              orientation="horizontal"
            >
              {METHODS.map((entry) => {
                const label = localize(entry.labelKey, entry.label);
                return (
                  <Radio
                    key={entry.id}
                    value={entry.id}
                    className="creator-method"
                    data-method={entry.id}
                  >
                    <entry.icon size={iconProps.size} />
                    <span title={label}>{label}</span>
                  </Radio>
                );
              })}
            </RadioGroup>
          </fieldset>
        </Section>

        {method === "empty" && (
          <Section
            id="creator-empty"
            title={localize("methodEmpty", "Empty table")}
            collapsible={false}
          >
            <p className="creator-form-hint">
              {localize(
                "emptyTableHint",
                "Starts with a single id field. The editor opens right away so you can add fields in the grid.",
              )}
            </p>
          </Section>
        )}

        {method === "preset" && (
          // 카테고리는 절 헤더 32 가 아니라 절 하나 안의 그룹 (legend 18 + 카운트) — 종전
          //   카테고리마다 절 32 + 카드 144 가 15 preset 에 1,000px
          <>
            <PartBoundary>
              <SampleWorldSection
                cleared={worldCleared}
                connect={connect}
                onDraft={handleWorldDraft}
              />
            </PartBoundary>
            <Section
              id="creator-presets"
              title={localize("methodPreset", "Preset")}
              className="creator-preset-section"
              collapsible={false}
            >
              {PRESET_CATEGORIES.map((cat) => {
                const presets = getPresetsByCategory(cat.id);
                const categoryName = presetName(cat, locale);
                if (presets.length === 0) return null;
                return (
                  <div key={cat.id} className="list-subgroup">
                    <div className="list-subgroup-header">
                      <span className="list-subgroup-title">
                        {categoryName}
                      </span>
                      <span className="list-subgroup-count">
                        {presets.length}
                      </span>
                    </div>
                    <div
                      className="list-group"
                      role="group"
                      aria-label={categoryName}
                    >
                      {presets.map((preset) => (
                        <ToggleButton
                          key={preset.id}
                          className={`list-item preset-card ${
                            selectedPreset?.id === preset.id ? "selected" : ""
                          }`}
                          isSelected={selectedPreset?.id === preset.id}
                          onPress={() => handlePresetSelect(preset)}
                        >
                          <div className="list-item-icon">
                            {renderIcon(preset.icon, 16)}
                          </div>
                          <div className="list-item-meta">
                            {t("presetFields", { count: preset.schema.length })}
                          </div>
                          <div className="list-item-name">
                            {presetName(preset, locale)}
                          </div>
                          <div className="list-item-desc">
                            {tr(preset.descriptionKey)}
                          </div>
                        </ToggleButton>
                      ))}
                    </div>
                  </div>
                );
              })}
            </Section>
          </>
        )}

        {method === "paste" && (
          <Section
            id="creator-paste"
            title={localize("methodPaste", "Paste")}
            collapsible={false}
          >
            <PropertyFieldset
              legend={localize("pasteRows", "Paste rows")}
              className="creator-paste-field"
            >
              <TextArea
                className="react-aria-TextArea"
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
                rows={6}
                aria-label={localize("pasteRows", "Paste rows")}
                placeholder={localize(
                  "pastePlaceholder",
                  "JSON array, or tab/comma separated rows with a header line",
                )}
              />
            </PropertyFieldset>
            {pasteText.trim() && !imported ? (
              <p className="creator-form-hint" role="note">
                {localize(
                  "pasteNotTabular",
                  "Could not read rows. Paste a JSON array or a header line plus rows.",
                )}
              </p>
            ) : null}
          </Section>
        )}

        {method === "schema" && (
          <SchemaImportSection
            dt={(key, params) => t(key, params)}
            tableName={tableName}
            onDraft={setSchemaDraft}
          />
        )}

        {method === "file" && (
          <Section
            id="creator-file"
            title={localize("methodFile", "CSV / JSON")}
            collapsible={false}
          >
            {/* RAC DropZone (끌어 놓기) + FileTrigger (파일 선택 창) — 영역 전체가 여는 버튼, 120 점선
                상자 (글꼴 업로드 · Image fill 과 같은 어법) */}
            <DropZone
              className="creator-dropzone"
              aria-label={localize("chooseFile", "Choose a CSV or JSON file")}
              getDropOperation={() => "copy"}
              onDrop={async (event) => {
                const item = event.items.find(isFileDropItem);
                if (item) readImportFile(await item.getFile());
              }}
            >
              <FileTrigger
                acceptedFileTypes={[
                  ".csv",
                  ".json",
                  "text/csv",
                  "application/json",
                ]}
                onSelect={(files) => {
                  const file = files?.[0];
                  if (file) readImportFile(file);
                }}
              >
                <Button className="creator-dropzone__button">
                  <FileUp size={20} />
                  <span>
                    {localize(
                      "dropFileHint",
                      "Drop a CSV or JSON file, or click",
                    )}
                  </span>
                </Button>
              </FileTrigger>
            </DropZone>
            {fileRows ? (
              <div className="creator-file-row">
                <span className="creator-file-row__name">
                  {fileRows.fileName}
                </span>
                <span className="creator-file-row__meta">
                  {fileRows.rows.length} ×{" "}
                  {Object.keys(fileRows.rows[0] ?? {}).length}
                </span>
                <Button
                  className="creator-file-row__clear"
                  aria-label={localize("clearFile", "Remove file")}
                  onPress={() => setFileRows(null)}
                >
                  <X size={iconEditProps.size} />
                </Button>
              </div>
            ) : null}
          </Section>
        )}

        {method === "api" && (
          <Section
            id="creator-api"
            title={localize("methodApi", "From API")}
            collapsible={false}
          >
            <p className="creator-form-hint">
              {localize(
                "apiMethodHint",
                "Opens the new API panel. After the first run, save the response as a table from the Schema tab.",
              )}
            </p>
            {connect && (
              <p className="creator-form-hint" role="note">
                {t("connectHandoffUnsupported", { name: connect.elementLabel })}
              </p>
            )}
          </Section>
        )}

        {method === "ai" && (
          <Section
            id="creator-ai"
            title={localize("methodAi", "Describe to AI")}
            collapsible={false}
          >
            <PropertyFieldset
              legend={localize("aiDescription", "Describe the table")}
              className="creator-paste-field"
            >
              <TextArea
                className="react-aria-TextArea"
                value={aiDescription}
                onChange={(e) => setAiDescription(e.target.value)}
                rows={4}
                aria-label={localize("aiDescription", "Describe the table")}
                placeholder={localize(
                  "aiPlaceholder",
                  "e.g. blog posts with title, author, tags and a published date",
                )}
              />
            </PropertyFieldset>
            <p className="creator-form-hint">
              {localize(
                "aiMethodHint",
                "The AI proposes a schema and sample rows; you review the diff before anything is created.",
              )}
            </p>
            {connect && (
              <p className="creator-form-hint" role="note">
                {t("connectHandoffUnsupported", { name: connect.elementLabel })}
              </p>
            )}
          </Section>
        )}
      </div>

      {/* Schema Preview — 선택 결과 확인이라 스크롤 밖에 고정 */}
      {method === "preset" && selectedPreset && (
        <Section
          id="schema-preview"
          title={`${presetName(selectedPreset, locale)} ${localize("schema", "Schema")}`}
          collapsible={false}
        >
          {/* 생성 조건 — 행 수 · 빈 값 비율 (required 아닌 컬럼) · seed (재현) */}
          <div className="fieldset-row creator-generate-options">
            <PropertyNumberInput
              label={localize("rowCount", "Row count")}
              value={sampleCount}
              min={0}
              max={CATALOG_COLLECTION_ROW_LIMIT}
              allowEmpty={false}
              onChange={(value) => setSampleCount(value ?? 0)}
            />
            <PropertyNumberInput
              label={localize("blankRate", "Blank %")}
              value={blankPercent}
              min={0}
              max={90}
              allowEmpty={false}
              onChange={(value) => setBlankPercent(value ?? 0)}
            />
          </div>
          <PropertyFieldset legend={localize("seed", "Seed")}>
            <Input
              className="react-aria-Input"
              type="text"
              value={seed}
              onChange={(e) => setSeed(e.target.value)}
              placeholder={localize("seedPlaceholder", "Empty for random…")}
              aria-label={localize("seed", "Seed")}
              spellCheck={false}
              autoComplete="off"
            />
          </PropertyFieldset>
          {import.meta.env.DEV && (
            <PropertyCheckbox
              label={localize("worstCase", "Worst-case data (dev)")}
              isSelected={worstCase}
              onChange={setWorstCase}
            />
          )}
          {selectedPreset.schema.map((field) => (
            <div key={field.key} className="creator-schema-field">
              <span className="schema-field-name">
                {field.key}
                {field.required && (
                  <span className="schema-field-required">*</span>
                )}
              </span>
              <span className="schema-field-type">{field.type}</span>
              <span className="schema-field-label">{tr(field.labelKey)}</span>
            </div>
          ))}
        </Section>
      )}

      {(method === "paste" || method === "file") && imported && (
        <Section
          id="schema-preview"
          title={t("importPreview", {
            fields: previewFields.length,
            rows: imported.rows.length,
          })}
          collapsible={false}
        >
          <ColumnIntakeTable
            detected={detected}
            choices={choices}
            onChoice={(key, choice) =>
              setChoices((current) => ({ ...current, [key]: choice }))
            }
            keyColumn={keyColumn}
            onKeyColumn={setKeyColumn}
            suggestions={suggestions}
            accepted={accepted}
            onAccept={(key, id) =>
              setAccepted((old) => ({ ...old, [key]: id }))
            }
            report={imported.report}
            dt={(key, params) => t(key, params)}
          />
        </Section>
      )}

      {/* Footer */}
      <div className="creator-footer">
        <Button className="control-button" onPress={onClose}>
          {i18n ? i18n.t("common.cancel") : "Cancel"}
        </Button>
        <Button
          className="control-button"
          data-variant="primary"
          onPress={handleCreate}
          isDisabled={!canCreate || isSubmitting}
          isPending={isSubmitting}
        >
          {method === "api" || method === "ai"
            ? connect
              ? localize(
                  "continueWithoutConnect",
                  "Continue without connecting",
                )
              : method === "api"
                ? localize("continueToApi", "Continue")
                : localize("sendToAi", "Ask AI")
            : connect
              ? localize("createAndConnect", "Create & connect")
              : localize("create", "Create")}
        </Button>
      </div>
    </div>
  );
}

export default DataTableCreator;
