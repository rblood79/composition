/**
 * AIPanel - AI 어시스턴트 패널
 *
 * Tool Calling + Agent Loop 기반 AI 디자인 어시스턴트
 * G.3 시각 피드백 연동 포함
 *
 * 통합된 컴포넌트:
 * - ChatContainer: 메인 채팅 컨테이너
 * - ChatMessage: 개별 메시지 표시
 * - ChatInput: 메시지 입력 필드
 */

import { useI18n } from "@/i18n";
import { Button } from "@composition/shared/components";
import {
  ArrowRight,
  Bot,
  ImagePlus,
  Send,
  Settings2,
  Sparkles,
  Square,
  UserRound,
} from "lucide-react";
import type { KeyboardEvent } from "react";
import { useEffect, useRef, useState } from "react";
import type { CompilerProposal } from "../../../services/ai/compiler/contracts";
import type { ChatMessage as ChatMessageType } from "../../../types/integrations/chat.types";
import { iconProps } from "../../../utils/ui/uiConstants";
import { PanelContents } from "../../components/panel/PanelContents";
import { PanelHeader } from "../../components/panel/PanelHeader";
import { ActionIconButton } from "../../components/ui/ActionIconButton";
import { ACTION_ICONS } from "../../config/actionIcons";
import { useConversationStore } from "../../stores/conversation";
import { useAiComposerDraftStore } from "./aiComposerDraft";
import "./AIPanel.css";
import { AdvancedMode } from "./components/AdvancedMode";
import { AgentCommandLogList } from "./components/AgentCommandLogList";
import { AgentControls } from "./components/AgentControls";
import { ToolCallMessage } from "./components/ToolCallMessage";
import { ToolResultMessage } from "./components/ToolResultMessage";
import { useAgentLoop } from "./hooks/useAgentLoop";
import { useLocalSuggestions } from "./hooks/useLocalSuggestions";
import type { LocalSuggestion } from "./localSuggestions";
import { TextArea } from "react-aria-components/TextArea";
import { isImeComposing } from "@/builder/utils/imeComposition";

/** 컨텍스트 메뉴·다중 선택 툴바와 같은 삭제 아이콘 정본 (`config/actionIcons.ts`). */
const DeleteIcon = ACTION_ICONS.delete;

function formatElementType(type: string): string {
  return `${type.charAt(0).toUpperCase()}${type.slice(1)}`;
}

/**
 * ChatMessage - 개별 메시지 표시
 */
interface ChatMessageProps {
  message: ChatMessageType;
}

function ChatMessage({ message }: ChatMessageProps) {
  const { role, content, status, timestamp } = message;
  // 시각은 현재 locale · 시간 형식 설정으로 (ko-KR 하드코딩 제거, 2026-09-16)
  const { formatTime } = useI18n();

  // tool 메시지는 ToolResultMessage로 렌더링
  if (role === "tool") {
    return <ToolResultMessage message={message} />;
  }

  const formatTimestamp = (ts: number) => formatTime(new Date(ts));

  return (
    <div className="ai-message" data-role={role} data-status={status}>
      <div className="ai-message-avatar" aria-hidden="true">
        {role === "user" ? <UserRound size={14} /> : <Bot size={14} />}
      </div>

      <div className="ai-message-content">
        <div className="ai-message-bubble">{content}</div>
        <div className="ai-message-timestamp">{formatTimestamp(timestamp)}</div>
      </div>
    </div>
  );
}

/**
 * ChatInput - 메시지 입력 필드
 */
interface ChatInputProps {
  onSend: (message: string) => void;
  disabled?: boolean;
  placeholder?: string;
}

