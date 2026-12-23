/**
 * ApiEndpointEditor — 요청 도구형 API 편집기 (ADR-212 Phase 4, 게이트 G3).
 *
 * 상단 고정 요청 바 `[Method ▾][URL][Send]` (UI-4) + 자체 탭 (Params / Headers / Body / Auth /
 * Response). 모든 쓰기는 `applyDataChange({ op:"define_endpoint" })` (HC1) — 직접 store write 0.
 * Auth 값은 vault 참조 `{{secret.NAME}}` 만 문서에 남고 원문은 `secretVault` (별도 IndexedDB,
 * HC6). 응답 뷰어는 status·time·size (`role=status`) + Pretty/Raw/Schema, Schema 는 배열 후보
 * 추천 (`recommendArrayPaths`) → 컬럼 감지 → "테이블로 저장" (ADR-213 cross-store DataChange).
 * cURL 붙여넣기 → 요청 바·탭 채움. production 은 CORS 경고 (UX-8).
 */
import { ColumnIntakeTable } from "./ColumnIntakeTable";
import type { ColumnChoice } from "../utils/encodingChoices";
import { intakeRows } from "../utils/intakeRows";
import { newFieldId } from "../../../../utils/data/normalizeCollection";
import { parseJsonLossless } from "../../../../../../../packages/shared/src/collections/intake/parseJsonLossless";
import { CATALOG_BODY_FORMAT } from "../../../../../../../packages/shared/src/catalog/runtime/tableStateQuery";
import { endpointCursorUnplaced } from "../../../../../../../packages/shared/src/collections/executeCollectionEndpoint";
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ClipboardEvent,
} from "react";
import { Play } from "lucide-react";
import { ACTION_ICONS } from "../../../config/actionIcons";
import { isImeComposing } from "@/builder/utils/imeComposition";

const AddIcon = ACTION_ICONS.add;
const DeleteIcon = ACTION_ICONS.delete;
import type { DataOp } from "@composition/shared";
import { Button } from "react-aria-components/Button";
import { Tab, TabList, TabPanel, Tabs } from "react-aria-components/Tabs";
import { useI18n } from "../../../../i18n";
import type {
  ApiEndpoint,
  ApiHeader,
  ApiParam,
  BodyType,
  HttpMethod,
} from "../../../../types/builder/data.types";
import { iconSmall } from "../../../../utils/ui/uiConstants";
import { panelContents } from "../../../components/panel/panelContentsUtils";
import { Section } from "../../../components/panel/Section";
import { PropertyFieldset } from "../../../components/property/PropertyFieldset";
import { PropertyInput } from "../../../components/property/PropertyInput";
import { PropertySegment } from "../../../components/property/PropertySegment";
import { PropertySelect } from "../../../components/property/PropertySelect";
import { CompactSelect } from "./CompactSelect";
import { useDataStore } from "../../../stores/data";
import type { ApiRunRecord } from "../../../../types/builder/data.types";
import { globalToast } from "../../../stores/toast";
import { useSavedDraft } from "../hooks/useSavedDraft";
import { splitApiUrl } from "../../../../utils/data/apiUrl";
import {
  looksLikeCurl,
  parseCurlCommand,
  curlToEndpointDraft,
} from "../../../../utils/data/curlCommand";
import {
  applyColumnChoice,
  columnsToSchema,
  detectColumns,
  type DetectedColumn,
} from "../utils/columnDetector";
import {
  readPath,
  resolveResponseData,
} from "../../../../utils/data/responseData";
import { apiSchemaResponse } from "../../../stores/utils/apiSchemaResponse";
import { toEndpointDraft } from "../../../stores/utils/dataChange";
import {
  isUploadEndpointProbe,
  tusResumableVersion,
} from "../../../stores/utils/uploadEndpointProbe";
import { PropertySwitch } from "../../../components/property/PropertySwitch";
import { announceDataPanelStatus } from "../stores/dataPanelStatusStore";
import {
  currentAuthPreset,
  detectAuthPreset,
  withAuthPreset,
  type AppliedAuthPreset,
  type AuthPreset,
} from "./authPreset";
import { buildSaveApiAsTableOps } from "./saveApiAsTable";
import { QueryFormatSection } from "./QueryFormatSection";
import { recommendArrayPaths } from "../utils/responseSchema";
import { listSecretNames, secretOrigin, setSecret } from "../utils/secretVault";
import { Input } from "react-aria-components/Input";
import { Checkbox } from "@composition/shared/components/list";
import "./ApiEndpointEditor.css";

interface ApiEndpointEditorProps {
  endpoint: ApiEndpoint;
  onClose: () => void;
  initialTab?: string;
}

type ApiTab = "params" | "headers" | "body" | "auth" | "response";

const HTTP_METHODS: HttpMethod[] = ["GET", "POST", "PUT", "DELETE", "PATCH"];
const BODY_TYPES: BodyType[] = [
  "none",
  "json",
  "form-data",
  "x-www-form-urlencoded",
];

/** endpoint + patch → define_endpoint draft. */
function draftWith(endpoint: ApiEndpoint, patch: Partial<ApiEndpoint>): DataOp {
  const merged = { ...endpoint, ...patch } as ApiEndpoint;
  return { op: "define_endpoint", endpoint: toEndpointDraft(merged) };
}

