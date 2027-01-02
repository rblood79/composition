/**
 * 행 오른쪽 액션 칸 — 한 칸에는 액션 하나 (사용자 결정 2026-12-12 「오른쪽 액션 영역」 시안).
 *
 * 칩이던 켜짐 · 꺼짐 (isInvalid · shouldFlip · searchMatch) 과 고르기 (target) 가 자기 기준 행 (오류 메시지 ·
 * 위치 · 검색어 · URL · 펼친 항목) 의 오른쪽 칸으로 온다. 「기본값으로」 가 생기면 두 액션이 한 칸에 못 서니
 * 원래 액션과 「기본값으로」 가 ⋮ 메뉴 하나로 합친다. 켜짐 · 꺼짐은 채움이 아니라 아이콘 모양으로 보인다
 * (`SwatchIconButton.css` 2026-09-15 판정).
 */
import type { ResolvedField } from "@composition/shared";
import {
  Circle,
  FlipVertical,
  FlipVertical2,
  ListChecks,
  ListTodo,
  ScanSearch,
  Search,
  Triangle,
  TriangleAlert,
} from "lucide-react";
import type { ComponentType } from "react";
import { translateKey, useI18n, useSemanticLabel } from "../../../../i18n";
import { PropertyRowMenu } from "../../../components/property/PropertyRowMenu";
import {
  ActionTooltipTrigger,
  SwatchIconToggleButton,
} from "../../../components/ui";
import { ACTION_ICONS } from "../../../config/actionIcons";
import { iconProps } from "../../../../utils/ui/uiConstants";
import { useFieldValue } from "./fieldValueSource";

type Icon = ComponentType<{
  size?: number;
  strokeWidth?: number;
  "aria-hidden"?: boolean | "true" | "false";
}>;

export interface RowActionDef {
  /** 이 key 의 행 오른쪽 칸에 선다. */
  anchor: string;
  /** toggle = 켜짐 · 꺼짐 단추 · menu-toggle = ⋮ 메뉴 안 항목 하나 · choice = 값 고르는 ⋮ 메뉴. */
  mode: "toggle" | "menu-toggle" | "choice";
  /** [켜짐, 꺼짐] 아이콘 — 모양으로 구분한다. */
  icons?: readonly [Icon, Icon];
  /** enum 을 켜짐 · 꺼짐으로 쓸 때의 값. */
  onValue?: string;
  offValue?: string;
  /** 메뉴 트리거 이름 · 항목 이름 (i18n 키 · 없으면 필드 이름). */
  labelKey?: string;
}

export const ROW_ACTION_FIELDS: Readonly<Record<string, RowActionDef>> = {
  isInvalid: {
    anchor: "errorMessage",
    mode: "toggle",
    icons: [TriangleAlert, Triangle],
  },
  shouldFlip: {
    anchor: "placement",
    mode: "toggle",
    icons: [FlipVertical2, FlipVertical],
  },
  searchMatch: {
    anchor: "searchText",
    mode: "toggle",
    icons: [ScanSearch, Search],
    onValue: "fuzzy",
    offValue: "contains",
    labelKey: "propertiesPanel.fuzzySearch",
  },
  allowsMultipleExpanded: {
    anchor: "expandedKeys",
    mode: "menu-toggle",
    icons: [ListChecks, ListTodo],
    labelKey: "propertiesPanel.expandMultiple",
  },
  target: { anchor: "href", mode: "choice" },
};

/** 필드가 행 오른쪽 칸 액션으로 옮겨 가는 키인가 — 기준 행이 같은 구획에 있을 때만 (`anchors`). */
export function rowActionOf(
  field: Pick<ResolvedField, "key">,
  anchors: ReadonlySet<string>,
): RowActionDef | undefined {
  const def = ROW_ACTION_FIELDS[field.key];
  return def && anchors.has(def.anchor) ? def : undefined;
}

const NON_RESETTABLE_KINDS: ReadonlySet<string> = new Set([
  "binding",
  "items-manager",
  "boolean",
]);

export function isResettable(field: ResolvedField): boolean {
  return field.baseValue !== undefined && !NON_RESETTABLE_KINDS.has(field.kind);
}

/** 「기본값으로」 가 설 칸인가 — 값이 기준값과 다르거나, 같은 값을 직접 적어 원본을 따르지 않는다. */
export function canReset(field: ResolvedField, value: unknown): boolean {
  return (
    isResettable(field) &&
    (field.isStated === true || differs(value, field.baseValue))
  );
}

export function differs(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return false;
  if (typeof a === "object" && typeof b === "object" && a && b) {
    return JSON.stringify(a) !== JSON.stringify(b);
  }
  return true;
}

type Write = (field: ResolvedField, value: unknown) => void;

function isOn(def: RowActionDef, value: unknown): boolean {
  return def.onValue != null ? value === def.onValue : value === true;
}

/**
 * 켜짐 · 꺼짐 boolean 의 쓸 값 — 기본값이 없는 칸은 끄면 own 쓰기를 지운다 (≠ base 인 `false` 가
 * instance override 로 남지 않게). 칩 · 자물쇠 · 머리줄 토글 · 필수 표시가 같은 규칙이다.
 */