function ChatInput({ onSend, disabled = false, placeholder }: ChatInputProps) {
  const { t } = useI18n();
  const askLabel = placeholder ?? t("ai.askPlaceholder");
  const [value, setValue] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  // 다른 표면이 넣은 초안 (ADR-212 "AI 로 설명") — 입력창에 채우고 포커스, 전송은 사용자
  const draft = useAiComposerDraftStore((state) => state.draft);
  const [appliedDraft, setAppliedDraft] = useState<string | null>(null);
  if (draft !== null && draft !== appliedDraft) {
    setAppliedDraft(draft);
    setValue(draft);
  }
  if (draft === null && appliedDraft !== null) setAppliedDraft(null);
  useEffect(() => {
    if (draft === null) return;
    const text = useAiComposerDraftStore.getState().consume();
    if (text === null) return;
    const el = textareaRef.current;
    if (el) {
      el.focus();
      el.style.height = "auto";
      el.style.height = `${el.scrollHeight}px`;
    }
  }, [draft]);

  const handleSend = () => {
    const trimmed = value.trim();
    if (trimmed && !disabled) {
      onSend(trimmed);
      setValue("");

      // Reset textarea height
      if (textareaRef.current) {
        textareaRef.current.style.height = "auto";
      }
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !isImeComposing(e) && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleInput = () => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
    }
  };

  return (
    <div className="ai-composer">
      <TextArea
        className="ai-composer-input"
        ref={textareaRef}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={handleKeyDown}
        onInput={handleInput}
        placeholder={askLabel}
        disabled={disabled}
        rows={3}
        aria-label={askLabel}
      />
      <div className="ai-composer-actions">
        <ActionIconButton
          type="button"
          isDisabled
          aria-label={t("ai.addReferenceImage")}
          tooltip={t("ai.addReferenceImageSoon")}
          tooltipPlacement="top"
        >
          <ImagePlus size={iconProps.size} />
        </ActionIconButton>
        <ActionIconButton
          type="button"
          onPress={handleSend}
          isDisabled={disabled || !value.trim()}
          aria-label={t("ai.submit")}
          tooltip={t("ai.submit")}
          tooltipPlacement="top"
        >
          <Send size={iconProps.size} />
        </ActionIconButton>
      </div>
    </div>
  );
}

/**
 * ChatContainer - 메시지 목록 + 입력
 */
interface ChatContainerProps {
  messages: ChatMessageType[];
  onSendMessage: (message: string, proposal?: CompilerProposal) => void;
  isDisabled: boolean;
  selectedElementType?: string;
  suggestions: LocalSuggestion[];
  /** 실행 중인 도구 이름 — 결과가 나오기 전까지 한 줄로 보인다. */
  runningTool?: string | null;
  /** 에이전트 프로파일이 구성돼 있는가 (R2 온보딩 분기). */
  hasAgent: boolean;
  onOpenAdvanced: () => void;
}

/** 제안 묶음 순서 · 제목 키 — create 는 제목 없이 (한 묶음뿐) */
const SUGGESTION_GROUPS: ReadonlyArray<{
  group: "component" | "common" | "create";
  headingKey?: string;
}> = [
  { group: "component", headingKey: "ai.suggestComponentFeatures" },
  { group: "common", headingKey: "ai.suggestCommonEdits" },
  { group: "create" },
];

