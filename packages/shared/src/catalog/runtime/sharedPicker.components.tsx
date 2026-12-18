import { useContext, type Context, type ReactNode } from "react";
import {
  ColorArea,
  ColorAreaContext,
  ColorField,
  ColorFieldContext,
  ColorPicker,
  ColorPickerStateContext,
  ColorSlider,
  ColorSliderContext,
  ColorSwatchContext,
  ColorSwatchPicker,
  ColorSwatchPickerContext,
  ColorWheelContext,
  Provider,
  type ColorAreaProps,
  type ColorFieldProps,
  type ColorSliderProps,
  type ColorSwatchPickerProps,
} from "react-aria-components";

function useInheritedContext<T>(
  context: Context<T>,
): [Context<unknown>, unknown] {
  return [context as unknown as Context<unknown>, useContext(context)];
}

export function CatalogSharedPicker({
  color,
  children,
}: {
  color: string | undefined;
  children?: ReactNode;
}) {
  // Rebuild each catalog control's context at the receiver, where the nearest frame flags
  // are visible. Keep the outer contexts here and let RAC own the Picker's current color.
  const values: Parameters<typeof Provider>[0]["values"] = [
    useInheritedContext(ColorAreaContext),
    useInheritedContext(ColorFieldContext),
    useInheritedContext(ColorSliderContext),
    useInheritedContext(ColorSwatchPickerContext),
    useInheritedContext(ColorSwatchContext),
    useInheritedContext(ColorWheelContext),
  ];

  if (!color)
    return (
      <ColorPickerStateContext.Provider value={null}>
        {children}
      </ColorPickerStateContext.Provider>
    );
  return (
    <ColorPicker key={color} defaultValue={color}>
      <Provider values={values}>{children}</Provider>
    </ColorPicker>
  );
}

export function CatalogSharedColorArea(props: ColorAreaProps) {
  const state = useContext(ColorPickerStateContext);
  const inherited = useContext(ColorAreaContext);
  return (
    <ColorAreaContext.Provider
      value={
        state
          ? { ...inherited, value: state.color, onChange: state.setColor }
          : inherited
      }
    >
      <ColorArea {...props} />
    </ColorAreaContext.Provider>
  );
}

export function CatalogSharedColorSlider(props: ColorSliderProps) {
  const state = useContext(ColorPickerStateContext);
  const inherited = useContext(ColorSliderContext);
  return (
    <ColorSliderContext.Provider
      value={
        state
          ? { ...inherited, value: state.color, onChange: state.setColor }
          : inherited
      }
    >
      <ColorSlider {...props} />
    </ColorSliderContext.Provider>
  );
}

export function CatalogSharedColorField(props: ColorFieldProps) {
  const state = useContext(ColorPickerStateContext);
  const inherited = useContext(ColorFieldContext);
  return (
    <ColorFieldContext.Provider
      value={
        state
          ? { ...inherited, value: state.color, onChange: state.setColor }
          : inherited
      }
    >
      <ColorField {...props} />
    </ColorFieldContext.Provider>
  );
}

export function CatalogSharedColorSwatchPicker(props: ColorSwatchPickerProps) {
  const state = useContext(ColorPickerStateContext);
  const inherited = useContext(ColorSwatchPickerContext);
  return (
    <ColorSwatchPickerContext.Provider
      value={
        state
          ? { ...inherited, value: state.color, onChange: state.setColor }
          : inherited
      }
    >
      <ColorSwatchPicker {...props} />
    </ColorSwatchPickerContext.Provider>
  );
}