export function booleanWrite(
  field: Pick<ResolvedField, "baseValue">,
  on: boolean,
): boolean | undefined {
  return on || field.baseValue !== undefined ? on : undefined;
}

/** 켜짐 · 꺼짐 아이콘 단추 — 모양 (`Icon`) 이 상태를 말한다. */
export function RowToggleButton({
  label,
  on,
  Icon,
  onChange,
}: {
  label: string;
  on: boolean;
  Icon: Icon;
  onChange: (next: boolean) => void;
}) {
  return (
    <ActionTooltipTrigger tooltip={label}>
      <SwatchIconToggleButton
        aria-label={label}
        isSelected={on}
        onChange={onChange}
      >
        <Icon
          aria-hidden="true"
          size={iconProps.size}
          strokeWidth={iconProps.strokeWidth}
        />
      </SwatchIconToggleButton>
    </ActionTooltipTrigger>
  );
}

function nextValue(
  def: RowActionDef,
  field: ResolvedField,
  on: boolean,
): unknown {
  if (def.onValue != null) return on ? def.onValue : def.offValue;
  return booleanWrite(field, on);
}

const ResetIcon = ACTION_ICONS.reset;

/**
 * 행의 오른쪽 칸 — `actions` 가 이 행의 필드에 딸린 액션 필드들. 「기본값으로」 가 없으면 액션 하나,
 * 있으면 ⋮ 메뉴 하나.
 */
export function FieldRowActions({
  row,
  actions,
  elementId,
  write,
  reset,
}: {
  row: readonly ResolvedField[];
  actions: readonly ResolvedField[];
  elementId: string | undefined;
  write: Write;
  /** 직접 적은 값을 지워 기준값으로 돌아간다. */
  reset: (field: ResolvedField) => void;
}) {
  const { t } = useI18n();
  const first = row[0]!;
  const second = row[1] ?? first;
  const action = actions[0]!;
  const def = ROW_ACTION_FIELDS[action.key]!;
  const v0 = useFieldValue(elementId, first.origin, first.key, first.baseValue);
  const v1 = useFieldValue(
    elementId,
    second.origin,
    second.key,
    second.baseValue,
  );
  const av = useFieldValue(
    elementId,
    action.origin,
    action.key,
    action.baseValue,
  );
  const values = [v0, row[1] ? v1 : undefined];
  const dirty = row.filter((field, i) => canReset(field, values[i]));
  const local = useSemanticLabel();
  const name = def.labelKey
    ? translateKey(t, def.labelKey, action.label)
    : local(action.label);
  const on = isOn(def, av ?? action.baseValue);
  const [OnIcon, OffIcon] = def.icons ?? [ListChecks, ListTodo];
  const StateIcon = on ? OnIcon : OffIcon;
  const resetLabel = t("propertiesPanel.resetField", {
    labels: dirty.map((f) => f.label).join(" · "),
  });
  const resetAll = () => {
    for (const field of dirty) reset(field);
  };
  const flip = () => write(action, nextValue(def, action, !on));

  let body: React.ReactNode;
  if (def.mode === "choice") {
    const current = String(av ?? action.baseValue ?? "");
    const choices = (action.options ?? []).map((option) => ({
      id: `choice:${option.value}`,
      label: local(option.label),
      icon: option.value === current ? ListChecks : Circle,
    }));
    body = (
      <PropertyRowMenu
        label={name}
        items={
          dirty.length > 0
            ? [...choices, { id: "reset", label: resetLabel, icon: ResetIcon }]
            : choices
        }
        onAction={(id) => {
          if (id === "reset") resetAll();
          else write(action, id.slice("choice:".length));
        }}
      />
    );
  } else if (def.mode === "menu-toggle" || dirty.length > 0) {
    body = (
      <PropertyRowMenu
        label={name}
        items={[
          { id: "toggle", label: name, icon: StateIcon },
          ...(dirty.length > 0
            ? [{ id: "reset", label: resetLabel, icon: ResetIcon }]
            : []),
        ]}
        onAction={(id) => (id === "reset" ? resetAll() : flip())}
      />
    );
  } else {
    body = (
      <RowToggleButton label={name} on={on} Icon={StateIcon} onChange={flip} />
    );
  }
  return <div className="fieldset-actions actions-field">{body}</div>;
}

/** 구획 머리줄의 켜짐 · 꺼짐 (팝업의 열림) — 기준 행이 없는 액션. */
export function HeaderToggleAction({
  field,
  elementId,
  write,
}: {
  field: ResolvedField;
  elementId: string | undefined;
  write: Write;
}) {
  const label = useSemanticLabel()(field.label);
  const value = useFieldValue(
    elementId,
    field.origin,
    field.key,
    field.baseValue,
  );
  const on = value === true;
  return (
    <RowToggleButton
      label={label}
      on={on}
      Icon={on ? ListChecks : Circle}
      onChange={(next) => write(field, booleanWrite(field, next))}
    />
  );
}