export function ApiEndpointEditor({
  endpoint,
  onClose,
  initialTab,
}: ApiEndpointEditorProps) {
  const { t } = useI18n();
  const dt = useCallback(
    (key: string, params?: Record<string, string | number | boolean>) =>
      t(`datatable.${key}`, params),
    [t],
  );
  const applyDataChange = useDataStore((state) => state.applyDataChange);
  const executeApiEndpoint = useDataStore((state) => state.executeApiEndpoint);
  const isLoading = useDataStore((state) => state.loadingApis.has(endpoint.id));
  const run = useDataStore((state) => state.apiRuns.get(endpoint.id) ?? null);
  const [tab, setTab] = useState<ApiTab>(
    (initialTab as ApiTab | undefined) ?? "params",
  );
  // The Auth tab's edits of this endpoint, kept here: the tab is unmounted while another is shown.
  const [authEdits, setAuthEdits] = useState<{
    id: string;
    edits: readonly AppliedAuthPreset[];
  }>({ id: endpoint.id, edits: NO_AUTH_EDITS });
  const savedUrl = `${endpoint.baseUrl}${endpoint.path}`;
  const [urlDraft, setUrlDraft] = useState(savedUrl);
  // (A blur already saved the URL: the Send right after does not save it again — `latest`.)
  const urlSaves = useSavedDraft(savedUrl, () => setUrlDraft(savedUrl));
  const autoRan = useRef(false);
  /**
   * The last save: the store applies a change only after its IndexedDB write, so a Send must
   * wait for it (`applyDataChange` runs changes one at a time — the last one settles last).
   */
  const pendingSave = useRef<Promise<void> | null>(null);
  void onClose;

  const save = useCallback(
    (patch: Partial<ApiEndpoint>) => {
      const run = (async () => {
        try {
          await applyDataChange({
            ops: [draftWith(endpoint, patch)],
            origin: "user",
          });
        } catch (error) {
          globalToast.error(
            error instanceof Error ? error.message : String(error),
          );
        }
      })();
      pendingSave.current = run;
      void run.then(() => {
        if (pendingSave.current === run) pendingSave.current = null;
      });
      return run;
    },
    [applyDataChange, endpoint],
  );

  const send = useCallback(async () => {
    try {
      const pending = pendingSave.current;
      if (pending) await pending;
      await executeApiEndpoint(endpoint.id);
      setTab("response");
    } catch {
      setTab("response");
    }
  }, [executeApiEndpoint, endpoint.id]);

  // initialTab === "response" 로 열리면 (생성 직후) 1회 자동 실행
  useEffect(() => {
    if (initialTab === "response" && !autoRan.current) {
      autoRan.current = true;
      void send();
    }
  }, [initialTab, send]);

  const commitUrl = useCallback(
    (raw: string) => {
      if (looksLikeCurl(raw)) {
        const parsed = parseCurlCommand(raw);
        if (parsed) {
          const draft = curlToEndpointDraft(parsed);
          const url = `${draft.baseUrl}${draft.path}`;
          setUrlDraft(url);
          if (url !== urlSaves.latest()) urlSaves.sent(url);
          void save({
            method: draft.method,
            baseUrl: draft.baseUrl,
            path: draft.path,
            headers: draft.headers,
            queryParams: draft.queryParams,
            bodyType: draft.bodyType,
            bodyTemplate: draft.bodyTemplate,
          });
          announceDataPanelStatus(dt("apiCurlPasted"));
          return;
        }
      }
      const { baseUrl, path } = splitApiUrl(raw);
      if (`${baseUrl}${path}` !== urlSaves.latest()) {
        urlSaves.sent(`${baseUrl}${path}`);
        void save({ baseUrl, path });
      }
    },
    [save, dt, urlSaves],
  );

  const handleUrlPaste = (e: ClipboardEvent<HTMLInputElement>) => {
    const text = e.clipboardData.getData("text/plain");
    if (looksLikeCurl(text)) {
      e.preventDefault();
      commitUrl(text);
    }
  };

  const isProd = !import.meta.env.DEV;

  return (
    <div className="datatable-api-editor">
      <div className="datatable-api-bar">
        <CompactSelect
          value={endpoint.method}
          onChange={(v) => void save({ method: v as HttpMethod })}
          options={HTTP_METHODS.map((m) => ({ value: m, label: m }))}
          aria-label={dt("apiMethod")}
          className="datatable-api-method"
        />
        <Input
          type="text"
          className="datatable-api-url"
          value={urlDraft}
          spellCheck={false}
          placeholder={dt("apiUrlPlaceholder")}
          aria-label={dt("apiUrl")}
          onChange={(e) => setUrlDraft(e.target.value)}
          onPaste={handleUrlPaste}
          onBlur={() => commitUrl(urlDraft)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !isImeComposing(e)) {
              e.preventDefault();
              commitUrl(urlDraft);
              void send();
            }
          }}
        />
        <Button
          className="control-button"
          data-variant="primary"
          onPress={() => {
            commitUrl(urlDraft);
            void send();
          }}
          isDisabled={isLoading}
        >
          <Play size={iconSmall.size} />
          {isLoading ? dt("apiSending") : dt("apiSend")}
        </Button>
      </div>

      {isProd && (
        <div className="datatable-api-cors" role="note">
          {dt("apiCorsWarning")}
        </div>
      )}

      <Tabs
        className="panel-tabs datatable-api-tabs"
        selectedKey={tab}
        onSelectionChange={(key) => setTab(key as ApiTab)}
      >
        <div className="panel-header panel-tabrow">
          <TabList className="panel-tablist" aria-label={dt("apiTabParams")}>
            <Tab id="params" className="panel-tab">
              <span className="panel-tab-label">{dt("apiTabParams")}</span>
            </Tab>
            <Tab id="headers" className="panel-tab">
              <span className="panel-tab-label">{dt("headers")}</span>
            </Tab>
            <Tab id="body" className="panel-tab">
              <span className="panel-tab-label">{dt("body")}</span>
            </Tab>
            <Tab id="auth" className="panel-tab">
              <span className="panel-tab-label">{dt("apiTabAuth")}</span>
            </Tab>
            <Tab id="response" className="panel-tab">
              <span className="panel-tab-label">{dt("response")}</span>
            </Tab>
          </TabList>
        </div>

        <TabPanel id="params" className={panelContents()}>
          <ParamsTab endpoint={endpoint} save={save} dt={dt} />
          <Section title={dt("apiResponsePaths")} collapsible={false}>
            <ResponsePathRow
              endpoint={endpoint}
              save={save}
              dt={dt}
              field="cursorPath"
              placeholder="next"
              run={run}
            />
            <ResponsePathRow
              endpoint={endpoint}
              save={save}
              dt={dt}
              field="selectedKeysPath"
              placeholder="selected"
            />
            <ResponsePathRow
              endpoint={endpoint}
              save={save}
              dt={dt}
              field="totalPath"
              placeholder="total"
            />
            <ResponsePathRow
              endpoint={endpoint}
              save={save}
              dt={dt}
              field="lastPath"
              placeholder="last"
            />
            <ResponsePathRow
              endpoint={endpoint}
              save={save}
              dt={dt}
              field="hasNextPath"
              placeholder="hasNext"
            />
            <ResponsePathRow
              endpoint={endpoint}
              save={save}
              dt={dt}
              field="totalsPath"
              placeholder="totals"
            />
            <ResponsePathRow
              endpoint={endpoint}
              save={save}
              dt={dt}
              field="treeCountPath"
              placeholder="treeCount"
            />
            <ResponsePathRow
              endpoint={endpoint}
              save={save}
              dt={dt}
              field="serverTimePath"
              placeholder="serverTime"
            />
            <ResponsePathRow
              endpoint={endpoint}
              save={save}
              dt={dt}
              field="errorsPath"
              placeholder="errors"
            />
            <KeysUniqueRow endpoint={endpoint} save={save} dt={dt} />
          </Section>
          <QueryFormatSection endpoint={endpoint} save={save} dt={dt} />
          <Section title={dt("apiUploadSection")} collapsible={false}>
            <UploadTransportRow endpoint={endpoint} save={save} dt={dt} />
          </Section>
        </TabPanel>
        <TabPanel id="headers" className={panelContents()}>
          <HeadersTab endpoint={endpoint} save={save} dt={dt} />
        </TabPanel>
        <TabPanel id="body" className={panelContents()}>
          <BodyTab endpoint={endpoint} save={save} dt={dt} />
        </TabPanel>
        <TabPanel id="auth" className={panelContents()}>
          <AuthTab
            endpoint={endpoint}
            save={save}
            dt={dt}
            edits={
              authEdits.id === endpoint.id ? authEdits.edits : NO_AUTH_EDITS
            }
            onApplied={(edit) =>
              setAuthEdits((kept) => ({
                id: endpoint.id,
                edits: [
                  ...(kept.id === endpoint.id ? kept.edits : []),
                  edit,
                ].slice(-AUTH_EDITS_KEPT),
              }))
            }
          />
        </TabPanel>
        <TabPanel id="response" className={panelContents()}>
          <ResponseTab endpoint={endpoint} run={run} dt={dt} save={save} />
        </TabPanel>
      </Tabs>
    </div>
  );
}

