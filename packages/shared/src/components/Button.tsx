import {
  createContext,
  forwardRef,
  useContext,
  useEffect,
  useState,
  type Context,
} from "react";
import { composeRenderProps } from "react-aria-components/composeRenderProps";
import {
  Button as RACButton,
  ButtonProps as RACButtonProps,
} from "react-aria-components/Button";
import { useFocusRing } from "@react-aria/focus";
import { mergeProps } from "@react-aria/utils";
import type { ButtonVariant, ComponentSize, StaticColor } from "../types";
import { ProgressCircle } from "./ProgressCircle";
import {
  CATALOG_BUTTON_PENDING_DELAY_MS,
  CATALOG_BUTTON_PENDING_LABELS,
  catalogButtonPendingIndicator,
} from "../catalog/document/buttonPending";

import { catalogDomPartIfInstalled } from "../catalog/runtime/domParts";
import { useOverlayTriggerPress } from "./useOverlayTriggerPress";

/** Read where no Select can be around the Button (the picker family is not installed). */
const NO_SELECT = createContext<unknown>(null);

const FieldTriggerButton = forwardRef<HTMLButtonElement, RACButtonProps>(
  function FieldTriggerButton(props, ref) {
    const press = useOverlayTriggerPress();
    // RAC Select · ComboBox · DatePicker · DateRangePicker 의 ButtonContext.isPressed=open을 덮고 실제 press는 usePress에 맡긴다. 값은 RAC
    // Button 의 props 로 준다 (`isPressed` = render 값 `ctx.isPressed || isPressed`, `onPressStart`
    // 는 context 와 mergeProps 로 이어진다) — PressResponder 로 감싸면 RAC 가 항목을 모으려 숨은
    // 트리에 한 번 더 그리는 사본 (RAC Button 은 null) 이 「pressable child 없음」 경고를 낸다.
    return (
      <RACButton
        {...props}
        {...{ isPressed: press.isPressed }}
        onPressStart={(event) => {
          props.onPressStart?.(event);
          press.onPressStart(event);
        }}
        ref={ref}
      />
    );
  },
);

/**
 * S2 `usePendingState` (`Button.tsx`): the pending circle shows a second after `isPending` turns on
 * — a short pending state does not flash it — and goes at once when it turns off.
 */
export function usePendingState(isPending: boolean): boolean {
  const [elapsed, setElapsed] = useState(false);
  useEffect(() => {
    if (!isPending) return;
    const timeout = setTimeout(
      () => setElapsed(true),
      CATALOG_BUTTON_PENDING_DELAY_MS,
    );
    return () => {
      clearTimeout(timeout);
      setElapsed(false);
    };
  }, [isPending]);
  return isPending && elapsed;
}

/** RAC Button's render-function argument (its render props with `defaultChildren`). */
type PendingRenderProps = Parameters<
  Extract<RACButtonProps["children"], (...args: never[]) => unknown>
>[0];

export interface ButtonProps extends RACButtonProps {
  /** A field's own button that opens its overlay (ComboBox · DatePicker · DateRangePicker). */
  isFieldTrigger?: boolean;
  variant?: ButtonVariant;
  /** Fill style: fill (solid) or outline (S2) */
  fillStyle?: "fill" | "outline";
  size?: ComponentSize;
  /** Static color for colored/image backgrounds (S2) — fixed black/white scheme */
  staticColor?: StaticColor;
}

/**
 * 🚀 Phase 4: data-* 패턴 전환
 * - tailwind-variants 제거
 * - data-variant, data-size 속성으로 스타일 적용
 */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  function Button(props, ref) {
    const {
      children,
      variant = "primary",
      fillStyle = "fill",
      size = "M",
      staticColor,
      className,
      style,
      isFieldTrigger = false,
      ...restProps
    } = props;
    // (RAC's `SelectStateContext`, when the picker family is installed — importing it here would
    //  bring RAC's Select to every document that has a Button: ADR-353. Without the family there is
    //  no Select to be inside.)
    const select = useContext(
      (catalogDomPartIfInstalled("RacSelectStateContext") ??
        NO_SELECT) as Context<unknown>,
    );
    const picker =
      select !== null ||
      (restProps as Record<string, unknown>)["data-picker"] === "true";
    const AriaButton =
      picker || isFieldTrigger ? FieldTriggerButton : RACButton;
    const { focusProps, isFocusVisible } = useFocusRing();
    const quiet =
      (restProps as Record<string, unknown>)["data-quiet"] === "true";
    // S2 Button `isPending` (`buttonPending.ts`): the content stays laid out but hidden, the
    // indeterminate circle sits at the centre in the button's text color — after S2's delay. RAC
    // marks the element (`data-pending` · `aria-disabled`) and blocks the press.
    const isPending = props.isPending === true;
    const isProgressVisible = usePendingState(isPending);
    const pendingIndicator = isPending
      ? catalogButtonPendingIndicator(size)
      : undefined;

    return (
      <AriaButton
        ref={ref}
        {...mergeProps(restProps, focusProps)}
        type={props.type}
        isDisabled={props.isDisabled}
        data-picker={picker ? "true" : undefined}
        data-variant={variant}
        data-fill-style={fillStyle}
        data-size={size}
        data-static-color={staticColor}
        data-focus-visible={isFocusVisible || undefined}
        className={composeRenderProps(className, (cls) => {
          // A quiet field's box (a quiet Select's trigger, `data-quiet`): the field sheet draws it
          // (no fill, an underline) — the filled `.button-base` paint (a later layer) stays off.
          const base =
            quiet || picker
              ? "react-aria-Button"
              : "react-aria-Button button-base";
          return cls ? `${base} ${cls}` : base;
        })}
        style={pendingIndicator ? { position: "relative", ...style } : style}
      >
        {pendingIndicator
          ? // (RAC children may be a render function — called with RAC's render props, as RAC does.)
            (renderProps: PendingRenderProps) => (
              <>
                <span
                  data-pending-content=""
                  style={{
                    display: "contents",
                    visibility: isProgressVisible ? "hidden" : undefined,
                  }}
                >
                  {typeof children === "function"
                    ? children(renderProps)
                    : children}
                </span>
                <span
                  data-pending-indicator=""
                  style={{
                    position: "absolute",
                    inset: 0,
                    display: "grid",
                    placeItems: "center",
                    visibility: isProgressVisible ? "visible" : "hidden",
                  }}
                >
                  <ProgressCircle
                    isIndeterminate
                    aria-label={CATALOG_BUTTON_PENDING_LABELS.en}
                    diameter={pendingIndicator.diameter}
                    strokeWidth={pendingIndicator.strokeWidth}
                    indicatorColor="currentColor"
                    trackColor={`color-mix(in srgb, currentColor ${Math.round(pendingIndicator.trackAlpha * 100)}%, transparent)`}
                  />
                </span>
              </>
            )
          : children}
      </AriaButton>
    );
  },
);

export { Slider } from "./Slider";
