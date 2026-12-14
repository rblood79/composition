import { useUiStore } from "../stores/uiStore";
import { Grid3x3, Grip, Menu } from "lucide-react";
import {
  Slider,
  ToggleButton,
  ToggleButtonGroup,
} from "@composition/shared/components";
import { InteractiveGrid } from "./InteractiveGrid";

import "./HeroGridDemo.css";

const modes = [
  { id: "dots", label: "Dots", icon: Grip },
  { id: "lines", label: "Lines", icon: Menu },
  { id: "mesh", label: "Mesh", icon: Grid3x3 },
] as const;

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
            const selected = modes.find((item) => keys.has(item.id));
            if (selected) setMode(selected.id);
          }}
        >
          {modes.map(({ id, label, icon: Icon }) => (
            <ToggleButton key={id} id={id}>
              <Icon size={15} aria-hidden />
              {label}
            </ToggleButton>
          ))}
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
