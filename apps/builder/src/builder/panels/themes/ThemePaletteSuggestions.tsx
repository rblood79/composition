import { memo } from "react";
import { suggestedPalettes } from "./suggestedPalettes";

export const ThemePaletteSuggestions = memo(function ThemePaletteSuggestions({
  accent,
  tone,
}: {
  accent: string;
  tone: string;
}) {
  const palettes = suggestedPalettes(accent, tone);
  return (
    <fieldset className="properties-aria theme-suggested-palettes">
      <legend className="fieldset-legend">Suggested palettes</legend>
      <dl className="theme-palette-list">
        {palettes.map(({ name, colors }) => (
          <div className="theme-palette-row" key={name}>
            <dt>{name}</dt>
            <dd className="theme-palette-strip">
              {colors.map((hex, index) => (
                <span
                  key={index}
                  role="img"
                  aria-label={hex}
                  title={hex}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </dd>
          </div>
        ))}
      </dl>
    </fieldset>
  );
});