type SaveFn = (patch: Partial<ApiEndpoint>) => Promise<void>;

/**
 * ADR-201 Phase 4 — preview FileUpload 전송 토글 (Data 패널 `useMockData` 동형). 기본 dry-run (바이트
 * 미전송 · 진행률 시뮬레이션), 켜면 preview 가 이 endpoint 로 실제 청크를 보낸다. publish 는 항상 실전송.
 */
function UploadTransportRow({
  endpoint,
  save,
  dt,
}: {
  endpoint: ApiEndpoint;
  save: SaveFn;
  dt: DtFn;
}) {
  const live = endpoint.uploadDryRun === false;
  return (
    <div
      className="datatable-api-stack"
      data-upload-transport={live ? "live" : "dry-run"}
    >
      <PropertySwitch
        label={dt("apiUploadLive")}
        isSelected={live}
        onChange={(checked) => void save({ uploadDryRun: !checked })}
      />
      <p className="datatable-api-hint">
        {live ? dt("apiUploadLiveHint") : dt("apiUploadDryRunHint")}
      </p>
    </div>
  );
}
/**
 * A path in the query response the Preview session's `useAsyncList` load reads: the next `cursor`
 * (`responseMapping.cursorPath`) · the keys to select (`responseMapping.selectedKeysPath`) · the
 * query's whole count (`responseMapping.totalPath` — ADR-284) · a submit's field errors
 * (`responseMapping.errorsPath` — S2 Form `validationErrors`).
 */
