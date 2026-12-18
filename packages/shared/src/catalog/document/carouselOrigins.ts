import type {
  LibraryDefinition,
  LibraryTemplateNode,
  LibraryTemplateId,
} from "./types";

const root = "lib:template:component-carousel";
export const CAROUSEL_ROOT_TEMPLATE = root;
const track = `${root}__track` as const;
const controls = `${root}__controls` as const;
const autoplay = `${root}__autoplay` as const;
const indicators = `${root}__indicators` as const;
const progress = `${root}__progress` as const;
const progressTrack = `${progress}-track` as const;
const progressFill = `${progress}-fill` as const;
export const CAROUSEL_INDICATOR_TEMPLATE = `${indicators}-page` as const;
const indicatorLabel = `${CAROUSEL_INDICATOR_TEMPLATE}-label` as const;

export function carouselControlOfTemplate(id: string) {
  if (id === autoplay) return "autoplay";
  if (id === indicators) return "indicators";
  if (id === progress) return "progress";
}

const slideIds = [1, 2, 3].map(
  (number) => `${track}-${number}` as LibraryTemplateId,
);

export const CAROUSEL_DEFINITION: LibraryDefinition = {
  id: "lib:definition:origin-component-carousel",
  name: "Carousel",
  mode: "composite",
  accepts: {
    defaultPlaying: "boolean",
    showIndicators: "boolean",
    showProgress: "boolean",
  },
  defaults: {},
  visual: {},
  stateRules: {},
  templateRootId: root,
  bindingMaps: {
    autoplayShown: { from: "defaultPlaying", values: { true: "true" } },
    indicatorsShown: { from: "showIndicators", values: { true: "true" } },
    progressShown: { from: "showProgress", values: { true: "true" } },
  },
};

export const CAROUSEL_TEMPLATES: readonly LibraryTemplateNode[] = [
  {
    id: root,
    definitionId: "lib:definition:type-Carousel",
    children: [track, controls, autoplay, indicators, progress],
    props: {},
    slot: { name: "Parts", required: false },
    visual: {},
  },
  {
    id: track,
    definitionId: "lib:definition:type-CarouselTrack",
    children: slideIds,
    props: {},
    slot: { name: "Slides", required: false },
    visual: {},
  },
  ...slideIds.flatMap((id, index): LibraryTemplateNode[] => {
    const text = `${id}-text` as LibraryTemplateId;
    return [
      {
        id,
        definitionId: "lib:definition:type-CarouselSlide",
        children: [text],
        props: {},
        slot: { name: "Content", required: false },
        visual: {},
      },
      {
        id: text,
        definitionId: "lib:definition:text",
        children: [],
        props: { children: `Slide ${index + 1}` },
        localizedProps: { children: { ko: `슬라이드 ${index + 1}` } },
        visual: {},
      },
    ];
  }),
  {
    id: controls,
    definitionId: "lib:definition:type-Group",
    children: [`${controls}-previous`, `${controls}-next`],
    props: {},
    layout: {
      display: "flex",
      flexDirection: "row",
      justifyContent: "flex-end",
    },
    visual: { width: "100%", gap: 8 },
  },
  {
    id: `${controls}-previous`,
    definitionId: "lib:definition:origin-component-button",
    children: [],
    props: {
      slot: "previous",
      label: "Previous",
      variant: "secondary",
      fillStyle: "outline",
    },
    localizedProps: { label: { ko: "이전" } },
    visual: {},
  },
  {
    id: `${controls}-next`,
    definitionId: "lib:definition:origin-component-button",
    children: [],
    props: {
      slot: "next",
      label: "Next",
      variant: "secondary",
      fillStyle: "outline",
    },
    localizedProps: { label: { ko: "다음" } },
    visual: {},
  },
  {
    id: autoplay,
    definitionId: "lib:definition:origin-component-button",
    children: [],
    props: { slot: "carousel-autoplay", label: "Pause" },
    localizedProps: { label: { ko: "정지" } },
    fixedPart: true,
    presentWith: "autoplayShown",
    slot: { name: "Auto Play", required: false },
    visual: {},
  },
  {
    id: indicators,
    definitionId: "lib:definition:type-Group",
    children: [CAROUSEL_INDICATOR_TEMPLATE],
    props: { role: "group" },
    fixedPart: true,
    presentWith: "indicatorsShown",
    slot: { name: "Page Indicators", required: false },
    layout: { display: "flex", flexDirection: "row", flexWrap: "wrap" },
    visual: {},
  },
  {
    id: CAROUSEL_INDICATOR_TEMPLATE,
    definitionId: "lib:definition:type-Button",
    children: [indicatorLabel],
    props: {
      size: "S",
      variant: "secondary",
      fillStyle: "outline",
    },
    fixedPart: true,
    slot: { name: "Page Indicator", required: false },
    visual: {},
  },
  {
    id: indicatorLabel,
    definitionId: "lib:definition:text",
    children: [],
    props: { slot: "label", children: "{pageLabel}" },
    visual: { width: "fit-content" },
  },
  {
    id: progress,
    definitionId: "lib:definition:type-ProgressBar",
    children: [progressTrack],
    props: { size: "S", minValue: 0, maxValue: 100 },
    fixedPart: true,
    presentWith: "progressShown",
    slot: { name: "Progress", required: false },
    layout: { display: "flex", flexDirection: "column" },
    visual: { width: "100%" },
  },
  {
    id: progressTrack,
    definitionId: "lib:definition:type-ProgressBarTrack",
    children: [progressFill],
    props: { size: "S" },
    visual: { width: "100%" },
  },
  {
    id: progressFill,
    definitionId: "lib:definition:type-ProgressBarFill",
    children: [],
    props: { size: "S" },
    visual: { width: "{percentage}%" },
  },
];
