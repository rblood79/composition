import type { ReactNode } from "react";
import { PressResponder } from "react-aria/private/interactions/PressResponder";
import { useOverlayTriggerPress } from "./useOverlayTriggerPress";

/**
 * S2 `DialogTrigger` · `MenuTrigger`: RAC marks an overlay's trigger pressed while the overlay is open
 * (`PressResponder isPressed={state.isOpen}`), which would hold the press scale. The trigger inside
 * this shows its real press only; its open look is the rule's `isExpanded` (`aria-expanded`).
 */
export function OverlayTriggerPress({ children }: { children?: ReactNode }) {
  const { isPressed, onPressStart } = useOverlayTriggerPress();
  return (
    <PressResponder onPressStart={onPressStart} isPressed={isPressed}>
      {children}
    </PressResponder>
  );
}