function ResponsePathRow({
  endpoint,
  save,
  dt,
  field,
  placeholder,
  run,
}: {
  endpoint: ApiEndpoint;
  save: SaveFn;
  dt: DtFn;
  /** The last Send — its next cursor, when an address, needs no place in the request. */
  run?: ApiRunRecord | null;
  field:
    | "cursorPath"
    | "selectedKeysPath"
    | "totalPath"
    | "errorsPath"
    | "lastPath"
    | "hasNextPath"
    | "totalsPath"
    | "serverTimePath"
    | "treeCountPath";
  placeholder: string;
}) {
  const saved = endpoint.responseMapping?.[field] ?? "";
  const label =
    field === "cursorPath"
      ? "apiCursorPath"
      : field === "selectedKeysPath"
        ? "apiSelectedKeysPath"
        : field === "totalPath"
          ? "apiTotalPath"
          : field === "lastPath"
            ? "apiLastPath"
            : field === "hasNextPath"
              ? "apiHasNextPath"
              : field === "totalsPath"
                ? "apiTotalsPath"
                : field === "treeCountPath"
                  ? "apiTreeCountPath"
                  : field === "serverTimePath"
                    ? "apiServerTimePath"
                    : "apiErrorsPath";
  const commit = (text: string) => {
    const path = text.trim();
    if (path === saved) return;
    const { [field]: _previous, ...mapping } = endpoint.responseMapping ?? {
      dataPath: "",
    };
    void save({
      responseMapping: path ? { ...mapping, [field]: path } : mapping,
    });
  };
  // (2026-12-14 — a next cursor the request has no place for: every next page is the first.)
  const unplaced =
    field === "cursorPath" &&
    endpointCursorUnplaced(endpoint) &&
    !answeredAddress(run, saved);
  const addCursorParam = () => {
    const params = endpoint.queryParams ?? [];
    const at = params.findIndex((param) => param.key === "cursor");
    const cursor: ApiParam = {
      key: "cursor",
      value: "{{ cursor }}",
      type: "string",
      required: false,
    };
    void save({
      queryParams:
        at < 0
          ? [...params, cursor]
          : params.map((param, i) =>
              i === at ? { ...param, value: cursor.value } : param,
            ),
    });
  };
  return (
    <>
      <PropertyInput
        label={dt(label)}
        value={saved}
        placeholder={placeholder}
        onChange={commit}
        afterControl={
          unplaced ? (
            <span
              slot="description"
              className="property-field__status"
              data-tone="notice"
              role="status"
            >
              {dt(
                // (A `body` format on a method that sends one carries a view's page — only the
                //  lists with no view stop.)
                endpoint.querySerialization?.kind === CATALOG_BODY_FORMAT &&
                  !["GET", "HEAD"].includes(endpoint.method.toUpperCase())
                  ? "apiCursorNoPlaceViewless"
                  : "apiCursorNoPlace",
              )}
            </span>
          ) : undefined
        }
      />
      {unplaced && (
        <Button className="control-button" onPress={addCursorParam}>
          {dt("apiAddCursorParam")}
        </Button>
      )}
      <p className="datatable-api-hint">{dt(`${label}Hint`)}</p>
    </>
  );
}
/** Whether the last Send's answer named its next cursor as an address (a URL to follow as is). */
function answeredAddress(run: ApiRunRecord | null | undefined, path: string) {
  const body = run?.response?.bodyPreview;
  if (!body || !path) return false;
  try {
    const cursor = readPath(parseJsonLossless(body), path);
    return typeof cursor === "string" && /^(https?:)?\//.test(cursor);
  } catch {
    return false;
  }
}
/**
 * ADR-322 Phase 6 (사용자 결정 4) — the endpoint declares item keys unique across the hierarchy
 * (`responseMapping.keysUnique`): a Cascader bound to its collection then asks its levels one by one
 * with `{{ parentKey }}` (the items a level brings cannot tell it).
 */
function KeysUniqueRow({
  endpoint,
  save,
  dt,
}: {
  endpoint: ApiEndpoint;
  save: SaveFn;
  dt: DtFn;
}) {
  const declared = endpoint.responseMapping?.keysUnique === true;
  return (
    <div className="datatable-api-stack">
      <PropertySwitch
        label={dt("apiKeysUnique")}
        isSelected={declared}
        onChange={(checked) => {
          const { keysUnique: _previous, ...mapping } =
            endpoint.responseMapping ?? { dataPath: "" };
          void save({
            responseMapping: checked
              ? { ...mapping, keysUnique: true }
              : mapping,
          });
        }}
      />
      <p className="datatable-api-hint">{dt("apiKeysUniqueHint")}</p>
    </div>
  );
}
type DtFn = (
  key: string,
  params?: Record<string, string | number | boolean>,
) => string;

// ============================================
// key-value 편집기 (a11y — Y6: 행별 Remove 고유 이름, Add 후 새 key 포커스)
// ============================================

interface KeyValueRow {
  key: string;
  value: string;
}

const filledRows = (rows: readonly KeyValueRow[]) =>
  rows.filter((row) => row.key.trim() !== "");

