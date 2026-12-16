import { useI18n } from "../i18n";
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
  dots: { label: "chart.dots", icon: Grip },
  lines: { label: "editor.lines", icon: Menu },
  mesh: { label: "editor.mesh", icon: Grid3x3 },
};

export function HeroGridDemo() {
  const { t } = useI18n();
  const mode = useUiStore((s) => s.gridMode);
  const strength = useUiStore((s) => s.gridStrength);
  const setMode = useUiStore((s) => s.setGridMode);
  const setStrength = useUiStore((s) => s.setGridStrength);
  return (
    <>
      <InteractiveGrid variant="hero" />
      <div className="hero-grid-demo">
        <ToggleButtonGroup
          aria-label={t("editor.gridMode")}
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
                {t(label)}
              </ToggleButton>
            );
          })}
        </ToggleButtonGroup>
        <Slider
          label={t("editor.strength")}
          minValue={0}
          maxValue={100}
          value={strength}
          onChange={setStrength}
        />
      </div>
    </>
  );
}
