/**
 * ApiEndpointCreator — 새 API 생성 패널 (편집 패널의 `api-create` 모드).
 *
 * Why (2026-09-11, 리서치 U2): 종전에는 목록의 "Add API" 가 `window.prompt` 한 줄이었고
 * 이 모드는 TODO EmptyState 였다. 생성은 목록 옆에 스냅되는 이 패널에서 하고, 만들면
 * 같은 자리가 API 편집기 (Run 탭) 로 바뀐다 — 응답 스키마를 바로 본다.
 */
import { useCallback, useState } from "react";
import { Button } from "react-aria-components/Button";
import { useDataStore } from "../../../stores/data";
import { useDataTableEditorStore } from "../stores/dataTableEditorStore";
import { PropertyFieldset } from "../../../components/property/PropertyFieldset";
import { PropertySelect } from "../../../components/property/PropertySelect";
import { Section } from "../../../components/panel/Section";
import type { HttpMethod } from "../../../../types/builder/data.types";
import { suggestApiName } from "../../../../utils/data/apiUrl";
import {
  apiServerOrigin,
  pickApiServer,
} from "../../../../utils/data/apiServer";
import { readPastedRequest, storeTakenSecrets } from "../utils/pastedRequest";
import { globalToast } from "../../../stores/toast";
import { useDataTableI18n } from "../useDataTableI18n";
import { Input } from "react-aria-components/Input";
import "./DataTableCreator.css";
import { isImeComposing } from "@/builder/utils/imeComposition";

const METHODS: { value: HttpMethod; label: string }[] = [
  { value: "GET", label: "GET" },
  { value: "POST", label: "POST" },
  { value: "PUT", label: "PUT" },
  { value: "PATCH", label: "PATCH" },
  { value: "DELETE", label: "DELETE" },
];

interface ApiEndpointCreatorProps {
  projectId: string;
  onClose: () => void;
}

export function ApiEndpointCreator({
  projectId,
  onClose,
}: ApiEndpointCreatorProps) {
  const { localize, i18n, t } = useDataTableI18n();
  const applyDataChange = useDataStore((state) => state.applyDataChange);
  const openApiEditor = useDataTableEditorStore((state) => state.openApiEditor);

  const [url, setUrl] = useState("");
  const [method, setMethod] = useState<HttpMethod>("GET");
  const [name, setName] = useState("");
  const [nameTouched, setNameTouched] = useState(false);
  const [isCreating, setIsCreating] = useState(false);

  const effectiveName = nameTouched ? name : suggestApiName(url);
  const servers = useDataStore((state) => state.apiServers);
  const picked = pickApiServer(url, [...servers.values()]);
  const canCreate = picked !== undefined && !isCreating;

  const handleCreate = useCallback(async () => {
    if (!canCreate || !picked) return;
    setIsCreating(true);
    try {
      // HC1 — 생성도 applyDataChange (define_endpoint). 적용기가 id 를 발급해 endpointIds 에 싣는다.
      const endpointName = effectiveName || picked.key;
      // (ADR-356 §6.4 — a credential in the address goes to the vault, not the document.)
      const { request, secrets } = await readPastedRequest(
        projectId,
        url,
        { path: picked.path },
        endpointName,
      );
      await storeTakenSecrets(
        projectId,
        apiServerOrigin(
          picked.create ?? servers.get(picked.key) ?? { baseUrl: "" },
        ),
        secrets,
      );
      const result = await applyDataChange(
        {
          ops: [
            ...(picked.create
              ? [{ op: "define_api_server" as const, server: picked.create }]
              : []),
            {
              op: "define_endpoint",
              endpoint: {
                ...request,
                name: endpointName,
                method,
                server: picked.key,
              },
            },
          ],
          origin: "user",
        },
        { projectId },
      );
      const createdId = result.endpointIds[0];
      if (createdId) openApiEditor(createdId, "response");
    } catch (error) {
      console.error("API Endpoint 생성 실패:", error);
      globalToast.error(
        localize("apiCreateFailed", "Could not create the API endpoint"),
      );
    } finally {
      setIsCreating(false);
    }
  }, [
    canCreate,
    picked,
    servers,
    url,
    applyDataChange,
    effectiveName,
    projectId,
    method,
    openApiEditor,
    localize,
  ]);

  return (
    <div className="datatable-creator">
      <div className="datatable-creator-body">
        <Section
          id="api-creator"
          title={localize("apiRequest", "Request")}
          collapsible={false}
        >
          <PropertyFieldset legend={localize("apiName", "Name")}>
            <Input
              className="react-aria-Input"
              type="text"
              value={effectiveName}
              onChange={(e) => {
                setNameTouched(true);
                setName(e.target.value);
              }}
              placeholder={localize("apiNameAuto", "Suggested from the URL")}
              aria-label={localize("apiName", "Name")}
            />
          </PropertyFieldset>
          {/* r3 두 행 — Name / [Method 88 | URL 1fr]. Auth · 헤더 · 쿼리 · 본문 · Schema 는
              편집기 탭 (ADR-212 요청 도구형) */}
          <div className="fieldset-row api-creator-request-row">
            <PropertySelect
              label={localize("apiMethod", "Method")}
              className="api-creator-method"
              value={method}
              onChange={(value) => setMethod(value as HttpMethod)}
              options={METHODS}
              translateOptions={false}
            />
            <PropertyFieldset
              legend={localize("apiUrl", "URL")}
              className="api-creator-url"
            >
              <Input
                className="react-aria-Input"
                type="url"
                autoFocus
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !isImeComposing(e))
                    void handleCreate();
                }}
                placeholder="https://jsonplaceholder.typicode.com/users…"
                aria-label={localize("apiUrl", "URL")}
              />
            </PropertyFieldset>
          </div>
          {picked && (
            <p className="creator-form-hint" data-api-server={picked.key}>
              {picked.create
                ? t("apiServerWillAdd", {
                    key: picked.key,
                    address: picked.create.baseUrl,
                  })
                : t("apiServerWillUse", { key: picked.key })}
            </p>
          )}
          {!picked && url.trim() !== "" && (
            <p className="creator-form-hint">{t("apiUrlNotAddress")}</p>
          )}
          <p className="creator-form-hint">
            {localize(
              "apiCreateHint",
              "After creating, the endpoint runs once so you can review the response schema.",
            )}
          </p>
        </Section>
      </div>
      <div className="creator-footer">
        <Button className="control-button" onPress={onClose}>
          {i18n ? i18n.t("common.cancel") : "Cancel"}
        </Button>
        <Button
          className="control-button"
          data-variant="primary"
          onPress={() => void handleCreate()}
          isDisabled={!canCreate}
        >
          {localize("createApi", "Create API")}
        </Button>
      </div>
    </div>
  );
}

export default ApiEndpointCreator;