function KeyValueEditor({
  rows,
  onChange,
  addLabel,
  removeLabel,
  keyPlaceholder,
  valuePlaceholder,
}: {
  rows: KeyValueRow[];
  onChange: (rows: KeyValueRow[]) => void;
  addLabel: string;
  removeLabel: (key: string, index: number) => string;
  keyPlaceholder: string;
  valuePlaceholder: string;
}) {
  const groupId = useId();
  // 로컬 draft — 빈 행을 즉시 store 에 쓰지 않는다 (define_endpoint 는 실제 값 편집에만). 빠르게 칠 때
  // 늦게 돌아온 앞 글자의 저장은 그 뒤에 친 글자를 지우지 않는다 (`useSavedDraft`, 2026-10-23).
  const [draft, setDraft] = useState<KeyValueRow[]>(rows);
  const saves = useSavedDraft(JSON.stringify(filledRows(rows)), () =>
    setDraft(rows),
  );
  const focusNext = useRef(false);
  const lastKeyRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (focusNext.current) {
      focusNext.current = false;
      lastKeyRef.current?.focus();
    }
  });

  // 비어 있지 않은 (key 가 있는) 행만 상위로 — 빈 행은 draft 에만 남긴다.
  const commit = (next: KeyValueRow[]) => {
    setDraft(next);
    const filled = filledRows(next);
    const filledJson = JSON.stringify(filled);
    if (filledJson !== saves.latest()) {
      saves.sent(filledJson);
      onChange(filled);
    }
  };
  const update = (index: number, patch: Partial<KeyValueRow>) => {
    commit(draft.map((r, i) => (i === index ? { ...r, ...patch } : r)));
  };
  const remove = (index: number) => commit(draft.filter((_, i) => i !== index));
  const add = () => {
    focusNext.current = true;
    setDraft([...draft, { key: "", value: "" }]);
  };

  return (
    <div className="datatable-kv" role="group" aria-labelledby={`${groupId}-h`}>
      <span id={`${groupId}-h`} className="datatable-kv-heading" hidden>
        {addLabel}
      </span>
      {draft.map((row, index) => (
        <div className="datatable-kv-row" key={index}>
          <div className="react-aria-control react-aria-Group">
            <Input
              ref={index === draft.length - 1 ? lastKeyRef : undefined}
              type="text"
              className="react-aria-Input"
              aria-label={`${keyPlaceholder} ${index + 1}`}
              placeholder={keyPlaceholder}
              spellCheck={false}
              value={row.key}
              onChange={(e) => update(index, { key: e.target.value })}
            />
          </div>
          <div className="react-aria-control react-aria-Group">
            <Input
              type="text"
              className="react-aria-Input"
              aria-label={`${valuePlaceholder} ${index + 1}`}
              placeholder={valuePlaceholder}
              spellCheck={false}
              value={row.value}
              onChange={(e) => update(index, { value: e.target.value })}
            />
          </div>
          <Button
            className="datatable-kv-remove"
            aria-label={removeLabel(row.key, index)}
            onPress={() => remove(index)}
          >
            <DeleteIcon size={iconSmall.size} />
          </Button>
        </div>
      ))}
      <Button className="control-button" data-variant="add" onPress={add}>
        <AddIcon size={iconSmall.size} />
        {addLabel}
      </Button>
    </div>
  );
}

function ParamsTab({
  endpoint,
  save,
  dt,
}: {
  endpoint: ApiEndpoint;
  save: SaveFn;
  dt: DtFn;
}) {
  const rows = endpoint.queryParams.map((q) => ({
    key: q.key,
    value: q.value,
  }));
  return (
    <Section title={dt("apiTabParams")} collapsible={false}>
      <p className="datatable-api-hint">{dt("apiParamsHint")}</p>
      <KeyValueEditor
        rows={rows}
        addLabel={dt("apiAddParam")}
        keyPlaceholder={dt("apiKeyPlaceholder")}
        valuePlaceholder={dt("apiValuePlaceholder")}
        removeLabel={(key, i) =>
          `${dt("apiRemoveRow")}: ${key || dt("apiKeyPlaceholder")} ${i + 1}`
        }
        onChange={(next) =>
          void save({
            queryParams: next.map<ApiParam>((r) => ({
              key: r.key,
              value: r.value,
              type: "string",
              required: false,
            })),
          })
        }
      />
    </Section>
  );
}

function HeadersTab({
  endpoint,
  save,
  dt,
}: {
  endpoint: ApiEndpoint;
  save: SaveFn;
  dt: DtFn;
}) {
  const rows = (endpoint.headers ?? []).map((h) => ({
    key: h.key,
    value: h.value,
  }));
  return (
    <Section title={dt("headers")} collapsible={false}>
      <KeyValueEditor
        rows={rows}
        addLabel={dt("apiAddHeader")}
        keyPlaceholder={dt("apiKeyPlaceholder")}
        valuePlaceholder={dt("apiValuePlaceholder")}
        removeLabel={(key, i) =>
          `${dt("apiRemoveRow")}: ${key || dt("apiKeyPlaceholder")} ${i + 1}`
        }
        onChange={(next) =>
          void save({
            headers: next.map<ApiHeader>((r) => ({
              key: r.key,
              value: r.value,
              enabled: true,
            })),
          })
        }
      />
    </Section>
  );
}

function BodyTab({
  endpoint,
  save,
  dt,
}: {
  endpoint: ApiEndpoint;
  save: SaveFn;
  dt: DtFn;
}) {
  return (
    <Section title={dt("body")} collapsible={false}>
      <PropertySelect
        label={dt("apiBodyType")}
        value={endpoint.bodyType}
        onChange={(v) => void save({ bodyType: v as BodyType })}
        options={BODY_TYPES.map((b) => ({ value: b, label: b }))}
      />
      {endpoint.bodyType !== "none" && (
        <PropertyInput
          className="datatable-api-body"
          label={dt("apiBodyContent")}
          multiline
          value={endpoint.bodyTemplate ?? ""}
          placeholder={dt("apiBodyPlaceholder")}
          onChange={(bodyTemplate) => void save({ bodyTemplate })}
        />
      )}
    </Section>
  );
}

