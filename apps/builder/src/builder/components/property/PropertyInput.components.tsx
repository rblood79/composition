import React, {
  memo,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

import { useLatestCallbacks } from "./latestCallbacks";

import { useSemanticLabel } from "../../../i18n";
import { PropertyFieldset } from "./PropertyFieldset";

import "./PropertyInput.css";

import { PropertyInputProps, STATE_TRIGGER } from "./PropertyInput.runtime";
import { usePropertySelection } from "./propertySelection";
import { Input } from "react-aria-components/Input";
import { TextArea } from "react-aria-components/TextArea";
import { isImeComposing } from "@/builder/utils/imeComposition";

export const PropertyInputControl = memo(
  function PropertyInput({
    label,
    value,
    onChange,
    type = "text",
    icon,
    placeholder,
    subscribePlaceholder,
    className,
    multiline, // Destructure the new prop
    min,
    max,
    disabled,
    stateNames,
    labelMode,
    suffixLabel,
    afterControl,
    errorId,
    startControl,
    endControl,
    translateLabel = true,
  }: PropertyInputProps) {
    const textLabel = useSemanticLabel();
    const selection = usePropertySelection();
    const selectedElementId = selection.useSelectedId();
    // Local state for input value (debounced save)
    const [inputValue, setInputValue] = useState<string>(String(value ?? ""));
    // `{{` 자동완성 — 캐럿 위치 기준 후보 (stateNames 가 있을 때만)
    const [suggest, setSuggest] = useState<{
      start: number;
      end: number;
      items: string[];
      index: number;
    } | null>(null);
    const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(
      null,
    );
    // APG combobox (목록 팝업) — 입력이 DOM focus 를 갖고 활성 후보는 aria-activedescendant 로 알린다.
    //   RAC ComboBox · Autocomplete 는 입력 전체 글자로 거르는데, 여기는 캐럿 자리의 `{{` 토큰만
    //   바꿔 끼운다 (글 중간 삽입) — 그래서 손으로 두되 combobox 계약은 다 갖춘다 (2026-11-09).
    const listId = useId();
    const optionId = (i: number) => `${listId}-option-${i}`;
    const comboboxProps =
      stateNames && stateNames.length > 0
        ? {
            role: "combobox" as const,
            "aria-autocomplete": "list" as const,
            "aria-haspopup": "listbox" as const,
            "aria-expanded": suggest !== null,
            "aria-controls": suggest ? listId : undefined,
            "aria-activedescendant": suggest
              ? optionId(suggest.index)
              : undefined,
          }
        : {};

    const updateSuggest = (text: string, caret: number | null) => {
      if (!stateNames || stateNames.length === 0 || caret === null) {
        setSuggest(null);
        return;
      }
      const before = text.slice(0, caret);
      const match = STATE_TRIGGER.exec(before);
      if (!match) {
        setSuggest(null);
        return;
      }
      const prefix = (match[1] ?? "").toLowerCase();
      const items = stateNames.filter((name) =>
        name.toLowerCase().startsWith(prefix),
      );
      if (items.length === 0) {
        setSuggest(null);
        return;
      }
      setSuggest({
        start: caret - match[0].length,
        end: caret,
        items,
        index: 0,
      });
    };

    const applySuggestion = (name: string) => {
      if (!suggest) return;
      const next = `${inputValue.slice(0, suggest.start)}{{ ${name} }}${inputValue.slice(suggest.end)}`;
      setInputValue(next);
      setSuggest(null);
      const caret = suggest.start + name.length + 6;
      requestAnimationFrame(() => {
        const el = inputRef.current;
        if (el) {
          el.focus();
          el.setSelectionRange(caret, caret);
        }
      });
    };

    const errorProps = errorId
      ? { "aria-invalid": true as const, "aria-describedby": errorId }
      : {};
    // (A refused text put back to the kept value is an answer too — the caller clears its error.)
    const needsCommit = () =>
      inputValue !== String(value ?? "") || errorId !== undefined;

    // ⭐ useRef로 변경: 즉시 반영되는 플래그 (useState는 비동기!)
    const justSavedViaEnterRef = useRef(false);
    const focusedElementIdRef = useRef<string | null>(null);

    // Sync local state with prop value / selection when it changes externally
    const [inputSource, setInputSource] = useState({
      value,
      selectedElementId,
    });
    const sourceChanged =
      inputSource.value !== value ||
      inputSource.selectedElementId !== selectedElementId;
    if (sourceChanged) {
      setInputSource({ value, selectedElementId });
      setInputValue(String(value ?? ""));
    }
    useEffect(() => {
      justSavedViaEnterRef.current = false;
      focusedElementIdRef.current = null;
    }, [value, selectedElementId]);

    // A filled input does not display its hint. Preserve the new external value during the
    // render that schedules the draft reset, so that render does not evaluate an unused hint.
    const hintVisible =
      (sourceChanged ? String(value ?? "") : inputValue) === "";
    const subscribeHint = useCallback(
      (notify: () => void) =>
        typeof placeholder === "function" && hintVisible && subscribePlaceholder
          ? subscribePlaceholder(notify)
          : () => {},
      [placeholder, hintVisible, subscribePlaceholder],
    );
    const shownPlaceholder = useSyncExternalStore(subscribeHint, () =>
      typeof placeholder === "function"
        ? hintVisible
          ? placeholder()
          : undefined
        : placeholder,
    );

    // A field removed while focused (a tab switch, a closing popover) gets no blur: the browser
    // fires it during React's commit, when React delivers no events. Commit the edit on unmount
    // instead — the same rule as a blur (changed value · same selection). 2026-10-29: the API
    // editor dropped the text typed just before another tab was pressed.
    const editingRef = useRef(false);
    const pendingRef = useRef({ inputValue, value, onChange, selection });
    // (Written at commit — a render that never commits must not reach the unmount.)
    useLayoutEffect(() => {
      pendingRef.current = { inputValue, value, onChange, selection };
    });
    useEffect(
      () => () => {
        if (!editingRef.current) return;
        const pending = pendingRef.current;
        const focusedId = focusedElementIdRef.current;
        if (
          focusedId !== null &&
          pending.selection.readSelectedId() !== focusedId
        )
          return;
        if (pending.inputValue !== String(pending.value ?? ""))
          pending.onChange(pending.inputValue);
      },
      [],
    );

    // A refused write (`false`) puts the shown text back to the value the document kept.
    const commit = (next: string) => {
      const answer = onChange(next);
      if (answer instanceof Promise)
        void answer.then((ok) => {
          if (ok === false)
            setInputValue(String(pendingRef.current.value ?? ""));
        });
    };

    const handleFocus = (
      e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>,
    ) => {
      // Select all text on focus for easier editing
      e.target.select();
      // Reset flag on focus (new editing session)
      justSavedViaEnterRef.current = false;
      editingRef.current = true;
      focusedElementIdRef.current = selectedElementId ?? null;
    };

    const handleChange = (newValue: string) => {
      // Update local state immediately for responsive UI
      setInputValue(newValue);
      updateSuggest(newValue, inputRef.current?.selectionStart ?? null);
    };

    const handleBlur = () => {
      editingRef.current = false;
      // ⭐ Skip save if we just saved via Enter key (useRef는 즉시 반영됨!)
      if (justSavedViaEnterRef.current) {
        justSavedViaEnterRef.current = false;
        return;
      }

      const currentElementId = selection.readSelectedId();
      if (
        focusedElementIdRef.current !== null &&
        currentElementId !== focusedElementIdRef.current
      ) {
        return;
      }

      // Save to parent only on blur (reduces DB calls)
      if (needsCommit()) {
        commit(inputValue);
      }
    };

    const handleKeyDown = (
      e: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>,
    ) => {
      if (suggest) {
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
          e.preventDefault();
          const delta = e.key === "ArrowDown" ? 1 : -1;
          setSuggest({
            ...suggest,
            index:
              (suggest.index + delta + suggest.items.length) %
              suggest.items.length,
          });
          return;
        }
        if ((e.key === "Enter" || e.key === "Tab") && !isImeComposing(e)) {
          e.preventDefault();
          applySuggestion(suggest.items[suggest.index]);
          return;
        }
        if (e.key === "Escape") {
          e.preventDefault();
          setSuggest(null);
          return;
        }
      }
      if (e.key === "Enter" && !isImeComposing(e) && !multiline) {
        // Save on Enter (only for single-line inputs)
        e.preventDefault();
        if (needsCommit()) {
          commit(inputValue);
          // ⭐ useRef로 즉시 플래그 설정 (setState와 달리 동기적!)
          justSavedViaEnterRef.current = true;
        }
        // Blur the input to confirm the change
        (e.target as HTMLInputElement | HTMLTextAreaElement).blur();
      }
    };

    const suggestionList = suggest ? (
      <ul
        id={listId}
        className="property-input-suggest"
        role="listbox"
        aria-label={textLabel("Available variables")}
      >
        {suggest.items.map((name, i) => (
          <li
            key={name}
            id={optionId(i)}
            role="option"
            aria-selected={i === suggest.index}
            className="property-input-suggest-item"
            data-active={i === suggest.index ? "true" : undefined}
            // mousedown 은 input blur 보다 먼저 — preventDefault 로 blur 저장을 막고 넣는다
            onMouseDown={(e) => {
              e.preventDefault();
              applySuggestion(name);
            }}
          >
            {`{{ ${name} }}`}
          </li>
        ))}
      </ul>
    ) : null;

    return (
      <PropertyFieldset
        legend={label}
        translateLegend={translateLabel}
        icon={icon}
        labelMode={labelMode}
        suffixLabel={suffixLabel}
        afterControl={afterControl}
        className={
          stateNames && stateNames.length > 0
            ? `${className ?? ""} property-input-with-suggest`.trim()
            : className
        }
      >
        {startControl}
        {multiline ? (
          <TextArea
            ref={(el) => {
              inputRef.current = el;
            }}
            className="react-aria-TextArea resize-y" // Added resize-y for vertical resizing
            value={inputValue}
            onChange={(e) => handleChange(e.target.value)}
            onFocus={handleFocus}
            onBlur={() => {
              setSuggest(null);
              handleBlur();
            }}
            onKeyDown={handleKeyDown}
            {...comboboxProps}
            {...errorProps}
            placeholder={shownPlaceholder}
            rows={4} // Default rows for textarea
            disabled={disabled}
          />
        ) : (
          <Input
            ref={(el) => {
              inputRef.current = el;
            }}
            className="react-aria-Input"
            type={type}
            value={inputValue}
            onChange={(e) => handleChange(e.target.value)}
            onFocus={handleFocus}
            onBlur={() => {
              setSuggest(null);
              handleBlur();
            }}
            onKeyDown={handleKeyDown}
            {...comboboxProps}
            {...errorProps}
            placeholder={shownPlaceholder}
            min={min}
            max={max}
            disabled={disabled}
          />
        )}
        {endControl}
        {suggestionList}
      </PropertyFieldset>
    );
  },
  (prevProps, nextProps) => {
    // ⭐ 커스텀 비교: onChange 함수 참조는 무시하고 실제 값만 비교
    return (
      prevProps.label === nextProps.label &&
      prevProps.translateLabel === nextProps.translateLabel &&
      prevProps.value === nextProps.value &&
      prevProps.type === nextProps.type &&
      prevProps.placeholder === nextProps.placeholder &&
      prevProps.subscribePlaceholder === nextProps.subscribePlaceholder &&
      prevProps.className === nextProps.className &&
      prevProps.multiline === nextProps.multiline &&
      prevProps.min === nextProps.min &&
      prevProps.max === nextProps.max &&
      prevProps.disabled === nextProps.disabled &&
      prevProps.icon === nextProps.icon &&
      prevProps.stateNames === nextProps.stateNames &&
      prevProps.labelMode === nextProps.labelMode &&
      prevProps.suffixLabel === nextProps.suffixLabel &&
      prevProps.afterControl === nextProps.afterControl &&
      prevProps.errorId === nextProps.errorId &&
      prevProps.startControl === nextProps.startControl &&
      prevProps.endControl === nextProps.endControl
    );
  },
);
const CALLBACK_KEYS: readonly (keyof PropertyInputProps)[] = ["onChange"];
export function PropertyInput(props: PropertyInputProps) {
  const current = useLatestCallbacks(props, CALLBACK_KEYS);
  return <PropertyInputControl {...current} />;
}
