import type { ComponentState } from "../types";

/** RAC의 상호작용 상태를 전달한다. 컴포넌트의 선택 여부와 편집기 선택은 별도로 처리한다. */
export interface RacStateInput {
  isDisabled?: boolean;
  isHovered?: boolean;
  isPressed?: boolean;
  isFocusVisible?: boolean;
}

/** 여러 상태가 겹치면 disabled, pressed, hover, focusVisible 순서로 하나를 고른다. */
export function racStateAttrs(input: RacStateInput): ComponentState {
  if (input.isDisabled) return "disabled";
  if (input.isPressed) return "pressed";
  if (input.isHovered) return "hover";
  if (input.isFocusVisible) return "focusVisible";
  return "default";
}