// ============================================
// Auth 탭 — 프리셋 + vault (원문은 이 기기에만, HC6)
// ============================================

const NO_AUTH_EDITS: readonly AppliedAuthPreset[] = [];
/** As many of the tab's edits as an undo is likely to go back over. */
const AUTH_EDITS_KEPT = 50;

function AuthTab({
  endpoint,
  save,
  dt,
  edits,
  onApplied,
}: {
  endpoint: ApiEndpoint;
  save: SaveFn;
  dt: DtFn;
  /** This tab's edits of the endpoint — the request alone does not say which row is the preset's. */
  edits: readonly AppliedAuthPreset[];
  onApplied: (edit: AppliedAuthPreset) => void;
}) {
  const detected = useMemo(
    () =>
      currentAuthPreset(
        endpoint.headers ?? [],
        endpoint.queryParams ?? [],
        edits,
      ),
    [endpoint.headers, endpoint.queryParams, edits],
  );
  const [preset, setPreset] = useState<AuthPreset["type"]>(detected.type);
  const [name, setName] = useState(
    "name" in detected ? detected.name : "X-API-Key",
  );
  const [where, setWhere] = useState<"header" | "query">(
    detected.type === "apiKey" ? detected.in : "header",
  );
  // The vault name the request already references, else one made from the endpoint name.
  const [secretName, setSecretName] = useState(
    ("secretName" in detected && detected.secretName) ||
      `${endpoint.name.replace(/[^A-Za-z0-9]+/g, "_").toUpperCase()}_KEY`,
  );
  // The value stays out of React state and the `value` attribute — only "typed or not" is kept.
  const secretInput = useRef<HTMLInputElement>(null);
  const [hasSecretValue, setHasSecretValue] = useState(false);
  const secretUrl = `${endpoint.baseUrl}${endpoint.path}`;
  const [savedNames, setSavedNames] = useState<string[]>([]);

  useEffect(() => {
    void listSecretNames(endpoint.project_id, secretUrl).then(setSavedNames);
  }, [endpoint.project_id, secretUrl]);

  // 프리셋을 헤더/쿼리 항목으로 반영 (현재 프리셋의 항목만 교체 — 이름을 정한 API Key 포함, 나머지는 보존).
  // 현재 프리셋 (`detected`) = 이 탭의 편집 중 요청에 보이는 가장 최근 것 (`currentAuthPreset`).
  const saves = useSavedDraft(JSON.stringify(detected), () => {
    setPreset(detected.type);
    if (detected.type === "apiKey") {
      setName(detected.name);
      setWhere(detected.in);
    }
    if ("secretName" in detected && detected.secretName)
      setSecretName(detected.secretName);
  });
  const applyPreset = (auth: AuthPreset) => {
    const next = withAuthPreset(
      endpoint.headers ?? [],
      endpoint.queryParams ?? [],
      auth,
      detected,
    );
    const edit = {
      auth,
      reads: detectAuthPreset(next.headers, next.queryParams),
    };
    onApplied(edit);
    const read = JSON.stringify(
      currentAuthPreset(next.headers, next.queryParams, [...edits, edit]),
    );
    if (read !== saves.latest()) saves.sent(read);
    void save(next);
  };
  /** A blur writes only a changed field (the shown value may be what the request already has). */
  const appliedSecret = "secretName" in detected ? detected.secretName : "";
  const appliedName = detected.type === "apiKey" ? detected.name : "";

  const buildAuth = (
    type: AuthPreset["type"],
    vaultName = secretName,
  ): AuthPreset => {
    switch (type) {
      case "none":
        return { type: "none" };
      case "bearer":
        return { type: "bearer", secretName: vaultName };
      case "basic":
        return { type: "basic", secretName: vaultName };
      case "apiKey":
        return { type: "apiKey", in: where, name, secretName: vaultName };
    }
  };

  const saveSecret = async () => {
    const input = secretInput.current;
    if (!secretName || !input?.value) return;
    await setSecret(endpoint.project_id, secretName, input.value, secretUrl);
    input.value = "";
    setHasSecretValue(false);
    setSavedNames(await listSecretNames(endpoint.project_id, secretUrl));
    announceDataPanelStatus(dt("apiAuthSaved"), { tone: "success" });
  };

  return (
    <Section title={dt("apiTabAuth")} collapsible={false}>
      <PropertySelect
        label={dt("apiAuthType")}
        value={preset}
        onChange={(v) => {
          const type = v as AuthPreset["type"];
          setPreset(type);
          applyPreset(buildAuth(type));
        }}
        options={[
          { value: "none", label: dt("apiAuthNone") },
          { value: "bearer", label: dt("apiAuthBearer") },
          { value: "apiKey", label: dt("apiAuthApiKey") },
          { value: "basic", label: dt("basic") },
        ]}
      />

      {preset === "apiKey" && (
        <>
          <PropertySelect
            label={dt("apiAuthIn")}
            value={where}
            onChange={(v) => {
              const w = v as "header" | "query";
              setWhere(w);
              applyPreset({ type: "apiKey", in: w, name, secretName });
            }}
            options={[
              { value: "header", label: dt("apiAuthInHeader") },
              { value: "query", label: dt("apiAuthInQuery") },
            ]}
          />
          <PropertyInput
            label={dt("apiAuthKeyName")}
            value={name}
            onChange={(next) => {
              setName(next);
              if (next !== appliedName)
                applyPreset({
                  type: "apiKey",
                  in: where,
                  name: next,
                  secretName,
                });
            }}
          />
        </>
      )}

      {preset !== "none" && (
        <>
          <PropertyInput
            label={dt("apiAuthSecretName")}
            value={secretName}
            onChange={(next) => {
              setSecretName(next);
              if (next !== appliedSecret) applyPreset(buildAuth(preset, next));
            }}
          />
          <div className="datatable-api-secret-row">
            <PropertyFieldset legend={dt("apiAuthValue")}>
              <Input
                type="password"
                className="react-aria-Input"
                aria-label={dt("apiAuthValue")}
                ref={secretInput}
                autoComplete="off"
                spellCheck={false}
                placeholder={
                  savedNames.includes(secretName)
                    ? dt("apiAuthSaved")
                    : dt("apiAuthUnset")
                }
                onChange={(e) => setHasSecretValue(e.target.value !== "")}
              />
            </PropertyFieldset>
            <Button
              className="control-button"
              onPress={() => void saveSecret()}
              isDisabled={
                !hasSecretValue || secretName === "" || !secretOrigin(secretUrl)
              }
            >
              {dt("apiAuthSave")}
            </Button>
          </div>
          <p className="datatable-api-hint">{dt("apiAuthValueHint")}</p>
        </>
      )}
    </Section>
  );
}

