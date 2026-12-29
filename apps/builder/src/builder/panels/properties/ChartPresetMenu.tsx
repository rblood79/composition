/** ADR-352 Phase 7 — 종류 칸 옆의 프리셋 고르기. 그림이 든 본문 (`ChartPresetGrid`) 은 열 때 받는다. */
import { useState, type ComponentProps } from "react";
import { chunkLazy } from "../../../../../../packages/shared/src/chunk/chunkLazy";
import { PartBoundary } from "../../components/feedback/PartBoundary";
import { Dialog, DialogTrigger } from "react-aria-components/Dialog";
import { Popover } from "react-aria-components/Popover";
import { LayoutTemplate } from "lucide-react";
import { iconProps } from "../../../utils/ui/uiConstants";
import { SwatchIconButton } from "../../components/ui/SwatchIconButton";

const ChartPresetGrid = chunkLazy(() => import("./ChartPresetGrid"));

export function ChartPresetMenu({
  label,
  onPick,
  ...grid
}: ComponentProps<typeof ChartPresetGrid>) {
  const [open, setOpen] = useState(false);
  return (
    <DialogTrigger isOpen={open} onOpenChange={setOpen}>
      <SwatchIconButton aria-label={label}>
        <LayoutTemplate
          size={iconProps.size}
          strokeWidth={iconProps.strokeWidth}
        />
      </SwatchIconButton>
      <Popover
        className="react-aria-Popover property-select-popover chart-preset-popover"
        placement="bottom end"
      >
        <Dialog className="chart-preset-dialog" aria-label={label}>
          <PartBoundary>
            <ChartPresetGrid
              {...grid}
              label={label}
              onPick={(preset) => {
                onPick(preset);
                setOpen(false);
              }}
            />
          </PartBoundary>
        </Dialog>
      </Popover>
    </DialogTrigger>
  );
}
