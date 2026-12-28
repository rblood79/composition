import { translateKey, useOptionalI18n, useSemanticLabel } from "@/i18n";
import { memo, useId, useMemo } from "react";
import type { AppliedThemePalette } from "@composition/shared";
import { Checkbox } from "@composition/shared/components/list";
import { suggestedPalettes } from "./suggestedPalettes";

export const ThemePaletteSuggestions = memo(function ThemePaletteSuggestions({
  accent,
  tone,
  applied,
  onChange,
}: {
  accent: string;
  tone: string;
  applied?: AppliedThemePalette | null;
  onChange: (palette: AppliedThemePalette | null) => void;
}) {
  const textLabel = useSemanticLabel();
  const t = useOptionalI18n()?.t;
  const palettes = useMemo(
    () => suggestedPalettes(accent, tone),
    [accent, tone],
  );
  const listId = useId();
  return (
    <fieldset className="theme-suggested-palettes">
      <legend className="fieldset-legend">
        {textLabel("Suggested palettes")}
      </legend>
      <div className="theme-palette-list">
        {palettes.map((suggestion, index) => {
          const selected = applied?.name === suggestion.name;
          const palette = selected ? applied : suggestion;
          const labelId = `${listId}-${index}`;
          return (
            <div
              className="fieldset-row theme-palette-row"
              data-wide="true"
              key={palette.name}
            >
              <fieldset className="properties-aria">
                <legend className="fieldset-legend" id={labelId}>
                  {t
                    ? translateKey(
                        t,
                        `editor.palette.${palette.name}`,
                        palette.name,
                      )
                    : palette.name}
                </legend>
                <div className="tint-grid theme-palette-strip">
                  {palette.colors.map((hex, index) => (
                    <div
                      className="react-aria-Group theme-palette-swatch"
                      key={index}
                    >
                      <span
                        role="img"
                        aria-label={hex}
                        title={hex}
                        style={{ backgroundColor: hex }}
                      />
                    </div>
                  ))}
                </div>
              </fieldset>
              <div className="fieldset-actions theme-palette-control">
                <Checkbox
                  className="react-aria-Group"
                  slot={null}
                  size="M"
                  aria-labelledby={labelId}
                  isSelected={selected}
                  onChange={(checked) => onChange(checked ? suggestion : null)}
                />
              </div>
            </div>
          );
        })}
      </div>
    </fieldset>
  );
});
