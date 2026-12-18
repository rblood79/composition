import type { LibraryDefinition, LibraryTemplateNode } from "./types";

const ROOT = "lib:template:component-colorpicker--shared";
const initialColor = "#3b82f6";

export const SHARED_COLOR_PICKER_DEFINITION: LibraryDefinition = {
  id: "lib:definition:origin-component-colorpicker--shared",
  name: "ColorPicker/Shared",
  mode: "composite",
  accepts: { sharesColor: "boolean", defaultValue: "racColor" },
  defaults: { sharesColor: true, defaultValue: initialColor },
  visual: {},
  stateRules: {},
  templateRootId: ROOT,
};

const controls = [
  ["area", "colorarea"],
  ["slider", "colorslider"],
  ["field", "colorfield"],
  ["swatches", "colorswatchpicker"],
] as const;

export const SHARED_COLOR_PICKER_TEMPLATES: readonly LibraryTemplateNode[] = [
  {
    id: ROOT,
    definitionId: "lib:definition:type-ColorPicker",
    children: controls.map(([name]) => `${ROOT}__${name}` as const),
    props: { sharesColor: true, defaultValue: initialColor },
    slot: { name: "Tools", required: false },
    layout: { maxWidth: "100%" },
    visual: { width: "fit-content" },
  },
  ...controls.map(([name, origin]): LibraryTemplateNode => ({
    id: `${ROOT}__${name}`,
    definitionId: `lib:definition:origin-component-${origin}`,
    children: [],
    props: {},
    visual: {},
  })),
];
