import { forwardRef } from "react";
import { Toolbar } from "react-aria-components/Toolbar";
import {
  ActionButtonGroupContext,
  type ActionButtonGroupProps,
} from "./actionButtonGroupContext";

export {
  ActionButtonGroupContext,
  type ActionButtonGroupProps,
} from "./actionButtonGroupContext";

/** 공통 스타일과 Toolbar의 방향키 이동을 제공하는 작업 버튼 묶음. */
export const ActionButtonGroup = forwardRef<
  HTMLDivElement,
  ActionButtonGroupProps
>(function ActionButtonGroup(
  {
    size = "M",
    density = "regular",
    isQuiet,
    isJustified,
    staticColor,
    isDisabled,
    orientation = "horizontal",
    rootClassName = "react-aria-ActionButtonGroup",
    className,
    children,
    ...props
  },
  ref,
) {
  return (
    <ActionButtonGroupContext.Provider
      value={{
        size,
        density,
        isQuiet,
        isJustified,
        staticColor,
        isDisabled,
        orientation,
      }}
    >
      {/* RAC Toolbar filters aria-disabled. The group supplies a default;
          each RAC Button owns its effective disabled state, including explicit false. */}
      <Toolbar
        {...props}
        ref={ref}
        orientation={orientation}
        data-disabled={isDisabled || undefined}
        data-size={size ?? "M"}
        data-density={density}
        data-quiet={isQuiet || undefined}
        data-justified={isJustified || undefined}
        data-static-color={staticColor}
        className={`${rootClassName}${className ? ` ${className}` : ""}`}
      >
        {children}
      </Toolbar>
    </ActionButtonGroupContext.Provider>
  );
});
