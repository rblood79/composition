import { ListTree } from "lucide-react";
import { SwatchIconToggleButton } from "../../components/ui";
import { iconProps } from "../../../utils/ui/uiConstants";

/**
 * 덜 쓰는 칸을 펼치는 행 액션 (사용자 승인 2026-12-11). 안쪽 값이 이미 있으면 (`forced`) 접히지 않는다 —
 * 바꾼 값이 숨지 않게.
 */
export function ChartExpandAction({
  label,
  open,
  forced,
  onChange,
}: {
  label: string;
  open: boolean;
  forced: boolean;
  onChange: (open: boolean) => void;
}) {
  return (
    <div className="fieldset-actions actions-chart-expand">
      <SwatchIconToggleButton
        aria-label={label}
        isSelected={open || forced}
        isDisabled={forced}
        onChange={onChange}
      >
        <ListTree size={iconProps.size} strokeWidth={iconProps.strokeWidth} />
      </SwatchIconToggleButton>
    </div>
  );
}
