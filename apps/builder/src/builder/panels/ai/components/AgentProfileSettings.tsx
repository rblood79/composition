/**
 * 에이전트 프로파일 설정 (ADR-134 Phase 7, D8).
 *
 * 프로파일마다 provider / endpoint / 모델 / 키 이름 / 추론 강도를 정한다. **키 값은 여기
 * 저장되지 않는다** — `byokKeyStore` 가 기본적으로 세션 메모리에만 두고, 브라우저에 남기는
 * 것은 사용자가 명시로 켤 때뿐이다 (D10).
 *
 * 모델 칸을 비워 두면 그 프로파일은 **미구성**이다. 임의 기본값을 넣지 않는 이유는
 * Phase 0 실측 때문이다 — 하드코딩된 모델 id 가 만료돼 404 로 패널 전체가 조용히 멈춰
 * 있었다.
 */
import { useState } from "react";
import { Button } from "@composition/shared/components";
import { Checkbox } from "@composition/shared/components/list";
import { SelectValue } from "react-aria-components/Select";
import {
  AGENT_PROFILE_IDS,
  RESERVED_AGENT_PROFILE_IDS,
  type AgentProfileConfig,
  type AgentProfileId,
  type AgentProfilePresetId,
} from "../../../../services/ai/providers/AgentProfileRegistry";
import {
  applyAgentProfilePreset,
  getAgentProfileRegistry,
  resetAgentProfileRegistry,
  saveAgentProfiles,
} from "../../../../services/ai/providers/agentProfiles";
import {
  isPersistOptedIn,
  keyOrigin,
  listByokOrigins,
  setByokKey,
  setPersistOptIn,
} from "../../../../services/ai/providers/byokKeyStore";
import { OLLAMA_BASE_URL } from "../../../../services/ai/providers/ollama";
import { useI18n } from "@/i18n";
import {
  PanelSelect,
  PanelSelectItem,
} from "../../../components/property/PanelSelect";
import { Input } from "react-aria-components/Input";

/** 프로파일 → 라벨 **키** (ADR-200 어법). */
const PROFILE_LABEL_KEYS: Readonly<Record<AgentProfileId, string>> = {
  main: "ai.roleMain",
  planner: "ai.rolePlanner",
  executor: "ai.roleExecutor",
  verifier: "ai.roleVerifier",
  fast: "ai.roleFast",
  vision: "ai.roleVision",
};

const PRESETS: ReadonlyArray<{ id: AgentProfilePresetId; labelKey: string }> = [
  { id: "local-ollama", labelKey: "ai.presetLocalOllama" },
  { id: "anthropic", labelKey: "" },
  { id: "openai", labelKey: "ai.presetOpenAiCompatible" },
];

const EMPTY: AgentProfileConfig = {
  provider: "openai-compatible",
  baseUrl: "",
  model: "",
};

