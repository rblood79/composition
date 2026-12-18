import type { PrimitiveBinding } from "../types";
import { ITEM_KEY_PROP_CONTRACT } from "../document/itemLinks";

export const carouselBinding: PrimitiveBinding = {
  source: { kind: "internal", renderer: "carousel" },
  props: {
    accepts: {
      dataBinding: {
        kind: "binding",
        label: "Data source",
        section: "collection",
      },
      orientation: {
        kind: "enum",
        label: "Orientation",
        section: "appearance",
        default: "horizontal",
        options: [
          { value: "horizontal", label: "Horizontal" },
          { value: "vertical", label: "Vertical" },
        ],
      },
      align: {
        kind: "enum",
        label: "Slide alignment",
        section: "layout",
        default: "start",
        options: [
          { value: "start", label: "Start" },
          { value: "center", label: "Center" },
          { value: "end", label: "End" },
        ],
      },
      slidesPerPage: {
        kind: "number",
        label: "Slides per page",
        section: "layout",
        default: 1,
        min: 1,
        step: 1,
        visibleWhen: { key: "autoSlidesPerPage", equals: false },
      },
      autoSlidesPerPage: {
        kind: "boolean",
        label: "Fit slides to viewport",
        section: "layout",
        default: false,
      },
      showIndicators: {
        kind: "boolean",
        label: "Show page indicators",
        section: "behavior",
        default: false,
      },
      showProgress: {
        kind: "boolean",
        label: "Show carousel progress",
        section: "behavior",
        default: false,
      },
      defaultPage: {
        kind: "number",
        label: "Initial page",
        section: "value",
        default: 1,
        min: 1,
        step: 1,
      },
      loop: {
        kind: "boolean",
        label: "Loop",
        section: "behavior",
        default: false,
      },
      drag: {
        kind: "boolean",
        label: "Allow drag",
        section: "behavior",
        default: true,
      },
      dragFree: {
        kind: "boolean",
        label: "Free scrolling",
        section: "behavior",
        default: false,
      },
      skipSnaps: {
        kind: "boolean",
        label: "Skip snap points",
        section: "behavior",
        default: false,
      },
      defaultPlaying: {
        kind: "boolean",
        label: "Auto play",
        section: "behavior",
        default: false,
      },
      interval: {
        kind: "number",
        label: "Auto play interval",
        section: "behavior",
        default: 5000,
        min: 1000,
        step: 100,
        unit: "ms",
        visibleWhen: { key: "defaultPlaying", equals: true },
      },
      isDisabled: {
        kind: "boolean",
        label: "Disabled",
        section: "state",
        default: false,
      },
    },
    toRacProps: "default",
  },
};

export const carouselTrackBinding: PrimitiveBinding = {
  source: { kind: "internal", renderer: "carouseltrack" },
  props: { accepts: {}, toRacProps: "default" },
};

export const carouselSlideBinding: PrimitiveBinding = {
  source: { kind: "internal", renderer: "carouselslide" },
  props: { accepts: { id: ITEM_KEY_PROP_CONTRACT }, toRacProps: "default" },
};