// ============================================
// Response 탭 — status/time/size + Pretty/Raw/Schema + 테이블로 저장
// ============================================

function ResponseTab({
  endpoint,
  run,
  dt,
  save,
}: {
  endpoint: ApiEndpoint;
  run: ApiRunRecord | null;
  dt: DtFn;
  save: SaveFn;
}) {
  const [view, setView] = useState<"pretty" | "raw" | "schema">("pretty");
  if (!run || !run.response) {
    return (
      <Section title={dt("response")} collapsible={false}>
        <div className="datatable-api-empty">
          {run && !run.response
            ? (run.error ?? dt("apiResponseEmpty"))
            : dt("apiResponseEmpty")}
        </div>
      </Section>
    );
  }
  const { response } = run;
  // ADR-201 후속 — TUS 업로드 endpoint 는 GET 프로브에 405/412 + Tus-Resumable 로 답한다. 오류가
  // 아니므로 상태 줄·본문 대신 업로드 endpoint 안내 + preview 전송 토글을 그린다.
  if (isUploadEndpointProbe(response)) {
    const version = tusResumableVersion(response.headers) ?? "";
    const allow = Object.entries(response.headers).find(
      ([k]) => k.toLowerCase() === "allow",
    )?.[1];
    return (
      <Section
        title={dt("response")}
        collapsible={false}
        className="datatable-api-response"
      >
        <div
          className="datatable-api-upload-endpoint"
          role="status"
          aria-live="polite"
          data-upload-endpoint={version}
        >
          <strong>{dt("apiUploadEndpointTitle", { version })}</strong>
          <p className="datatable-api-hint">{dt("apiUploadEndpointHint")}</p>
          {allow ? (
            <p className="datatable-api-hint">
              {dt("apiUploadEndpointAllow")} {allow}
            </p>
          ) : null}
        </div>
        <UploadTransportRow endpoint={endpoint} save={save} dt={dt} />
      </Section>
    );
  }
  const bytes = new Blob([response.bodyPreview]).size;
  const sizeText =
    bytes < 1024 ? `${bytes} B` : `${(bytes / 1024).toFixed(1)} KB`;
  let parsed: unknown = null;
  try {
    // (ADR-313 F5 — a key past 2^53 shows as its text, as the run stores it.)
    if (!response.bodyTruncated)
      parsed = parseJsonLossless(response.bodyPreview);
  } catch {
    // 비-JSON 응답 — Raw 로만 본다
  }

  return (
    <Section
      title={dt("response")}
      collapsible={false}
      className="datatable-api-response"
    >
      <div
        className="datatable-api-status"
        role="status"
        aria-live="polite"
        data-ok={run.ok || undefined}
      >
        <span data-field="status">
          {dt("apiResponseStatus")} {response.status} {response.statusText}
        </span>
        <span data-field="time">
          {dt("apiResponseTime")} {run.durationMs} ms
        </span>
        <span data-field="size">
          {dt("apiResponseSize")} {sizeText}
          {response.bodyTruncated ? "+" : ""}
        </span>
      </div>

      <PropertySegment
        label={dt("apiResponseView")}
        value={view}
        onChange={(v) => setView(v as typeof view)}
        options={[
          { value: "pretty", label: dt("apiResponsePretty") },
          { value: "raw", label: dt("apiResponseRaw") },
          { value: "schema", label: dt("apiResponseSchema") },
        ]}
      />

      {view === "raw" && (
        <pre className="datatable-api-body-view">{response.bodyPreview}</pre>
      )}
      {view === "pretty" && (
        <pre className="datatable-api-body-view">
          {parsed !== null
            ? JSON.stringify(parsed, null, 2)
            : response.bodyPreview}
        </pre>
      )}
      {view === "schema" && (
        <SchemaView
          endpoint={endpoint}
          parsed={
            response.bodyTruncated ? apiSchemaResponse.get(response) : parsed
          }
          dt={dt}
          save={save}
        />
      )}
    </Section>
  );
}

