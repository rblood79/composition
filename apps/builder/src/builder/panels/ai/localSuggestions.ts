/** 추천은 실행 능력의 새 정본이 아니다. 현재 계약으로 후보를 만들고 실제 compiler로 거른다. */
import type { ResolvedField } from "@composition/shared";
import type { CompilerProposal } from "../../../services/ai/compiler/contracts";
import { compileRequest } from "../../../services/ai/compiler/compile";
import {
  validateProgram,
  type CommandContext,
  type CommandManifest,
} from "../../../services/ai/compiler/manifest";
import { translateKey } from "@/i18n";
import { racSuggestionFeatures } from "./racSuggestionFeatures";

export interface LocalSuggestion {
  label: string;
  execution?: CompilerProposal;
  request: string;
  group: "component" | "common" | "create";
}

const commonKeys = [
  "variant",
  "size",
  "fillStyle",
  "staticColor",
  "isDisabled",
];

export function getLocalSuggestions({
  manifest,
  context,
  identity = "unbound",
  fields,
  t,
  label = (value) => value,
}: {
  identity?: string;
  manifest: CommandManifest;
  context: CommandContext;
  fields: readonly ResolvedField[];
  /** 문구 — `ai.suggest.*` (`<prop>.on` · `<prop>.off` 은 켜고 끄는 동작의 이름). */
  t: Parameters<typeof translateKey>[0];
  label?: (value: string) => string;
}): LocalSuggestion[] {
  const candidates: LocalSuggestion[] = [];
  const target = context.nodes.find((node) => node.id === context.selectedId);
  const type = target?.componentType ?? target?.type ?? "";
  const eligible = fields.filter(
    (field) => !field.editorHidden && !field.visibleWhen,
  );
  const addField = (key: string, group: LocalSuggestion["group"]) => {
    const field = eligible.find(
      (field) => field.key === key && field.origin === "semantic",
    );
    if (!field) return;
    const preferred =
      key === "selectionMode"
        ? "multiple"
        : key === "type"
          ? type === "Button"
            ? "submit"
            : "email"
          : undefined;
    const alternatives = field.options?.filter(
      (option) => option.value !== String(field.currentValue),
    );
    const option =
      alternatives?.find((option) => option.value === preferred) ??
      alternatives?.[0];
    let value: string | number | boolean | undefined =
      option?.value ??
      (field.kind === "boolean" ? !field.currentValue : undefined);
    if (field.kind === "number" && (key === "step" || key === "value")) {
      const min = Number(
        fields.find((f) => f.key === "minValue")?.currentValue ?? 0,
      );
      const max = Number(
        fields.find((f) => f.key === "maxValue")?.currentValue ?? 100,
      );
      if (!Number.isFinite(min) || !Number.isFinite(max) || max <= min) return;
      if (key === "step") {
        value = Number(field.currentValue) === 5 || max - min < 5 ? 1 : 5;
        if (value > max - min) return;
      } else {
        const step = Number(
          fields.find((f) => f.key === "step")?.currentValue ?? 1,
        );
        if (!Number.isFinite(step) || step <= 0) return;
        value = Math.min(max, min + Math.floor((max - min) / step / 2) * step);
        if (value === field.currentValue) value = min;
      }
    }
    if (value === undefined || value === field.currentValue) return;
    // (이름이 없는 boolean 은 「필드 · 켜기」 로 보인다.)
    const action =
      field.kind === "boolean"
        ? translateKey(t, `ai.suggest.${key}.${value ? "on" : "off"}`, "")
        : "";
    const valueLabel = option
      ? label(option.label ?? String(value))
      : typeof value === "boolean"
        ? t(value ? "ai.suggest.on" : "ai.suggest.off")
        : String(value);
    candidates.push({
      group,
      label: action || `${label(field.label)} · ${valueLabel}`,
      request: `set ${field.key} to ${value}`,
    });
  };
  if (context.selectedId) {
    for (const key of racSuggestionFeatures[type]?.fields ?? [])
      addField(key, "component");
    for (const key of commonKeys) addField(key, "common");
    for (const [key, value] of [
      ["borderRadius", "12px"],
      ["opacity", "0.8"],
    ]) {
      if (
        String(
          fields.find((field) => field.key === key && field.origin === "style")
            ?.currentValue,
        ) === value
      )
        continue;
      candidates.push({
        group: "common",
        label: t(
          key === "opacity" ? "ai.suggest.opacity" : "ai.suggest.borderRadius",
        ),
        request: `set ${key} to ${value}`,
      });
    }
  } else {
    for (const type of ["Button", "Select", "Card"]) {
      const component = manifest.components.find(
        (component) => component.type === type && component.placeable,
      );
      if (component)
        candidates.push({
          group: "create",
          label: t("ai.suggest.add", { component: label(component.label) }),
          request: `Add ${component.type}`,
        });
    }
  }
  const counts = { component: 0, common: 0, create: 0 };
  return candidates.filter((candidate) => {
    const { request, group } = candidate;
    if (counts[group] >= (group === "common" ? 2 : 3)) return false;
    const result = compileRequest(request, manifest, context);
    if (
      result.route !== "direct" ||
      !validateProgram(result.program, manifest, context).ok
    )
      return false;
    const operation = result.program.operations[0];
    if (operation.op === "update_element" && operation.args.props) {
      const props = operation.args.props;
      // 목표가 입력/선택을 받는 것이라면 이를 막는 상태도 같은 history entry에서 해제한다.
      const acceptsInput =
        props.isRequired === true ||
        props.allowsCustomValue === true ||
        (props.selectionMode !== undefined && props.selectionMode !== "none") ||
        props.step !== undefined;
      if (acceptsInput) {
        for (const key of ["isDisabled", "isReadOnly"]) {
          if (
            eligible.some(
              (field) =>
                field.key === key &&
                field.origin === "semantic" &&
                field.kind === "boolean",
            )
          )
            props[key] = false;
        }
      }
      if (!validateProgram(result.program, manifest, context).ok) return false;
    }
    candidate.execution = { identity, program: result.program };
    counts[group]++;
    return true;
  });
}
