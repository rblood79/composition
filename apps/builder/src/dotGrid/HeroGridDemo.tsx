import { useUiStore } from "../stores/uiStore";
import { Grid3x3, Grip, Menu } from "lucide-react";
import {
  Slider,
  ToggleButton,
  ToggleButtonGroup,
} from "@composition/shared/components";
import { InteractiveGrid } from "./InteractiveGrid";
import { GRID_MODES, type GridMode } from "./gridMotion";

import "./HeroGridDemo.css";

const MODE_META: Record<GridMode, { label: string; icon: typeof Grip }> = {
  dots: { label: "Dots", icon: Grip },
  lines: { label: "Lines", icon: Menu },
  mesh: { label: "Mesh", icon: Grid3x3 },
};

export function HeroGridDemo() {
  const mode = useUiStore((s) => s.gridMode);
  const strength = useUiStore((s) => s.gridStrength);
  const setMode = useUiStore((s) => s.setGridMode);
  const setStrength = useUiStore((s) => s.setGridStrength);
  return (
    <>
      <InteractiveGrid variant="hero" mode={mode} strength={strength} />
      <div className="hero-grid-demo">
        <ToggleButtonGroup
          aria-label="Grid mode"
          selectionMode="single"
          disallowEmptySelection
          selectedKeys={[mode]}
          onSelectionChange={(keys) => {
            const selected = GRID_MODES.find((id) => keys.has(id));
            if (selected) setMode(selected);
          }}
        >
          {GRID_MODES.map((id) => {
            const { label, icon: Icon } = MODE_META[id];
            return (
              <ToggleButton key={id} id={id}>
                <Icon size={15} aria-hidden />
                {label}
              </ToggleButton>
            );
          })}
        </ToggleButtonGroup>
        <Slider
          label="Strength"
          minValue={0}
          maxValue={100}
          value={strength}
          onChange={setStrength}
        />
      </div>
    </>
  );
}