function SchemaView({
  endpoint,
  parsed,
  dt,
  save,
}: {
  endpoint: ApiEndpoint;
  parsed: unknown;
  dt: DtFn;
  save: SaveFn;
}) {
  const applyDataChange = useDataStore((state) => state.applyDataChange);
  const candidates = useMemo(() => recommendArrayPaths(parsed), [parsed]);
  const [selectedPath, setPath] = useState(endpoint.responseMapping?.dataPath);
  const path =
    candidates.find((candidate) => candidate.path === selectedPath)?.path ??
    candidates[0]?.path ??
    "";
  const [tableName, setTableName] = useState(endpoint.name || "table");
  const [attach, setAttach] = useState(false);
  const [saving, setSaving] = useState(false);
  // 「기존 테이블에 잇기」 — 이 프로젝트의 collection 중 하나 (기본: 이미 이어진 테이블).
  const collections = useDataStore((state) => state.collections);
  const tables = useMemo(
    () =>
      [...collections.values()].filter(
        (table) => table.project_id === endpoint.project_id,
      ),
    [collections, endpoint.project_id],
  );
  const [attachTarget, setAttachTarget] = useState(
    endpoint.targetCollectionId ?? "",
  );
  const attachId = tables.some((table) => table.id === attachTarget)
    ? attachTarget
    : tables[0]?.id;

  const rows = useMemo(() => {
    const resolved = resolveResponseData(readPath(parsed, path), "");
    return Array.isArray(resolved.data) ? resolved.data : [];
  }, [parsed, path]);
  const columns: DetectedColumn[] = useMemo(
    () => detectColumns(rows, "json"),
    [rows],
  );
  // ADR-313 Decision 7 — the column table's choices (type + notation) and the key field.
  const [choices, setChoices] = useState<Record<string, ColumnChoice>>({});
  const [keyColumn, setKeyColumn] = useState<string | null>(null);
  const chosen = useMemo(
    () =>
      columns.map((column) => applyColumnChoice(column, choices[column.key])),
    [columns, choices],
  );
  const intake = useMemo(() => {
    const schema = columnsToSchema(chosen).map((field) => ({
      ...field,
      id: field.key,
    }));
    return intakeRows(
      rows as Record<string, unknown>[],
      schema,
      "json",
      keyColumn ?? undefined,
    );
  }, [chosen, rows, keyColumn]);

  if (candidates.length === 0) {
    return <div className="datatable-api-empty">{dt("apiSchemaNoArray")}</div>;
  }

  const doSave = async () => {
    if (attach && !attachId) return;
    setSaving(true);
    try {
      const collectionId = attach ? attachId! : crypto.randomUUID();
      // (ADR-313 — the chosen types · notations, ids for the key field, the rows in stored values.)
      const schema = columnsToSchema(
        chosen.filter((c) => c.selected !== false),
      ).map((field) => ({ ...field, id: newFieldId() }));
      const keyField = keyColumn
        ? new Map(schema.map((field) => [field.key, field.id])).get(keyColumn)
        : undefined;
      const selectedKeys = new Set(schema.map((s) => s.key));
      const projectedRows = (intake.rows as Record<string, unknown>[]).map(
        (r) => {
          const out: Record<string, unknown> = {};
          for (const key of selectedKeys) out[key] = r[key];
          return out;
        },
      );
      const ops: DataOp[] = buildSaveApiAsTableOps({
        projectId: endpoint.project_id,
        collectionId,
        tableName,
        schema,
        ...(keyField && !attach ? { keyField } : {}),
        rows: projectedRows,
        endpoint,
        dataPath: path,
        mode: attach ? "attach" : "create",
      });
      await applyDataChange({ ops, origin: "user" });
      const savedName = attach
        ? (tables.find((table) => table.id === collectionId)?.name ?? tableName)
        : tableName;
      announceDataPanelStatus(dt("apiSaved", { name: savedName }), {
        tone: "success",
      });
    } catch (error) {
      globalToast.error(
        dt("apiSaveFailed", {
          message: error instanceof Error ? error.message : String(error),
        }),
      );
      // set_source·define_endpoint 은 213 coordinator 가 이미 rollback 했다.
      void save;
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="datatable-api-schema">
      <PropertySelect
        label={dt("apiSchemaPath")}
        value={path}
        onChange={setPath}
        options={candidates.map((c) => ({
          value: c.path,
          label: dt("apiSchemaCandidate", {
            path: c.path === "" ? "/" : c.path,
            count: c.count,
          }),
        }))}
      />
      <ColumnIntakeTable
        detected={columns}
        choices={choices}
        onChoice={(key, choice) =>
          setChoices((current) => ({ ...current, [key]: choice }))
        }
        keyColumn={keyColumn}
        onKeyColumn={setKeyColumn}
        report={intake.report}
        dt={(key, params) => dt(key, params)}
      />
      <Checkbox
        className="datatable-api-attach"
        isSelected={attach}
        isDisabled={tables.length === 0}
        onChange={setAttach}
      >
        {dt("apiAttachExisting")}
      </Checkbox>
      {attach && attachId ? (
        <PropertySelect
          label={dt("apiAttachTarget")}
          value={attachId}
          onChange={setAttachTarget}
          options={tables.map((table) => ({
            value: table.id,
            label: table.name,
          }))}
        />
      ) : (
        <PropertyInput
          label={dt("apiSaveTableName")}
          value={tableName}
          onChange={setTableName}
        />
      )}
      <Button
        className="control-button"
        data-variant="primary"
        onPress={() => void doSave()}
        isDisabled={saving || columns.length === 0 || tableName.trim() === ""}
      >
        {dt("apiSaveAsTable")}
      </Button>
    </div>
  );
}

export default ApiEndpointEditor;
