import type { LibraryDefinition, LibraryTemplateNode } from "./types";

const ROOT = "lib:template:component-imagecropper";
const CROPPER = `${ROOT}__cropper` as const;
const BUTTON = `${CROPPER}__button` as const;

export const IMAGE_CROPPER_ORIGIN_ID =
  "lib:definition:origin-component-imagecropper";
export const IMAGE_CROPPER_ORIGIN_PROPS = {
  aspectRatio: "string",
  cropMode: "string",
  customAspectRatio: "number",
  initialCropX: "number",
  initialCropY: "number",
  cropShape: "string",
  minCropWidth: "number",
  minCropHeight: "number",
  maxZoom: "number",
  initialZoom: "number",
} as const;

export const IMAGE_CROPPER_DEFINITION: LibraryDefinition = {
  id: IMAGE_CROPPER_ORIGIN_ID,
  name: "ImageCropper",
  mode: "composite",
  accepts: IMAGE_CROPPER_ORIGIN_PROPS,
  defaults: {
    aspectRatio: "square",
    cropMode: "frame",
    customAspectRatio: 1,
    initialCropX: 50,
    initialCropY: 50,
    cropShape: "rectangle",
    minCropWidth: 1,
    minCropHeight: 1,
    maxZoom: 3,
    initialZoom: 1,
  },
  visual: {},
  stateRules: {},
  templateRootId: ROOT,
};

export const IMAGE_CROPPER_TEMPLATES: readonly LibraryTemplateNode[] = [
  {
    id: ROOT,
    definitionId: "lib:definition:type-FileUpload",
    children: [CROPPER],
    props: { autoProceed: true, showPreview: true },
    visual: {},
    slot: { name: "Upload content", required: false },
  },
  {
    id: CROPPER,
    definitionId: "lib:definition:type-ImageCropper",
    children: [BUTTON],
    props: {},
    visual: {},
    slot: { name: "Select button", required: false },
  },
  {
    id: BUTTON,
    fixedPart: true,
    definitionId: "lib:definition:origin-component-button",
    children: [],
    props: { label: "Choose image", type: "button", variant: "secondary" },
    localizedProps: { label: { ko: "이미지 선택" } },
    visual: {},
  },
];