export function AgentProfileSettings() {
  const { t } = useI18n();
  // 저장 시마다 다시 그린다 — 레지스트리는 React 상태가 아니다.
  const [revision, setRevision] = useState(0);
  const [persist, setPersist] = useState(() => isPersistOptedIn());
  const registry = getAgentProfileRegistry();

  const editable = AGENT_PROFILE_IDS.filter(
    (id) => !RESERVED_AGENT_PROFILE_IDS.includes(id),
  );

  const update = (id: AgentProfileId, patch: Partial<AgentProfileConfig>) => {
    const current = registry.get(id) ?? EMPTY;
    registry.set(id, { ...current, ...patch });
    saveAgentProfiles();
    setRevision((r) => r + 1);
  };

  const applyPreset = (preset: AgentProfilePresetId) => {
    applyAgentProfilePreset(preset);
    resetAgentProfileRegistry();
    setRevision((r) => r + 1);
  };

  return (
    <div className="ai-profile-settings" data-revision={revision}>
      <fieldset className="properties-aria ai-profile-presets">
        <legend className="fieldset-legend">{t("ai.presetsLegend")}</legend>
        <div className="ai-profile-preset-row">
          {PRESETS.map((preset) => (
            <Button
              key={preset.id}
              className="control-button"
              variant="secondary"
              size="S"
              onPress={() => applyPreset(preset.id)}
            >
              {preset.labelKey ? t(preset.labelKey) : "Anthropic"}
            </Button>
          ))}
        </div>
        <p className="ai-profile-hint">{t("ai.presetsHint")}</p>
      </fieldset>

      {editable.map((id) => {
        const config = registry.get(id) ?? EMPTY;
        // 키는 입력한 endpoint 의 origin 에 결속된다 — 주소를 바꾸면 다시 입력해야 한다 (ADR-346 h5)
        const origin = keyOrigin(config.baseUrl);
        const keyElsewhere =
          !!config.credentialRef &&
          !!origin &&
          listByokOrigins(config.credentialRef).length > 0 &&
          !listByokOrigins(config.credentialRef).includes(origin);
        return (
          <fieldset key={id} className="properties-aria ai-profile-row">
            <legend className="fieldset-legend">
              {t(PROFILE_LABEL_KEYS[id])}
            </legend>

            <div className="ai-profile-field">
              <span aria-hidden="true">{t("editor.provider")}</span>
              <PanelSelect
                aria-label={t("editor.provider")}
                selectedKey={config.provider}
                onSelectionChange={(key) => {
                  if (key != null)
                    update(id, {
                      provider: String(key) as AgentProfileConfig["provider"],
                    });
                }}
                trigger={<SelectValue />}
              >
                <PanelSelectItem
                  id="openai-compatible"
                  label={t("ai.openAiCompatibleHint")}
                />
                <PanelSelectItem id="anthropic" label="Anthropic" />
              </PanelSelect>
            </div>

            <label className="ai-profile-field">
              <span>{t("editor.endpoint")}</span>
              <Input
                className="ai-profile-input"
                type="text"
                value={config.baseUrl}
                placeholder={`${OLLAMA_BASE_URL}…`}
                onChange={(e) => update(id, { baseUrl: e.target.value })}
              />
            </label>

            <label className="ai-profile-field">
              <span>{t("ai.model")}</span>
              <Input
                className="ai-profile-input"
                type="text"
                value={config.model}
                placeholder={t("ai.modelPlaceholder")}
                onChange={(e) => update(id, { model: e.target.value })}
              />
            </label>

            <label className="ai-profile-field">
              <span>{t("ai.keyName")}</span>
              <Input
                className="ai-profile-input"
                type="text"
                value={config.credentialRef ?? ""}
                placeholder={t("ai.keyNamePlaceholder")}
                onChange={(e) =>
                  update(id, { credentialRef: e.target.value || undefined })
                }
              />
            </label>

            {config.credentialRef ? (
              <label className="ai-profile-field">
                <span>{t("ai.keyValue")}</span>
                <Input
                  className="ai-profile-input"
                  type="password"
                  autoComplete="off"
                  placeholder={t("ai.keyValuePlaceholder")}
                  onChange={(e) => {
                    const value = e.target.value;
                    if (!value || !config.credentialRef || !origin) return;
                    setByokKey(config.credentialRef, origin, value);
                    // 키 값 칸은 값을 들고 있지 않아 — 「다시 입력」 안내를 거두려면 다시 그린다
                    setRevision((r) => r + 1);
                  }}
                />
              </label>
            ) : null}
            {keyElsewhere ? (
              <p className="ai-profile-hint" role="status">
                {t("ai.keyOriginChanged")}
              </p>
            ) : null}
          </fieldset>
        );
      })}

      <fieldset className="properties-aria ai-profile-secrets">
        <legend className="fieldset-legend">{t("ai.keyStorageLegend")}</legend>
        <Checkbox
          className="ai-profile-check"
          isSelected={persist}
          onChange={(next) => {
            setPersistOptIn(next);
            setPersist(next);
          }}
        >
          {t("ai.keyStorageToggle")}
        </Checkbox>
        <p className="ai-profile-hint">{t("ai.keyStorageHint")}</p>
      </fieldset>
    </div>
  );
}