function ChatContainer({
  messages,
  onSendMessage,
  isDisabled,
  selectedElementType,
  suggestions,
  runningTool,
  hasAgent,
  onOpenAdvanced,
}: ChatContainerProps) {
  const { t } = useI18n();
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll
  useEffect(() => {
    if (messages.length > 0) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, selectedElementType]);

  const targetLabel = selectedElementType
    ? t("ai.targetSelected", { type: formatElementType(selectedElementType) })
    : t("ai.targetPage");

  return (
    <PanelContents className="ai-contents">
      <div className="ai-transcript" aria-live="polite">
        {messages.length === 0 ? (
          <div
            className="ai-welcome"
            role="group"
            aria-label={t("ai.welcomeLabel")}
          >
            <p className="ai-intro">
              {t(hasAgent ? "ai.intro" : "ai.welcomeBody")}
            </p>
            {!hasAgent && (
              <p className="ai-context-label">{t("ai.welcomeKeyNotice")}</p>
            )}
            {!hasAgent && (
              <Button
                className="ai-suggestion"
                variant="secondary"
                size="S"
                onPress={onOpenAdvanced}
              >
                <Sparkles size={iconProps.size} aria-hidden="true" />
                <span>{t("ai.openAgentSettings")}</span>
              </Button>
            )}
          </div>
        ) : (
          <>
            {messages.map((message) => (
              <ChatMessage key={message.id} message={message} />
            ))}
            {runningTool ? (
              <ToolCallMessage name={runningTool} status="running" />
            ) : null}
          </>
        )}
        {suggestions.length > 0 && (
          <div className="ai-welcome">
            <p className="ai-context-label">
              {t("ai.suggestionsIntro", { target: targetLabel })}
            </p>
            <div
              className="ai-suggestions"
              role="group"
              aria-label={t("ai.suggestionsLabel")}
            >
              {SUGGESTION_GROUPS.map(({ group, headingKey }) => {
                const items = suggestions.filter(
                  (suggestion) => suggestion.group === group,
                );
                if (!items.length) return null;
                const heading = headingKey ? t(headingKey) : undefined;
                return (
                  <div
                    key={group}
                    className="ai-suggestion-group"
                    role={heading ? "group" : undefined}
                    aria-label={heading}
                  >
                    {heading && (
                      <p className="ai-suggestion-heading">{heading}</p>
                    )}
                    {items.map((suggestion) => (
                      <Button
                        key={suggestion.request}
                        className="ai-suggestion"
                        variant="secondary"
                        size="S"
                        onPress={() =>
                          suggestion.execution
                            ? onSendMessage(
                                suggestion.label,
                                suggestion.execution,
                              )
                            : onSendMessage(suggestion.request)
                        }
                        isDisabled={isDisabled}
                      >
                        <ArrowRight size={iconProps.size} aria-hidden="true" />
                        <span title={suggestion.label}>{suggestion.label}</span>
                      </Button>
                    ))}
                  </div>
                );
              })}
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      <div className="ai-composer-region">
        <ChatInput onSend={onSendMessage} disabled={isDisabled} />
        <p className="ai-disclaimer">{t("ai.disclaimer")}</p>
      </div>
    </PanelContents>
  );
}

/**
 * AIPanelContent - AI 패널 메인 로직
 */
function AIPanelContent() {
  const { t } = useI18n();
  /**
   * 고급 모드 (ADR-134 Phase 8, D9) — 기본 표면은 입력과 결과만 남기고, 모델 구성·라우팅·
   * 계획 분해는 한 번의 명시적 전환 뒤로 격리한다.
   */
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const {
    messages,
    progress,
    runningTool,
    isStreaming,
    isAgentRunning,
    currentTurn,
    hasAgent,
    runAgent,
    stopAgent,
  } = useAgentLoop();

  const { selectedType: selectedElementType, suggestions } =
    useLocalSuggestions();

  const { clearConversation } = useConversationStore();

  const isDisabled = isStreaming || isAgentRunning;

  return (
    <div className="panel">
      <PanelHeader
        icon={<Bot size={iconProps.size} />}
        title={t("panels.ai")}
        panelId="ai"
        actions={
          <>
            {isStreaming && !isAgentRunning && (
              <ActionIconButton
                onPress={stopAgent}
                type="button"
                aria-label={t("ai.agentStop")}
                tooltip={t("ai.agentStop")}
              >
                <Square size={12} />
              </ActionIconButton>
            )}
            {isAgentRunning && (
              <AgentControls currentTurn={currentTurn} onStop={stopAgent} />
            )}
            <ActionIconButton
              onPress={() => setAdvancedOpen((open) => !open)}
              type="button"
              aria-label={t("ai.advancedMode")}
              aria-pressed={advancedOpen}
              tooltip={t("ai.advancedModeHint")}
            >
              <Settings2
                color={iconProps.color}
                strokeWidth={iconProps.strokeWidth}
                size={iconProps.size}
              />
            </ActionIconButton>
            {messages.length > 0 && !isDisabled && (
              <ActionIconButton
                onPress={clearConversation}
                type="button"
                aria-label="Clear conversation"
                tooltip={t("ai.resetConversation")}
              >
                <DeleteIcon
                  color={iconProps.color}
                  strokeWidth={iconProps.strokeWidth}
                  size={iconProps.size}
                />
              </ActionIconButton>
            )}
          </>
        }
      />
      {advancedOpen ? (
        <PanelContents className="ai-contents">
          <AdvancedMode progress={progress} />
        </PanelContents>
      ) : (
        <>
          <AgentCommandLogList />
          <ChatContainer
            messages={messages}
            onSendMessage={runAgent}
            isDisabled={isDisabled}
            selectedElementType={selectedElementType}
            suggestions={suggestions}
            runningTool={runningTool}
            hasAgent={hasAgent}
            onOpenAdvanced={() => setAdvancedOpen(true)}
          />
        </>
      )}
    </div>
  );
}

// 비활성 gating 은 PanelWorkspace 의 <Activity mode="hidden"> 이 담당 (ADR-922)
export function AIPanel() {
  return <AIPanelContent />;
}
