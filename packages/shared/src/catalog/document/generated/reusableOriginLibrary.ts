import { SELECTION_COMPOSITE_DEFINITIONS, SELECTION_COMPOSITE_TEMPLATES } from "../selectionCompositesOrigins";
import { FILTER_BAR_DEFINITIONS, FILTER_BAR_TEMPLATES } from "../filterBarOrigins";
import { RANGE_SEGMENT_DEFINITIONS, RANGE_SEGMENT_TEMPLATES } from "../rangeSegmentsOrigins";
import { RESIZABLE_DEFINITIONS, RESIZABLE_TEMPLATES } from "../resizableOrigins";
import { COLOR_SWATCH_PICKER_TEMPLATES } from "../colorSwatchPickerOrigins";
import { STEP_LIST_DEFINITIONS, STEP_LIST_TEMPLATES } from "../stepListOrigins";
import { GANTT_DEFINITION, GANTT_TEMPLATES } from "../ganttOrigins";
import { EVENT_CALENDAR_DEFINITION, EVENT_CALENDAR_TEMPLATES } from "../eventCalendarOrigins";
import { TIMELINE_DEFINITIONS, TIMELINE_TEMPLATES } from "../timelineOrigins";
import { CASCADER_DEFINITIONS, CASCADER_TEMPLATES } from "../cascaderOrigins";
import { SIDE_NAV_PANEL_END_DEFINITIONS, SIDE_NAV_PANEL_END_TEMPLATES } from "../sideNavPanelEndOrigins";
import { IMAGE_CROPPER_DEFINITION, IMAGE_CROPPER_TEMPLATES } from "../imageCropperOrigin";
import { NAVIGATION_MENU_DEFINITION, NAVIGATION_MENU_TEMPLATES } from "../navigationMenuOrigins";
import { CAROUSEL_DEFINITION, CAROUSEL_TEMPLATES } from "../carouselOrigins";
import { OTP_INPUT_DEFINITION, OTP_INPUT_TEMPLATES } from "../otpInputOrigin";
import { COMMAND_DEFINITION, COMMAND_TEMPLATES } from "../commandOrigins";
import { MENUBAR_DEFINITION, MENUBAR_TEMPLATES } from "../menubarOrigins";
import { APP_HEADER_DEFINITIONS, APP_HEADER_TEMPLATES } from "../appHeaderOrigins";
// ADR-248 Phase 3 — typed reusable origin library (code-catalog source of truth).
// Converted once from the Builder origin seed (catalogOrigins.ts + template ensurers) by
// apps/builder/src/builder/catalogRuntime/__tests__/phase3ReusableOriginTemplates.test.ts
// (ADR248_WRITE_REUSABLE_ORIGINS=1), which also compares it against that seed. The runtime
// reads only this module — never canonical nodes. Canonical-only fields are listed in
// docs/adr/design/248-phase3-reusable-origin-contract-gaps.json.
import type { LibraryDefinition, LibraryTemplateNode } from "../types";
import {
  SHARED_COLOR_PICKER_DEFINITION,
  SHARED_COLOR_PICKER_TEMPLATES,
} from "../sharedColorPickerOrigin";

export const REUSABLE_ORIGIN_DEFINITIONS: readonly LibraryDefinition[] = [
  SHARED_COLOR_PICKER_DEFINITION,
  CAROUSEL_DEFINITION,
  OTP_INPUT_DEFINITION,
  ...SELECTION_COMPOSITE_DEFINITIONS,
  ...FILTER_BAR_DEFINITIONS,
  ...RESIZABLE_DEFINITIONS,
  ...STEP_LIST_DEFINITIONS,
  ...TIMELINE_DEFINITIONS,
  EVENT_CALENDAR_DEFINITION,
  GANTT_DEFINITION,
  ...CASCADER_DEFINITIONS,
  ...SIDE_NAV_PANEL_END_DEFINITIONS,
  ...APP_HEADER_DEFINITIONS,
  NAVIGATION_MENU_DEFINITION,
  IMAGE_CROPPER_DEFINITION,
  COMMAND_DEFINITION,
  MENUBAR_DEFINITION,




  {
    "id": "lib:definition:origin-component-actionbuttongroup",
    "name": "ActionButtonGroup",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-actionbuttongroup"
  },
  {
    "id": "lib:definition:origin-component-listbox-item-default",
    "name": "ListBoxItem/Selected",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-listbox-item-default"
  },
  {
    "id": "lib:definition:origin-component-listbox-item-default--unselected",
    "name": "ListBoxItem/Default",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-listbox-item-default--unselected"
  },
  {
    "id": "lib:definition:origin-component-listbox-item-default--disabled",
    "name": "ListBoxItem/Selected/Disabled",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-listbox-item-default--disabled"
  },
  {
    "id": "lib:definition:origin-component-listbox-item-default--hover",
    "name": "ListBoxItem/Selected/Hover",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-listbox-item-default--hover"
  },
  {
    "id": "lib:definition:origin-component-listbox-item-default--pressed",
    "name": "ListBoxItem/Selected/Pressed",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-listbox-item-default--pressed"
  },
  {
    "id": "lib:definition:origin-component-listbox-item-default--focus-visible",
    "name": "ListBoxItem/Selected/Focus",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-listbox-item-default--focus-visible"
  },
  {
    "id": "lib:definition:origin-component-listbox",
    "name": "ListBox",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-listbox"
  },
  {
    "id": "lib:definition:origin-component-gridlist-item-default",
    "name": "GridListItem/Default",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-gridlist-item-default"
  },
  {
    "id": "lib:definition:origin-component-gridlist-item-default--unselected",
    "name": "GridListItem/Default/Unselected",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-gridlist-item-default--unselected"
  },
  {
    "id": "lib:definition:origin-component-gridlist-item-default--disabled",
    "name": "GridListItem/Default/Disabled",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-gridlist-item-default--disabled"
  },
  {
    "id": "lib:definition:origin-component-gridlist-item-default--hover",
    "name": "GridListItem/Default/Hover",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-gridlist-item-default--hover"
  },
  {
    "id": "lib:definition:origin-component-gridlist-item-default--pressed",
    "name": "GridListItem/Default/Pressed",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-gridlist-item-default--pressed"
  },
  {
    "id": "lib:definition:origin-component-gridlist-item-default--focus-visible",
    "name": "GridListItem/Default/Focus",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-gridlist-item-default--focus-visible"
  },
  {
    "id": "lib:definition:origin-component-gridlist",
    "name": "GridList",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-gridlist"
  },
  {
    "id": "lib:definition:origin-component-menu-item-default",
    "name": "MenuItem/Default",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-menu-item-default"
  },
  {
    "id": "lib:definition:origin-component-menu-item-default--disabled",
    "name": "MenuItem/Default/Disabled",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-menu-item-default--disabled"
  },
  {
    "id": "lib:definition:origin-component-menu-item-default--hover",
    "name": "MenuItem/Default/Hover",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-menu-item-default--hover"
  },
  {
    "id": "lib:definition:origin-component-menu-item-default--pressed",
    "name": "MenuItem/Default/Pressed",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-menu-item-default--pressed"
  },
  {
    "id": "lib:definition:origin-component-menu-item-default--focus-visible",
    "name": "MenuItem/Default/Focus",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-menu-item-default--focus-visible"
  },
  {
    "id": "lib:definition:origin-component-toolbar",
    "name": "Toolbar",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-toolbar"
  },
  {
    "id": "lib:definition:origin-component-form",
    "name": "Form",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-form"
  },
  {
    "id": "lib:definition:origin-component-inline-alert",
    "name": "InlineAlert",
    "mode": "composite",
    "accepts": {
      "title": "string",
      "description": "string",
      "variant": "string",
      "fillStyle": "string"
    },
    "defaults": {
      "title": "Alert Heading",
      "description": "There was an error processing your request. Please try again.",
      "variant": "informative",
      "fillStyle": "border"
    },
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-inline-alert"
  },
  {
    "id": "lib:definition:origin-component-toast",
    "name": "Toast",
    "mode": "composite",
    "accepts": {
      "variant": "string"
    },
    "defaults": {
      "variant": "info"
    },
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-toast"
  },
  {
    "id": "lib:definition:origin-component-skeleton",
    "name": "Skeleton",
    "mode": "composite",
    "accepts": {
      "isLoading": "boolean"
    },
    "defaults": {
      "isLoading": true
    },
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-skeleton"
  },
  {
    "id": "lib:definition:origin-component-imagecoordinator",
    "name": "ImageCoordinator",
    "mode": "composite",
    "accepts": {
      "timeout": "number",
      "group": "string"
    },
    "defaults": {
      "timeout": 5000,
      "group": ""
    },
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-imagecoordinator"
  },
  {
    "id": "lib:definition:origin-component-skeletoncollection",
    "name": "SkeletonCollection",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-skeletoncollection"
  },
  {
    "id": "lib:definition:origin-component-illustratedmessage",
    "name": "IllustratedMessage",
    "mode": "composite",
    "accepts": {
      "title": "string",
      "description": "string"
    },
    "defaults": {
      "title": "No results",
      "description": "Try another search term."
    },
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-illustratedmessage"
  },
  {
    "id": "lib:definition:origin-component-card",
    "name": "Card",
    "mode": "composite",
    "accepts": {
      "variant": "string",
      "size": "string",
      "density": "string"
    },
    "defaults": {
      "variant": "primary",
      "size": "M",
      "density": "regular"
    },
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-card"
  },
  {
    "id": "lib:definition:origin-component-badge",
    "name": "Badge",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-badge"
  },
  {
    "id": "lib:definition:origin-component-progressbar",
    "name": "ProgressBar",
    "mode": "composite",
    "accepts": {
      "label": "string"
    },
    "defaults": {
      "label": "Progress"
    },
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-progressbar"
  },
  {
    "id": "lib:definition:origin-component-avatar",
    "name": "Avatar",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-avatar"
  },
  {
    "id": "lib:definition:origin-component-avatargroup",
    "name": "AvatarGroup",
    "mode": "composite",
    "accepts": {
      "label": "string"
    },
    "defaults": {
      "label": "Team"
    },
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-avatargroup"
  },
  {
    "id": "lib:definition:origin-component-statuslight",
    "name": "StatusLight",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-statuslight"
  },
  {
    "id": "lib:definition:origin-component-progresscircle",
    "name": "ProgressCircle",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-progresscircle"
  },
  {
    "id": "lib:definition:origin-component-breadcrumb-item-default",
    "name": "Breadcrumb/Default",
    "mode": "composite",
    "accepts": {
      "href": "string"
    },
    "defaults": {
      "href": "#"
    },
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-breadcrumb-item-default"
  },
  {
    "id": "lib:definition:origin-component-breadcrumb-item-default--current",
    "name": "Breadcrumb/Default/Current",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-breadcrumb-item-default--current"
  },
  {
    "id": "lib:definition:origin-component-breadcrumbs",
    "name": "Breadcrumbs",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-breadcrumbs"
  },
  {
    "id": "lib:definition:origin-component-link",
    "name": "Link",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-link"
  },
  {
    "id": "lib:definition:origin-component-link--disabled",
    "name": "Link/Disabled",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-link--disabled"
  },
  {
    "id": "lib:definition:origin-component-link--hover",
    "name": "Link/Hover",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-link--hover"
  },
  {
    "id": "lib:definition:origin-component-link--pressed",
    "name": "Link/Pressed",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-link--pressed"
  },
  {
    "id": "lib:definition:origin-component-link--focus-visible",
    "name": "Link/Focus",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-link--focus-visible"
  },
  {
    "id": "lib:definition:origin-component-nav",
    "name": "Nav",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-nav"
  },
  {
    "id": "lib:definition:origin-component-pagination",
    "name": "Pagination",
    "mode": "composite",
    "accepts": {
      "controls": "string",
      "pageRange": "number",
      "showRowsPerPage": "boolean"
    },
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-pagination"
  },
  {
    "id": "lib:definition:origin-component-accordion",
    "name": "Accordion",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-accordion"
  },
  {
    "id": "lib:definition:origin-component-disclosure",
    "name": "Disclosure",
    "mode": "composite",
    "accepts": {
      "title": "string"
    },
    "defaults": {
      "title": "Section Title"
    },
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-disclosure"
  },
  {
    "id": "lib:definition:origin-component-disclosure--collapsed",
    "name": "Disclosure/Collapsed",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-disclosure--collapsed"
  },
  {
    "id": "lib:definition:origin-component-cardview",
    "name": "CardView",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-cardview"
  },
  {
    "id": "lib:definition:origin-component-button",
    "name": "Button",
    "mode": "composite",
    "accepts": {
      "label": "string",
      "icon": "string",
      "variant": "string",
      "size": "string",
      "fillStyle": "string",
      "staticColor": "string",
      "type": "string",
      "isDisabled": "boolean",
      "isPending": "boolean"
    },
    "defaults": {
      "label": "Button",
      "variant": "primary",
      "size": "M",
      "fillStyle": "fill",
      "type": "button",
      "isDisabled": false,
      "isPending": false
    },
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-button"
  },
  {
    "id": "lib:definition:origin-component-button--disabled",
    "name": "Button/Disabled",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-button--disabled"
  },
  {
    "id": "lib:definition:origin-component-button--hover",
    "name": "Button/Hover",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-button--hover"
  },
  {
    "id": "lib:definition:origin-component-button--pressed",
    "name": "Button/Pressed",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-button--pressed"
  },
  {
    "id": "lib:definition:origin-component-button--focus-visible",
    "name": "Button/Focus",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-button--focus-visible"
  },
  {
    "id": "lib:definition:origin-component-togglebutton",
    "name": "ToggleButton",
    "mode": "composite",
    "accepts": {
      "label": "string",
      "icon": "string",
      "size": "string",
      "staticColor": "string",
      "isEmphasized": "boolean",
      "isQuiet": "boolean",
      "isDisabled": "boolean"
    },
    "defaults": {
      "label": "Toggle",
      "size": "M",
      "isEmphasized": false,
      "isQuiet": false,
      "isDisabled": false
    },
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-togglebutton"
  },
  {
    "id": "lib:definition:origin-component-togglebutton--unselected",
    "name": "ToggleButton/Unselected",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-togglebutton--unselected"
  },
  {
    "id": "lib:definition:origin-component-togglebutton--disabled",
    "name": "ToggleButton/Disabled",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-togglebutton--disabled"
  },
  {
    "id": "lib:definition:origin-component-togglebutton--hover",
    "name": "ToggleButton/Hover",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-togglebutton--hover"
  },
  {
    "id": "lib:definition:origin-component-togglebutton--pressed",
    "name": "ToggleButton/Pressed",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-togglebutton--pressed"
  },
  {
    "id": "lib:definition:origin-component-togglebutton--focus-visible",
    "name": "ToggleButton/Focus",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-togglebutton--focus-visible"
  },
  {
    "id": "lib:definition:origin-component-togglebuttongroup",
    "name": "ToggleButtonGroup",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-togglebuttongroup"
  },
  {
    "id": "lib:definition:origin-component-buttongroup",
    "name": "ButtonGroup",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-buttongroup"
  },
  {
    "id": "lib:definition:origin-component-menu",
    "name": "Menu",
    "mode": "composite",
    "accepts": {
      "size": "string",
      "selectionMode": "string"
    },
    "defaults": {
      "size": "M",
      "selectionMode": "none"
    },
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-menu"
  },
  {
    "id": "lib:definition:origin-component-actionmenu",
    "name": "ActionMenu",
    "mode": "composite",
    "accepts": {
      "size": "string",
      "menuSize": "string",
      "isQuiet": "boolean"
    },
    "defaults": {
      "size": "M",
      "menuSize": "M",
      "isQuiet": false
    },
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-actionmenu"
  },
  {
    "id": "lib:definition:origin-component-textfield",
    "name": "TextField",
    "mode": "composite",
    "accepts": {
      "label": "string",
      "placeholder": "string",
      "type": "string",
      "errorMessage": "string",
      "description": "string"
    },
    "defaults": {
      "label": "Text Field",
      "placeholder": "Enter text...",
      "type": "text",
      "errorMessage": "",
      "description": ""
    },
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-textfield"
  },
  {
    "id": "lib:definition:origin-component-password-input",
    "name": "PasswordInput",
    "mode": "composite",
    "accepts": {
      "label": "string",
      "placeholder": "string",
      "type": "string",
      "size": "string",
      "errorMessage": "string",
      "description": "string"
    },
    "defaults": {
      "label": "Password",
      "placeholder": "Enter password...",
      "type": "password",
      "size": "M",
      "errorMessage": "",
      "description": ""
    },
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-password-input"
  },
  {
    "id": "lib:definition:origin-component-textarea",
    "name": "TextArea",
    "mode": "composite",
    "accepts": {
      "label": "string",
      "placeholder": "string",
      "errorMessage": "string",
      "description": "string"
    },
    "defaults": {
      "label": "Text Area",
      "placeholder": "Enter text...",
      "errorMessage": "",
      "description": ""
    },
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-textarea"
  },
  {
    "id": "lib:definition:origin-component-numberfield",
    "name": "NumberField",
    "mode": "composite",
    "accepts": {
      "label": "string",
      "placeholder": "string",
      "errorMessage": "string",
      "description": "string"
    },
    "defaults": {
      "label": "Number",
      "placeholder": "",
      "errorMessage": "",
      "description": ""
    },
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-numberfield"
  },
  {
    "id": "lib:definition:origin-component-searchfield",
    "name": "SearchField",
    "mode": "composite",
    "accepts": {
      "label": "string",
      "description": "string",
      "errorMessage": "string",
      "placeholder": "string"
    },
    "defaults": {
      "label": "Search",
      "description": "",
      "errorMessage": "",
      "placeholder": "Search..."
    },
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-searchfield"
  },
  {
    "id": "lib:definition:origin-component-autocomplete",
    "name": "Autocomplete",
    "mode": "composite",
    "accepts": {
      "defaultInputValue": "string",
      "disableAutoFocusFirst": "boolean",
      "disableVirtualFocus": "boolean"
    },
    "defaults": {
      "defaultInputValue": "",
      "disableAutoFocusFirst": false,
      "disableVirtualFocus": false
    },
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-autocomplete"
  },
  {
    "id": "lib:definition:origin-component-colorfield",
    "name": "ColorField",
    "mode": "composite",
    "accepts": {
      "label": "string",
      "placeholder": "string",
      "description": "string",
      "errorMessage": "string"
    },
    "defaults": {
      "label": "Color",
      "placeholder": "",
      "description": "",
      "errorMessage": ""
    },
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-colorfield"
  },

  {
    "id": "lib:definition:origin-component-checkbox--unselected",
    "name": "Checkbox/Unselected",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-checkbox--unselected"
  },
  {
    "id": "lib:definition:origin-component-checkbox--disabled",
    "name": "Checkbox/Disabled",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-checkbox--disabled"
  },
  {
    "id": "lib:definition:origin-component-checkbox--hover",
    "name": "Checkbox/Hover",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-checkbox--hover"
  },
  {
    "id": "lib:definition:origin-component-checkbox--pressed",
    "name": "Checkbox/Pressed",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-checkbox--pressed"
  },
  {
    "id": "lib:definition:origin-component-checkbox--focus-visible",
    "name": "Checkbox/Focus",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-checkbox--focus-visible"
  },
  {
    "id": "lib:definition:origin-component-checkboxgroup",
    "name": "CheckboxGroup",
    "mode": "composite",
    "accepts": {
      "label": "string",
      "description": "string",
      "errorMessage": "string"
    },
    "defaults": {
      "label": "Checkbox Group",
      "description": "",
      "errorMessage": ""
    },
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-checkboxgroup"
  },
  {
    "id": "lib:definition:origin-component-radiogroup",
    "name": "RadioGroup",
    "mode": "composite",
    "accepts": {
      "label": "string",
      "description": "string",
      "errorMessage": "string"
    },
    "defaults": {
      "label": "Radio Group",
      "description": "",
      "errorMessage": ""
    },
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-radiogroup"
  },
  {
    "id": "lib:definition:origin-component-select",
    "name": "Select",
    "mode": "composite",
    "accepts": {
      "label": "string",
      "description": "string",
      "errorMessage": "string",
      "placeholder": "string",
      "iconName": "string"
    },
    "defaults": {
      "label": "Select",
      "description": "",
      "errorMessage": "",
      "placeholder": "Choose an option...",
      "iconName": "chevron-down"
    },
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-select"
  },
  {
    "id": "lib:definition:origin-component-combobox",
    "name": "ComboBox",
    "mode": "composite",
    "accepts": {
      "label": "string",
      "description": "string",
      "errorMessage": "string",
      "placeholder": "string",
      "iconName": "string"
    },
    "defaults": {
      "label": "Combo Box",
      "description": "",
      "errorMessage": "",
      "placeholder": "Type or select...",
      "iconName": "chevron-down"
    },
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-combobox"
  },
  {
    "id": "lib:definition:origin-component-switch",
    "name": "Switch",
    "mode": "composite",
    "accepts": {
      "children": "string",
      "description": "string",
      "errorMessage": "string"
    },
    "defaults": {
      "children": "Switch",
      "description": "",
      "errorMessage": ""
    },
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-switch"
  },
  {
    "id": "lib:definition:origin-component-switch--unselected",
    "name": "Switch/Unselected",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-switch--unselected"
  },
  {
    "id": "lib:definition:origin-component-switch--disabled",
    "name": "Switch/Disabled",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-switch--disabled"
  },
  {
    "id": "lib:definition:origin-component-switch--hover",
    "name": "Switch/Hover",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-switch--hover"
  },
  {
    "id": "lib:definition:origin-component-switch--pressed",
    "name": "Switch/Pressed",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-switch--pressed"
  },
  {
    "id": "lib:definition:origin-component-switch--focus-visible",
    "name": "Switch/Focus",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-switch--focus-visible"
  },
  {
    "id": "lib:definition:origin-component-slider",
    "name": "Slider",
    "mode": "composite",
    "accepts": {
      "label": "string"
    },
    "defaults": {
      "label": "Slider"
    },
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-slider"
  },
  {
    "id": "lib:definition:origin-component-meter",
    "name": "Meter",
    "mode": "composite",
    "accepts": {
      "label": "string"
    },
    "defaults": {
      "label": "Storage"
    },
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-meter"
  },
  {
    "id": "lib:definition:origin-component-dropzone",
    "name": "DropZone",
    "mode": "composite",
    "accepts": {
      "label": "string",
      "description": "string"
    },
    "defaults": {
      "label": "Drop files here",
      "description": ""
    },
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-dropzone"
  },
  {
    "id": "lib:definition:origin-component-filetrigger",
    "name": "FileTrigger",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-filetrigger"
  },
  {
    "id": "lib:definition:origin-component-fileupload",
    "name": "FileUpload",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-fileupload"
  },
  {
    "id": "lib:definition:origin-component-table",
    "name": "Table",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-table"
  },
  {
    "id": "lib:definition:origin-component-tree",
    "name": "Tree",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-tree"
  },
  {
    "id": "lib:definition:origin-component-chart",
    "name": "Chart",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-chart"
  },
  {
    "id": "lib:definition:origin-component-calendar",
    "name": "Calendar",
    "mode": "composite",
    "accepts": {
      "locale": "string",
      "calendarSystem": "string"
    },
    "defaults": {
      "locale": "",
      "calendarSystem": ""
    },
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-calendar"
  },
  {
    "id": "lib:definition:origin-component-calendarmonthpicker",
    "name": "CalendarMonthPicker",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-calendarmonthpicker"
  },
  {
    "id": "lib:definition:origin-component-calendaryearpicker",
    "name": "CalendarYearPicker",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-calendaryearpicker"
  },
  {
    "id": "lib:definition:origin-component-datepicker",
    "name": "DatePicker",
    "mode": "composite",
    "accepts": {
      "label": "string",
      "description": "string",
      "errorMessage": "string",
      "iconName": "string"
    },
    "defaults": {
      "label": "Date Picker",
      "description": "",
      "errorMessage": "",
      "iconName": "calendar"
    },
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-datepicker"
  },
  {
    "id": "lib:definition:origin-component-daterangepicker",
    "name": "DateRangePicker",
    "mode": "composite",
    "accepts": {
      "label": "string",
      "description": "string",
      "errorMessage": "string",
      "iconName": "string"
    },
    "defaults": {
      "label": "Date Range",
      "description": "",
      "errorMessage": "",
      "iconName": "calendar"
    },
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-daterangepicker"
  },
  {
    "id": "lib:definition:origin-component-datefield",
    "name": "DateField",
    "mode": "composite",
    "accepts": {
      "label": "string",
      "errorMessage": "string",
      "description": "string"
    },
    "defaults": {
      "label": "Date Field",
      "errorMessage": "",
      "description": ""
    },
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-datefield"
  },
  {
    "id": "lib:definition:origin-component-timefield",
    "name": "TimeField",
    "mode": "composite",
    "accepts": {
      "label": "string",
      "errorMessage": "string",
      "description": "string"
    },
    "defaults": {
      "label": "Time",
      "errorMessage": "",
      "description": ""
    },
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-timefield"
  },
  {
    "id": "lib:definition:origin-component-rangecalendar",
    "name": "RangeCalendar",
    "mode": "composite",
    "accepts": {
      "locale": "string",
      "calendarSystem": "string"
    },
    "defaults": {
      "locale": "",
      "calendarSystem": ""
    },
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-rangecalendar"
  },
  {
    "id": "lib:definition:origin-component-dialog",
    "name": "Dialog",
    "mode": "composite",
    "accepts": {
      "size": "string"
    },
    "defaults": {
      "size": "M"
    },
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-dialog"
  },
  {
    "id": "lib:definition:origin-component-alertdialog",
    "name": "AlertDialog",
    "mode": "composite",
    "accepts": {
      "variant": "string",
      "title": "string",
      "cancelLabel": "string",
      "primaryActionLabel": "string",
      "secondaryActionLabel": "string",
      "isPrimaryActionDisabled": "boolean",
      "isSecondaryActionDisabled": "boolean",
      "autoFocusButton": "string",
      "size": "string"
    },
    "defaults": {
      "variant": "confirmation",
      "title": "Publish documents",
      "cancelLabel": "Cancel",
      "primaryActionLabel": "Publish",
      "secondaryActionLabel": "",
      "isPrimaryActionDisabled": false,
      "isSecondaryActionDisabled": false,
      "size": "M"
    },
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-alertdialog",
    "bindingMaps": {
      "alertActionVariant": {
        "from": "variant",
        "values": {
          "confirmation": "accent",
          "destructive": "negative"
        },
        "otherwise": "primary"
      },
      "alertErrorIcon": {
        "from": "variant",
        "values": {
          "error": "triangle-alert"
        }
      },
      "alertWarningIcon": {
        "from": "variant",
        "values": {
          "warning": "octagon-alert"
        }
      },
      "cancelAutoFocus": {
        "from": "autoFocusButton",
        "values": {
          "cancel": true
        },
        "otherwise": false
      },
      "secondaryAutoFocus": {
        "from": "autoFocusButton",
        "values": {
          "secondary": true
        },
        "otherwise": false
      },
      "primaryAutoFocus": {
        "from": "autoFocusButton",
        "values": {
          "primary": true
        },
        "otherwise": false
      }
    }
  },
  {
    "id": "lib:definition:origin-component-customdialog",
    "name": "CustomDialog",
    "mode": "composite",
    "accepts": {
      "size": "string",
      "padding": "string",
      "isDismissible": "boolean",
      "isKeyboardDismissDisabled": "boolean"
    },
    "defaults": {
      "size": "M",
      "padding": "default",
      "isDismissible": true,
      "isKeyboardDismissDisabled": false
    },
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-customdialog"
  },
  {
    "id": "lib:definition:origin-component-fullscreendialog",
    "name": "FullscreenDialog",
    "mode": "composite",
    "accepts": {
      "variant": "string",
      "isKeyboardDismissDisabled": "boolean"
    },
    "defaults": {
      "variant": "fullscreen",
      "isKeyboardDismissDisabled": false
    },
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-fullscreendialog"
  },
  {
    "id": "lib:definition:origin-component-popover",
    "name": "Popover",
    "mode": "composite",
    "accepts": {
      "size": "string",
      "placement": "string",
      "offset": "number",
      "crossOffset": "number",
      "shouldFlip": "boolean",
      "containerPadding": "number"
    },
    "defaults": {
      "size": "M",
      "placement": "bottom",
      "offset": 8,
      "crossOffset": 0,
      "shouldFlip": true,
      "containerPadding": 12
    },
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-popover"
  },
  {
    "id": "lib:definition:origin-component-contextualhelp",
    "name": "ContextualHelp",
    "mode": "composite",
    "accepts": {
      "variant": "string",
      "placement": "string",
      "offset": "number",
      "crossOffset": "number",
      "shouldFlip": "boolean",
      "containerPadding": "number"
    },
    "defaults": {
      "variant": "help",
      "placement": "bottom start",
      "offset": 8,
      "crossOffset": 0,
      "shouldFlip": true,
      "containerPadding": 8
    },
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-contextualhelp"
  },
  {
    "id": "lib:definition:origin-component-tooltip",
    "name": "Tooltip",
    "mode": "composite",
    "accepts": {
      "variant": "string",
      "size": "string",
      "placement": "string",
      "offset": "number",
      "crossOffset": "number",
      "shouldFlip": "boolean",
      "containerPadding": "number"
    },
    "defaults": {
      "variant": "neutral",
      "size": "M",
      "placement": "top",
      "offset": 0,
      "crossOffset": 0,
      "shouldFlip": true,
      "containerPadding": 12
    },
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-tooltip"
  },
  {
    "id": "lib:definition:origin-component-label",
    "name": "Label",
    "mode": "composite",
    "accepts": {
      "children": "string",
      "size": "string"
    },
    "defaults": {
      "children": "Label",
      "size": "M"
    },
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-label"
  },
  {
    "id": "lib:definition:origin-component-description",
    "name": "Description",
    "mode": "composite",
    "accepts": {
      "children": "string"
    },
    "defaults": {
      "children": "Description"
    },
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-description"
  },
  {
    "id": "lib:definition:origin-component-fielderror",
    "name": "FieldError",
    "mode": "composite",
    "accepts": {
      "children": "string"
    },
    "defaults": {
      "children": "Error"
    },
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-fielderror"
  },
  {
    "id": "lib:definition:origin-component-heading",
    "name": "Heading",
    "mode": "composite",
    "accepts": {
      "children": "string"
    },
    "defaults": {
      "children": "Heading"
    },
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-heading"
  },
  {
    "id": "lib:definition:origin-component-input",
    "name": "Input",
    "mode": "composite",
    "accepts": {
      "placeholder": "string",
      "type": "string"
    },
    "defaults": {
      "placeholder": "Enter text...",
      "type": "text"
    },
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-input"
  },
  {
    "id": "lib:definition:origin-component-fieldbutton",
    "name": "FieldButton",
    "mode": "composite",
    "accepts": {
      "icon": "string"
    },
    "defaults": {
      "icon": "chevron-down"
    },
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-fieldbutton"
  },
  {
    "id": "lib:definition:origin-component-dateinput",
    "name": "DateInput",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-dateinput"
  },
  {
    "id": "lib:definition:origin-component-radio",
    "name": "Radio",
    "mode": "composite",
    "accepts": {
      "children": "string",
      "description": "string"
    },
    "defaults": {
      "children": "Radio",
      "description": ""
    },
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-radio"
  },
  {
    "id": "lib:definition:origin-component-radio--unselected",
    "name": "Radio/Unselected",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-radio--unselected"
  },
  {
    "id": "lib:definition:origin-component-radio--disabled",
    "name": "Radio/Disabled",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-radio--disabled"
  },
  {
    "id": "lib:definition:origin-component-radio--hover",
    "name": "Radio/Hover",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-radio--hover"
  },
  {
    "id": "lib:definition:origin-component-radio--pressed",
    "name": "Radio/Pressed",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-radio--pressed"
  },
  {
    "id": "lib:definition:origin-component-radio--focus-visible",
    "name": "Radio/Focus",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-radio--focus-visible"
  },
  {
    "id": "lib:definition:origin-component-colorswatchpicker",
    "name": "ColorSwatchPicker",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-colorswatchpicker"
  },
  {
    "id": "lib:definition:origin-component-colorswatch",
    "name": "ColorSwatch",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-colorswatch"
  },
  {
    "id": "lib:definition:origin-component-colorarea",
    "name": "ColorArea",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-colorarea"
  },
  {
    "id": "lib:definition:origin-component-colorslider",
    "name": "ColorSlider",
    "mode": "composite",
    "accepts": {
      "label": "string"
    },
    "defaults": {
      "label": ""
    },
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-colorslider"
  },
  {
    "id": "lib:definition:origin-component-colorwheel",
    "name": "ColorWheel",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-colorwheel"
  },
  {
    "id": "lib:definition:origin-component-tab-item-default",
    "name": "Tab/Selected",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-tab-item-default"
  },
  {
    "id": "lib:definition:origin-component-tab-item-default--unselected",
    "name": "Tab/Default",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-tab-item-default--unselected"
  },
  {
    "id": "lib:definition:origin-component-tab-item-default--disabled",
    "name": "Tab/Selected/Disabled",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-tab-item-default--disabled"
  },
  {
    "id": "lib:definition:origin-component-tab-item-default--hover",
    "name": "Tab/Selected/Hover",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-tab-item-default--hover"
  },
  {
    "id": "lib:definition:origin-component-tab-item-default--pressed",
    "name": "Tab/Selected/Pressed",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-tab-item-default--pressed"
  },
  {
    "id": "lib:definition:origin-component-tab-item-default--focus-visible",
    "name": "Tab/Selected/Focus",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-tab-item-default--focus-visible"
  },
  {
    "id": "lib:definition:origin-component-tabs",
    "name": "Tabs",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-tabs"
  },
  {
    "id": "lib:definition:origin-component-tag-item-default",
    "name": "Tag/Selected",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-tag-item-default"
  },
  {
    "id": "lib:definition:origin-component-tag-item-default--unselected",
    "name": "Tag/Default",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-tag-item-default--unselected"
  },
  {
    "id": "lib:definition:origin-component-tag-item-default--disabled",
    "name": "Tag/Selected/Disabled",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-tag-item-default--disabled"
  },
  {
    "id": "lib:definition:origin-component-tag-item-default--hover",
    "name": "Tag/Selected/Hover",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-tag-item-default--hover"
  },
  {
    "id": "lib:definition:origin-component-tag-item-default--pressed",
    "name": "Tag/Selected/Pressed",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-tag-item-default--pressed"
  },
  {
    "id": "lib:definition:origin-component-tag-item-default--focus-visible",
    "name": "Tag/Selected/Focus",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-tag-item-default--focus-visible"
  },
  {
    "id": "lib:definition:origin-component-taggroup",
    "name": "TagGroup",
    "mode": "composite",
    "accepts": {
      "label": "string",
      "description": "string",
      "errorMessage": "string"
    },
    "defaults": {
      "label": "Tag Group",
      "description": "",
      "errorMessage": ""
    },
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-taggroup"
  },
  {
    "id": "lib:definition:origin-component-tree-item-default",
    "name": "TreeItem/Default",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-tree-item-default"
  },
  {
    "id": "lib:definition:origin-component-tree-item-default--unselected",
    "name": "TreeItem/Default/Unselected",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-tree-item-default--unselected"
  },
  {
    "id": "lib:definition:origin-component-tree-item-default--disabled",
    "name": "TreeItem/Default/Disabled",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-tree-item-default--disabled"
  },
  {
    "id": "lib:definition:origin-component-tree-item-default--hover",
    "name": "TreeItem/Default/Hover",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-tree-item-default--hover"
  },
  {
    "id": "lib:definition:origin-component-tree-item-default--pressed",
    "name": "TreeItem/Default/Pressed",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-tree-item-default--pressed"
  },
  {
    "id": "lib:definition:origin-component-tree-item-default--focus-visible",
    "name": "TreeItem/Default/Focus",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-tree-item-default--focus-visible"
  },
  {
    "id": "lib:definition:origin-component-tree-item-default--collapsed",
    "name": "TreeItem/Default/Collapsed",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-tree-item-default--collapsed"
  },
  {
    "id": "lib:definition:origin-component-listbox-section",
    "name": "ListBoxSection",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-listbox-section"
  },
  {
    "id": "lib:definition:origin-component-menu-section",
    "name": "MenuSection",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-menu-section"
  },
  {
    "id": "lib:definition:origin-component-gridlist-section",
    "name": "GridListSection",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-gridlist-section"
  },
  {
    "id": "lib:definition:origin-component-table-column",
    "name": "Column",
    "mode": "composite",
    "accepts": {
      "children": "string"
    },
    "defaults": {
      "children": "Column"
    },
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-table-column"
  },
  {
    "id": "lib:definition:origin-component-table-cell",
    "name": "Cell",
    "mode": "composite",
    "accepts": {
      "children": "string"
    },
    "defaults": {
      "children": ""
    },
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-table-cell"
  },
  {
    "id": "lib:definition:origin-component-table-row",
    "name": "Row",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-table-row"
  },
  {
    "id": "lib:definition:origin-component-modal",
    "name": "Modal",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-modal"
  },
  {
    "id": "lib:definition:origin-component-sidenavpanel",
    "name": "SideNavPanel",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-sidenavpanel"
  },
  {
    "id": "lib:definition:origin-component-sidenav",
    "name": "SideNav",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-sidenav"
  },
  {
    "id": "lib:definition:origin-component-sidenavitem",
    "name": "SideNavItem",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-sidenavitem"
  },
  {
    "id": "lib:definition:origin-component-sidenavitem--current",
    "name": "SideNavItem/Current",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-sidenavitem--current"
  },
  {
    "id": "lib:definition:origin-component-sidenavitem--disabled",
    "name": "SideNavItem/Disabled",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-sidenavitem--disabled"
  },
  {
    "id": "lib:definition:origin-component-sidenavpanel--collapsed",
    "name": "SideNavPanel/Collapsed",
    "mode": "composite",
    "accepts": {},
    "defaults": {},
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-sidenavpanel--collapsed"
  },
  {
    "id": "lib:definition:origin-component-previewtrigger",
    "name": "PreviewTrigger",
    "mode": "composite",
    "accepts": {
      "size": "string",
      "placement": "string",
      "offset": "number",
      "crossOffset": "number",
      "shouldFlip": "boolean",
      "containerPadding": "number",
      "delay": "number",
      "closeDelay": "number",
      "isDisabled": "boolean"
    },
    "defaults": {
      "size": "M",
      "placement": "bottom",
      "offset": 8,
      "crossOffset": 0,
      "shouldFlip": true,
      "containerPadding": 12,
      "delay": 600,
      "closeDelay": 200,
      "isDisabled": false
    },
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-previewtrigger"
  },
  {
    "id": "lib:definition:origin-component-sheet",
    "name": "Sheet",
    "mode": "composite",
    "accepts": {
      "position": "string",
      "swipeDirection": "string",
      "snapPoints": "string[]",
      "preventDismissal": "boolean",
      "overscrollPadding": "boolean"
    },
    "defaults": {
      "position": "bottom",
      "swipeDirection": "bottom",
      "snapPoints": [],
      "preventDismissal": false,
      "overscrollPadding": false
    },
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-sheet"
  },
  {
    "id": "lib:definition:origin-component-tokenfield",
    "name": "TokenField",
    "mode": "composite",
    "accepts": {
      "label": "string",
      "description": "string",
      "errorMessage": "string",
      "value": "string",
      "mentionSuggestions": "string[]",
      "tagSuggestions": "string[]",
      "placeholder": "string"
    },
    "defaults": {
      "label": "Message",
      "description": "",
      "errorMessage": "",
      "value": "Hello @person ",
      "placeholder": "Enter text, @mentions, or #tags"
    },
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-tokenfield"
  },
{
  "id": "lib:definition:origin-component-linkbutton",
  "name": "LinkButton",
  "mode": "composite",
  "accepts": {
    "label": "string",
    "icon": "string",
    "variant": "string",
    "size": "string",
    "fillStyle": "string",
    "staticColor": "string",
    "isDisabled": "boolean",
    "href": "string",
    "target": "string",
    "rel": "string"
  },
  "defaults": {
    "label": "Link button",
    "variant": "primary",
    "size": "M",
    "fillStyle": "fill",
    "isDisabled": false,
    "href": "#"
  },
  "visual": {},
  "stateRules": {},
  "templateRootId": "lib:template:component-linkbutton"
},
{
  "id": "lib:definition:origin-component-labeledvalue",
  "name": "LabeledValue",
  "mode": "composite",
  "accepts": {
    "label": "string",
    "value": "labeledValue",
    "formatOptions": "labeledFormat",
    "size": "string",
    "labelPosition": "string",
    "labelAlign": "string"
  },
  "defaults": {
    "label": "Label",
    "value": "Value",
    "size": "M",
    "labelPosition": "top",
    "labelAlign": "start"
  },
  "visual": {},
  "stateRules": {},
  "templateRootId": "lib:template:component-labeledvalue"
},
  ...RANGE_SEGMENT_DEFINITIONS,
  {
    "id": "lib:definition:origin-component-assetcard",
    "name": "AssetCard",
    "mode": "composite",
    "accepts": {
      "variant": "string",
      "size": "string"
    },
    "defaults": {
      "variant": "primary",
      "size": "M"
    },
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-assetcard",
    "bindingMaps": {
      "assetMenuSize": {
        "from": "size",
        "values": {
          "XS": "XS",
          "S": "XS",
          "M": "S",
          "L": "M",
          "XL": "L"
        },
        "otherwise": "S"
      }
    }
  },
  {
    "id": "lib:definition:origin-component-usercard",
    "name": "UserCard",
    "mode": "composite",
    "accepts": {
      "variant": "string",
      "size": "string"
    },
    "defaults": {
      "variant": "primary",
      "size": "M"
    },
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-usercard",
    "bindingMaps": {
      "userAvatarSize": {
        "from": "size",
        "values": {
          "XS": 24,
          "S": 48,
          "M": 64,
          "L": 64,
          "XL": 80
        },
        "otherwise": 64
      }
    }
  },
  {
    "id": "lib:definition:origin-component-productcard",
    "name": "ProductCard",
    "mode": "composite",
    "accepts": {
      "variant": "string",
      "size": "string"
    },
    "defaults": {
      "variant": "primary",
      "size": "M"
    },
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-productcard",
    "bindingMaps": {
      "productButtonSize": {
        "from": "size",
        "values": {
          "XS": "S",
          "S": "S",
          "M": "M",
          "L": "L",
          "XL": "XL"
        },
        "otherwise": "M"
      }
    }
  },
  {
    "id": "lib:definition:origin-component-collectioncard",
    "name": "CollectionCard",
    "mode": "composite",
    "accepts": {
      "variant": "string",
      "size": "string",
      "density": "string"
    },
    "defaults": {
      "variant": "primary",
      "size": "M",
      "density": "regular"
    },
    "visual": {},
    "stateRules": {},
    "templateRootId": "lib:template:component-collectioncard"
  }
];

export const REUSABLE_ORIGIN_TEMPLATES: readonly LibraryTemplateNode[] = [
  ...CAROUSEL_TEMPLATES,
  ...OTP_INPUT_TEMPLATES,
  ...SHARED_COLOR_PICKER_TEMPLATES,
  ...SELECTION_COMPOSITE_TEMPLATES,
  ...FILTER_BAR_TEMPLATES,
  ...RESIZABLE_TEMPLATES,
  ...STEP_LIST_TEMPLATES,
  ...COLOR_SWATCH_PICKER_TEMPLATES,
  ...TIMELINE_TEMPLATES,
  ...EVENT_CALENDAR_TEMPLATES,
  ...GANTT_TEMPLATES,
  ...CASCADER_TEMPLATES,
  ...SIDE_NAV_PANEL_END_TEMPLATES,
  ...APP_HEADER_TEMPLATES,
  ...NAVIGATION_MENU_TEMPLATES,
  ...IMAGE_CROPPER_TEMPLATES,
  ...COMMAND_TEMPLATES,
  ...MENUBAR_TEMPLATES,



















  {
    "id": "lib:template:component-actionbuttongroup",
    "definitionId": "lib:definition:type-ActionButtonGroup",
    "children": [
      "lib:template:component-actionbuttongroup__1",
      "lib:template:component-actionbuttongroup__2",
      "lib:template:component-actionbuttongroup__3"
    ],
    "props": {
      "size": "M",
      "orientation": "horizontal",
      "density": "regular",
      "isQuiet": false,
      "isJustified": false,
      "aria-label": "Actions"
    },
    "visual": {},
    "slot": {
      "name": "Actions",
      "required": false
    }
  },
  {
    "id": "lib:template:component-actionbuttongroup__1",
    "definitionId": "lib:definition:origin-component-actionbutton",
    "children": [],
    "props": {
      "label": "Cut",
      "icon": "scissors"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-actionbuttongroup__2",
    "definitionId": "lib:definition:origin-component-actionbutton",
    "children": [],
    "props": {
      "label": "Copy",
      "icon": "clipboard-copy"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-actionbuttongroup__3",
    "definitionId": "lib:definition:origin-component-actionbutton",
    "children": [],
    "props": {
      "label": "Paste",
      "icon": "clipboard-paste"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-listbox-item-default",
    "definitionId": "lib:definition:type-ListBoxItem",
    "children": [
      "lib:template:component-listbox-item-default__selection",
      "lib:template:component-listbox-item-default__check",
      "lib:template:component-listbox-item-default__icon",
      "lib:template:component-listbox-item-default__label",
      "lib:template:component-listbox-item-default__description"
    ],
    "props": {
      "children": "{label}"
    },
    "visual": {},
    "displayState": "selected",
    "stateRules": {}
  },
  {
    "id": "lib:template:component-listbox-item-default__selection",
    "definitionId": "lib:definition:origin-component-checkbox",
    "children": [],
    "props": {
      "slot": "selection",
      "children": ""
    },
    "layout": {
      "alignItems": "center",
      "justifySelf": "center"
    },
    "visual": {
      "width": 24
    }
  },
  {
    "id": "lib:template:component-listbox-item-default__check",
    "definitionId": "lib:definition:type-Icon",
    "children": [],
    "props": {
      "slot": "selection",
      "iconName": "check",
      "size": "S"
    },
    "showWhen": {
      "all": [
        "isSelected"
      ]
    },
    "layout": {
      "position": "absolute",
      "insetLeft": "8px",
      "insetTop": "50%"
    },
    "visual": {
      "color": {
        "kind": "token",
        "tokenId": "lib:token:color_accent"
      }
    }
  },
  {
    "id": "lib:template:component-listbox-item-default__icon",
    "definitionId": "lib:definition:type-Icon",
    "children": [],
    "props": {
      "slot": "icon",
      "iconName": "{icon}"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-listbox-item-default__label",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "slot": "label",
      "children": "{label}"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-listbox-item-default__description",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "slot": "description",
      "children": "{description}"
    },
    "presentWhen": "nonEmptyText",
    "visual": {}
  },
  {
    "id": "lib:template:component-listbox-item-default--unselected",
    "definitionId": "lib:definition:origin-component-listbox-item-default",
    "children": [],
    "props": {},
    "visual": {},
    "displayState": "unselected"
  },
  {
    "id": "lib:template:component-listbox-item-default--disabled",
    "definitionId": "lib:definition:origin-component-listbox-item-default",
    "children": [],
    "props": {},
    "visual": {},
    "displayState": "disabled"
  },
  {
    "id": "lib:template:component-listbox-item-default--hover",
    "definitionId": "lib:definition:origin-component-listbox-item-default",
    "children": [],
    "props": {},
    "visual": {},
    "displayState": "hover"
  },
  {
    "id": "lib:template:component-listbox-item-default--pressed",
    "definitionId": "lib:definition:origin-component-listbox-item-default",
    "children": [],
    "props": {},
    "visual": {},
    "displayState": "pressed"
  },
  {
    "id": "lib:template:component-listbox-item-default--focus-visible",
    "definitionId": "lib:definition:origin-component-listbox-item-default",
    "children": [],
    "props": {},
    "visual": {},
    "displayState": "focusVisible"
  },
  {
    "id": "lib:template:component-listbox",
    "definitionId": "lib:definition:type-ListBox",
    "slot": {
      "name": "Items",
      "required": false
    },
    "children": [
      "lib:template:component-listbox__item-1",
      "lib:template:component-listbox__item-2",
      "lib:template:component-listbox__item-3",
      "lib:template:component-listbox__empty-state"
    ],
    "props": {
      "selectionMode": "single"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-listbox__empty-state",
    "definitionId": "lib:definition:origin-component-illustratedmessage",
    "children": [],
    "props": {},
    "visual": {},
    "descendantPatches": [
      {
        "templatePath": [
          "lib:template:component-illustratedmessage",
          "lib:template:component-illustratedmessage__illustration"
        ],
        "props": {
          "iconName": "folder-open"
        }
      }
    ]
  },
  {
    "id": "lib:template:component-listbox__item-1",
    "definitionId": "lib:definition:origin-component-listbox-item-default",
    "children": [],
    "props": {
      "id": "inbox"
    },
    "visual": {},
    "descendantPatches": [
      {
        "templatePath": [
          "lib:template:component-listbox-item-default",
          "lib:template:component-listbox-item-default__icon"
        ],
        "props": {
          "iconName": "inbox"
        }
      },
      {
        "templatePath": [
          "lib:template:component-listbox-item-default",
          "lib:template:component-listbox-item-default__label"
        ],
        "props": {
          "children": "Inbox"
        }
      },
      {
        "templatePath": [
          "lib:template:component-listbox-item-default",
          "lib:template:component-listbox-item-default__description"
        ],
        "props": {
          "children": "Unread messages"
        }
      }
    ]
  },
  {
    "id": "lib:template:component-listbox__item-2",
    "definitionId": "lib:definition:origin-component-listbox-item-default",
    "children": [],
    "props": {
      "id": "starred"
    },
    "visual": {},
    "descendantPatches": [
      {
        "templatePath": [
          "lib:template:component-listbox-item-default",
          "lib:template:component-listbox-item-default__icon"
        ],
        "props": {
          "iconName": "star"
        }
      },
      {
        "templatePath": [
          "lib:template:component-listbox-item-default",
          "lib:template:component-listbox-item-default__label"
        ],
        "props": {
          "children": "Starred"
        }
      },
      {
        "templatePath": [
          "lib:template:component-listbox-item-default",
          "lib:template:component-listbox-item-default__description"
        ],
        "props": {
          "children": "Marked as important"
        }
      }
    ]
  },
  {
    "id": "lib:template:component-listbox__item-3",
    "definitionId": "lib:definition:origin-component-listbox-item-default",
    "children": [],
    "props": {
      "id": "archive"
    },
    "visual": {},
    "descendantPatches": [
      {
        "templatePath": [
          "lib:template:component-listbox-item-default",
          "lib:template:component-listbox-item-default__icon"
        ],
        "props": {
          "iconName": "archive"
        }
      },
      {
        "templatePath": [
          "lib:template:component-listbox-item-default",
          "lib:template:component-listbox-item-default__label"
        ],
        "props": {
          "children": "Archive"
        }
      },
      {
        "templatePath": [
          "lib:template:component-listbox-item-default",
          "lib:template:component-listbox-item-default__description"
        ],
        "props": {
          "children": "Stored for later"
        }
      }
    ]
  },
  {
    "id": "lib:template:component-gridlist-item-default",
    "definitionId": "lib:definition:type-GridListItem",
    "children": [
      "lib:template:component-gridlist-item-default__selection",
      "lib:template:component-gridlist-item-default__label",
      "lib:template:component-gridlist-item-default__description"
    ],
    "props": {},
    "visual": {},
    "displayState": "selected"
  },
  {
    "id": "lib:template:component-gridlist-item-default__selection",
    "definitionId": "lib:definition:origin-component-checkbox",
    "children": [],
    "props": {
      "slot": "selection",
      "children": ""
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-gridlist-item-default__label",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "children": "{label}"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-gridlist-item-default__description",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "slot": "description",
      "children": "{description}"
    },
    "presentWhen": "nonEmptyText",
    "visual": {}
  },
  {
    "id": "lib:template:component-gridlist-item-default--unselected",
    "definitionId": "lib:definition:origin-component-gridlist-item-default",
    "children": [],
    "props": {},
    "visual": {},
    "displayState": "unselected"
  },
  {
    "id": "lib:template:component-gridlist-item-default--disabled",
    "definitionId": "lib:definition:origin-component-gridlist-item-default",
    "children": [],
    "props": {},
    "visual": {},
    "displayState": "disabled"
  },
  {
    "id": "lib:template:component-gridlist-item-default--hover",
    "definitionId": "lib:definition:origin-component-gridlist-item-default",
    "children": [],
    "props": {},
    "visual": {},
    "displayState": "hover"
  },
  {
    "id": "lib:template:component-gridlist-item-default--pressed",
    "definitionId": "lib:definition:origin-component-gridlist-item-default",
    "children": [],
    "props": {},
    "visual": {},
    "displayState": "pressed"
  },
  {
    "id": "lib:template:component-gridlist-item-default--focus-visible",
    "definitionId": "lib:definition:origin-component-gridlist-item-default",
    "children": [],
    "props": {},
    "visual": {},
    "displayState": "focusVisible"
  },
  {
    "id": "lib:template:component-gridlist",
    "definitionId": "lib:definition:type-GridList",
    "slot": {
      "name": "Items",
      "required": false
    },
    "children": [
      "lib:template:component-gridlist__item-1",
      "lib:template:component-gridlist__item-2",
      "lib:template:component-gridlist__item-3",
      "lib:template:component-gridlist__empty-state"
    ],
    "props": {
      "layout": "stack",
      "selectionMode": "none"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-gridlist__empty-state",
    "definitionId": "lib:definition:origin-component-illustratedmessage",
    "children": [],
    "props": {},
    "visual": {},
    "descendantPatches": [
      {
        "templatePath": [
          "lib:template:component-illustratedmessage",
          "lib:template:component-illustratedmessage__illustration"
        ],
        "props": {
          "iconName": "folder-open"
        }
      }
    ]
  },
  {
    "id": "lib:template:component-gridlist__item-1",
    "definitionId": "lib:definition:origin-component-gridlist-item-default",
    "children": [],
    "props": {
      "id": "documents"
    },
    "visual": {},
    "descendantPatches": [
      {
        "templatePath": [
          "lib:template:component-gridlist-item-default",
          "lib:template:component-gridlist-item-default__label"
        ],
        "props": {
          "children": "Documents"
        }
      },
      {
        "templatePath": [
          "lib:template:component-gridlist-item-default",
          "lib:template:component-gridlist-item-default__description"
        ],
        "props": {
          "children": "12 files"
        }
      }
    ]
  },
  {
    "id": "lib:template:component-gridlist__item-2",
    "definitionId": "lib:definition:origin-component-gridlist-item-default",
    "children": [],
    "props": {
      "id": "images"
    },
    "visual": {},
    "descendantPatches": [
      {
        "templatePath": [
          "lib:template:component-gridlist-item-default",
          "lib:template:component-gridlist-item-default__label"
        ],
        "props": {
          "children": "Images"
        }
      },
      {
        "templatePath": [
          "lib:template:component-gridlist-item-default",
          "lib:template:component-gridlist-item-default__description"
        ],
        "props": {
          "children": "48 files"
        }
      }
    ]
  },
  {
    "id": "lib:template:component-gridlist__item-3",
    "definitionId": "lib:definition:origin-component-gridlist-item-default",
    "children": [],
    "props": {
      "id": "downloads"
    },
    "visual": {},
    "descendantPatches": [
      {
        "templatePath": [
          "lib:template:component-gridlist-item-default",
          "lib:template:component-gridlist-item-default__label"
        ],
        "props": {
          "children": "Downloads"
        }
      },
      {
        "templatePath": [
          "lib:template:component-gridlist-item-default",
          "lib:template:component-gridlist-item-default__description"
        ],
        "props": {
          "children": "5 files"
        }
      }
    ]
  },
  {
    "id": "lib:template:component-menu-item-default",
    "definitionId": "lib:definition:type-MenuItem",
    "children": [
      "lib:template:component-menu-item-default__icon",
      "lib:template:component-menu-item-default__label",
      "lib:template:component-menu-item-default__description",
      "lib:template:component-menu-item-default__shortcut",
      "lib:template:component-menu-item-default__chevron",
      "lib:template:component-menu-item-default__unavailable"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-menu-item-default__icon",
    "definitionId": "lib:definition:type-Icon",
    "children": [],
    "props": {
      "slot": "icon",
      "iconName": "{icon}"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-menu-item-default__label",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "slot": "label",
      "children": "{label}"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-menu-item-default__shortcut",
    "definitionId": "lib:definition:type-Keyboard",
    "children": [],
    "props": {
      "children": "{shortcut}"
    },
    "presentWhen": "nonEmptyText",
    "visual": {}
  },
  {
    "id": "lib:template:component-menu-item-default__description",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "slot": "description",
      "children": "{description}"
    },
    "presentWhen": "nonEmptyText",
    "visual": {}
  },
  {
    "id": "lib:template:component-menu-item-default__chevron",
    "definitionId": "lib:definition:type-Icon",
    "children": [],
    "props": {
      "slot": "descriptor",
      "iconName": "chevron-right",
      "size": "XS"
    },
    "showWhen": {
      "all": [
        "hasSubmenu"
      ]
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-menu-item-default__unavailable",
    "definitionId": "lib:definition:type-Icon",
    "children": [],
    "props": {
      "slot": "descriptor",
      "iconName": "info",
      "size": "XS"
    },
    "showWhen": {
      "all": [
        "isUnavailable"
      ]
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-menu-item-default--disabled",
    "definitionId": "lib:definition:origin-component-menu-item-default",
    "children": [],
    "props": {},
    "visual": {},
    "displayState": "disabled"
  },
  {
    "id": "lib:template:component-menu-item-default--hover",
    "definitionId": "lib:definition:origin-component-menu-item-default",
    "children": [],
    "props": {},
    "visual": {},
    "displayState": "hover"
  },
  {
    "id": "lib:template:component-menu-item-default--pressed",
    "definitionId": "lib:definition:origin-component-menu-item-default",
    "children": [],
    "props": {},
    "visual": {},
    "displayState": "pressed"
  },
  {
    "id": "lib:template:component-menu-item-default--focus-visible",
    "definitionId": "lib:definition:origin-component-menu-item-default",
    "children": [],
    "props": {},
    "visual": {},
    "displayState": "focusVisible"
  },
  {
    "id": "lib:template:component-toolbar",
    "definitionId": "lib:definition:type-Toolbar",
    "slot": {
      "name": "Actions",
      "required": false
    },
    "children": [
      "lib:template:component-toolbar__button-1",
      "lib:template:component-toolbar__button-2",
      "lib:template:component-toolbar__button-3",
      "lib:template:component-toolbar__separator",
      "lib:template:component-toolbar__button-4",
      "lib:template:component-toolbar__button-5",
      "lib:template:component-toolbar__button-6"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-toolbar__button-1",
    "definitionId": "lib:definition:origin-component-actionbutton",
    "children": [],
    "props": {
      "label": "",
      "icon": "bold",
      "aria-label": "Bold"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-toolbar__button-2",
    "definitionId": "lib:definition:origin-component-actionbutton",
    "children": [],
    "props": {
      "label": "",
      "icon": "italic",
      "aria-label": "Italic"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-toolbar__button-3",
    "definitionId": "lib:definition:origin-component-actionbutton",
    "children": [],
    "props": {
      "label": "",
      "icon": "underline",
      "aria-label": "Underline"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-toolbar__separator",
    "definitionId": "lib:definition:type-Separator",
    "children": [],
    "props": {
      "orientation": "vertical"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-toolbar__button-4",
    "definitionId": "lib:definition:origin-component-actionbutton",
    "children": [],
    "props": {
      "label": "",
      "icon": "clipboard-copy",
      "aria-label": "Copy"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-toolbar__button-5",
    "definitionId": "lib:definition:origin-component-actionbutton",
    "children": [],
    "props": {
      "label": "",
      "icon": "scissors",
      "aria-label": "Cut"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-toolbar__button-6",
    "definitionId": "lib:definition:origin-component-actionbutton",
    "children": [],
    "props": {
      "label": "",
      "icon": "clipboard-paste",
      "aria-label": "Paste"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-form",
    "definitionId": "lib:definition:type-Form",
    "slot": {
      "name": "Fields",
      "required": false
    },
    "children": [
      "lib:template:component-form__field-1",
      "lib:template:component-form__field-2",
      "lib:template:component-form__actions"
    ],
    "props": {
      "labelPosition": "top"
    },
    "visual": {
      "width": "100%"
    }
  },
  {
    "id": "lib:template:component-form__field-1",
    "definitionId": "lib:definition:origin-component-textfield",
    "children": [],
    "props": {
      "label": "Name",
      "placeholder": "Enter your full name",
      "isRequired": true,
      "name": "name"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-form__field-2",
    "definitionId": "lib:definition:origin-component-textfield",
    "children": [],
    "props": {
      "label": "Email",
      "placeholder": "Enter your email",
      "type": "email",
      "isRequired": true,
      "name": "email"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-form__actions",
    "definitionId": "lib:definition:origin-component-buttongroup",
    "children": [],
    "props": {},
    "visual": {},
    "descendantPatches": [
      {
        "templatePath": [
          "lib:template:component-buttongroup",
          "lib:template:component-buttongroup__1"
        ],
        "props": {
          "type": "reset"
        }
      },
      {
        "templatePath": [
          "lib:template:component-buttongroup",
          "lib:template:component-buttongroup__2"
        ],
        "props": {
          "type": "submit"
        }
      }
    ]
  },
  {
    "id": "lib:template:component-inline-alert",
    "definitionId": "lib:definition:type-InlineAlert",
    "children": [
      "lib:template:component-inline-alert__title",
      "lib:template:component-inline-alert__content"
    ],
    "props": {
      "variant": "neutral",
      "fillStyle": "border"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-inline-alert__title",
    "definitionId": "lib:definition:origin-component-heading",
    "children": [],
    "props": {
      "children": "{title}"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-inline-alert__content",
    "definitionId": "lib:definition:type-Content",
    "children": [
      "lib:template:component-inline-alert__description"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-toast",
    "definitionId": "lib:definition:type-Toast",
    "children": [
      "lib:template:component-toast__body"
    ],
    "props": {
      "variant": "info"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-toast__body",
    "definitionId": "lib:definition:type-frame",
    "children": [
      "lib:template:component-toast__content",
      "lib:template:component-toast__action"
    ],
    "props": {},
    "visual": {},
    "layout": {
      "display": "flex",
      "flexWrap": "wrap",
      "alignItems": "center",
      "flexGrow": "1",
      "rowGap": "8px",
      "columnGap": "24px"
    }
  },
  {
    "id": "lib:template:component-toast__content",
    "definitionId": "lib:definition:type-frame",
    "children": [
      "lib:template:component-toast__title"
    ],
    "props": {},
    "visual": {},
    "layout": {
      "display": "flex",
      "alignItems": "baseline",
      "rowGap": "8px",
      "columnGap": "8px"
    }
  },
  {
    "id": "lib:template:component-toast__title",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "children": "Toast message",
      "size": "S"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-toast__action",
    "definitionId": "lib:definition:origin-component-button",
    "children": [],
    "props": {
      "label": "Action",
      "variant": "secondary",
      "fillStyle": "fill",
      "staticColor": "white"
    },
    "visual": {},
    "layout": {
      "marginLeft": "auto"
    }
  },
  {
    "id": "lib:template:component-skeletoncollection",
    "definitionId": "lib:definition:type-SkeletonCollection",
    "slot": {
      "name": "Card",
      "required": false
    },
    "children": [
      "lib:template:component-skeletoncollection__card"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-skeletoncollection__card",
    "definitionId": "lib:definition:origin-component-card",
    "children": [],
    "props": {
      "id": "skeleton-card"
    },
    "visual": {
      "width": "100%"
    }
  },
  {
    "id": "lib:template:component-imagecoordinator",
    "definitionId": "lib:definition:type-ImageCoordinator",
    "slot": {
      "name": "Content",
      "required": false
    },
    "children": [],
    "props": {
      "timeout": "{timeout}",
      "group": "{group}"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-skeleton",
    "definitionId": "lib:definition:type-Skeleton",
    "slot": {
      "name": "Content",
      "required": false
    },
    "children": [],
    "props": {
      "isLoading": "{isLoading}"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-inline-alert__description",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "children": "{description}"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-illustratedmessage",
    "definitionId": "lib:definition:type-IllustratedMessage",
    "children": [
      "lib:template:component-illustratedmessage__illustration",
      "lib:template:component-illustratedmessage__title",
      "lib:template:component-illustratedmessage__content"
    ],
    "props": {
      "size": "M",
      "orientation": "vertical"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-illustratedmessage__illustration",
    "definitionId": "lib:definition:type-Illustration",
    "children": [],
    "props": {
      "iconName": "image"
    },
    "visual": {
      "fontSize": 48
    }
  },
  {
    "id": "lib:template:component-illustratedmessage__title",
    "definitionId": "lib:definition:origin-component-heading",
    "children": [],
    "props": {
      "children": "{title}"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-illustratedmessage__content",
    "definitionId": "lib:definition:type-Content",
    "children": [
      "lib:template:component-illustratedmessage__description"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-illustratedmessage__description",
    "definitionId": "lib:definition:text",
    "presentWhen": "nonEmptyText",
    "children": [],
    "props": {
      "children": "{description}"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-card",
    "definitionId": "lib:definition:type-Card",
    "children": [
      "lib:template:component-card__preview",
      "lib:template:component-card__content",
      "lib:template:component-card__footer",
      "lib:template:component-card__selection-indicator",
      "lib:template:component-card__selection"
    ],
    "props": {
      "variant": "primary",
      "size": "M"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-card__selection-indicator",
    "definitionId": "lib:definition:type-SelectionIndicator",
    "children": [],
    "props": {},
    "layout": {
      "position": "absolute",
      "insetTop": "0px",
      "insetLeft": "0px"
    },
    "visual": {
      "width": "100%",
      "height": "100%",
      "zIndex": 2,
      "borderWidth": 2,
      "borderColor": {
        "kind": "token",
        "tokenId": "lib:token:color_gray-1000"
      },
      "backgroundColor": {
        "kind": "token",
        "tokenId": "lib:token:color_transparent"
      },
      "radius": {
        "kind": "token",
        "tokenId": "lib:token:radius_lg"
      }
    }
  },
  {
    "id": "lib:template:component-card__selection",
    "definitionId": "lib:definition:type-frame",
    "children": [
      "lib:template:component-card__selection__checkbox"
    ],
    "props": {},
    "layout": {
      "position": "absolute",
      "display": "flex"
    },
    "visual": {
      "zIndex": 2,
      "paddingX": 4,
      "paddingY": 4,
      "backgroundColor": {
        "kind": "token",
        "tokenId": "lib:token:color_base"
      },
      "radius": {
        "kind": "token",
        "tokenId": "lib:token:radius_md"
      },
      "boxShadow": {
        "kind": "token",
        "tokenId": "lib:token:shadow_sm"
      }
    }
  },
  {
    "id": "lib:template:component-card__selection__checkbox",
    "definitionId": "lib:definition:origin-component-checkbox",
    "children": [],
    "props": {
      "slot": "selection",
      "children": ""
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-card__preview",
    "definitionId": "lib:definition:type-CardPreview",
    "slot": {
      "name": "Preview",
      "required": false
    },
    "children": [
      "lib:template:component-card__preview-image"
    ],
    "props": {},
    "visual": {
      "height": "fit-content"
    }
  },
  {
    "id": "lib:template:component-card__preview-image",
    "definitionId": "lib:definition:type-Image",
    "children": [],
    "props": {},
    "visual": {
      "width": "100%",
      "height": 200
    }
  },
  {
    "id": "lib:template:component-card__content",
    "definitionId": "lib:definition:type-Content",
    "slot": {
      "name": "Content",
      "required": false
    },
    "children": [
      "lib:template:component-card__title",
      "lib:template:component-card__description"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-card__title",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "slot": "title",
      "children": "Card Title"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-card__description",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "slot": "description",
      "children": "Card description text goes here."
    },
    "visual": {
      "color": "#49454f"
    }
  },
  {
    "id": "lib:template:component-card__footer",
    "definitionId": "lib:definition:type-Footer",
    "slot": {
      "name": "Footer",
      "required": false
    },
    "children": [
      "lib:template:component-card__footer-button"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-card__footer-button",
    "definitionId": "lib:definition:origin-component-button",
    "children": [],
    "props": {
      "label": "Action"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-assetcard",
    "definitionId": "lib:definition:type-Card",
    "children": [
      "lib:template:component-assetcard__preview",
      "lib:template:component-assetcard__content",
      "lib:template:component-assetcard__selection-indicator",
      "lib:template:component-assetcard__selection"
    ],
    "props": {
      "variant": "primary",
      "size": "M",
      "density": "regular"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-assetcard__preview",
    "definitionId": "lib:definition:type-CardPreview",
    "slot": {
      "name": "Preview",
      "required": false
    },
    "children": [
      "lib:template:component-assetcard__preview-image"
    ],
    "props": {},
    "visual": {
      "height": "fit-content"
    }
  },
  {
    "id": "lib:template:component-assetcard__preview-image",
    "definitionId": "lib:definition:type-Image",
    "children": [],
    "props": {},
    "visual": {
      "width": "100%",
      "height": "auto",
      "aspectRatio": 1
    }
  },
  {
    "id": "lib:template:component-assetcard__content",
    "definitionId": "lib:definition:type-Content",
    "slot": {
      "name": "Content",
      "required": false
    },
    "children": [
      "lib:template:component-assetcard__title",
      "lib:template:component-assetcard__menu",
      "lib:template:component-assetcard__description"
    ],
    "props": {},
    "layout": {
      "display": "grid",
      "gridTemplateColumns": "minmax(0, 1fr) auto",
      "columnGap": "8px",
      "alignItems": "start"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-assetcard__title",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "slot": "title",
      "children": "Desert Sunset"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-assetcard__menu",
    "definitionId": "lib:definition:origin-component-actionmenu",
    "children": [],
    "props": {
      "size": "{assetMenuSize}",
      "isQuiet": true
    },
    "visual": {},
    "descendantPatches": [
      {
        "templatePath": [
          "lib:template:component-actionmenu",
          "lib:template:component-actionmenu__trigger"
        ],
        "layout": {
          "alignSelf": "center",
          "marginTop": "-12px",
          "marginBottom": "-12px"
        }
      }
    ]
  },
  {
    "id": "lib:template:component-assetcard__description",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "slot": "description",
      "children": "PNG • 2/3/2024"
    },
    "layout": {
      "gridColumnStart": "1",
      "gridColumnEnd": "3"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-assetcard__selection-indicator",
    "definitionId": "lib:definition:type-SelectionIndicator",
    "children": [],
    "props": {},
    "layout": {
      "position": "absolute",
      "insetTop": "0px",
      "insetLeft": "0px"
    },
    "visual": {
      "width": "100%",
      "height": "100%",
      "zIndex": 2,
      "borderWidth": 2,
      "borderColor": {
        "kind": "token",
        "tokenId": "lib:token:color_gray-1000"
      },
      "backgroundColor": {
        "kind": "token",
        "tokenId": "lib:token:color_transparent"
      },
      "radius": {
        "kind": "token",
        "tokenId": "lib:token:radius_lg"
      }
    }
  },
  {
    "id": "lib:template:component-assetcard__selection",
    "definitionId": "lib:definition:type-frame",
    "children": [
      "lib:template:component-assetcard__selection__checkbox"
    ],
    "props": {},
    "layout": {
      "position": "absolute",
      "display": "flex"
    },
    "visual": {
      "zIndex": 2,
      "paddingX": 4,
      "paddingY": 4,
      "backgroundColor": {
        "kind": "token",
        "tokenId": "lib:token:color_base"
      },
      "radius": {
        "kind": "token",
        "tokenId": "lib:token:radius_md"
      },
      "boxShadow": {
        "kind": "token",
        "tokenId": "lib:token:shadow_sm"
      }
    }
  },
  {
    "id": "lib:template:component-assetcard__selection__checkbox",
    "definitionId": "lib:definition:origin-component-checkbox",
    "children": [],
    "props": {
      "slot": "selection",
      "children": ""
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-usercard",
    "definitionId": "lib:definition:type-Card",
    "children": [
      "lib:template:component-usercard__preview",
      "lib:template:component-usercard__avatar",
      "lib:template:component-usercard__content",
      "lib:template:component-usercard__footer",
      "lib:template:component-usercard__selection-indicator",
      "lib:template:component-usercard__selection"
    ],
    "props": {
      "variant": "primary",
      "size": "M",
      "density": "spacious"
    },
    "layout": {
      "display": "block"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-usercard__preview",
    "definitionId": "lib:definition:type-CardPreview",
    "slot": {
      "name": "Preview",
      "required": false
    },
    "children": [
      "lib:template:component-usercard__preview-image"
    ],
    "props": {},
    "visual": {
      "height": "fit-content"
    }
  },
  {
    "id": "lib:template:component-usercard__preview-image",
    "definitionId": "lib:definition:type-Image",
    "children": [],
    "props": {},
    "visual": {
      "width": "100%",
      "height": "auto",
      "aspectRatio": 3
    }
  },
  {
    "id": "lib:template:component-usercard__avatar",
    "definitionId": "lib:definition:origin-component-avatar",
    "children": [],
    "props": {
      "size": "{userAvatarSize}",
      "isOverBackground": true
    },
    "layout": {
      "position": "absolute"
    },
    "visual": {
      "zIndex": 1
    }
  },
  {
    "id": "lib:template:component-usercard__content",
    "definitionId": "lib:definition:type-Content",
    "slot": {
      "name": "Content",
      "required": false
    },
    "children": [
      "lib:template:component-usercard__title",
      "lib:template:component-usercard__description"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-usercard__title",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "slot": "title",
      "children": "Simone Carter"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-usercard__description",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "slot": "description",
      "children": "Art Director at Luma Creative Studios. Visual storyteller and coffee enthusiast."
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-usercard__footer",
    "definitionId": "lib:definition:type-Footer",
    "slot": {
      "name": "Footer",
      "required": false
    },
    "children": [
      "lib:template:component-usercard__status"
    ],
    "props": {},
    "layout": {
      "justifyContent": "space-between"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-usercard__status",
    "definitionId": "lib:definition:type-StatusLight",
    "children": [],
    "props": {
      "size": "S",
      "variant": "positive",
      "children": "Available"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-usercard__selection-indicator",
    "definitionId": "lib:definition:type-SelectionIndicator",
    "children": [],
    "props": {},
    "layout": {
      "position": "absolute",
      "insetTop": "0px",
      "insetLeft": "0px"
    },
    "visual": {
      "width": "100%",
      "height": "100%",
      "zIndex": 2,
      "borderWidth": 2,
      "borderColor": {
        "kind": "token",
        "tokenId": "lib:token:color_gray-1000"
      },
      "backgroundColor": {
        "kind": "token",
        "tokenId": "lib:token:color_transparent"
      },
      "radius": {
        "kind": "token",
        "tokenId": "lib:token:radius_lg"
      }
    }
  },
  {
    "id": "lib:template:component-usercard__selection",
    "definitionId": "lib:definition:type-frame",
    "children": [
      "lib:template:component-usercard__selection__checkbox"
    ],
    "props": {},
    "layout": {
      "position": "absolute",
      "display": "flex"
    },
    "visual": {
      "zIndex": 2,
      "paddingX": 4,
      "paddingY": 4,
      "backgroundColor": {
        "kind": "token",
        "tokenId": "lib:token:color_base"
      },
      "radius": {
        "kind": "token",
        "tokenId": "lib:token:radius_md"
      },
      "boxShadow": {
        "kind": "token",
        "tokenId": "lib:token:shadow_sm"
      }
    }
  },
  {
    "id": "lib:template:component-usercard__selection__checkbox",
    "definitionId": "lib:definition:origin-component-checkbox",
    "children": [],
    "props": {
      "slot": "selection",
      "children": ""
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-productcard",
    "definitionId": "lib:definition:type-Card",
    "children": [
      "lib:template:component-productcard__preview",
      "lib:template:component-productcard__thumbnail",
      "lib:template:component-productcard__content",
      "lib:template:component-productcard__footer",
      "lib:template:component-productcard__selection-indicator",
      "lib:template:component-productcard__selection"
    ],
    "props": {
      "variant": "primary",
      "size": "M",
      "density": "spacious"
    },
    "layout": {
      "display": "block"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-productcard__preview",
    "definitionId": "lib:definition:type-CardPreview",
    "slot": {
      "name": "Preview",
      "required": false
    },
    "children": [
      "lib:template:component-productcard__preview-image"
    ],
    "props": {},
    "visual": {
      "height": "fit-content"
    }
  },
  {
    "id": "lib:template:component-productcard__preview-image",
    "definitionId": "lib:definition:type-Image",
    "children": [],
    "props": {
      "slot": "preview"
    },
    "visual": {
      "width": "100%",
      "height": "auto",
      "aspectRatio": 5
    }
  },
  {
    "id": "lib:template:component-productcard__thumbnail",
    "definitionId": "lib:definition:type-Image",
    "children": [],
    "props": {
      "slot": "thumbnail"
    },
    "layout": {
      "position": "absolute"
    },
    "visual": {
      "zIndex": 1
    }
  },
  {
    "id": "lib:template:component-productcard__content",
    "definitionId": "lib:definition:type-Content",
    "slot": {
      "name": "Content",
      "required": false
    },
    "children": [
      "lib:template:component-productcard__title",
      "lib:template:component-productcard__description"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-productcard__title",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "slot": "title",
      "children": "Command + R"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-productcard__description",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "slot": "description",
      "children": "Your all-in-one shortcut for apps, automations, and devices."
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-productcard__footer",
    "definitionId": "lib:definition:type-Footer",
    "slot": {
      "name": "Footer",
      "required": false
    },
    "children": [
      "lib:template:component-productcard__button"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-productcard__button",
    "definitionId": "lib:definition:origin-component-button",
    "children": [],
    "props": {
      "label": "Buy now",
      "variant": "primary",
      "size": "{productButtonSize}"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-productcard__selection-indicator",
    "definitionId": "lib:definition:type-SelectionIndicator",
    "children": [],
    "props": {},
    "layout": {
      "position": "absolute",
      "insetTop": "0px",
      "insetLeft": "0px"
    },
    "visual": {
      "width": "100%",
      "height": "100%",
      "zIndex": 2,
      "borderWidth": 2,
      "borderColor": {
        "kind": "token",
        "tokenId": "lib:token:color_gray-1000"
      },
      "backgroundColor": {
        "kind": "token",
        "tokenId": "lib:token:color_transparent"
      },
      "radius": {
        "kind": "token",
        "tokenId": "lib:token:radius_lg"
      }
    }
  },
  {
    "id": "lib:template:component-productcard__selection",
    "definitionId": "lib:definition:type-frame",
    "children": [
      "lib:template:component-productcard__selection__checkbox"
    ],
    "props": {},
    "layout": {
      "position": "absolute",
      "display": "flex"
    },
    "visual": {
      "zIndex": 2,
      "paddingX": 4,
      "paddingY": 4,
      "backgroundColor": {
        "kind": "token",
        "tokenId": "lib:token:color_base"
      },
      "radius": {
        "kind": "token",
        "tokenId": "lib:token:radius_md"
      },
      "boxShadow": {
        "kind": "token",
        "tokenId": "lib:token:shadow_sm"
      }
    }
  },
  {
    "id": "lib:template:component-productcard__selection__checkbox",
    "definitionId": "lib:definition:origin-component-checkbox",
    "children": [],
    "props": {
      "slot": "selection",
      "children": ""
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-collectioncard",
    "definitionId": "lib:definition:type-Card",
    "children": [
      "lib:template:component-collectioncard__preview",
      "lib:template:component-collectioncard__content",
      "lib:template:component-collectioncard__selection-indicator",
      "lib:template:component-collectioncard__selection"
    ],
    "props": {
      "variant": "primary",
      "size": "M",
      "density": "regular"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-collectioncard__preview",
    "definitionId": "lib:definition:type-CardPreview",
    "slot": {
      "name": "Preview",
      "required": false
    },
    "children": [
      "lib:template:component-collectioncard__collection"
    ],
    "props": {},
    "visual": {
      "height": "fit-content"
    }
  },
  {
    "id": "lib:template:component-collectioncard__collection",
    "definitionId": "lib:definition:type-frame",
    "children": [
      "lib:template:component-collectioncard__image-1",
      "lib:template:component-collectioncard__image-2",
      "lib:template:component-collectioncard__image-3",
      "lib:template:component-collectioncard__image-4"
    ],
    "props": {},
    "layout": {
      "display": "grid",
      "gridTemplateColumns": "repeat(3, 1fr)"
    },
    "visual": {
      "gap": 4
    }
  },
  {
    "id": "lib:template:component-collectioncard__image-1",
    "definitionId": "lib:definition:type-Image",
    "children": [],
    "props": {},
    "layout": {
      "gridColumnStart": "1",
      "gridColumnEnd": "4"
    },
    "visual": {
      "width": "100%",
      "height": "auto",
      "aspectRatio": 1.5
    }
  },
  {
    "id": "lib:template:component-collectioncard__image-2",
    "definitionId": "lib:definition:type-Image",
    "children": [],
    "props": {},
    "visual": {
      "width": "100%",
      "height": "auto",
      "aspectRatio": 1
    }
  },
  {
    "id": "lib:template:component-collectioncard__image-3",
    "definitionId": "lib:definition:type-Image",
    "children": [],
    "props": {},
    "visual": {
      "width": "100%",
      "height": "auto",
      "aspectRatio": 1
    }
  },
  {
    "id": "lib:template:component-collectioncard__image-4",
    "definitionId": "lib:definition:type-Image",
    "children": [],
    "props": {},
    "visual": {
      "width": "100%",
      "height": "auto",
      "aspectRatio": 1
    }
  },
  {
    "id": "lib:template:component-collectioncard__content",
    "definitionId": "lib:definition:type-Content",
    "slot": {
      "name": "Content",
      "required": false
    },
    "children": [
      "lib:template:component-collectioncard__title",
      "lib:template:component-collectioncard__meta"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-collectioncard__title",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "slot": "title",
      "children": "Travel"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-collectioncard__meta",
    "definitionId": "lib:definition:type-frame",
    "children": [
      "lib:template:component-collectioncard__icon",
      "lib:template:component-collectioncard__description"
    ],
    "props": {},
    "layout": {
      "display": "flex",
      "flexDirection": "row",
      "alignItems": "center"
    },
    "visual": {
      "gap": 8
    }
  },
  {
    "id": "lib:template:component-collectioncard__icon",
    "definitionId": "lib:definition:type-Icon",
    "children": [],
    "props": {
      "iconName": "folder"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-collectioncard__description",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "slot": "description",
      "children": "20 photos"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-collectioncard__selection-indicator",
    "definitionId": "lib:definition:type-SelectionIndicator",
    "children": [],
    "props": {},
    "layout": {
      "position": "absolute",
      "insetTop": "0px",
      "insetLeft": "0px"
    },
    "visual": {
      "width": "100%",
      "height": "100%",
      "zIndex": 2,
      "borderWidth": 2,
      "borderColor": {
        "kind": "token",
        "tokenId": "lib:token:color_gray-1000"
      },
      "backgroundColor": {
        "kind": "token",
        "tokenId": "lib:token:color_transparent"
      },
      "radius": {
        "kind": "token",
        "tokenId": "lib:token:radius_lg"
      }
    }
  },
  {
    "id": "lib:template:component-collectioncard__selection",
    "definitionId": "lib:definition:type-frame",
    "children": [
      "lib:template:component-collectioncard__selection__checkbox"
    ],
    "props": {},
    "layout": {
      "position": "absolute",
      "display": "flex"
    },
    "visual": {
      "zIndex": 2,
      "paddingX": 4,
      "paddingY": 4,
      "backgroundColor": {
        "kind": "token",
        "tokenId": "lib:token:color_base"
      },
      "radius": {
        "kind": "token",
        "tokenId": "lib:token:radius_md"
      },
      "boxShadow": {
        "kind": "token",
        "tokenId": "lib:token:shadow_sm"
      }
    }
  },
  {
    "id": "lib:template:component-collectioncard__selection__checkbox",
    "definitionId": "lib:definition:origin-component-checkbox",
    "children": [],
    "props": {
      "slot": "selection",
      "children": ""
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-badge",
    "definitionId": "lib:definition:type-Badge",
    "children": [],
    "props": {
      "variant": "neutral",
      "size": "S",
      "fillStyle": "bold",
      "children": "Badge",
      "isDot": false,
      "isPulsing": false
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-progressbar",
    "definitionId": "lib:definition:type-ProgressBar",
    "children": [
      "lib:template:component-progressbar__1-row",
      "lib:template:component-progressbar__2",
      "lib:template:component-progressbar__3"
    ],
    "props": {
      "label": "Progress",
      "value": 0,
      "size": "M"
    },
    "visual": {},
    "layout": {
      "rowGap": "4px",
      "columnGap": "12px"
    }
  },
  {
    "id": "lib:template:component-progressbar__1-row",
    "definitionId": "lib:definition:type-FieldLabel",
    "children": [
      "lib:template:component-progressbar__1"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-progressbar__1",
    "definitionId": "lib:definition:origin-component-label",
    "children": [],
    "props": {
      "children": "{label}"
    },
    "presentWhen": "nonEmptyText",
    "visual": {}
  },
  {
    "id": "lib:template:component-progressbar__2",
    "definitionId": "lib:definition:type-ProgressBarValue",
    "children": [],
    "props": {
      "children": "{valueText}",
      "size": "M"
    },
    "visual": {
      "width": "fit-content"
    },
    "layout": {
      "gridColumnStart": "2",
      "gridColumnEnd": "3",
      "gridRowStart": "1",
      "gridRowEnd": "2",
      "justifySelf": "end"
    }
  },
  {
    "id": "lib:template:component-progressbar__3",
    "definitionId": "lib:definition:type-ProgressBarTrack",
    "children": [
      "lib:template:component-progressbar__3_1"
    ],
    "props": {
      "size": "M"
    },
    "visual": {
      "width": "100%"
    },
    "layout": {
      "gridColumnStart": "1",
      "gridColumnEnd": "3",
      "gridRowStart": "2",
      "gridRowEnd": "3"
    }
  },
  {
    "id": "lib:template:component-progressbar__3_1",
    "definitionId": "lib:definition:type-ProgressBarFill",
    "children": [],
    "props": {
      "size": "M"
    },
    "visual": {
      "width": "{percentage}%"
    }
  },
  {
    "id": "lib:template:component-avatar",
    "definitionId": "lib:definition:type-Avatar",
    "children": [],
    "props": {
      "src": "",
      "alt": "",
      "initials": "A",
      "size": 24
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-avatargroup",
    "definitionId": "lib:definition:type-AvatarGroup",
    "slot": {
      "name": "Avatars",
      "required": false
    },
    "children": [
      "lib:template:component-avatargroup__1",
      "lib:template:component-avatargroup__2",
      "lib:template:component-avatargroup__3",
      "lib:template:component-avatargroup__label"
    ],
    "props": {
      "size": 24
    },
    "visual": {},
    "layout": {
      "display": "flex",
      "flexDirection": "row",
      "alignItems": "center"
    }
  },
  {
    "id": "lib:template:component-avatargroup__1",
    "definitionId": "lib:definition:origin-component-avatar",
    "children": [],
    "props": {
      "isOverBackground": true
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-avatargroup__2",
    "definitionId": "lib:definition:origin-component-avatar",
    "children": [],
    "props": {
      "initials": "B",
      "isOverBackground": true
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-avatargroup__3",
    "definitionId": "lib:definition:origin-component-avatar",
    "children": [],
    "props": {
      "initials": "C",
      "isOverBackground": true
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-avatargroup__label",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "children": "{label}"
    },
    "visual": {},
    "layout": {
      "marginLeft": "8px"
    }
  },
  {
    "id": "lib:template:component-statuslight",
    "definitionId": "lib:definition:type-StatusLight",
    "children": [],
    "props": {
      "variant": "positive",
      "children": "Available",
      "size": "M"
    },
    "visual": {},
    "layout": {
      "display": "inline-flex",
      "flexDirection": "row",
      "alignItems": "center"
    }
  },
  {
    "id": "lib:template:component-progresscircle",
    "definitionId": "lib:definition:type-ProgressCircle",
    "children": [],
    "props": {
      "value": 75,
      "size": "M",
      "isIndeterminate": false
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-breadcrumb-item-default",
    "definitionId": "lib:definition:type-Breadcrumb",
    "children": [
      "lib:template:component-breadcrumb-item-default__label",
      "lib:template:component-breadcrumb-item-default__separator"
    ],
    "props": {
      "href": "{href}"
    },
    "visual": {
      "width": "fit-content"
    }
  },
  {
    "id": "lib:template:component-breadcrumb-item-default__label",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "children": "Breadcrumb"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-breadcrumb-item-default__separator",
    "definitionId": "lib:definition:type-Icon",
    "children": [],
    "props": {
      "slot": "separator",
      "iconName": "s2-chevron"
    },
    "showWhen": {
      "all": [
        {
          "not": "isCurrent"
        }
      ]
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-breadcrumb-item-default--current",
    "definitionId": "lib:definition:origin-component-breadcrumb-item-default",
    "children": [],
    "props": {},
    "visual": {},
    "displayState": "current"
  },
  {
    "id": "lib:template:component-breadcrumbs",
    "definitionId": "lib:definition:type-Breadcrumbs",
    "slot": {
      "name": "Items",
      "required": false
    },
    "children": [
      "lib:template:component-breadcrumbs__item-1",
      "lib:template:component-breadcrumbs__item-2",
      "lib:template:component-breadcrumbs__item-3"
    ],
    "props": {
      "size": "M",
      "isDisabled": false
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-breadcrumbs__item-1",
    "definitionId": "lib:definition:origin-component-breadcrumb-item-default",
    "children": [],
    "props": {
      "href": "/"
    },
    "visual": {},
    "descendantPatches": [
      {
        "templatePath": [
          "lib:template:component-breadcrumb-item-default",
          "lib:template:component-breadcrumb-item-default__label"
        ],
        "props": {
          "children": "Home"
        }
      }
    ]
  },
  {
    "id": "lib:template:component-breadcrumbs__item-2",
    "definitionId": "lib:definition:origin-component-breadcrumb-item-default",
    "children": [],
    "props": {
      "href": "/category"
    },
    "visual": {},
    "descendantPatches": [
      {
        "templatePath": [
          "lib:template:component-breadcrumb-item-default",
          "lib:template:component-breadcrumb-item-default__label"
        ],
        "props": {
          "children": "Category"
        }
      }
    ]
  },
  {
    "id": "lib:template:component-breadcrumbs__item-3",
    "definitionId": "lib:definition:origin-component-breadcrumb-item-default",
    "children": [],
    "props": {},
    "visual": {},
    "descendantPatches": [
      {
        "templatePath": [
          "lib:template:component-breadcrumb-item-default",
          "lib:template:component-breadcrumb-item-default__label"
        ],
        "props": {
          "children": "Page"
        }
      }
    ]
  },
  {
    "id": "lib:template:component-link",
    "definitionId": "lib:definition:type-Link",
    "children": [],
    "props": {
      "variant": "primary",
      "size": "M",
      "children": "Link",
      "href": "#",
      "isDisabled": false
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-link--disabled",
    "definitionId": "lib:definition:origin-component-link",
    "children": [],
    "props": {},
    "visual": {},
    "displayState": "disabled"
  },
  {
    "id": "lib:template:component-link--hover",
    "definitionId": "lib:definition:origin-component-link",
    "children": [],
    "props": {},
    "visual": {},
    "displayState": "hover"
  },
  {
    "id": "lib:template:component-link--pressed",
    "definitionId": "lib:definition:origin-component-link",
    "children": [],
    "props": {},
    "visual": {},
    "displayState": "pressed"
  },
  {
    "id": "lib:template:component-link--focus-visible",
    "definitionId": "lib:definition:origin-component-link",
    "children": [],
    "props": {},
    "visual": {},
    "displayState": "focusVisible"
  },
  {
    "id": "lib:template:component-nav",
    "definitionId": "lib:definition:type-Nav",
    "slot": {
      "name": "Links",
      "required": false
    },
    "children": [
      "lib:template:component-nav__1",
      "lib:template:component-nav__2",
      "lib:template:component-nav__3"
    ],
    "props": {},
    "visual": {
      "width": "100%"
    },
    "layout": {
      "display": "flex",
      "flexDirection": "row",
      "alignItems": "center"
    }
  },
  {
    "id": "lib:template:component-nav__1",
    "definitionId": "lib:definition:origin-component-link",
    "children": [],
    "props": {
      "children": "Home",
      "href": "/",
      "variant": "secondary",
      "isStandalone": true,
      "isQuiet": true
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-nav__2",
    "definitionId": "lib:definition:origin-component-link",
    "children": [],
    "props": {
      "children": "About",
      "href": "/about",
      "variant": "secondary",
      "isStandalone": true,
      "isQuiet": true
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-nav__3",
    "definitionId": "lib:definition:origin-component-link",
    "children": [],
    "props": {
      "children": "Contact",
      "href": "/contact",
      "variant": "secondary",
      "isStandalone": true,
      "isQuiet": true
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-pagination",
    "definitionId": "lib:definition:type-Pagination",
    "children": [
      "lib:template:component-pagination__size",
      "lib:template:component-pagination__nav"
    ],
    "props": {},
    "visual": {},
    "slot": {
      "name": "Buttons",
      "required": false
    },
    "layout": {
      "flexDirection": "row",
      "alignItems": "center",
      "justifyContent": "space-between",
      "columnGap": "16px"
    }
  },
  {
    "id": "lib:template:component-pagination__nav",
    "definitionId": "lib:definition:type-frame",
    "children": [
      "lib:template:component-pagination__previous",
      "lib:template:component-pagination__pages",
      "lib:template:component-pagination__next"
    ],
    "props": {},
    "visual": {},
    "layout": {
      "display": "flex",
      "flexDirection": "row",
      "alignItems": "center",
      "columnGap": "8px"
    }
  },
  {
    "id": "lib:template:component-pagination__previous",
    "definitionId": "lib:definition:origin-component-actionbutton",
    "children": [],
    "props": {
      "slot": "previous",
      "label": "Previous",
      "icon": "chevron-left",
      "isQuiet": true
    },
    "localizedProps": {
      "label": {
        "ko": "이전"
      }
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-pagination__pages",
    "definitionId": "lib:definition:type-ActionButtonGroup",
    "children": [
      "lib:template:component-pagination__first",
      "lib:template:component-pagination__gap-start",
      "lib:template:component-pagination__page-1",
      "lib:template:component-pagination__page-2",
      "lib:template:component-pagination__page-3",
      "lib:template:component-pagination__gap-end",
      "lib:template:component-pagination__last"
    ],
    "props": {
      "orientation": "horizontal",
      "density": "regular",
      "aria-label": "Pages"
    },
    "localizedProps": {
      "aria-label": {
        "ko": "페이지"
      }
    },
    "visual": {},
    "slot": {
      "name": "Pages",
      "required": false
    }
  },
  {
    "id": "lib:template:component-pagination__first",
    "definitionId": "lib:definition:origin-component-actionbutton",
    "children": [],
    "props": {
      "id": "first",
      "label": "1",
      "isQuiet": true
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-pagination__gap-start",
    "definitionId": "lib:definition:type-Icon",
    "children": [],
    "props": {
      "iconName": "ellipsis",
      "size": "S"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-pagination__page-1",
    "definitionId": "lib:definition:origin-component-actionbutton",
    "children": [],
    "props": {
      "id": "1",
      "label": "1",
      "isQuiet": false,
      "aria-current": "page"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-pagination__page-2",
    "definitionId": "lib:definition:origin-component-actionbutton",
    "children": [],
    "props": {
      "id": "2",
      "label": "2",
      "isQuiet": true
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-pagination__page-3",
    "definitionId": "lib:definition:origin-component-actionbutton",
    "children": [],
    "props": {
      "id": "3",
      "label": "3",
      "isQuiet": true
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-pagination__gap-end",
    "definitionId": "lib:definition:type-Icon",
    "children": [],
    "props": {
      "iconName": "ellipsis",
      "size": "S"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-pagination__last",
    "definitionId": "lib:definition:origin-component-actionbutton",
    "children": [],
    "props": {
      "id": "last",
      "label": "10",
      "isQuiet": true
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-pagination__next",
    "definitionId": "lib:definition:origin-component-actionbutton",
    "children": [],
    "props": {
      "slot": "next",
      "label": "Next",
      "icon": "chevron-right",
      "isQuiet": true
    },
    "localizedProps": {
      "label": {
        "ko": "다음"
      }
    },
    "visual": {},
    "layout": {
      "flexDirection": "row-reverse"
    }
  },
  {
    "id": "lib:template:component-pagination__size",
    "definitionId": "lib:definition:origin-component-select",
    "children": [],
    "props": {
      "label": "Rows per page",
      "placeholder": "10",
      "labelPosition": "side",
      "defaultValue": "10"
    },
    "localizedProps": {
      "label": {
        "ko": "페이지당 행 수"
      }
    },
    "visual": {
      "width": "fit-content"
    },
    "layout": {
      "flexShrink": "0"
    },
    "descendantPatches": [
      {
        "templatePath": [
          "lib:template:component-select",
          "lib:template:component-select__2"
        ],
        "visual": {
          "minWidth": 64
        }
      }
    ]
  },
  {
    "id": "lib:template:component-accordion",
    "definitionId": "lib:definition:type-Accordion",
    "slot": {
      "name": "Sections",
      "required": false
    },
    "children": [
      "lib:template:component-accordion__1",
      "lib:template:component-accordion__2"
    ],
    "props": {
      "expandedKeys": [
        "section-1"
      ]
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-accordion__1",
    "definitionId": "lib:definition:origin-component-disclosure",
    "children": [],
    "props": {
      "id": "section-1",
      "title": "Section 1"
    },
    "visual": {},
    "descendantPatches": [
      {
        "templatePath": [
          "lib:template:component-disclosure",
          "lib:template:component-disclosure__panel",
          "lib:template:component-disclosure__content"
        ],
        "props": {
          "children": "Content 1"
        }
      }
    ]
  },
  {
    "id": "lib:template:component-accordion__2",
    "definitionId": "lib:definition:origin-component-disclosure",
    "children": [],
    "props": {
      "id": "section-2",
      "title": "Section 2"
    },
    "visual": {},
    "descendantPatches": [
      {
        "templatePath": [
          "lib:template:component-disclosure",
          "lib:template:component-disclosure__panel",
          "lib:template:component-disclosure__content"
        ],
        "props": {
          "children": "Content 2"
        }
      }
    ]
  },
  {
    "id": "lib:template:component-disclosure",
    "definitionId": "lib:definition:type-Disclosure",
    "children": [
      "lib:template:component-disclosure__header",
      "lib:template:component-disclosure__panel"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-disclosure__header",
    "definitionId": "lib:definition:type-DisclosureHeader",
    "children": [
      "lib:template:component-disclosure__heading"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-disclosure__heading",
    "definitionId": "lib:definition:heading",
    "children": [
      "lib:template:component-disclosure__trigger"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-disclosure__trigger",
    "definitionId": "lib:definition:type-Button",
    "children": [
      "lib:template:component-disclosure__chevron",
      "lib:template:component-disclosure__title"
    ],
    "props": {
      "slot": "trigger",
      "children": ""
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-disclosure__chevron",
    "definitionId": "lib:definition:type-Icon",
    "children": [],
    "props": {
      "iconName": "chevron-right",
      "size": "S"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-disclosure__title",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "children": "{title}"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-disclosure__panel",
    "definitionId": "lib:definition:type-DisclosurePanel",
    "children": [
      "lib:template:component-disclosure__content"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-disclosure__content",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "children": "Section content goes here."
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-disclosure--collapsed",
    "definitionId": "lib:definition:origin-component-disclosure",
    "children": [],
    "props": {
      "isExpanded": false
    },
    "visual": {},
    "displayState": "collapsed"
  },
  {
    "id": "lib:template:component-cardview__empty-state",
    "definitionId": "lib:definition:origin-component-illustratedmessage",
    "children": [],
    "props": {},
    "visual": {},
    "layout": {
      "gridColumnStart": "1",
      "gridColumnEnd": "-1",
      "justifySelf": "center"
    },
    "descendantPatches": [
      {
        "templatePath": [
          "lib:template:component-illustratedmessage",
          "lib:template:component-illustratedmessage__illustration"
        ],
        "props": {
          "iconName": "folder-open"
        }
      }
    ]
  },
  {
    "id": "lib:template:component-cardview",
    "definitionId": "lib:definition:type-CardView",
    "slot": {
      "name": "Cards",
      "required": false
    },
    "children": [
      "lib:template:component-cardview__1",
      "lib:template:component-cardview__2",
      "lib:template:component-cardview__3",
      "lib:template:component-cardview__empty-state"
    ],
    "props": {
      "size": "M"
    },
    "visual": {
      "width": "100%"
    },
    "layout": {
      "display": "grid",
      "gridTemplateColumns": "repeat(2, minmax(0, 1fr))",
      "gridTemplateRows": "auto"
    }
  },
  {
    "id": "lib:template:component-cardview__1",
    "definitionId": "lib:definition:origin-component-card",
    "children": [],
    "props": {
      "id": "card-1"
    },
    "visual": {
      "width": "100%"
    }
  },
  {
    "id": "lib:template:component-cardview__2",
    "definitionId": "lib:definition:origin-component-card",
    "children": [],
    "props": {
      "id": "card-2"
    },
    "visual": {
      "width": "100%"
    }
  },
  {
    "id": "lib:template:component-cardview__3",
    "definitionId": "lib:definition:origin-component-card",
    "children": [],
    "props": {
      "id": "card-3"
    },
    "visual": {
      "width": "100%"
    }
  },
  {
    "id": "lib:template:component-button",
    "definitionId": "lib:definition:type-Button",
    "children": [
      "lib:template:component-button__icon",
      "lib:template:component-button__label"
    ],
    "props": {
      "variant": "primary",
      "size": "M",
      "fillStyle": "fill",
      "type": "button",
      "isDisabled": false,
      "isPending": false
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-button__icon",
    "definitionId": "lib:definition:type-Icon",
    "children": [],
    "props": {
      "slot": "icon",
      "iconName": "{icon}"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-button__label",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "slot": "label",
      "children": "{label}"
    },
    "presentWhen": "nonEmptyText",
    "visual": {
      "width": "fit-content"
    }
  },
  {
    "id": "lib:template:component-button--disabled",
    "definitionId": "lib:definition:origin-component-button",
    "children": [],
    "props": {},
    "visual": {},
    "displayState": "disabled"
  },
  {
    "id": "lib:template:component-button--hover",
    "definitionId": "lib:definition:origin-component-button",
    "children": [],
    "props": {},
    "visual": {},
    "displayState": "hover"
  },
  {
    "id": "lib:template:component-button--pressed",
    "definitionId": "lib:definition:origin-component-button",
    "children": [],
    "props": {},
    "visual": {},
    "displayState": "pressed"
  },
  {
    "id": "lib:template:component-button--focus-visible",
    "definitionId": "lib:definition:origin-component-button",
    "children": [],
    "props": {},
    "visual": {},
    "displayState": "focusVisible"
  },
  {
    "id": "lib:template:component-togglebutton",
    "definitionId": "lib:definition:type-ToggleButton",
    "children": [
      "lib:template:component-togglebutton__icon",
      "lib:template:component-togglebutton__label"
    ],
    "props": {
      "size": "M",
      "isEmphasized": false,
      "isQuiet": false,
      "isSelected": false,
      "isDisabled": false
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-togglebutton__icon",
    "definitionId": "lib:definition:type-Icon",
    "children": [],
    "props": {
      "slot": "icon",
      "iconName": "{icon}"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-togglebutton__label",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "slot": "label",
      "children": "{label}"
    },
    "presentWhen": "nonEmptyText",
    "visual": {
      "width": "fit-content"
    }
  },
  {
    "id": "lib:template:component-togglebutton--unselected",
    "definitionId": "lib:definition:origin-component-togglebutton",
    "children": [],
    "props": {},
    "visual": {},
    "displayState": "unselected"
  },
  {
    "id": "lib:template:component-togglebutton--disabled",
    "definitionId": "lib:definition:origin-component-togglebutton",
    "children": [],
    "props": {},
    "visual": {},
    "displayState": "disabled"
  },
  {
    "id": "lib:template:component-togglebutton--hover",
    "definitionId": "lib:definition:origin-component-togglebutton",
    "children": [],
    "props": {},
    "visual": {},
    "displayState": "hover"
  },
  {
    "id": "lib:template:component-togglebutton--pressed",
    "definitionId": "lib:definition:origin-component-togglebutton",
    "children": [],
    "props": {},
    "visual": {},
    "displayState": "pressed"
  },
  {
    "id": "lib:template:component-togglebutton--focus-visible",
    "definitionId": "lib:definition:origin-component-togglebutton",
    "children": [],
    "props": {},
    "visual": {},
    "displayState": "focusVisible"
  },
  {
    "id": "lib:template:component-togglebuttongroup",
    "definitionId": "lib:definition:type-ToggleButtonGroup",
    "slot": {
      "name": "Buttons",
      "required": false
    },
    "children": [
      "lib:template:component-togglebuttongroup__1",
      "lib:template:component-togglebuttongroup__2"
    ],
    "props": {
      "size": "M",
      "orientation": "horizontal",
      "selectionMode": "single"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-togglebuttongroup__1",
    "definitionId": "lib:definition:origin-component-togglebutton",
    "children": [],
    "props": {
      "id": "toggle-1",
      "label": "Toggle 1"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-togglebuttongroup__2",
    "definitionId": "lib:definition:origin-component-togglebutton",
    "children": [],
    "props": {
      "id": "toggle-2",
      "label": "Toggle 2"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-buttongroup",
    "definitionId": "lib:definition:type-ButtonGroup",
    "slot": {
      "name": "Buttons",
      "required": false
    },
    "children": [
      "lib:template:component-buttongroup__1",
      "lib:template:component-buttongroup__2"
    ],
    "props": {
      "size": "M",
      "orientation": "horizontal",
      "align": "start"
    },
    "visual": {
      "width": "fit-content"
    },
    "layout": {
      "display": "flex",
      "flexDirection": "row"
    }
  },
  {
    "id": "lib:template:component-buttongroup__1",
    "definitionId": "lib:definition:origin-component-button",
    "children": [],
    "props": {
      "label": "Cancel",
      "variant": "secondary",
      "fillStyle": "outline"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-buttongroup__2",
    "definitionId": "lib:definition:origin-component-button",
    "children": [],
    "props": {
      "label": "Save",
      "variant": "accent"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-menu",
    "definitionId": "lib:definition:type-MenuTrigger",
    "children": [
      "lib:template:component-menu__trigger",
      "lib:template:component-menu__popover"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-menu__trigger",
    "definitionId": "lib:definition:origin-component-actionbutton",
    "children": [],
    "props": {
      "label": "Menu",
      "size": "{size}"
    },
    "visual": {
      "radius": 8
    }
  },
  {
    "id": "lib:template:component-menu__popover",
    "definitionId": "lib:definition:type-Popover",
    "children": [
      "lib:template:component-menu__menu"
    ],
    "props": {
      "size": "{size}"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-menu__menu",
    "definitionId": "lib:definition:type-Menu",
    "slot": {
      "name": "Items",
      "required": false
    },
    "children": [
      "lib:template:component-menu__item-1",
      "lib:template:component-menu__item-2",
      "lib:template:component-menu__item-3",
      "lib:template:component-menu__menu__empty-state"
    ],
    "props": {
      "size": "{size}",
      "selectionMode": "{selectionMode}"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-menu__menu__empty-state",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "children": "No results"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-menu__item-1",
    "definitionId": "lib:definition:origin-component-menu-item-default",
    "children": [],
    "props": {
      "id": "item-1"
    },
    "visual": {},
    "descendantPatches": [
      {
        "templatePath": [
          "lib:template:component-menu-item-default",
          "lib:template:component-menu-item-default__icon"
        ],
        "enabled": false
      },
      {
        "templatePath": [
          "lib:template:component-menu-item-default",
          "lib:template:component-menu-item-default__label"
        ],
        "props": {
          "children": "Menu Item 1"
        }
      },
      {
        "templatePath": [
          "lib:template:component-menu-item-default",
          "lib:template:component-menu-item-default__shortcut"
        ],
        "enabled": false
      },
      {
        "templatePath": [
          "lib:template:component-menu-item-default",
          "lib:template:component-menu-item-default__description"
        ],
        "enabled": false
      }
    ]
  },
  {
    "id": "lib:template:component-menu__item-2",
    "definitionId": "lib:definition:origin-component-menu-item-default",
    "children": [],
    "props": {
      "id": "item-2"
    },
    "visual": {},
    "descendantPatches": [
      {
        "templatePath": [
          "lib:template:component-menu-item-default",
          "lib:template:component-menu-item-default__icon"
        ],
        "enabled": false
      },
      {
        "templatePath": [
          "lib:template:component-menu-item-default",
          "lib:template:component-menu-item-default__label"
        ],
        "props": {
          "children": "Menu Item 2"
        }
      },
      {
        "templatePath": [
          "lib:template:component-menu-item-default",
          "lib:template:component-menu-item-default__shortcut"
        ],
        "enabled": false
      },
      {
        "templatePath": [
          "lib:template:component-menu-item-default",
          "lib:template:component-menu-item-default__description"
        ],
        "enabled": false
      }
    ]
  },
  {
    "id": "lib:template:component-menu__item-3",
    "definitionId": "lib:definition:origin-component-menu-item-default",
    "children": [],
    "props": {
      "id": "item-3"
    },
    "visual": {},
    "descendantPatches": [
      {
        "templatePath": [
          "lib:template:component-menu-item-default",
          "lib:template:component-menu-item-default__icon"
        ],
        "enabled": false
      },
      {
        "templatePath": [
          "lib:template:component-menu-item-default",
          "lib:template:component-menu-item-default__label"
        ],
        "props": {
          "children": "Menu Item 3"
        }
      },
      {
        "templatePath": [
          "lib:template:component-menu-item-default",
          "lib:template:component-menu-item-default__shortcut"
        ],
        "enabled": false
      },
      {
        "templatePath": [
          "lib:template:component-menu-item-default",
          "lib:template:component-menu-item-default__description"
        ],
        "enabled": false
      }
    ]
  },
  {
    "id": "lib:template:component-actionmenu",
    "definitionId": "lib:definition:type-MenuTrigger",
    "children": [
      "lib:template:component-actionmenu__trigger",
      "lib:template:component-actionmenu__popover"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-actionmenu__trigger",
    "definitionId": "lib:definition:origin-component-actionbutton",
    "children": [],
    "props": {
      "label": "",
      "icon": "ellipsis",
      "size": "{size}",
      "isQuiet": "{isQuiet}"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-actionmenu__popover",
    "definitionId": "lib:definition:type-Popover",
    "children": [
      "lib:template:component-actionmenu__menu"
    ],
    "props": {
      "size": "{menuSize}"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-actionmenu__menu",
    "definitionId": "lib:definition:type-Menu",
    "slot": {
      "name": "Items",
      "required": false
    },
    "children": [
      "lib:template:component-actionmenu__copy",
      "lib:template:component-actionmenu__cut",
      "lib:template:component-actionmenu__paste",
      "lib:template:component-actionmenu__menu__empty-state"
    ],
    "props": {
      "size": "{menuSize}"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-actionmenu__menu__empty-state",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "children": "No results"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-actionmenu__copy",
    "definitionId": "lib:definition:origin-component-menu-item-default",
    "children": [],
    "props": {
      "id": "copy"
    },
    "visual": {},
    "descendantPatches": [
      {
        "templatePath": [
          "lib:template:component-menu-item-default",
          "lib:template:component-menu-item-default__icon"
        ],
        "props": {
          "iconName": "copy"
        }
      },
      {
        "templatePath": [
          "lib:template:component-menu-item-default",
          "lib:template:component-menu-item-default__label"
        ],
        "props": {
          "children": "Copy"
        }
      },
      {
        "templatePath": [
          "lib:template:component-menu-item-default",
          "lib:template:component-menu-item-default__description"
        ],
        "props": {
          "children": "Copy the selected text"
        }
      },
      {
        "templatePath": [
          "lib:template:component-menu-item-default",
          "lib:template:component-menu-item-default__shortcut"
        ],
        "props": {
          "children": "⌘C"
        }
      }
    ]
  },
  {
    "id": "lib:template:component-actionmenu__cut",
    "definitionId": "lib:definition:origin-component-menu-item-default",
    "children": [],
    "props": {
      "id": "cut"
    },
    "visual": {},
    "descendantPatches": [
      {
        "templatePath": [
          "lib:template:component-menu-item-default",
          "lib:template:component-menu-item-default__icon"
        ],
        "props": {
          "iconName": "scissors"
        }
      },
      {
        "templatePath": [
          "lib:template:component-menu-item-default",
          "lib:template:component-menu-item-default__label"
        ],
        "props": {
          "children": "Cut"
        }
      },
      {
        "templatePath": [
          "lib:template:component-menu-item-default",
          "lib:template:component-menu-item-default__description"
        ],
        "props": {
          "children": "Cut the selected text"
        }
      },
      {
        "templatePath": [
          "lib:template:component-menu-item-default",
          "lib:template:component-menu-item-default__shortcut"
        ],
        "props": {
          "children": "⌘X"
        }
      }
    ]
  },
  {
    "id": "lib:template:component-actionmenu__paste",
    "definitionId": "lib:definition:origin-component-menu-item-default",
    "children": [],
    "props": {
      "id": "paste"
    },
    "visual": {},
    "descendantPatches": [
      {
        "templatePath": [
          "lib:template:component-menu-item-default",
          "lib:template:component-menu-item-default__icon"
        ],
        "props": {
          "iconName": "clipboard-paste"
        }
      },
      {
        "templatePath": [
          "lib:template:component-menu-item-default",
          "lib:template:component-menu-item-default__label"
        ],
        "props": {
          "children": "Paste"
        }
      },
      {
        "templatePath": [
          "lib:template:component-menu-item-default",
          "lib:template:component-menu-item-default__description"
        ],
        "props": {
          "children": "Paste the copied text"
        }
      },
      {
        "templatePath": [
          "lib:template:component-menu-item-default",
          "lib:template:component-menu-item-default__shortcut"
        ],
        "props": {
          "children": "⌘V"
        }
      }
    ]
  },
  {
    "id": "lib:template:component-textfield",
    "definitionId": "lib:definition:type-TextField",
    "children": [
      "lib:template:component-textfield__1-row",
      "lib:template:component-textfield__group",
      "lib:template:component-textfield__description",
      "lib:template:component-textfield__3"
    ],
    "props": {
      "label": "Text Field",
      "name": "",
      "description": "",
      "errorMessage": "",
      "placeholder": "Enter text...",
      "value": "",
      "type": "text",
      "size": "M",
      "labelPosition": "top",
      "isRequired": false,
      "isDisabled": false,
      "isReadOnly": false,
      "isInvalid": false
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-textfield__1-row",
    "definitionId": "lib:definition:type-FieldLabel",
    "children": [
      "lib:template:component-textfield__1"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-textfield__1",
    "definitionId": "lib:definition:origin-component-label",
    "children": [
      "lib:template:component-textfield__1__label-content",
      "lib:template:component-textfield__1__necessity-space",
      "lib:template:component-textfield__1__necessity-icon",
      "lib:template:component-textfield__1__necessity-label"
    ],
    "props": {
      "children": "{label}",
      "size": "{size}"
    },
    "presentWhen": "nonEmptyText",
    "visual": {}
  },
  {
    "id": "lib:template:component-textfield__group",
    "definitionId": "lib:definition:type-Group",
    "children": [
      "lib:template:component-textfield__2"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-textfield__2",
    "definitionId": "lib:definition:origin-component-input",
    "children": [],
    "props": {
      "type": "{type}",
      "placeholder": "{placeholder}"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-textfield__description",
    "definitionId": "lib:definition:origin-component-description",
    "children": [],
    "props": {
      "children": "{description}"
    },
    "presentWhen": "nonEmptyText",
    "visual": {}
  },
  {
    "id": "lib:template:component-textfield__3",
    "definitionId": "lib:definition:origin-component-fielderror",
    "children": [],
    "props": {
      "children": "{errorMessage}"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-password-input",
    "definitionId": "lib:definition:type-TextField",
    "children": [
      "lib:template:component-password-input__1-row",
      "lib:template:component-password-input__group",
      "lib:template:component-password-input__description",
      "lib:template:component-password-input__3"
    ],
    "props": {
      "label": "Password",
      "name": "",
      "description": "",
      "errorMessage": "",
      "placeholder": "Enter password...",
      "value": "",
      "autoComplete": "current-password",
      "type": "password",
      "size": "M",
      "labelPosition": "top",
      "isRequired": false,
      "isDisabled": false,
      "isReadOnly": false,
      "isInvalid": false
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-password-input__1-row",
    "definitionId": "lib:definition:type-FieldLabel",
    "children": [
      "lib:template:component-password-input__1"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-password-input__1",
    "definitionId": "lib:definition:origin-component-label",
    "children": [
      "lib:template:component-password-input__1__label-content",
      "lib:template:component-password-input__1__necessity-space",
      "lib:template:component-password-input__1__necessity-icon",
      "lib:template:component-password-input__1__necessity-label"
    ],
    "props": {
      "children": "{label}",
      "size": "{size}"
    },
    "presentWhen": "nonEmptyText",
    "visual": {}
  },
  {
    "id": "lib:template:component-password-input__group",
    "definitionId": "lib:definition:type-Group",
    "children": [
      "lib:template:component-password-input__2",
      "lib:template:component-password-input__visibility"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-password-input__2",
    "definitionId": "lib:definition:origin-component-input",
    "children": [],
    "props": {
      "type": "{type}",
      "placeholder": "{placeholder}"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-password-input__description",
    "definitionId": "lib:definition:origin-component-description",
    "children": [],
    "props": {
      "children": "{description}"
    },
    "presentWhen": "nonEmptyText",
    "visual": {}
  },
  {
    "id": "lib:template:component-password-input__3",
    "definitionId": "lib:definition:origin-component-fielderror",
    "children": [],
    "props": {
      "children": "{errorMessage}"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-password-input__visibility",
    "definitionId": "lib:definition:type-Button",
    "children": ["lib:template:component-password-input__visibility-icon"],
    "props": {
      "type": "button",
      "variant": "secondary",
      "fillStyle": "outline",
      "size": "{size}",
      "slot": "passwordVisibility"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-password-input__visibility-icon",
    "definitionId": "lib:definition:type-Icon",
    "children": [],
    "props": { "iconName": "eye" },
    "visual": {}
  },
  {
    "id": "lib:template:component-textarea",
    "definitionId": "lib:definition:type-TextArea",
    "children": [
      "lib:template:component-textarea__1-row",
      "lib:template:component-textarea__group",
      "lib:template:component-textarea__description",
      "lib:template:component-textarea__3"
    ],
    "props": {
      "label": "Text Area",
      "name": "",
      "description": "",
      "errorMessage": "",
      "placeholder": "Enter text...",
      "rows": 3,
      "labelPosition": "top",
      "isRequired": false,
      "isDisabled": false,
      "isReadOnly": false,
      "isInvalid": false
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-textarea__1-row",
    "definitionId": "lib:definition:type-FieldLabel",
    "children": [
      "lib:template:component-textarea__1"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-textarea__1",
    "definitionId": "lib:definition:origin-component-label",
    "children": [
      "lib:template:component-textarea__1__label-content",
      "lib:template:component-textarea__1__necessity-space",
      "lib:template:component-textarea__1__necessity-icon",
      "lib:template:component-textarea__1__necessity-label"
    ],
    "props": {
      "children": "{label}",
      "size": "{size}"
    },
    "presentWhen": "nonEmptyText",
    "visual": {}
  },
  {
    "id": "lib:template:component-textarea__group",
    "definitionId": "lib:definition:type-Group",
    "children": [
      "lib:template:component-textarea__2"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-textarea__2",
    "definitionId": "lib:definition:origin-component-input",
    "children": [],
    "props": {
      "placeholder": "{placeholder}"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-textarea__description",
    "definitionId": "lib:definition:origin-component-description",
    "children": [],
    "props": {
      "children": "{description}"
    },
    "presentWhen": "nonEmptyText",
    "visual": {}
  },
  {
    "id": "lib:template:component-textarea__3",
    "definitionId": "lib:definition:origin-component-fielderror",
    "children": [],
    "props": {
      "children": "{errorMessage}"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-numberfield",
    "definitionId": "lib:definition:type-NumberField",
    "children": [
      "lib:template:component-numberfield__1-row",
      "lib:template:component-numberfield__2",
      "lib:template:component-numberfield__description",
      "lib:template:component-numberfield__3"
    ],
    "props": {
      "label": "Number",
      "name": "",
      "placeholder": "",
      "minValue": 0,
      "maxValue": 100,
      "step": 1,
      "labelPosition": "top",
      "isDisabled": false,
      "isInvalid": false,
      "isReadOnly": false,
      "isRequired": false
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-numberfield__1-row",
    "definitionId": "lib:definition:type-FieldLabel",
    "children": [
      "lib:template:component-numberfield__1"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-numberfield__1",
    "definitionId": "lib:definition:origin-component-label",
    "children": [
      "lib:template:component-numberfield__1__label-content",
      "lib:template:component-numberfield__1__necessity-space",
      "lib:template:component-numberfield__1__necessity-icon",
      "lib:template:component-numberfield__1__necessity-label"
    ],
    "props": {
      "children": "{label}",
      "size": "{size}"
    },
    "presentWhen": "nonEmptyText",
    "visual": {}
  },
  {
    "id": "lib:template:component-numberfield__2",
    "definitionId": "lib:definition:type-Group",
    "children": [
      "lib:template:component-numberfield__2_1",
      "lib:template:component-numberfield__2_2",
      "lib:template:component-numberfield__2_3"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-numberfield__2_1",
    "definitionId": "lib:definition:origin-component-input",
    "children": [],
    "props": {
      "placeholder": "{placeholder}"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-numberfield__2_2",
    "definitionId": "lib:definition:origin-component-button",
    "children": [],
    "props": {
      "slot": "decrement",
      "variant": "secondary",
      "label": "",
      "icon": "minus"
    },
    "visual": {
      "paddingX": 0,
      "paddingY": 0
    }
  },
  {
    "id": "lib:template:component-numberfield__2_3",
    "definitionId": "lib:definition:origin-component-button",
    "children": [],
    "props": {
      "slot": "increment",
      "variant": "secondary",
      "label": "",
      "icon": "plus"
    },
    "visual": {
      "paddingX": 0,
      "paddingY": 0
    }
  },
  {
    "id": "lib:template:component-numberfield__description",
    "definitionId": "lib:definition:origin-component-description",
    "children": [],
    "props": {
      "children": "{description}"
    },
    "presentWhen": "nonEmptyText",
    "visual": {}
  },
  {
    "id": "lib:template:component-numberfield__3",
    "definitionId": "lib:definition:origin-component-fielderror",
    "children": [],
    "props": {
      "children": "{errorMessage}"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-autocomplete",
    "definitionId": "lib:definition:type-Autocomplete",
    "slot": {
      "name": "Content",
      "required": false
    },
    "children": [
      "lib:template:component-autocomplete__search",
      "lib:template:component-autocomplete__listbox"
    ],
    "props": {
      "defaultInputValue": "{defaultInputValue}",
      "disableAutoFocusFirst": "{disableAutoFocusFirst}",
      "disableVirtualFocus": "{disableVirtualFocus}"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-autocomplete__search",
    "definitionId": "lib:definition:origin-component-searchfield",
    "children": [],
    "props": {
      "label": "",
      "aria-label": "Search items",
      "placeholder": "Search items"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-autocomplete__listbox",
    "definitionId": "lib:definition:origin-component-listbox",
    "children": [],
    "props": {},
    "layout": {
      "marginTop": "8px"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-searchfield",
    "definitionId": "lib:definition:type-SearchField",
    "children": [
      "lib:template:component-searchfield__1-row",
      "lib:template:component-searchfield__2",
      "lib:template:component-searchfield__description",
      "lib:template:component-searchfield__error"
    ],
    "props": {
      "label": "Search",
      "name": "",
      "placeholder": "Search...",
      "labelPosition": "top",
      "isDisabled": false,
      "isInvalid": false,
      "isReadOnly": false,
      "isRequired": false
    },
    "localizedProps": {
      "label": {
        "ko": "검색"
      },
      "placeholder": {
        "ko": "검색..."
      }
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-searchfield__1-row",
    "definitionId": "lib:definition:type-FieldLabel",
    "children": [
      "lib:template:component-searchfield__1"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-searchfield__1",
    "definitionId": "lib:definition:origin-component-label",
    "children": [
      "lib:template:component-searchfield__1__label-content",
      "lib:template:component-searchfield__1__necessity-space",
      "lib:template:component-searchfield__1__necessity-icon",
      "lib:template:component-searchfield__1__necessity-label"
    ],
    "props": {
      "children": "{label}",
      "size": "{size}"
    },
    "presentWhen": "nonEmptyText",
    "visual": {}
  },
  {
    "id": "lib:template:component-searchfield__2",
    "definitionId": "lib:definition:type-Group",
    "children": [
      "lib:template:component-searchfield__2_1",
      "lib:template:component-searchfield__2_2",
      "lib:template:component-searchfield__2_3"
    ],
    "props": {},
    "visual": {
      "radius": 9999
    }
  },
  {
    "id": "lib:template:component-searchfield__2_1",
    "definitionId": "lib:definition:type-Icon",
    "children": [],
    "props": {
      "iconName": "s2-search"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-searchfield__2_2",
    "definitionId": "lib:definition:origin-component-input",
    "children": [],
    "props": {
      "placeholder": "{placeholder}"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-searchfield__2_3",
    "definitionId": "lib:definition:origin-component-button",
    "children": [],
    "props": {
      "variant": "primary",
      "label": "",
      "icon": "s2-cross"
    },
    "visual": {
      "borderWidth": 0,
      "radius": 9999,
      "paddingX": 0,
      "paddingY": 0,
      "minWidth": 0
    }
  },
  {
    "id": "lib:template:component-searchfield__description",
    "definitionId": "lib:definition:origin-component-description",
    "children": [],
    "props": {
      "children": "{description}"
    },
    "presentWhen": "nonEmptyText",
    "visual": {}
  },
  {
    "id": "lib:template:component-searchfield__error",
    "definitionId": "lib:definition:origin-component-fielderror",
    "children": [],
    "props": {
      "children": "{errorMessage}"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-colorfield",
    "definitionId": "lib:definition:type-ColorField",
    "children": [
      "lib:template:component-colorfield__1-row",
      "lib:template:component-colorfield__group",
      "lib:template:component-colorfield__description",
      "lib:template:component-colorfield__error"
    ],
    "props": {
      "label": "Color",
      "placeholder": "",
      "labelPosition": "top",
      "isDisabled": false
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-colorfield__1-row",
    "definitionId": "lib:definition:type-FieldLabel",
    "children": [
      "lib:template:component-colorfield__1"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-colorfield__1",
    "definitionId": "lib:definition:origin-component-label",
    "children": [
      "lib:template:component-colorfield__1__label-content",
      "lib:template:component-colorfield__1__necessity-space",
      "lib:template:component-colorfield__1__necessity-icon",
      "lib:template:component-colorfield__1__necessity-label"
    ],
    "props": {
      "children": "{label}",
      "size": "{size}"
    },
    "presentWhen": "nonEmptyText",
    "visual": {}
  },
  {
    "id": "lib:template:component-colorfield__group",
    "definitionId": "lib:definition:type-Group",
    "children": [
      "lib:template:component-colorfield__2"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-colorfield__2",
    "definitionId": "lib:definition:origin-component-input",
    "children": [],
    "props": {
      "placeholder": "{placeholder}"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-colorfield__description",
    "definitionId": "lib:definition:origin-component-description",
    "children": [],
    "props": {
      "children": "{description}"
    },
    "presentWhen": "nonEmptyText",
    "visual": {}
  },
  {
    "id": "lib:template:component-colorfield__error",
    "definitionId": "lib:definition:origin-component-fielderror",
    "children": [],
    "props": {
      "children": "{errorMessage}"
    },
    "visual": {}
  },






  {
    "id": "lib:template:component-checkbox--unselected",
    "definitionId": "lib:definition:origin-component-checkbox",
    "children": [],
    "props": {},
    "visual": {},
    "displayState": "unselected"
  },
  {
    "id": "lib:template:component-checkbox--disabled",
    "definitionId": "lib:definition:origin-component-checkbox",
    "children": [],
    "props": {},
    "visual": {},
    "displayState": "disabled"
  },
  {
    "id": "lib:template:component-checkbox--hover",
    "definitionId": "lib:definition:origin-component-checkbox",
    "children": [],
    "props": {},
    "visual": {},
    "displayState": "hover"
  },
  {
    "id": "lib:template:component-checkbox--pressed",
    "definitionId": "lib:definition:origin-component-checkbox",
    "children": [],
    "props": {},
    "visual": {},
    "displayState": "pressed"
  },
  {
    "id": "lib:template:component-checkbox--focus-visible",
    "definitionId": "lib:definition:origin-component-checkbox",
    "children": [],
    "props": {},
    "visual": {},
    "displayState": "focusVisible"
  },
  {
    "id": "lib:template:component-checkboxgroup",
    "definitionId": "lib:definition:type-CheckboxGroup",
    "children": [
      "lib:template:component-checkboxgroup__1-row",
      "lib:template:component-checkboxgroup__2",
      "lib:template:component-checkboxgroup__description",
      "lib:template:component-checkboxgroup__error"
    ],
    "props": {
      "label": "Checkbox Group",
      "name": "",
      "labelPosition": "top",
      "orientation": "vertical",
      "isInvalid": false,
      "isDisabled": false,
      "isReadOnly": false,
      "isRequired": false
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-checkboxgroup__1-row",
    "definitionId": "lib:definition:type-FieldLabel",
    "children": [
      "lib:template:component-checkboxgroup__1"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-checkboxgroup__1",
    "definitionId": "lib:definition:origin-component-label",
    "children": [
      "lib:template:component-checkboxgroup__1__label-content",
      "lib:template:component-checkboxgroup__1__necessity-space",
      "lib:template:component-checkboxgroup__1__necessity-icon",
      "lib:template:component-checkboxgroup__1__necessity-label"
    ],
    "props": {
      "children": "{label}",
      "size": "{size}"
    },
    "presentWhen": "nonEmptyText",
    "visual": {}
  },
  {
    "id": "lib:template:component-checkboxgroup__2",
    "definitionId": "lib:definition:type-CheckboxItems",
    "slot": {
      "name": "Options",
      "required": false
    },
    "children": [
      "lib:template:component-checkboxgroup__2__checkbox-1",
      "lib:template:component-checkboxgroup__2__checkbox-2"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-checkboxgroup__2__checkbox-1",
    "definitionId": "lib:definition:origin-component-checkbox",
    "children": [],
    "props": {
      "value": "option1",
      "children": "Option 1"
    },
    "visual": {},
    "descendantPatches": [
      {
        "templatePath": [
          "lib:template:component-checkbox",
          "lib:template:component-checkbox__button",
          "lib:template:component-checkbox__1"
        ],
        "props": {
          "children": "Option 1"
        },
        "visual": {
          "width": "fit-content",
          "fontWeight": 600
        }
      }
    ]
  },
  {
    "id": "lib:template:component-checkboxgroup__2__checkbox-2",
    "definitionId": "lib:definition:origin-component-checkbox",
    "children": [],
    "props": {
      "value": "option2",
      "children": "Option 2"
    },
    "visual": {},
    "descendantPatches": [
      {
        "templatePath": [
          "lib:template:component-checkbox",
          "lib:template:component-checkbox__button",
          "lib:template:component-checkbox__1"
        ],
        "props": {
          "children": "Option 2"
        },
        "visual": {
          "width": "fit-content",
          "fontWeight": 600
        }
      }
    ]
  },
  {
    "id": "lib:template:component-checkboxgroup__description",
    "definitionId": "lib:definition:origin-component-description",
    "children": [],
    "props": {
      "children": "{description}"
    },
    "presentWhen": "nonEmptyText",
    "visual": {}
  },
  {
    "id": "lib:template:component-checkboxgroup__error",
    "definitionId": "lib:definition:origin-component-fielderror",
    "children": [],
    "props": {
      "children": "{errorMessage}"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-radiogroup",
    "definitionId": "lib:definition:type-RadioGroup",
    "children": [
      "lib:template:component-radiogroup__1-row",
      "lib:template:component-radiogroup__2",
      "lib:template:component-radiogroup__description",
      "lib:template:component-radiogroup__error"
    ],
    "props": {
      "label": "Radio Group",
      "name": "",
      "labelPosition": "top",
      "orientation": "vertical",
      "value": "",
      "isInvalid": false,
      "isReadOnly": false,
      "isRequired": false
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-radiogroup__1-row",
    "definitionId": "lib:definition:type-FieldLabel",
    "children": [
      "lib:template:component-radiogroup__1"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-radiogroup__1",
    "definitionId": "lib:definition:origin-component-label",
    "children": [
      "lib:template:component-radiogroup__1__label-content",
      "lib:template:component-radiogroup__1__necessity-space",
      "lib:template:component-radiogroup__1__necessity-icon",
      "lib:template:component-radiogroup__1__necessity-label"
    ],
    "props": {
      "children": "{label}",
      "size": "{size}"
    },
    "presentWhen": "nonEmptyText",
    "visual": {}
  },
  {
    "id": "lib:template:component-radiogroup__2",
    "definitionId": "lib:definition:type-RadioItems",
    "slot": {
      "name": "Options",
      "required": false
    },
    "children": [
      "lib:template:component-radiogroup__2__radio-1",
      "lib:template:component-radiogroup__2__radio-2"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-radiogroup__2__radio-1",
    "definitionId": "lib:definition:origin-component-radio",
    "children": [],
    "props": {
      "children": "Option 1",
      "value": "option1"
    },
    "visual": {},
    "descendantPatches": [
      {
        "templatePath": [
          "lib:template:component-radio",
          "lib:template:component-radio__button",
          "lib:template:component-radio__1"
        ],
        "props": {
          "children": "Option 1"
        },
        "visual": {
          "width": "fit-content"
        }
      }
    ]
  },
  {
    "id": "lib:template:component-radiogroup__2__radio-2",
    "definitionId": "lib:definition:origin-component-radio",
    "children": [],
    "props": {
      "children": "Option 2",
      "value": "option2"
    },
    "visual": {},
    "descendantPatches": [
      {
        "templatePath": [
          "lib:template:component-radio",
          "lib:template:component-radio__button",
          "lib:template:component-radio__1"
        ],
        "props": {
          "children": "Option 2"
        },
        "visual": {
          "width": "fit-content"
        }
      }
    ]
  },
  {
    "id": "lib:template:component-radiogroup__description",
    "definitionId": "lib:definition:origin-component-description",
    "children": [],
    "props": {
      "children": "{description}"
    },
    "presentWhen": "nonEmptyText",
    "visual": {}
  },
  {
    "id": "lib:template:component-radiogroup__error",
    "definitionId": "lib:definition:origin-component-fielderror",
    "children": [],
    "props": {
      "children": "{errorMessage}"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-select",
    "definitionId": "lib:definition:type-Select",
    "children": [
      "lib:template:component-select__1-row",
      "lib:template:component-select__2",
      "lib:template:component-select__description",
      "lib:template:component-select__error",
      "lib:template:component-select__popover"
    ],
    "props": {
      "label": "Select",
      "name": "",
      "placeholder": "Choose an option...",
      "labelPosition": "top",
      "isDisabled": false,
      "isInvalid": false,
      "isRequired": false
    },
    "localizedProps": {
      "placeholder": {
        "ko": "옵션 선택..."
      }
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-select__1-row",
    "definitionId": "lib:definition:type-FieldLabel",
    "children": [
      "lib:template:component-select__1"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-select__1",
    "definitionId": "lib:definition:origin-component-label",
    "children": [
      "lib:template:component-select__1__label-content",
      "lib:template:component-select__1__necessity-space",
      "lib:template:component-select__1__necessity-icon",
      "lib:template:component-select__1__necessity-label"
    ],
    "props": {
      "children": "{label}",
      "size": "{size}"
    },
    "presentWhen": "nonEmptyText",
    "visual": {}
  },
  {
    "id": "lib:template:component-select__2",
    "definitionId": "lib:definition:origin-component-button",
    "children": [
      "lib:template:component-select__2_1",
      "lib:template:component-select__2_2"
    ],
    "props": {
      "variant": "secondary",
      "label": ""
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-select__2_1",
    "definitionId": "lib:definition:type-SelectValue",
    "slot": {
      "name": "value",
      "required": false
    },
    "children": [],
    "props": {
      "children": "{placeholder}"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-select__2_2",
    "definitionId": "lib:definition:type-Icon",
    "children": [],
    "props": {
      "iconName": "{iconName}"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-select__description",
    "definitionId": "lib:definition:origin-component-description",
    "children": [],
    "props": {
      "children": "{description}"
    },
    "presentWhen": "nonEmptyText",
    "visual": {}
  },
  {
    "id": "lib:template:component-select__error",
    "definitionId": "lib:definition:origin-component-fielderror",
    "children": [],
    "props": {
      "children": "{errorMessage}"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-select__popover",
    "definitionId": "lib:definition:type-Popover",
    "children": [
      "lib:template:component-select__listbox"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-select__listbox",
    "definitionId": "lib:definition:origin-component-listbox",
    "children": [
      "lib:template:component-select__item-1",
      "lib:template:component-select__item-2",
      "lib:template:component-select__item-3",
      "lib:template:component-select__item-4"
    ],
    "props": {},
    "visual": {},
    "slotFills": [
      {
        "templatePath": [
          "lib:template:component-listbox"
        ],
        "childIds": [
          "lib:template:component-select__item-1",
          "lib:template:component-select__item-2",
          "lib:template:component-select__item-3",
          "lib:template:component-select__item-4"
        ]
      }
    ]
  },
  {
    "id": "lib:template:component-select__item-1",
    "definitionId": "lib:definition:origin-component-listbox-item-default",
    "children": [],
    "props": {
      "id": "aardvark"
    },
    "visual": {
      "paddingLeft": 4,
      "gap": 4
    },
    "layout": {
      "display": "grid",
      "gridTemplateColumns": "minmax(24px, auto) auto minmax(0, 1fr)",
      "alignItems": "center",
      "rowGap": "0px"
    },
    "descendantPatches": [
      {
        "templatePath": [
          "lib:template:component-listbox-item-default",
          "lib:template:component-listbox-item-default__selection"
        ],
        "layout": {
          "gridColumnStart": "1",
          "gridRowStart": "1",
          "gridRowEnd": "3",
          "alignSelf": "center"
        }
      },
      {
        "templatePath": [
          "lib:template:component-listbox-item-default",
          "lib:template:component-listbox-item-default__icon"
        ],
        "layout": {
          "position": "static",
          "marginTop": "0px",
          "gridColumnStart": "2",
          "gridRowStart": "1",
          "gridRowEnd": "3"
        },
        "enabled": false
      },
      {
        "templatePath": [
          "lib:template:component-listbox-item-default",
          "lib:template:component-listbox-item-default__label"
        ],
        "layout": {
          "gridColumnStart": "3",
          "gridRowStart": "1"
        },
        "props": {
          "children": "Aardvark"
        }
      },
      {
        "templatePath": [
          "lib:template:component-listbox-item-default",
          "lib:template:component-listbox-item-default__description"
        ],
        "layout": {
          "gridColumnStart": "3",
          "gridRowStart": "2"
        },
        "enabled": false
      }
    ]
  },
  {
    "id": "lib:template:component-select__item-2",
    "definitionId": "lib:definition:origin-component-listbox-item-default",
    "children": [],
    "props": {
      "id": "cat"
    },
    "visual": {
      "paddingLeft": 4,
      "gap": 4
    },
    "layout": {
      "display": "grid",
      "gridTemplateColumns": "minmax(24px, auto) auto minmax(0, 1fr)",
      "alignItems": "center",
      "rowGap": "0px"
    },
    "descendantPatches": [
      {
        "templatePath": [
          "lib:template:component-listbox-item-default",
          "lib:template:component-listbox-item-default__selection"
        ],
        "layout": {
          "gridColumnStart": "1",
          "gridRowStart": "1",
          "gridRowEnd": "3",
          "alignSelf": "center"
        }
      },
      {
        "templatePath": [
          "lib:template:component-listbox-item-default",
          "lib:template:component-listbox-item-default__icon"
        ],
        "layout": {
          "position": "static",
          "marginTop": "0px",
          "gridColumnStart": "2",
          "gridRowStart": "1",
          "gridRowEnd": "3"
        },
        "enabled": false
      },
      {
        "templatePath": [
          "lib:template:component-listbox-item-default",
          "lib:template:component-listbox-item-default__label"
        ],
        "layout": {
          "gridColumnStart": "3",
          "gridRowStart": "1"
        },
        "props": {
          "children": "Cat"
        }
      },
      {
        "templatePath": [
          "lib:template:component-listbox-item-default",
          "lib:template:component-listbox-item-default__description"
        ],
        "layout": {
          "gridColumnStart": "3",
          "gridRowStart": "2"
        },
        "enabled": false
      }
    ]
  },
  {
    "id": "lib:template:component-select__item-3",
    "definitionId": "lib:definition:origin-component-listbox-item-default",
    "children": [],
    "props": {
      "id": "dog"
    },
    "visual": {
      "paddingLeft": 4,
      "gap": 4
    },
    "layout": {
      "display": "grid",
      "gridTemplateColumns": "minmax(24px, auto) auto minmax(0, 1fr)",
      "alignItems": "center",
      "rowGap": "0px"
    },
    "descendantPatches": [
      {
        "templatePath": [
          "lib:template:component-listbox-item-default",
          "lib:template:component-listbox-item-default__selection"
        ],
        "layout": {
          "gridColumnStart": "1",
          "gridRowStart": "1",
          "gridRowEnd": "3",
          "alignSelf": "center"
        }
      },
      {
        "templatePath": [
          "lib:template:component-listbox-item-default",
          "lib:template:component-listbox-item-default__icon"
        ],
        "layout": {
          "position": "static",
          "marginTop": "0px",
          "gridColumnStart": "2",
          "gridRowStart": "1",
          "gridRowEnd": "3"
        },
        "enabled": false
      },
      {
        "templatePath": [
          "lib:template:component-listbox-item-default",
          "lib:template:component-listbox-item-default__label"
        ],
        "layout": {
          "gridColumnStart": "3",
          "gridRowStart": "1"
        },
        "props": {
          "children": "Dog"
        }
      },
      {
        "templatePath": [
          "lib:template:component-listbox-item-default",
          "lib:template:component-listbox-item-default__description"
        ],
        "layout": {
          "gridColumnStart": "3",
          "gridRowStart": "2"
        },
        "enabled": false
      }
    ]
  },
  {
    "id": "lib:template:component-select__item-4",
    "definitionId": "lib:definition:origin-component-listbox-item-default",
    "children": [],
    "props": {
      "id": "kangaroo"
    },
    "visual": {
      "paddingLeft": 4,
      "gap": 4
    },
    "layout": {
      "display": "grid",
      "gridTemplateColumns": "minmax(24px, auto) auto minmax(0, 1fr)",
      "alignItems": "center",
      "rowGap": "0px"
    },
    "descendantPatches": [
      {
        "templatePath": [
          "lib:template:component-listbox-item-default",
          "lib:template:component-listbox-item-default__selection"
        ],
        "layout": {
          "gridColumnStart": "1",
          "gridRowStart": "1",
          "gridRowEnd": "3",
          "alignSelf": "center"
        }
      },
      {
        "templatePath": [
          "lib:template:component-listbox-item-default",
          "lib:template:component-listbox-item-default__icon"
        ],
        "layout": {
          "position": "static",
          "marginTop": "0px",
          "gridColumnStart": "2",
          "gridRowStart": "1",
          "gridRowEnd": "3"
        },
        "enabled": false
      },
      {
        "templatePath": [
          "lib:template:component-listbox-item-default",
          "lib:template:component-listbox-item-default__label"
        ],
        "layout": {
          "gridColumnStart": "3",
          "gridRowStart": "1"
        },
        "props": {
          "children": "Kangaroo"
        }
      },
      {
        "templatePath": [
          "lib:template:component-listbox-item-default",
          "lib:template:component-listbox-item-default__description"
        ],
        "layout": {
          "gridColumnStart": "3",
          "gridRowStart": "2"
        },
        "enabled": false
      }
    ]
  },
  {
    "id": "lib:template:component-combobox",
    "definitionId": "lib:definition:type-ComboBox",
    "children": [
      "lib:template:component-combobox__1-row",
      "lib:template:component-combobox__2",
      "lib:template:component-combobox__description",
      "lib:template:component-combobox__error",
      "lib:template:component-combobox__popover"
    ],
    "props": {
      "label": "Combo Box",
      "name": "",
      "placeholder": "Type or select...",
      "allowsCustomValue": true,
      "labelPosition": "top",
      "isDisabled": false,
      "isInvalid": false,
      "isReadOnly": false,
      "isRequired": false
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-combobox__1-row",
    "definitionId": "lib:definition:type-FieldLabel",
    "children": [
      "lib:template:component-combobox__1"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-combobox__1",
    "definitionId": "lib:definition:origin-component-label",
    "children": [
      "lib:template:component-combobox__1__label-content",
      "lib:template:component-combobox__1__necessity-space",
      "lib:template:component-combobox__1__necessity-icon",
      "lib:template:component-combobox__1__necessity-label"
    ],
    "props": {
      "children": "{label}",
      "size": "{size}"
    },
    "presentWhen": "nonEmptyText",
    "visual": {}
  },
  {
    "id": "lib:template:component-combobox__2",
    "definitionId": "lib:definition:type-Group",
    "children": [
      "lib:template:component-combobox__2_1",
      "lib:template:component-combobox__2_2"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-combobox__2_1",
    "definitionId": "lib:definition:origin-component-input",
    "children": [],
    "props": {
      "placeholder": "{placeholder}"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-combobox__2_2",
    "definitionId": "lib:definition:origin-component-fieldbutton",
    "children": [],
    "props": {
      "icon": "{iconName}"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-combobox__description",
    "definitionId": "lib:definition:origin-component-description",
    "children": [],
    "props": {
      "children": "{description}"
    },
    "presentWhen": "nonEmptyText",
    "visual": {}
  },
  {
    "id": "lib:template:component-combobox__error",
    "definitionId": "lib:definition:origin-component-fielderror",
    "children": [],
    "props": {
      "children": "{errorMessage}"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-combobox__popover",
    "definitionId": "lib:definition:type-Popover",
    "children": [
      "lib:template:component-combobox__listbox"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-combobox__listbox",
    "definitionId": "lib:definition:origin-component-listbox",
    "children": [
      "lib:template:component-combobox__item-1",
      "lib:template:component-combobox__item-2",
      "lib:template:component-combobox__item-3",
      "lib:template:component-combobox__item-4"
    ],
    "props": {},
    "visual": {},
    "slotFills": [
      {
        "templatePath": [
          "lib:template:component-listbox"
        ],
        "childIds": [
          "lib:template:component-combobox__item-1",
          "lib:template:component-combobox__item-2",
          "lib:template:component-combobox__item-3",
          "lib:template:component-combobox__item-4"
        ]
      }
    ]
  },
  {
    "id": "lib:template:component-combobox__item-1",
    "definitionId": "lib:definition:origin-component-listbox-item-default",
    "children": [],
    "props": {
      "id": "aardvark"
    },
    "visual": {},
    "descendantPatches": [
      {
        "templatePath": [
          "lib:template:component-listbox-item-default",
          "lib:template:component-listbox-item-default__icon"
        ],
        "enabled": false
      },
      {
        "templatePath": [
          "lib:template:component-listbox-item-default",
          "lib:template:component-listbox-item-default__label"
        ],
        "props": {
          "children": "Aardvark"
        }
      },
      {
        "templatePath": [
          "lib:template:component-listbox-item-default",
          "lib:template:component-listbox-item-default__description"
        ],
        "enabled": false
      }
    ]
  },
  {
    "id": "lib:template:component-combobox__item-2",
    "definitionId": "lib:definition:origin-component-listbox-item-default",
    "children": [],
    "props": {
      "id": "cat"
    },
    "visual": {},
    "descendantPatches": [
      {
        "templatePath": [
          "lib:template:component-listbox-item-default",
          "lib:template:component-listbox-item-default__icon"
        ],
        "enabled": false
      },
      {
        "templatePath": [
          "lib:template:component-listbox-item-default",
          "lib:template:component-listbox-item-default__label"
        ],
        "props": {
          "children": "Cat"
        }
      },
      {
        "templatePath": [
          "lib:template:component-listbox-item-default",
          "lib:template:component-listbox-item-default__description"
        ],
        "enabled": false
      }
    ]
  },
  {
    "id": "lib:template:component-combobox__item-3",
    "definitionId": "lib:definition:origin-component-listbox-item-default",
    "children": [],
    "props": {
      "id": "dog"
    },
    "visual": {},
    "descendantPatches": [
      {
        "templatePath": [
          "lib:template:component-listbox-item-default",
          "lib:template:component-listbox-item-default__icon"
        ],
        "enabled": false
      },
      {
        "templatePath": [
          "lib:template:component-listbox-item-default",
          "lib:template:component-listbox-item-default__label"
        ],
        "props": {
          "children": "Dog"
        }
      },
      {
        "templatePath": [
          "lib:template:component-listbox-item-default",
          "lib:template:component-listbox-item-default__description"
        ],
        "enabled": false
      }
    ]
  },
  {
    "id": "lib:template:component-combobox__item-4",
    "definitionId": "lib:definition:origin-component-listbox-item-default",
    "children": [],
    "props": {
      "id": "kangaroo"
    },
    "visual": {},
    "descendantPatches": [
      {
        "templatePath": [
          "lib:template:component-listbox-item-default",
          "lib:template:component-listbox-item-default__icon"
        ],
        "enabled": false
      },
      {
        "templatePath": [
          "lib:template:component-listbox-item-default",
          "lib:template:component-listbox-item-default__label"
        ],
        "props": {
          "children": "Kangaroo"
        }
      },
      {
        "templatePath": [
          "lib:template:component-listbox-item-default",
          "lib:template:component-listbox-item-default__description"
        ],
        "enabled": false
      }
    ]
  },
  {
    "id": "lib:template:component-switch",
    "definitionId": "lib:definition:type-Switch",
    "children": [
      "lib:template:component-switch__button",
      "lib:template:component-switch__description",
      "lib:template:component-switch__error"
    ],
    "props": {
      "children": "Switch",
      "name": "",
      "isSelected": false,
      "isDisabled": false,
      "isReadOnly": false
    },
    "visual": {},
    "displayState": "selected"
  },
  {
    "id": "lib:template:component-switch__button",
    "definitionId": "lib:definition:type-SwitchButton",
    "children": [
      "lib:template:component-switch__indicator",
      "lib:template:component-switch__1"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-switch__indicator",
    "definitionId": "lib:definition:type-SwitchIndicator",
    "children": [],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-switch__1",
    "definitionId": "lib:definition:type-Label",
    "children": [],
    "props": {
      "children": "{children}"
    },
    "visual": {
      "whiteSpace": "normal"
    }
  },
  {
    "id": "lib:template:component-switch__description",
    "definitionId": "lib:definition:origin-component-description",
    "children": [],
    "props": {
      "children": "{description}"
    },
    "presentWhen": "nonEmptyText",
    "visual": {}
  },
  {
    "id": "lib:template:component-switch__error",
    "definitionId": "lib:definition:origin-component-fielderror",
    "children": [],
    "props": {
      "children": "{errorMessage}"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-switch--unselected",
    "definitionId": "lib:definition:origin-component-switch",
    "children": [],
    "props": {},
    "visual": {},
    "displayState": "unselected"
  },
  {
    "id": "lib:template:component-switch--disabled",
    "definitionId": "lib:definition:origin-component-switch",
    "children": [],
    "props": {},
    "visual": {},
    "displayState": "disabled"
  },
  {
    "id": "lib:template:component-switch--hover",
    "definitionId": "lib:definition:origin-component-switch",
    "children": [],
    "props": {},
    "visual": {},
    "displayState": "hover"
  },
  {
    "id": "lib:template:component-switch--pressed",
    "definitionId": "lib:definition:origin-component-switch",
    "children": [],
    "props": {},
    "visual": {},
    "displayState": "pressed"
  },
  {
    "id": "lib:template:component-switch--focus-visible",
    "definitionId": "lib:definition:origin-component-switch",
    "children": [],
    "props": {},
    "visual": {},
    "displayState": "focusVisible"
  },
  {
    "id": "lib:template:component-slider",
    "definitionId": "lib:definition:type-Slider",
    "children": [
      "lib:template:component-slider__label",
      "lib:template:component-slider__input"
    ],
    "props": {
      "label": "Slider",
      "value": 50,
      "minValue": 0,
      "maxValue": 100,
      "step": 1,
      "size": "M",
      "labelPosition": "top",
      "isDisabled": false,
      "showValueLabel": true
    },
    "visual": {
      "width": "100%"
    }
  },
  {
    "id": "lib:template:component-slider__label",
    "definitionId": "lib:definition:type-SliderLabelContainer",
    "children": [
      "lib:template:component-slider__1-row",
      "lib:template:component-slider__2"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-slider__input",
    "definitionId": "lib:definition:type-SliderFieldInput",
    "children": [
      "lib:template:component-slider__3",
      "lib:template:component-slider__2-side"
    ],
    "props": {
      "size": "M"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-slider__2-side",
    "definitionId": "lib:definition:type-SliderOutput",
    "children": [],
    "props": {
      "size": "M"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-slider__1-row",
    "definitionId": "lib:definition:type-FieldLabel",
    "children": [
      "lib:template:component-slider__1"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-slider__1",
    "definitionId": "lib:definition:origin-component-label",
    "children": [],
    "props": {
      "children": "{label}"
    },
    "presentWhen": "nonEmptyText",
    "visual": {}
  },
  {
    "id": "lib:template:component-slider__2",
    "definitionId": "lib:definition:type-SliderOutput",
    "children": [],
    "props": {
      "size": "M"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-slider__3",
    "definitionId": "lib:definition:type-SliderTrack",
    "children": [
      "lib:template:component-slider__3_bar",
      "lib:template:component-slider__3_1"
    ],
    "props": {
      "size": "M"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-slider__3_bar",
    "definitionId": "lib:definition:type-SliderTrackBar",
    "children": [
      "lib:template:component-slider__3_2"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-slider__3_1",
    "definitionId": "lib:definition:type-SliderThumb",
    "children": [],
    "props": {
      "size": "M"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-slider__3_2",
    "definitionId": "lib:definition:type-SliderFill",
    "children": [],
    "props": {
      "size": "M"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-meter",
    "definitionId": "lib:definition:type-Meter",
    "children": [
      "lib:template:component-meter__1-row",
      "lib:template:component-meter__2",
      "lib:template:component-meter__3"
    ],
    "props": {
      "label": "Storage",
      "value": 0,
      "minValue": 0,
      "maxValue": 100,
      "variant": "informative",
      "size": "M"
    },
    "visual": {},
    "layout": {
      "rowGap": "4px",
      "columnGap": "12px"
    }
  },
  {
    "id": "lib:template:component-meter__1-row",
    "definitionId": "lib:definition:type-FieldLabel",
    "children": [
      "lib:template:component-meter__1"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-meter__1",
    "definitionId": "lib:definition:origin-component-label",
    "children": [],
    "props": {
      "children": "{label}"
    },
    "presentWhen": "nonEmptyText",
    "visual": {}
  },
  {
    "id": "lib:template:component-meter__2",
    "definitionId": "lib:definition:type-MeterValue",
    "children": [],
    "props": {
      "children": "{valueText}",
      "size": "M"
    },
    "visual": {
      "width": "fit-content"
    },
    "layout": {
      "gridColumnStart": "2",
      "gridColumnEnd": "3",
      "gridRowStart": "1",
      "gridRowEnd": "2",
      "justifySelf": "end"
    }
  },
  {
    "id": "lib:template:component-meter__3",
    "definitionId": "lib:definition:type-MeterTrack",
    "children": [
      "lib:template:component-meter__3_1"
    ],
    "props": {
      "size": "M"
    },
    "visual": {
      "width": "100%"
    },
    "layout": {
      "gridColumnStart": "1",
      "gridColumnEnd": "3",
      "gridRowStart": "2",
      "gridRowEnd": "3"
    }
  },
  {
    "id": "lib:template:component-meter__3_1",
    "definitionId": "lib:definition:type-MeterFill",
    "children": [],
    "props": {
      "size": "M"
    },
    "visual": {
      "width": "{percentage}%"
    }
  },
  {
    "id": "lib:template:component-dropzone",
    "definitionId": "lib:definition:type-DropZone",
    "children": [
      "lib:template:component-dropzone__message"
    ],
    "props": {},
    "visual": {
      "paddingTop": 24,
      "paddingRight": 24,
      "paddingBottom": 24,
      "paddingLeft": 24
    },
    "layout": {
      "display": "inline-flex",
      "flexDirection": "column",
      "alignItems": "center",
      "justifyContent": "center",
      "rowGap": "12px",
      "columnGap": "12px"
    }
  },
  {
    "id": "lib:template:component-dropzone__message",
    "definitionId": "lib:definition:origin-component-illustratedmessage",
    "children": [],
    "props": {
      "title": "{label}",
      "description": "{description}"
    },
    "visual": {},
    "descendantPatches": [
      {
        "templatePath": [
          "lib:template:component-illustratedmessage",
          "lib:template:component-illustratedmessage__illustration"
        ],
        "props": {
          "iconName": "upload"
        }
      }
    ]
  },
  {
    "id": "lib:template:component-filetrigger",
    "definitionId": "lib:definition:type-FileTrigger",
    "children": [
      "lib:template:component-filetrigger__button"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-filetrigger__button",
    "definitionId": "lib:definition:origin-component-button",
    "children": [],
    "props": {
      "label": "Select files"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-fileupload",
    "definitionId": "lib:definition:type-FileUpload",
    "children": [
      "lib:template:component-fileupload__1",
      "lib:template:component-fileupload__2",
      "lib:template:component-fileupload__3",
      "lib:template:component-fileupload__4"
    ],
    "props": {
      "chunkSize": 8388608,
      "parallelUploads": 1,
      "maxFileSize": 0,
      "autoProceed": true,
      "showPreview": false
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-fileupload__1",
    "definitionId": "lib:definition:origin-component-dropzone",
    "children": [],
    "props": {
      "label": "Drop files here",
      "description": "or use the button below to select files",
      "size": "M"
    },
    "visual": {
      "width": "100%",
      "height": "fit-content"
    },
    "layout": {
      "display": "flex"
    }
  },
  {
    "id": "lib:template:component-fileupload__2",
    "definitionId": "lib:definition:origin-component-filetrigger",
    "children": [],
    "props": {
      "allowsMultiple": true
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-fileupload__3",
    "definitionId": "lib:definition:origin-component-progressbar",
    "children": [],
    "props": {
      "label": "report.pdf",
      "value": 60,
      "valueLabel": "2.4 MB · 60%"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-fileupload__4",
    "definitionId": "lib:definition:origin-component-progressbar",
    "children": [],
    "props": {
      "label": "photo.jpg",
      "value": 25,
      "valueLabel": "860 KB · 25%"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-table",
    "definitionId": "lib:definition:type-Table",
    "children": [
      "lib:template:component-table__1",
      "lib:template:component-table__2",
      "lib:template:component-table__empty-state",
      "lib:template:component-table__3"
    ],
    "props": {
      "selectionMode": "none"
    },
    "visual": {
      "height": 400
    }
  },
  {
    "id": "lib:template:component-table__1",
    "definitionId": "lib:definition:type-TableHeader",
    "slot": {
      "name": "Columns",
      "required": false
    },
    "children": [
      "lib:template:component-table__1_0",
      "lib:template:component-table__1_1",
      "lib:template:component-table__1_2",
      "lib:template:component-table__1_3"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-table__1_0",
    "definitionId": "lib:definition:type-Column",
    "children": [
      "lib:template:component-table__1_0_1"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-table__1_0_1",
    "definitionId": "lib:definition:origin-component-checkbox",
    "children": [],
    "props": {
      "slot": "selection",
      "children": ""
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-table__1_1",
    "definitionId": "lib:definition:origin-component-table-column",
    "children": [],
    "props": {
      "children": "Name"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-table__1_2",
    "definitionId": "lib:definition:origin-component-table-column",
    "children": [],
    "props": {
      "children": "Type"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-table__1_3",
    "definitionId": "lib:definition:origin-component-table-column",
    "children": [],
    "props": {
      "children": "Status"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-table__3",
    "definitionId": "lib:definition:type-TableFooter",
    "slot": {
      "name": "Totals",
      "required": false
    },
    "children": [],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-table__empty-state",
    "definitionId": "lib:definition:origin-component-illustratedmessage",
    "children": [],
    "props": {},
    "visual": {},
    "layout": {
      "marginTop": "40px",
      "marginRight": "auto",
      "marginBottom": "40px",
      "marginLeft": "auto"
    },
    "descendantPatches": [
      {
        "templatePath": [
          "lib:template:component-illustratedmessage",
          "lib:template:component-illustratedmessage__illustration"
        ],
        "props": {
          "iconName": "folder-open"
        }
      }
    ]
  },
  {
    "id": "lib:template:component-table__2",
    "definitionId": "lib:definition:type-TableBody",
    "slot": {
      "name": "Rows",
      "required": false
    },
    "children": [
      "lib:template:component-table__2_1"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-table__2_1",
    "definitionId": "lib:definition:origin-component-table-row",
    "children": [
      "lib:template:component-table__2_1_0",
      "lib:template:component-table__2_1_1",
      "lib:template:component-table__2_1_2",
      "lib:template:component-table__2_1_3"
    ],
    "props": {
      "id": "row-1"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-table__2_1_0",
    "definitionId": "lib:definition:type-Cell",
    "children": [
      "lib:template:component-table__2_1_0_1"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-table__2_1_0_1",
    "definitionId": "lib:definition:origin-component-checkbox",
    "children": [],
    "props": {
      "slot": "selection",
      "children": ""
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-table__2_1_1",
    "definitionId": "lib:definition:origin-component-table-cell",
    "children": [],
    "props": {
      "children": "Item 1"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-table__2_1_2",
    "definitionId": "lib:definition:origin-component-table-cell",
    "children": [],
    "props": {
      "children": "File"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-table__2_1_3",
    "definitionId": "lib:definition:origin-component-table-cell",
    "children": [],
    "props": {
      "children": "Active"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-tree",
    "definitionId": "lib:definition:type-Tree",
    "slot": {
      "name": "Items",
      "required": false
    },
    "children": [
      "lib:template:component-tree__item-1",
      "lib:template:component-tree__item-2",
      "lib:template:component-tree__empty-state"
    ],
    "props": {
      "selectionMode": "single"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-tree__empty-state",
    "definitionId": "lib:definition:origin-component-illustratedmessage",
    "children": [],
    "props": {},
    "visual": {},
    "descendantPatches": [
      {
        "templatePath": [
          "lib:template:component-illustratedmessage",
          "lib:template:component-illustratedmessage__illustration"
        ],
        "props": {
          "iconName": "folder-open"
        }
      }
    ]
  },
  {
    "id": "lib:template:component-tree__item-1",
    "definitionId": "lib:definition:origin-component-tree-item-default",
    "children": [
      "lib:template:component-tree__item-1-1"
    ],
    "props": {
      "id": "item-1"
    },
    "visual": {},
    "descendantPatches": [
      {
        "templatePath": [
          "lib:template:component-tree-item-default",
          "lib:template:component-tree-item-default__content",
          "lib:template:component-tree-item-default__label"
        ],
        "props": {
          "children": "Node 1"
        }
      }
    ]
  },
  {
    "id": "lib:template:component-tree__item-1-1",
    "definitionId": "lib:definition:origin-component-tree-item-default",
    "children": [],
    "props": {
      "id": "item-1-1"
    },
    "visual": {},
    "descendantPatches": [
      {
        "templatePath": [
          "lib:template:component-tree-item-default",
          "lib:template:component-tree-item-default__content",
          "lib:template:component-tree-item-default__label"
        ],
        "props": {
          "children": "Node 1.1"
        }
      }
    ]
  },
  {
    "id": "lib:template:component-tree__item-2",
    "definitionId": "lib:definition:origin-component-tree-item-default",
    "children": [],
    "props": {
      "id": "item-2"
    },
    "visual": {},
    "descendantPatches": [
      {
        "templatePath": [
          "lib:template:component-tree-item-default",
          "lib:template:component-tree-item-default__content",
          "lib:template:component-tree-item-default__label"
        ],
        "props": {
          "children": "Node 2"
        }
      }
    ]
  },
  {
    "id": "lib:template:component-chart",
    "definitionId": "lib:definition:type-Chart",
    "children": [],
    "props": {
      "data": [
        {
          "category": "Mon",
          "value": 12,
          "series": "A"
        },
        {
          "category": "Tue",
          "value": 30,
          "series": "A"
        },
        {
          "category": "Wed",
          "value": 18,
          "series": "A"
        },
        {
          "category": "Thu",
          "value": 24,
          "series": "A"
        },
        {
          "category": "Mon",
          "value": 20,
          "series": "B"
        },
        {
          "category": "Tue",
          "value": 8,
          "series": "B"
        },
        {
          "category": "Wed",
          "value": 25,
          "series": "B"
        },
        {
          "category": "Thu",
          "value": 14,
          "series": "B"
        }
      ],
      "chartType": "bar",
      "dimension": "category",
      "metric": "value",
      "orientation": "vertical",
      "stackType": "dodged",
      "curve": "linear",
      "showDots": false,
      "showValueLabels": false,
      "colorBy": "series",
      "innerRadius": 0,
      "gridType": "polygon",
      "showSpokes": true,
      "gridRings": 0,
      "fillGrid": false,
      "fillArea": true,
      "startAngle": 0,
      "endAngle": 360,
      "labelKey": "value",
      "showTotal": false,
      "showTooltip": true,
      "showAxis": true,
      "gridLine": "none",
      "showLegend": true,
      "legendPosition": "bottom",
      "color": "series",
      "isAnimationActive": true,
      "animationBegin": 0,
      "animationDuration": 600,
      "animationEasing": "ease-out"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-calendar",
    "definitionId": "lib:definition:type-Calendar",
    "children": [
      "lib:template:component-calendar__header",
      "lib:template:component-calendar__months"
    ],
    "props": {
      "isDisabled": false,
      "isReadOnly": false,
      "locale": "{locale}",
      "calendarSystem": "{calendarSystem}"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-calendar__months",
    "definitionId": "lib:definition:type-frame",
    "children": [
      "lib:template:component-calendar__grid"
    ],
    "props": {},
    "visual": {
      "gap": 24
    },
    "layout": {
      "display": "flex",
      "flexDirection": "row",
      "alignItems": "flex-start"
    }
  },
  {
    "id": "lib:template:component-calendar__month",
    "definitionId": "lib:definition:type-CalendarMonth",
    "children": [
      "lib:template:component-calendar__previous",
      "lib:template:component-calendar__heading",
      "lib:template:component-calendar__next"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-calendar__header",
    "definitionId": "lib:definition:type-CalendarHeader",
    "children": [
      "lib:template:component-calendar__month"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-calendar__previous",
    "definitionId": "lib:definition:type-Button",
    "children": [
      "lib:template:component-calendar__previous_icon"
    ],
    "props": {
      "slot": "previous",
      "children": ""
    },
    "showWhen": {
      "all": [
        "isFirstMonth"
      ]
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-calendar__previous_icon",
    "definitionId": "lib:definition:type-Icon",
    "children": [],
    "props": {
      "iconName": "chevron-left",
      "size": "XS"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-calendar__heading",
    "definitionId": "lib:definition:type-CalendarHeading",
    "children": [],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-calendar__next",
    "definitionId": "lib:definition:type-Button",
    "children": [
      "lib:template:component-calendar__next_icon"
    ],
    "props": {
      "slot": "next",
      "children": ""
    },
    "showWhen": {
      "all": [
        "isLastMonth"
      ]
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-calendar__next_icon",
    "definitionId": "lib:definition:type-Icon",
    "children": [],
    "props": {
      "iconName": "chevron-right",
      "size": "XS"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-calendar__grid",
    "definitionId": "lib:definition:type-CalendarGrid",
    "children": [
      "lib:template:component-calendar__weekday",
      "lib:template:component-calendar__cell"
    ],
    "props": {
      "defaultToday": true
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-calendar__weekday",
    "definitionId": "lib:definition:type-CalendarHeaderCell",
    "children": [],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-calendar__cell",
    "definitionId": "lib:definition:type-CalendarCell",
    "children": [],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-calendarmonthpicker",
    "definitionId": "lib:definition:type-CalendarMonthPicker",
    "children": [
      "lib:template:component-calendarmonthpicker__select"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-calendarmonthpicker__select",
    "definitionId": "lib:definition:type-Select",
    "children": [
      "lib:template:component-calendarmonthpicker__trigger",
      "lib:template:component-calendarmonthpicker__popover"
    ],
    "props": {
      "placeholder": ""
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-calendarmonthpicker__trigger",
    "definitionId": "lib:definition:origin-component-button",
    "children": [
      "lib:template:component-calendarmonthpicker__value",
      "lib:template:component-calendarmonthpicker__icon"
    ],
    "props": {
      "variant": "secondary",
      "label": ""
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-calendarmonthpicker__value",
    "definitionId": "lib:definition:type-SelectValue",
    "children": [],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-calendarmonthpicker__icon",
    "definitionId": "lib:definition:type-Icon",
    "children": [],
    "props": {
      "iconName": "chevron-down"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-calendarmonthpicker__popover",
    "definitionId": "lib:definition:type-Popover",
    "children": [
      "lib:template:component-calendarmonthpicker__listbox"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-calendarmonthpicker__listbox",
    "definitionId": "lib:definition:type-ListBox",
    "children": [
      "lib:template:component-calendarmonthpicker__item"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-calendarmonthpicker__item",
    "definitionId": "lib:definition:type-ListBoxItem",
    "children": [],
    "props": {
      "children": "{formatted}"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-calendaryearpicker",
    "definitionId": "lib:definition:type-CalendarYearPicker",
    "children": [
      "lib:template:component-calendaryearpicker__select"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-calendaryearpicker__select",
    "definitionId": "lib:definition:type-Select",
    "children": [
      "lib:template:component-calendaryearpicker__trigger",
      "lib:template:component-calendaryearpicker__popover"
    ],
    "props": {
      "placeholder": ""
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-calendaryearpicker__trigger",
    "definitionId": "lib:definition:origin-component-button",
    "children": [
      "lib:template:component-calendaryearpicker__value",
      "lib:template:component-calendaryearpicker__icon"
    ],
    "props": {
      "variant": "secondary",
      "label": ""
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-calendaryearpicker__value",
    "definitionId": "lib:definition:type-SelectValue",
    "children": [],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-calendaryearpicker__icon",
    "definitionId": "lib:definition:type-Icon",
    "children": [],
    "props": {
      "iconName": "chevron-down"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-calendaryearpicker__popover",
    "definitionId": "lib:definition:type-Popover",
    "children": [
      "lib:template:component-calendaryearpicker__listbox"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-calendaryearpicker__listbox",
    "definitionId": "lib:definition:type-ListBox",
    "children": [
      "lib:template:component-calendaryearpicker__item"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-calendaryearpicker__item",
    "definitionId": "lib:definition:type-ListBoxItem",
    "children": [],
    "props": {
      "children": "{formatted}"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-datepicker",
    "definitionId": "lib:definition:type-DatePicker",
    "children": [
      "lib:template:component-datepicker__1-row",
      "lib:template:component-datepicker__2",
      "lib:template:component-datepicker__popover",
      "lib:template:component-datepicker__description",
      "lib:template:component-datepicker__error"
    ],
    "props": {
      "label": "Date Picker",
      "size": "M",
      "labelPosition": "top",
      "hideTimeZone": false,
      "shouldForceLeadingZeros": true,
      "isDisabled": false,
      "isReadOnly": false,
      "iconName": "calendar"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-datepicker__1-row",
    "definitionId": "lib:definition:type-FieldLabel",
    "children": [
      "lib:template:component-datepicker__1"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-datepicker__1",
    "definitionId": "lib:definition:origin-component-label",
    "children": [
      "lib:template:component-datepicker__1__label-content",
      "lib:template:component-datepicker__1__necessity-space",
      "lib:template:component-datepicker__1__necessity-icon",
      "lib:template:component-datepicker__1__necessity-label"
    ],
    "props": {
      "children": "{label}",
      "size": "{size}"
    },
    "presentWhen": "nonEmptyText",
    "visual": {}
  },
  {
    "id": "lib:template:component-datepicker__2",
    "definitionId": "lib:definition:type-Group",
    "children": [
      "lib:template:component-datepicker__2_1",
      "lib:template:component-datepicker__2_2"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-datepicker__2_1",
    "definitionId": "lib:definition:origin-component-dateinput",
    "children": [],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-datepicker__2_2",
    "definitionId": "lib:definition:origin-component-fieldbutton",
    "children": [],
    "props": {
      "icon": "{iconName}"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-datepicker__description",
    "definitionId": "lib:definition:origin-component-description",
    "children": [],
    "props": {
      "children": "{description}"
    },
    "presentWhen": "nonEmptyText",
    "visual": {}
  },
  {
    "id": "lib:template:component-datepicker__error",
    "definitionId": "lib:definition:origin-component-fielderror",
    "children": [],
    "props": {
      "children": "{errorMessage}"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-datepicker__popover",
    "definitionId": "lib:definition:type-Popover",
    "children": [
      "lib:template:component-datepicker__dialog"
    ],
    "props": {},
    "visual": {
      "paddingTop": 0,
      "paddingRight": 0,
      "paddingBottom": 0,
      "paddingLeft": 0
    }
  },
  {
    "id": "lib:template:component-datepicker__dialog",
    "definitionId": "lib:definition:type-Dialog",
    "children": [
      "lib:template:component-datepicker__3",
      "lib:template:component-datepicker__time"
    ],
    "props": {},
    "visual": {
      "paddingTop": 24,
      "paddingRight": 16,
      "paddingBottom": 24,
      "paddingLeft": 16,
      "gap": 0,
      "width": "fit-content"
    }
  },
  {
    "id": "lib:template:component-datepicker__time",
    "definitionId": "lib:definition:type-frame",
    "children": [
      "lib:template:component-datepicker__time_1"
    ],
    "props": {},
    "visual": {
      "gap": 16
    },
    "layout": {
      "display": "flex",
      "flexDirection": "row"
    }
  },
  {
    "id": "lib:template:component-datepicker__time_1",
    "definitionId": "lib:definition:origin-component-timefield",
    "children": [],
    "props": {
      "label": "Time"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-datepicker__3",
    "definitionId": "lib:definition:origin-component-calendar",
    "children": [],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-daterangepicker",
    "definitionId": "lib:definition:type-DateRangePicker",
    "children": [
      "lib:template:component-daterangepicker__1-row",
      "lib:template:component-daterangepicker__2",
      "lib:template:component-daterangepicker__popover",
      "lib:template:component-daterangepicker__description",
      "lib:template:component-daterangepicker__error"
    ],
    "props": {
      "label": "Date Range",
      "size": "M",
      "labelPosition": "top",
      "hideTimeZone": false,
      "shouldForceLeadingZeros": true,
      "isDisabled": false,
      "isReadOnly": false,
      "iconName": "calendar"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-daterangepicker__1-row",
    "definitionId": "lib:definition:type-FieldLabel",
    "children": [
      "lib:template:component-daterangepicker__1"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-daterangepicker__1",
    "definitionId": "lib:definition:origin-component-label",
    "children": [
      "lib:template:component-daterangepicker__1__label-content",
      "lib:template:component-daterangepicker__1__necessity-space",
      "lib:template:component-daterangepicker__1__necessity-icon",
      "lib:template:component-daterangepicker__1__necessity-label"
    ],
    "props": {
      "children": "{label}",
      "size": "{size}"
    },
    "presentWhen": "nonEmptyText",
    "visual": {}
  },
  {
    "id": "lib:template:component-daterangepicker__2",
    "definitionId": "lib:definition:type-Group",
    "children": [
      "lib:template:component-daterangepicker__2_1",
      "lib:template:component-daterangepicker__2_sep",
      "lib:template:component-daterangepicker__2_end",
      "lib:template:component-daterangepicker__2_2"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-daterangepicker__2_1",
    "definitionId": "lib:definition:origin-component-dateinput",
    "children": [],
    "props": {
      "slot": "start"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-daterangepicker__2_sep",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "children": "–"
    },
    "visual": {
      "color": "var(--fg-muted)"
    }
  },
  {
    "id": "lib:template:component-daterangepicker__2_end",
    "definitionId": "lib:definition:origin-component-dateinput",
    "children": [],
    "props": {
      "slot": "end"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-daterangepicker__2_2",
    "definitionId": "lib:definition:origin-component-fieldbutton",
    "children": [],
    "props": {
      "icon": "{iconName}"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-daterangepicker__description",
    "definitionId": "lib:definition:origin-component-description",
    "children": [],
    "props": {
      "children": "{description}"
    },
    "presentWhen": "nonEmptyText",
    "visual": {}
  },
  {
    "id": "lib:template:component-daterangepicker__error",
    "definitionId": "lib:definition:origin-component-fielderror",
    "children": [],
    "props": {
      "children": "{errorMessage}"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-daterangepicker__popover",
    "definitionId": "lib:definition:type-Popover",
    "children": [
      "lib:template:component-daterangepicker__dialog"
    ],
    "props": {},
    "visual": {
      "paddingTop": 0,
      "paddingRight": 0,
      "paddingBottom": 0,
      "paddingLeft": 0
    }
  },
  {
    "id": "lib:template:component-daterangepicker__dialog",
    "definitionId": "lib:definition:type-Dialog",
    "children": [
      "lib:template:component-daterangepicker__3",
      "lib:template:component-daterangepicker__time"
    ],
    "props": {},
    "visual": {
      "paddingTop": 24,
      "paddingRight": 16,
      "paddingBottom": 24,
      "paddingLeft": 16,
      "gap": 0,
      "width": "fit-content"
    }
  },
  {
    "id": "lib:template:component-daterangepicker__time",
    "definitionId": "lib:definition:type-frame",
    "children": [
      "lib:template:component-daterangepicker__time_start",
      "lib:template:component-daterangepicker__time_end"
    ],
    "props": {},
    "visual": {
      "gap": 16
    },
    "layout": {
      "display": "flex",
      "flexDirection": "row",
      "marginTop": "24px"
    }
  },
  {
    "id": "lib:template:component-daterangepicker__time_start",
    "definitionId": "lib:definition:origin-component-timefield",
    "children": [],
    "props": {
      "label": "Start time"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-daterangepicker__time_end",
    "definitionId": "lib:definition:origin-component-timefield",
    "children": [],
    "props": {
      "label": "End time"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-daterangepicker__3",
    "definitionId": "lib:definition:origin-component-rangecalendar",
    "children": [],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-datefield",
    "definitionId": "lib:definition:type-DateField",
    "children": [
      "lib:template:component-datefield__1-row",
      "lib:template:component-datefield__group",
      "lib:template:component-datefield__description",
      "lib:template:component-datefield__3"
    ],
    "props": {
      "label": "Date Field",
      "size": "M",
      "labelPosition": "top",
      "hideTimeZone": false,
      "shouldForceLeadingZeros": true,
      "isDisabled": false,
      "isReadOnly": false,
      "isInvalid": false
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-datefield__1-row",
    "definitionId": "lib:definition:type-FieldLabel",
    "children": [
      "lib:template:component-datefield__1"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-datefield__1",
    "definitionId": "lib:definition:origin-component-label",
    "children": [
      "lib:template:component-datefield__1__label-content",
      "lib:template:component-datefield__1__necessity-space",
      "lib:template:component-datefield__1__necessity-icon",
      "lib:template:component-datefield__1__necessity-label"
    ],
    "props": {
      "children": "{label}",
      "size": "{size}"
    },
    "presentWhen": "nonEmptyText",
    "visual": {}
  },
  {
    "id": "lib:template:component-datefield__group",
    "definitionId": "lib:definition:type-Group",
    "children": [
      "lib:template:component-datefield__2"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-datefield__2",
    "definitionId": "lib:definition:origin-component-dateinput",
    "children": [],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-datefield__description",
    "definitionId": "lib:definition:origin-component-description",
    "children": [],
    "props": {
      "children": "{description}"
    },
    "presentWhen": "nonEmptyText",
    "visual": {}
  },
  {
    "id": "lib:template:component-datefield__3",
    "definitionId": "lib:definition:origin-component-fielderror",
    "children": [],
    "props": {
      "children": "{errorMessage}"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-timefield",
    "definitionId": "lib:definition:type-TimeField",
    "children": [
      "lib:template:component-timefield__1-row",
      "lib:template:component-timefield__group",
      "lib:template:component-timefield__description",
      "lib:template:component-timefield__3"
    ],
    "props": {
      "label": "Time",
      "size": "M",
      "labelPosition": "top",
      "granularity": "minute",
      "hideTimeZone": false,
      "shouldForceLeadingZeros": true,
      "isDisabled": false,
      "isReadOnly": false,
      "isInvalid": false
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-timefield__1-row",
    "definitionId": "lib:definition:type-FieldLabel",
    "children": [
      "lib:template:component-timefield__1"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-timefield__1",
    "definitionId": "lib:definition:origin-component-label",
    "children": [
      "lib:template:component-timefield__1__label-content",
      "lib:template:component-timefield__1__necessity-space",
      "lib:template:component-timefield__1__necessity-icon",
      "lib:template:component-timefield__1__necessity-label"
    ],
    "props": {
      "children": "{label}",
      "size": "{size}"
    },
    "presentWhen": "nonEmptyText",
    "visual": {}
  },
  {
    "id": "lib:template:component-timefield__group",
    "definitionId": "lib:definition:type-Group",
    "children": [
      "lib:template:component-timefield__2"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-timefield__2",
    "definitionId": "lib:definition:origin-component-dateinput",
    "children": [],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-timefield__description",
    "definitionId": "lib:definition:origin-component-description",
    "children": [],
    "props": {
      "children": "{description}"
    },
    "presentWhen": "nonEmptyText",
    "visual": {}
  },
  {
    "id": "lib:template:component-timefield__3",
    "definitionId": "lib:definition:origin-component-fielderror",
    "children": [],
    "props": {
      "children": "{errorMessage}"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-rangecalendar",
    "definitionId": "lib:definition:type-RangeCalendar",
    "children": [
      "lib:template:component-rangecalendar__header",
      "lib:template:component-rangecalendar__months"
    ],
    "props": {
      "isDisabled": false,
      "isReadOnly": false,
      "locale": "{locale}",
      "calendarSystem": "{calendarSystem}"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-rangecalendar__months",
    "definitionId": "lib:definition:type-frame",
    "children": [
      "lib:template:component-rangecalendar__grid"
    ],
    "props": {},
    "visual": {
      "gap": 24
    },
    "layout": {
      "display": "flex",
      "flexDirection": "row",
      "alignItems": "flex-start"
    }
  },
  {
    "id": "lib:template:component-rangecalendar__month",
    "definitionId": "lib:definition:type-CalendarMonth",
    "children": [
      "lib:template:component-rangecalendar__previous",
      "lib:template:component-rangecalendar__heading",
      "lib:template:component-rangecalendar__next"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-rangecalendar__header",
    "definitionId": "lib:definition:type-CalendarHeader",
    "children": [
      "lib:template:component-rangecalendar__month"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-rangecalendar__previous",
    "definitionId": "lib:definition:type-Button",
    "children": [
      "lib:template:component-rangecalendar__previous_icon"
    ],
    "props": {
      "slot": "previous",
      "children": ""
    },
    "showWhen": {
      "all": [
        "isFirstMonth"
      ]
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-rangecalendar__previous_icon",
    "definitionId": "lib:definition:type-Icon",
    "children": [],
    "props": {
      "iconName": "chevron-left",
      "size": "XS"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-rangecalendar__heading",
    "definitionId": "lib:definition:type-CalendarHeading",
    "children": [],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-rangecalendar__next",
    "definitionId": "lib:definition:type-Button",
    "children": [
      "lib:template:component-rangecalendar__next_icon"
    ],
    "props": {
      "slot": "next",
      "children": ""
    },
    "showWhen": {
      "all": [
        "isLastMonth"
      ]
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-rangecalendar__next_icon",
    "definitionId": "lib:definition:type-Icon",
    "children": [],
    "props": {
      "iconName": "chevron-right",
      "size": "XS"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-rangecalendar__grid",
    "definitionId": "lib:definition:type-CalendarGrid",
    "children": [
      "lib:template:component-rangecalendar__weekday",
      "lib:template:component-rangecalendar__cell"
    ],
    "props": {
      "defaultToday": true
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-rangecalendar__weekday",
    "definitionId": "lib:definition:type-CalendarHeaderCell",
    "children": [],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-rangecalendar__cell",
    "definitionId": "lib:definition:type-CalendarCell",
    "children": [],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-dialog",
    "definitionId": "lib:definition:type-DialogTrigger",
    "children": [
      "lib:template:component-dialog__1",
      "lib:template:component-dialog__modal"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-dialog__modal",
    "definitionId": "lib:definition:type-Modal",
    "children": [
      "lib:template:component-dialog__2"
    ],
    "props": {
      "isDismissable": false,
      "size": "{size}"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-dialog__1",
    "definitionId": "lib:definition:origin-component-button",
    "children": [],
    "props": {
      "label": "Open Dialog"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-dialog__2",
    "definitionId": "lib:definition:type-Dialog",
    "children": [
      "lib:template:component-dialog__2_1",
      "lib:template:component-dialog__content-region",
      "lib:template:component-dialog__2_3"
    ],
    "props": {
      "size": "M"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-dialog__2_1",
    "definitionId": "lib:definition:origin-component-heading",
    "children": [],
    "props": {
      "children": "Dialog Title",
      // S2 `Dialog.tsx:58-61` `title-2xl` (22 · 26) — `.claude/rules/text-font.md` §1, 2026-11-24.
      "size": "XXL",
      "slot": "title"
    },
    "visual": {},
    "layout": {
      "display": "block"
    }
  },
  {
    "id": "lib:template:component-dialog__content-region",
    "definitionId": "lib:definition:type-Content",
    "slot": {
      "name": "content",
      "required": false
    },
    "children": [
      "lib:template:component-dialog__2_2"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-dialog__2_2",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "children": "Dialog content goes here."
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-dialog__2_3",
    "definitionId": "lib:definition:type-ButtonGroup",
    "children": [
      "lib:template:component-dialog__actions-region",
      "lib:template:component-dialog__2_3_1"
    ],
    "props": {
      "align": "end"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-dialog__actions-region",
    "definitionId": "lib:definition:type-frame",
    "slot": {
      "name": "actions",
      "required": false
    },
    "children": [],
    "props": {},
    "visual": {},
    "layout": {
      "display": "flex",
      "flexDirection": "row",
      "alignItems": "center",
      "rowGap": "0",
      "columnGap": "8px"
    }
  },
  {
    "id": "lib:template:component-dialog__2_3_1",
    "definitionId": "lib:definition:origin-component-button",
    "children": [],
    "props": {
      "label": "Close",
      "slot": "close",
      "variant": "secondary"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-alertdialog",
    "definitionId": "lib:definition:type-DialogTrigger",
    "children": [
      "lib:template:component-alertdialog__trigger",
      "lib:template:component-alertdialog__modal"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-alertdialog__trigger",
    "definitionId": "lib:definition:origin-component-button",
    "children": [],
    "props": {
      "label": "Publish"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-alertdialog__modal",
    "definitionId": "lib:definition:type-Modal",
    "children": [
      "lib:template:component-alertdialog__dialog"
    ],
    "props": {
      "isDismissable": false,
      "size": "{size}"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-alertdialog__dialog",
    "definitionId": "lib:definition:type-Dialog",
    "children": [
      "lib:template:component-alertdialog__title",
      "lib:template:component-alertdialog__content-region",
      "lib:template:component-alertdialog__buttons"
    ],
    "props": {
      "role": "alertdialog"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-alertdialog__title",
    "definitionId": "lib:definition:heading",
    "children": [
      "lib:template:component-alertdialog__error-icon",
      "lib:template:component-alertdialog__warning-icon",
      "lib:template:component-alertdialog__title-text"
    ],
    "props": {
      "slot": "title",
      // S2 `Dialog.tsx:58-61` `title-2xl` (22 · 26) — `.claude/rules/text-font.md` §1, 2026-11-24.
      "size": "XXL"
    },
    "visual": {},
    "layout": {
      "display": "flex",
      "alignItems": "center"
    }
  },
  {
    "id": "lib:template:component-alertdialog__error-icon",
    "definitionId": "lib:definition:type-Icon",
    "children": [],
    "props": {
      "iconName": "{alertErrorIcon}",
      "size": "M"
    },
    "visual": {
      "color": {
        "kind": "token",
        "tokenId": "lib:token:color_negative"
      }
    },
    "layout": {
      "marginRight": "8px"
    }
  },
  {
    "id": "lib:template:component-alertdialog__warning-icon",
    "definitionId": "lib:definition:type-Icon",
    "children": [],
    "props": {
      "iconName": "{alertWarningIcon}",
      "size": "M"
    },
    "visual": {
      "color": {
        "kind": "token",
        "tokenId": "lib:token:color_notice"
      }
    },
    "layout": {
      "marginRight": "8px"
    }
  },
  {
    "id": "lib:template:component-alertdialog__title-text",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "children": "{title}"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-alertdialog__content-region",
    "definitionId": "lib:definition:type-Content",
    "slot": {
      "name": "content",
      "required": false
    },
    "children": [
      "lib:template:component-alertdialog__content-text"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-alertdialog__content-text",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "children": "Are you sure you want to publish 3 documents?"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-alertdialog__buttons",
    "definitionId": "lib:definition:type-ButtonGroup",
    "children": [
      "lib:template:component-alertdialog__cancel",
      "lib:template:component-alertdialog__secondary",
      "lib:template:component-alertdialog__primary"
    ],
    "props": {
      "align": "end"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-alertdialog__cancel",
    "definitionId": "lib:definition:origin-component-button",
    "children": [],
    "props": {
      "label": "{cancelLabel}",
      "slot": "close",
      "variant": "secondary",
      "fillStyle": "outline",
      "autoFocus": "{cancelAutoFocus}"
    },
    "visual": {},
    "presentWith": "cancelLabel"
  },
  {
    "id": "lib:template:component-alertdialog__secondary",
    "definitionId": "lib:definition:origin-component-button",
    "children": [],
    "props": {
      "label": "{secondaryActionLabel}",
      "slot": "close",
      "variant": "secondary",
      "fillStyle": "outline",
      "isDisabled": "{isSecondaryActionDisabled}",
      "autoFocus": "{secondaryAutoFocus}"
    },
    "visual": {},
    "presentWith": "secondaryActionLabel"
  },
  {
    "id": "lib:template:component-alertdialog__primary",
    "definitionId": "lib:definition:origin-component-button",
    "children": [],
    "props": {
      "label": "{primaryActionLabel}",
      "slot": "close",
      "variant": "{alertActionVariant}",
      "isDisabled": "{isPrimaryActionDisabled}",
      "autoFocus": "{primaryAutoFocus}"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-customdialog",
    "definitionId": "lib:definition:type-DialogTrigger",
    "children": [
      "lib:template:component-customdialog__trigger",
      "lib:template:component-customdialog__modal"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-customdialog__trigger",
    "definitionId": "lib:definition:origin-component-button",
    "children": [],
    "props": {
      "label": "Open dialog"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-customdialog__modal",
    "definitionId": "lib:definition:type-Modal",
    "children": [
      "lib:template:component-customdialog__dialog"
    ],
    "props": {
      "size": "{size}"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-customdialog__dialog",
    "definitionId": "lib:definition:type-Dialog",
    "children": [
      "lib:template:component-customdialog__body"
    ],
    "props": {
      "padding": "{padding}",
      "isDismissible": "{isDismissible}",
      "isKeyboardDismissDisabled": "{isKeyboardDismissDisabled}"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-customdialog__body",
    "definitionId": "lib:definition:type-frame",
    "children": [
      "lib:template:component-customdialog__icon",
      "lib:template:component-customdialog__title",
      "lib:template:component-customdialog__text"
    ],
    "props": {},
    "visual": {},
    "layout": {
      "display": "flex",
      "flexDirection": "column",
      "alignItems": "center",
      "rowGap": "8px",
      "columnGap": "0"
    }
  },
  {
    "id": "lib:template:component-customdialog__icon",
    "definitionId": "lib:definition:type-Icon",
    "children": [],
    "props": {
      "iconName": "circle-check",
      "size": "XL"
    },
    "visual": {
      "color": {
        "kind": "token",
        "tokenId": "lib:token:color_positive"
      }
    }
  },
  {
    "id": "lib:template:component-customdialog__title",
    "definitionId": "lib:definition:origin-component-heading",
    "children": [],
    "props": {
      "children": "Thank you!",
      // (No size: S2 `CustomDialog` gives its Heading nothing — RAC Dialog's title h2, `text-font.md`.)
      "slot": "title"
    },
    "visual": {
      "textAlign": "center"
    },
    "layout": {
      "display": "block"
    }
  },
  {
    "id": "lib:template:component-customdialog__text",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "children": "Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua."
    },
    "visual": {
      "textAlign": "center"
    }
  },
  {
    "id": "lib:template:component-fullscreendialog",
    "definitionId": "lib:definition:type-DialogTrigger",
    "children": [
      "lib:template:component-fullscreendialog__trigger",
      "lib:template:component-fullscreendialog__modal"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-fullscreendialog__trigger",
    "definitionId": "lib:definition:origin-component-button",
    "children": [],
    "props": {
      "label": "Open Fullscreen"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-fullscreendialog__modal",
    "definitionId": "lib:definition:type-Modal",
    "children": [
      "lib:template:component-fullscreendialog__dialog"
    ],
    "props": {
      "size": "{variant}",
      "isDismissable": false
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-fullscreendialog__dialog",
    "definitionId": "lib:definition:type-Dialog",
    "children": [
      "lib:template:component-fullscreendialog__header",
      "lib:template:component-fullscreendialog__content-region"
    ],
    "props": {
      "isKeyboardDismissDisabled": "{isKeyboardDismissDisabled}"
    },
    "visual": {
      "gap": 32
    }
  },
  {
    "id": "lib:template:component-fullscreendialog__header",
    "definitionId": "lib:definition:type-frame",
    "children": [
      "lib:template:component-fullscreendialog__title",
      "lib:template:component-fullscreendialog__subtitle",
      "lib:template:component-fullscreendialog__buttons"
    ],
    "props": {},
    "visual": {},
    "layout": {
      "display": "flex",
      "flexDirection": "row",
      "alignItems": "center",
      "rowGap": "8px",
      "columnGap": "24px"
    },
    // 2026-11-24 사용자 「모바일에서는 column 이 되어야 짤리지 않는다」 — S2 `FullscreenDialog.tsx`
    //   `sm` 미만의 세로 쌓기 (제목 · 부제 왼쪽, 버튼 오른쪽 — S2 `marginStart: auto`). 경계는 우리
    //   mobile (768 미만), S2 는 640.
    "responsive": {
      "mobile": {
        "layout": {
          "flexDirection": "column",
          "alignItems": "flex-start"
        }
      }
    }
  },
  {
    "id": "lib:template:component-fullscreendialog__title",
    "definitionId": "lib:definition:origin-component-heading",
    "children": [],
    "props": {
      "children": "Advanced Settings",
      // S2 `Dialog.tsx:58-61` `title-2xl` (22 · 26) — `.claude/rules/text-font.md` §1, 2026-11-24.
      "size": "XXL",
      "slot": "title"
    },
    "visual": {
      "width": "fit-content"
    },
    "layout": {
      "display": "block",
      "flexShrink": "0"
    }
  },
  {
    "id": "lib:template:component-fullscreendialog__subtitle",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "children": "Configure your application preferences"
    },
    "visual": {
      "textAlign": "center"
    },
    "layout": {
      "flexGrow": "1"
    },
    "responsive": {
      "mobile": {
        "visual": {
          "textAlign": "left"
        }
      }
    }
  },
  {
    "id": "lib:template:component-fullscreendialog__buttons",
    "definitionId": "lib:definition:type-ButtonGroup",
    "children": [
      "lib:template:component-fullscreendialog__cancel",
      "lib:template:component-fullscreendialog__save"
    ],
    "props": {
      "align": "end"
    },
    "visual": {
      "width": "fit-content"
    },
    "layout": {
      "flexShrink": "0"
    },
    "responsive": {
      "mobile": {
        "layout": {
          "alignSelf": "flex-end"
        }
      }
    }
  },
  {
    "id": "lib:template:component-fullscreendialog__cancel",
    "definitionId": "lib:definition:origin-component-button",
    "children": [],
    "props": {
      "label": "Cancel",
      "slot": "close",
      "variant": "secondary"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-fullscreendialog__save",
    "definitionId": "lib:definition:origin-component-button",
    "children": [],
    "props": {
      "label": "Save Changes",
      "slot": "close",
      "variant": "accent"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-fullscreendialog__content-region",
    "definitionId": "lib:definition:type-Content",
    "slot": {
      "name": "content",
      "required": false
    },
    "children": [
      "lib:template:component-fullscreendialog__p1",
      "lib:template:component-fullscreendialog__p2"
    ],
    "props": {},
    "visual": {
      "overflow": "auto"
    },
    "layout": {
      "flexGrow": "1"
    }
  },
  {
    "id": "lib:template:component-fullscreendialog__p1",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "children": "This fullscreen dialog provides ample space for complex forms, detailed content, or multi-step workflows."
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-fullscreendialog__p2",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "children": "The content area can scroll if needed, making it perfect for lengthy forms or comprehensive settings panels."
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-popover",
    "definitionId": "lib:definition:type-DialogTrigger",
    "children": [
      "lib:template:component-popover__trigger",
      "lib:template:component-popover__overlay"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-popover__trigger",
    "definitionId": "lib:definition:origin-component-button",
    "children": [],
    "props": {
      "label": "Open Popover"
    },
    "visual": {
      "radius": 8
    }
  },
  {
    "id": "lib:template:component-popover__overlay",
    "definitionId": "lib:definition:type-Popover",
    "children": [
      "lib:template:component-popover__arrow",
      "lib:template:component-popover__content-region"
    ],
    "props": {
      "size": "{size}",
      "placement": "{placement}",
      "offset": "{offset}",
      "crossOffset": "{crossOffset}",
      "shouldFlip": "{shouldFlip}",
      "containerPadding": "{containerPadding}"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-popover__content-region",
    "definitionId": "lib:definition:type-frame",
    "slot": {
      "name": "content",
      "required": false
    },
    "children": [
      "lib:template:component-popover__1",
      "lib:template:component-popover__2"
    ],
    "props": {},
    "visual": {},
    "layout": {
      "display": "flex",
      "flexDirection": "column",
      "rowGap": "12px",
      "columnGap": "0"
    }
  },
  {
    "id": "lib:template:component-popover__arrow",
    "definitionId": "lib:definition:type-OverlayArrow",
    "children": [],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-popover__1",
    "definitionId": "lib:definition:origin-component-heading",
    "children": [],
    "props": {
      // (No size: S2 `Popover` gives its content nothing — RAC's bare h3, `.claude/rules/text-font.md`.)
      "children": "Popover Title"
    },
    "visual": {},
    "layout": {
      "display": "block"
    }
  },
  {
    "id": "lib:template:component-popover__2",
    "definitionId": "lib:definition:origin-component-description",
    "children": [],
    "props": {
      "children": "Popover content goes here.",
      "size": "S"
    },
    "visual": {},
    "layout": {
      "display": "block"
    }
  },
  {
    "id": "lib:template:component-contextualhelp",
    "definitionId": "lib:definition:type-ContextualHelp",
    "children": [
      "lib:template:component-contextualhelp__trigger",
      "lib:template:component-contextualhelp__overlay"
    ],
    "props": {
      "variant": "{variant}"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-contextualhelp__trigger",
    "definitionId": "lib:definition:origin-component-actionbutton",
    "children": [],
    "props": {
      "slot": false,
      "isQuiet": true,
      "label": ""
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-contextualhelp__overlay",
    "definitionId": "lib:definition:type-Popover",
    "children": [
      "lib:template:component-contextualhelp__body"
    ],
    "props": {
      "size": "S",
      "placement": "{placement}",
      "offset": "{offset}",
      "crossOffset": "{crossOffset}",
      "shouldFlip": "{shouldFlip}",
      "containerPadding": "{containerPadding}"
    },
    "visual": {
      "width": "fit-content",
      "paddingTop": 0,
      "paddingRight": 0,
      "paddingBottom": 0,
      "paddingLeft": 0
    }
  },
  {
    "id": "lib:template:component-contextualhelp__body",
    "definitionId": "lib:definition:type-frame",
    "children": [
      "lib:template:component-contextualhelp__title",
      "lib:template:component-contextualhelp__content",
      "lib:template:component-contextualhelp__footer"
    ],
    "props": {},
    "visual": {
      "width": "268px",
      "paddingTop": 24,
      "paddingRight": 24,
      "paddingBottom": 24,
      "paddingLeft": 24
    },
    "layout": {
      "display": "flex",
      "flexDirection": "column",
      "rowGap": "0",
      "columnGap": "0"
    }
  },
  {
    "id": "lib:template:component-contextualhelp__title",
    "definitionId": "lib:definition:origin-component-heading",
    "children": [],
    "props": {
      "slot": "title",
      "children": "Need help?",
      // S2 `ContextualHelp.tsx:44-48` `heading-xs` (18 · 22) — `.claude/rules/text-font.md`, 2026-11-24.
      "size": "L",
      "level": 2
    },
    // S2 `ContextualHelp.tsx:44-48` `font: 'heading-xs'` — the `heading` weight, extra-bold 800
    //   (`.claude/rules/text-font.md` §1 owner layer, 2026-11-24).
    "visual": { "fontWeight": 800 },
    "layout": {
      "marginBottom": "8px"
    }
  },
  {
    "id": "lib:template:component-contextualhelp__content",
    "definitionId": "lib:definition:type-Content",
    "slot": {
      "name": "content",
      "required": false
    },
    "children": [
      "lib:template:component-contextualhelp__text"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-contextualhelp__text",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "children": "Help text explains what this field is for and how to fill it in.",
      "size": "S"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-contextualhelp__footer",
    "definitionId": "lib:definition:type-Footer",
    "slot": {
      "name": "footer",
      "required": false
    },
    "children": [
      "lib:template:component-contextualhelp__link"
    ],
    "props": {},
    "visual": {},
    "layout": {
      "marginTop": "16px"
    }
  },
  {
    "id": "lib:template:component-contextualhelp__link",
    "definitionId": "lib:definition:origin-component-link",
    "children": [],
    "props": {
      "children": "Learn more",
      "href": "#",
      "size": "S"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-tooltip",
    "definitionId": "lib:definition:type-TooltipTrigger",
    "children": [
      "lib:template:component-tooltip__trigger",
      "lib:template:component-tooltip__overlay"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-tooltip__trigger",
    "definitionId": "lib:definition:origin-component-button",
    "children": [],
    "props": {
      "label": "Hover me"
    },
    "visual": {
      "radius": 8
    }
  },
  {
    "id": "lib:template:component-tooltip__overlay",
    "definitionId": "lib:definition:type-Tooltip",
    "children": [
      "lib:template:component-tooltip__arrow",
      "lib:template:component-tooltip__content-region"
    ],
    "props": {
      "variant": "{variant}",
      "size": "{size}"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-tooltip__content-region",
    "definitionId": "lib:definition:type-frame",
    "slot": {
      "name": "content",
      "required": false
    },
    "children": [
      "lib:template:component-tooltip__1"
    ],
    "props": {},
    "visual": {},
    "layout": {
      "display": "flex",
      "flexDirection": "column",
      "rowGap": "0",
      "columnGap": "0"
    }
  },
  {
    "id": "lib:template:component-tooltip__arrow",
    "definitionId": "lib:definition:type-OverlayArrow",
    "children": [],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-tooltip__1",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "children": "Tooltip text",
      "size": "XS"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-label",
    "definitionId": "lib:definition:type-Label",
    "children": [],
    "props": {
      "children": "{children}",
      "size": "{size}"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-description",
    "definitionId": "lib:definition:type-Description",
    "children": [],
    "props": {
      "children": "{children}"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-fielderror",
    "definitionId": "lib:definition:type-FieldError",
    "children": [],
    "props": {
      "children": "{children}"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-heading",
    "definitionId": "lib:definition:heading",
    "children": [],
    "props": {
      "children": "{children}"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-input",
    "definitionId": "lib:definition:type-Input",
    "children": [],
    "props": {
      "type": "{type}",
      "placeholder": "{placeholder}"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-fieldbutton",
    "definitionId": "lib:definition:origin-component-button",
    "children": [],
    "props": {
      "variant": "secondary",
      "label": "",
      "icon": "chevron-down"
    },
    "visual": {
      "fill": "var(--accent-subtle)",
      "borderWidth": 0,
      "paddingX": 0,
      "paddingY": 0,
      "minWidth": 0
    }
  },
  {
    "id": "lib:template:component-dateinput",
    "definitionId": "lib:definition:type-DateInput",
    "children": [
      "lib:template:component-dateinput__segment"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-dateinput__segment",
    "definitionId": "lib:definition:type-DateSegment",
    "children": [],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-radio",
    "definitionId": "lib:definition:type-Radio",
    "children": [
      "lib:template:component-radio__button",
      "lib:template:component-radio__description"
    ],
    "props": {
      "children": "Radio",
      "value": "radio",
      
      "isDisabled": false
    },
    "visual": {},
    "displayState": "selected"
  },
  {
    "id": "lib:template:component-radio__button",
    "definitionId": "lib:definition:type-RadioButton",
    "children": [
      "lib:template:component-radio__indicator",
      "lib:template:component-radio__1"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-radio__indicator",
    "definitionId": "lib:definition:type-RadioIndicator",
    "children": [],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-radio__1",
    "definitionId": "lib:definition:type-Label",
    "children": [],
    "props": {
      "children": "{children}"
    },
    "visual": {
      "whiteSpace": "normal"
    }
  },
  {
    "id": "lib:template:component-radio__description",
    "definitionId": "lib:definition:origin-component-description",
    "children": [],
    "props": {
      "children": "{description}"
    },
    "presentWhen": "nonEmptyText",
    "visual": {}
  },
  {
    "id": "lib:template:component-radio--unselected",
    "definitionId": "lib:definition:origin-component-radio",
    "children": [],
    "props": {},
    "visual": {},
    "displayState": "unselected"
  },
  {
    "id": "lib:template:component-radio--disabled",
    "definitionId": "lib:definition:origin-component-radio",
    "children": [],
    "props": {},
    "visual": {},
    "displayState": "disabled"
  },
  {
    "id": "lib:template:component-radio--hover",
    "definitionId": "lib:definition:origin-component-radio",
    "children": [],
    "props": {},
    "visual": {},
    "displayState": "hover"
  },
  {
    "id": "lib:template:component-radio--pressed",
    "definitionId": "lib:definition:origin-component-radio",
    "children": [],
    "props": {},
    "visual": {},
    "displayState": "pressed"
  },
  {
    "id": "lib:template:component-radio--focus-visible",
    "definitionId": "lib:definition:origin-component-radio",
    "children": [],
    "props": {},
    "visual": {},
    "displayState": "focusVisible"
  },
  {
    "id": "lib:template:component-colorarea",
    "definitionId": "lib:definition:type-ColorArea",
    "children": [
      "lib:template:component-colorarea__thumb"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-colorarea__thumb",
    "definitionId": "lib:definition:type-ColorThumb",
    "children": [],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-colorslider",
    "definitionId": "lib:definition:type-ColorSlider",
    "children": [
      "lib:template:component-colorslider__label-row",
      "lib:template:component-colorslider__output",
      "lib:template:component-colorslider__track"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-colorslider__label-row",
    "definitionId": "lib:definition:type-FieldLabel",
    "children": [
      "lib:template:component-colorslider__label"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-colorslider__label",
    "definitionId": "lib:definition:origin-component-label",
    "children": [],
    "props": {
      "children": "{label}"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-colorslider__output",
    "definitionId": "lib:definition:type-SliderOutput",
    "children": [],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-colorslider__track",
    "definitionId": "lib:definition:type-SliderTrack",
    "children": [
      "lib:template:component-colorslider__thumb"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-colorslider__thumb",
    "definitionId": "lib:definition:type-ColorThumb",
    "children": [],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-colorwheel",
    "definitionId": "lib:definition:type-ColorWheel",
    "children": [
      "lib:template:component-colorwheel__track",
      "lib:template:component-colorwheel__thumb"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-colorwheel__track",
    "definitionId": "lib:definition:type-ColorWheelTrack",
    "children": [],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-colorwheel__thumb",
    "definitionId": "lib:definition:type-ColorThumb",
    "children": [],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-colorswatch",
    "definitionId": "lib:definition:type-ColorSwatch",
    "children": [],
    "props": {},
    "visual": {
      "borderWidth": "1px"
    },
    "layout": {
      "display": "inline-flex"
    }
  },
  {
    "id": "lib:template:component-tab-item-default",
    "definitionId": "lib:definition:type-Tab",
    "children": [
      "lib:template:component-tab-item-default__indicator",
      "lib:template:component-tab-item-default__label"
    ],
    "props": {},
    "visual": {},
    "layout": {
      "display": "flex",
      "alignItems": "center",
      "justifyContent": "flex-start"
    },
    "displayState": "selected"
  },
  {
    "id": "lib:template:component-tab-item-default__label",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "children": "{label}"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-tab-item-default__indicator",
    "definitionId": "lib:definition:type-SelectionIndicator",
    "children": [],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-tab-item-default--unselected",
    "definitionId": "lib:definition:origin-component-tab-item-default",
    "children": [],
    "props": {},
    "visual": {},
    "displayState": "unselected"
  },
  {
    "id": "lib:template:component-tab-item-default--disabled",
    "definitionId": "lib:definition:origin-component-tab-item-default",
    "children": [],
    "props": {},
    "visual": {},
    "displayState": "disabled"
  },
  {
    "id": "lib:template:component-tab-item-default--hover",
    "definitionId": "lib:definition:origin-component-tab-item-default",
    "children": [],
    "props": {},
    "visual": {},
    "displayState": "hover"
  },
  {
    "id": "lib:template:component-tab-item-default--pressed",
    "definitionId": "lib:definition:origin-component-tab-item-default",
    "children": [],
    "props": {},
    "visual": {},
    "displayState": "pressed"
  },
  {
    "id": "lib:template:component-tab-item-default--focus-visible",
    "definitionId": "lib:definition:origin-component-tab-item-default",
    "children": [],
    "props": {},
    "visual": {},
    "displayState": "focusVisible"
  },
  {
    "id": "lib:template:component-tabs",
    "definitionId": "lib:definition:type-Tabs",
    "slot": {
      "name": "Tabs",
      "required": false
    },
    "children": [
      "lib:template:component-tabs__1",
      "lib:template:component-tabs__2_1",
      "lib:template:component-tabs__2_2"
    ],
    "props": {
      "orientation": "horizontal"
    },
    "visual": {
      "width": "100%"
    }
  },
  {
    "id": "lib:template:component-tabs__1",
    "definitionId": "lib:definition:type-TabList",
    "children": [
      "lib:template:component-tabs__1__tab-1",
      "lib:template:component-tabs__1__tab-2"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-tabs__1__tab-1",
    "definitionId": "lib:definition:origin-component-tab-item-default",
    "children": [],
    "props": {
      "id": "tab-1"
    },
    "visual": {},
    "descendantPatches": [
      {
        "templatePath": [
          "lib:template:component-tab-item-default",
          "lib:template:component-tab-item-default__label"
        ],
        "props": {
          "children": "Tab 1"
        }
      }
    ]
  },
  {
    "id": "lib:template:component-tabs__1__tab-2",
    "definitionId": "lib:definition:origin-component-tab-item-default",
    "children": [],
    "props": {
      "id": "tab-2"
    },
    "visual": {},
    "descendantPatches": [
      {
        "templatePath": [
          "lib:template:component-tab-item-default",
          "lib:template:component-tab-item-default__label"
        ],
        "props": {
          "children": "Tab 2"
        }
      }
    ]
  },
  {
    "id": "lib:template:component-tabs__2_1",
    "definitionId": "lib:definition:type-TabPanel",
    "children": ["lib:template:component-tabs__2_1__content"],
    "props": {
      "itemId": "tab-1"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-tabs__2_1__content",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": { "children": "" },
    "presentWhen": "nonEmptyText",
    "visual": {}
  },
  {
    "id": "lib:template:component-tabs__2_2",
    "definitionId": "lib:definition:type-TabPanel",
    "children": ["lib:template:component-tabs__2_2__content"],
    "props": {
      "itemId": "tab-2"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-tabs__2_2__content",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": { "children": "" },
    "presentWhen": "nonEmptyText",
    "visual": {}
  },
  {
    "id": "lib:template:component-tag-item-default",
    "definitionId": "lib:definition:type-Tag",
    "children": [
      "lib:template:component-tag-item-default__content",
      "lib:template:component-tag-item-default__remove"
    ],
    "props": {},
    "visual": {
      "gap": 4,
      "width": "fit-content"
    },
    "layout": {
      "display": "flex",
      "alignItems": "center"
    },
    "displayState": "selected"
  },
  {
    "id": "lib:template:component-tag-item-default__content",
    "definitionId": "lib:definition:type-frame",
    "children": [
      "lib:template:component-tag-item-default__icon",
      "lib:template:component-tag-item-default__avatar",
      "lib:template:component-tag-item-default__label"
    ],
    "props": {},
    "visual": {
      "gap": 4,
      "minWidth": 0
    },
    "layout": {
      "display": "flex",
      "alignItems": "center"
    }
  },
  {
    "id": "lib:template:component-tag-item-default__icon",
    "definitionId": "lib:definition:type-Icon",
    "children": [],
    "props": {
      "slot": "icon",
      "iconName": "{icon}"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-tag-item-default__avatar",
    "definitionId": "lib:definition:type-Avatar",
    "children": [],
    "props": {
      "slot": "avatar",
      "src": "{avatar}",
      "alt": ""
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-tag-item-default__label",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "children": "{label}"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-tag-item-default__remove",
    "definitionId": "lib:definition:type-Button",
    "children": [
      "lib:template:component-tag-item-default__remove__icon"
    ],
    "props": {
      "slot": "remove",
      "children": ""
    },
    "showWhen": {
      "all": [
        "allowsRemoving"
      ]
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-tag-item-default__remove__icon",
    "definitionId": "lib:definition:type-Icon",
    "children": [],
    "props": {
      "iconName": "x"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-tag-item-default--unselected",
    "definitionId": "lib:definition:origin-component-tag-item-default",
    "children": [],
    "props": {},
    "visual": {},
    "displayState": "unselected"
  },
  {
    "id": "lib:template:component-tag-item-default--disabled",
    "definitionId": "lib:definition:origin-component-tag-item-default",
    "children": [],
    "props": {},
    "visual": {},
    "displayState": "disabled"
  },
  {
    "id": "lib:template:component-tag-item-default--hover",
    "definitionId": "lib:definition:origin-component-tag-item-default",
    "children": [],
    "props": {},
    "visual": {},
    "displayState": "hover"
  },
  {
    "id": "lib:template:component-tag-item-default--pressed",
    "definitionId": "lib:definition:origin-component-tag-item-default",
    "children": [],
    "props": {},
    "visual": {},
    "displayState": "pressed"
  },
  {
    "id": "lib:template:component-tag-item-default--focus-visible",
    "definitionId": "lib:definition:origin-component-tag-item-default",
    "children": [],
    "props": {},
    "visual": {},
    "displayState": "focusVisible"
  },
  {
    "id": "lib:template:component-taggroup",
    "definitionId": "lib:definition:type-TagGroup",
    "children": [
      "lib:template:component-taggroup__1-row",
      "lib:template:component-taggroup__2",
      "lib:template:component-taggroup__description",
      "lib:template:component-taggroup__error"
    ],
    "props": {
      "label": "Tag Group",
      "size": "M",
      "labelPosition": "top",
      "maxRows": 2,
      "allowsRemoving": false,
      "selectionMode": "multiple"
    },
    "visual": {
      "width": "100%"
    }
  },
  {
    "id": "lib:template:component-taggroup__1-row",
    "definitionId": "lib:definition:type-FieldLabel",
    "children": [
      "lib:template:component-taggroup__1"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-taggroup__1",
    "definitionId": "lib:definition:origin-component-label",
    "children": [],
    "props": {
      "children": "{label}"
    },
    "presentWhen": "nonEmptyText",
    "visual": {}
  },
  {
    "id": "lib:template:component-taggroup__description",
    "definitionId": "lib:definition:origin-component-description",
    "children": [],
    "props": {
      "children": "{description}"
    },
    "presentWhen": "nonEmptyText",
    "visual": {}
  },
  {
    "id": "lib:template:component-taggroup__error",
    "definitionId": "lib:definition:origin-component-fielderror",
    "children": [],
    "props": {
      "children": "{errorMessage}"
    },
    "presentWhen": "nonEmptyText",
    "visual": {}
  },
  {
    "id": "lib:template:component-taggroup__2",
    "definitionId": "lib:definition:type-TagList",
    "slot": {
      "name": "Tags",
      "required": false
    },
    "children": [
      "lib:template:component-taggroup__2__tag-1",
      "lib:template:component-taggroup__2__tag-2",
      "lib:template:component-taggroup__2__tag-3",
      "lib:template:component-taggroup__2__tag-4",
      "lib:template:component-taggroup__2__empty-state"
    ],
    "props": {
      "size": "M"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-taggroup__2__empty-state",
    "definitionId": "lib:definition:origin-component-illustratedmessage",
    "children": [],
    "props": {},
    "visual": {},
    "descendantPatches": [
      {
        "templatePath": [
          "lib:template:component-illustratedmessage",
          "lib:template:component-illustratedmessage__illustration"
        ],
        "props": {
          "iconName": "folder-open"
        }
      }
    ]
  },
  {
    "id": "lib:template:component-taggroup__2__tag-1",
    "definitionId": "lib:definition:origin-component-tag-item-default",
    "children": [],
    "props": {
      "id": "chocolate"
    },
    "visual": {},
    "descendantPatches": [
      {
        "templatePath": [
          "lib:template:component-tag-item-default",
          "lib:template:component-tag-item-default__content",
          "lib:template:component-tag-item-default__label"
        ],
        "props": {
          "children": "Chocolate"
        }
      },
      {
        "templatePath": [
          "lib:template:component-tag-item-default",
          "lib:template:component-tag-item-default__content",
          "lib:template:component-tag-item-default__icon"
        ],
        "enabled": false
      },
      {
        "templatePath": [
          "lib:template:component-tag-item-default",
          "lib:template:component-tag-item-default__content",
          "lib:template:component-tag-item-default__avatar"
        ],
        "enabled": false
      }
    ]
  },
  {
    "id": "lib:template:component-taggroup__2__tag-2",
    "definitionId": "lib:definition:origin-component-tag-item-default",
    "children": [],
    "props": {
      "id": "mint"
    },
    "visual": {},
    "descendantPatches": [
      {
        "templatePath": [
          "lib:template:component-tag-item-default",
          "lib:template:component-tag-item-default__content",
          "lib:template:component-tag-item-default__label"
        ],
        "props": {
          "children": "Mint"
        }
      },
      {
        "templatePath": [
          "lib:template:component-tag-item-default",
          "lib:template:component-tag-item-default__content",
          "lib:template:component-tag-item-default__icon"
        ],
        "enabled": false
      },
      {
        "templatePath": [
          "lib:template:component-tag-item-default",
          "lib:template:component-tag-item-default__content",
          "lib:template:component-tag-item-default__avatar"
        ],
        "enabled": false
      }
    ]
  },
  {
    "id": "lib:template:component-taggroup__2__tag-3",
    "definitionId": "lib:definition:origin-component-tag-item-default",
    "children": [],
    "props": {
      "id": "strawberry"
    },
    "visual": {},
    "descendantPatches": [
      {
        "templatePath": [
          "lib:template:component-tag-item-default",
          "lib:template:component-tag-item-default__content",
          "lib:template:component-tag-item-default__label"
        ],
        "props": {
          "children": "Strawberry"
        }
      },
      {
        "templatePath": [
          "lib:template:component-tag-item-default",
          "lib:template:component-tag-item-default__content",
          "lib:template:component-tag-item-default__icon"
        ],
        "enabled": false
      },
      {
        "templatePath": [
          "lib:template:component-tag-item-default",
          "lib:template:component-tag-item-default__content",
          "lib:template:component-tag-item-default__avatar"
        ],
        "enabled": false
      }
    ]
  },
  {
    "id": "lib:template:component-taggroup__2__tag-4",
    "definitionId": "lib:definition:origin-component-tag-item-default",
    "children": [],
    "props": {
      "id": "vanilla"
    },
    "visual": {},
    "descendantPatches": [
      {
        "templatePath": [
          "lib:template:component-tag-item-default",
          "lib:template:component-tag-item-default__content",
          "lib:template:component-tag-item-default__label"
        ],
        "props": {
          "children": "Vanilla"
        }
      },
      {
        "templatePath": [
          "lib:template:component-tag-item-default",
          "lib:template:component-tag-item-default__content",
          "lib:template:component-tag-item-default__icon"
        ],
        "enabled": false
      },
      {
        "templatePath": [
          "lib:template:component-tag-item-default",
          "lib:template:component-tag-item-default__content",
          "lib:template:component-tag-item-default__avatar"
        ],
        "enabled": false
      }
    ]
  },
  {
    "id": "lib:template:component-tree-item-default",
    "definitionId": "lib:definition:type-TreeItem",
    "children": [
      "lib:template:component-tree-item-default__content"
    ],
    "props": {},
    "visual": {},
    "displayState": "selected"
  },
  {
    "id": "lib:template:component-tree-item-default__content",
    "definitionId": "lib:definition:type-TreeItemContent",
    "children": [
      "lib:template:component-tree-item-default__selection",
      "lib:template:component-tree-item-default__chevron",
      "lib:template:component-tree-item-default__label"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-tree-item-default__selection",
    "definitionId": "lib:definition:origin-component-checkbox",
    "children": [],
    "props": {
      "slot": "selection",
      "children": "",
      "size": "S"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-tree-item-default__chevron",
    "definitionId": "lib:definition:type-Button",
    "children": [
      "lib:template:component-tree-item-default__chevron__icon"
    ],
    "props": {
      "slot": "chevron",
      "size": "S",
      "children": ""
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-tree-item-default__chevron__icon",
    "definitionId": "lib:definition:type-Icon",
    "children": [],
    "props": {
      "iconName": "chevron-right",
      "size": "XS"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-tree-item-default__label",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "children": "{label}"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-tree-item-default--unselected",
    "definitionId": "lib:definition:origin-component-tree-item-default",
    "children": [],
    "props": {},
    "visual": {},
    "displayState": "unselected"
  },
  {
    "id": "lib:template:component-tree-item-default--disabled",
    "definitionId": "lib:definition:origin-component-tree-item-default",
    "children": [],
    "props": {},
    "visual": {},
    "displayState": "disabled"
  },
  {
    "id": "lib:template:component-tree-item-default--hover",
    "definitionId": "lib:definition:origin-component-tree-item-default",
    "children": [],
    "props": {},
    "visual": {},
    "displayState": "hover"
  },
  {
    "id": "lib:template:component-tree-item-default--pressed",
    "definitionId": "lib:definition:origin-component-tree-item-default",
    "children": [],
    "props": {},
    "visual": {},
    "displayState": "pressed"
  },
  {
    "id": "lib:template:component-tree-item-default--focus-visible",
    "definitionId": "lib:definition:origin-component-tree-item-default",
    "children": [],
    "props": {},
    "visual": {},
    "displayState": "focusVisible"
  },
  {
    "id": "lib:template:component-tree-item-default--collapsed",
    "definitionId": "lib:definition:origin-component-tree-item-default",
    "children": [],
    "props": {},
    "visual": {},
    "displayState": "collapsed"
  },
  {
    "id": "lib:template:component-listbox-section",
    "definitionId": "lib:definition:type-ListBoxSection",
    "children": [
      "lib:template:component-listbox-section__header",
      "lib:template:component-listbox-section__item-1",
      "lib:template:component-listbox-section__item-2"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-listbox-section__header",
    "definitionId": "lib:definition:type-Header",
    "children": [],
    "props": {
      "children": "Section"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-listbox-section__item-1",
    "definitionId": "lib:definition:origin-component-listbox-item-default",
    "children": [],
    "props": {},
    "visual": {},
    "descendantPatches": [
      {
        "templatePath": [
          "lib:template:component-listbox-item-default",
          "lib:template:component-listbox-item-default__icon"
        ],
        "enabled": false
      },
      {
        "templatePath": [
          "lib:template:component-listbox-item-default",
          "lib:template:component-listbox-item-default__label"
        ],
        "props": {
          "children": "Item 1"
        }
      },
      {
        "templatePath": [
          "lib:template:component-listbox-item-default",
          "lib:template:component-listbox-item-default__description"
        ],
        "enabled": false
      }
    ]
  },
  {
    "id": "lib:template:component-listbox-section__item-2",
    "definitionId": "lib:definition:origin-component-listbox-item-default",
    "children": [],
    "props": {},
    "visual": {},
    "descendantPatches": [
      {
        "templatePath": [
          "lib:template:component-listbox-item-default",
          "lib:template:component-listbox-item-default__icon"
        ],
        "enabled": false
      },
      {
        "templatePath": [
          "lib:template:component-listbox-item-default",
          "lib:template:component-listbox-item-default__label"
        ],
        "props": {
          "children": "Item 2"
        }
      },
      {
        "templatePath": [
          "lib:template:component-listbox-item-default",
          "lib:template:component-listbox-item-default__description"
        ],
        "enabled": false
      }
    ]
  },
  {
    "id": "lib:template:component-menu-section",
    "definitionId": "lib:definition:type-MenuSection",
    "children": [
      "lib:template:component-menu-section__header",
      "lib:template:component-menu-section__item-1",
      "lib:template:component-menu-section__item-2"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-menu-section__header",
    "definitionId": "lib:definition:type-Header",
    "children": [
      "lib:template:component-menu-section__heading",
      "lib:template:component-menu-section__description"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-menu-section__heading",
    "definitionId": "lib:definition:heading",
    "children": [],
    "props": {
      "children": "Section"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-menu-section__description",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "slot": "description",
      "children": ""
    },
    "presentWhen": "nonEmptyText",
    "visual": {}
  },
  {
    "id": "lib:template:component-menu-section__item-1",
    "definitionId": "lib:definition:origin-component-menu-item-default",
    "children": [],
    "props": {
      "id": "section-item-1"
    },
    "visual": {},
    "descendantPatches": [
      {
        "templatePath": [
          "lib:template:component-menu-item-default",
          "lib:template:component-menu-item-default__icon"
        ],
        "enabled": false
      },
      {
        "templatePath": [
          "lib:template:component-menu-item-default",
          "lib:template:component-menu-item-default__label"
        ],
        "props": {
          "children": "Item 1"
        }
      },
      {
        "templatePath": [
          "lib:template:component-menu-item-default",
          "lib:template:component-menu-item-default__shortcut"
        ],
        "enabled": false
      },
      {
        "templatePath": [
          "lib:template:component-menu-item-default",
          "lib:template:component-menu-item-default__description"
        ],
        "enabled": false
      }
    ]
  },
  {
    "id": "lib:template:component-menu-section__item-2",
    "definitionId": "lib:definition:origin-component-menu-item-default",
    "children": [],
    "props": {
      "id": "section-item-2"
    },
    "visual": {},
    "descendantPatches": [
      {
        "templatePath": [
          "lib:template:component-menu-item-default",
          "lib:template:component-menu-item-default__icon"
        ],
        "enabled": false
      },
      {
        "templatePath": [
          "lib:template:component-menu-item-default",
          "lib:template:component-menu-item-default__label"
        ],
        "props": {
          "children": "Item 2"
        }
      },
      {
        "templatePath": [
          "lib:template:component-menu-item-default",
          "lib:template:component-menu-item-default__shortcut"
        ],
        "enabled": false
      },
      {
        "templatePath": [
          "lib:template:component-menu-item-default",
          "lib:template:component-menu-item-default__description"
        ],
        "enabled": false
      }
    ]
  },
  {
    "id": "lib:template:component-gridlist-section",
    "definitionId": "lib:definition:type-GridListSection",
    "children": [
      "lib:template:component-gridlist-section__header",
      "lib:template:component-gridlist-section__item-1",
      "lib:template:component-gridlist-section__item-2"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-gridlist-section__header",
    "definitionId": "lib:definition:type-Header",
    "children": [],
    "props": {
      "children": "Section"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-gridlist-section__item-1",
    "definitionId": "lib:definition:origin-component-gridlist-item-default",
    "children": [],
    "props": {},
    "visual": {},
    "descendantPatches": [
      {
        "templatePath": [
          "lib:template:component-gridlist-item-default",
          "lib:template:component-gridlist-item-default__label"
        ],
        "props": {
          "children": "Item 1"
        }
      },
      {
        "templatePath": [
          "lib:template:component-gridlist-item-default",
          "lib:template:component-gridlist-item-default__description"
        ],
        "enabled": false
      }
    ]
  },
  {
    "id": "lib:template:component-gridlist-section__item-2",
    "definitionId": "lib:definition:origin-component-gridlist-item-default",
    "children": [],
    "props": {},
    "visual": {},
    "descendantPatches": [
      {
        "templatePath": [
          "lib:template:component-gridlist-item-default",
          "lib:template:component-gridlist-item-default__label"
        ],
        "props": {
          "children": "Item 2"
        }
      },
      {
        "templatePath": [
          "lib:template:component-gridlist-item-default",
          "lib:template:component-gridlist-item-default__description"
        ],
        "enabled": false
      }
    ]
  },
  {
    "id": "lib:template:component-table-column",
    "definitionId": "lib:definition:type-Column",
    "children": [
      "lib:template:component-table-column__name"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-table-column__name",
    "definitionId": "lib:definition:type-frame",
    "children": [
      "lib:template:component-table-column__label",
      "lib:template:component-table-column__menu"
    ],
    "props": {},
    "layout": {
      "display": "flex",
      "alignItems": "center"
    },
    "visual": {
      "width": "100%",
      "minWidth": 0
    }
  },
  {
    "id": "lib:template:component-table-column__label",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "children": "{children}"
    },
    "visual": {
      "fontWeight": 600
    }
  },
  {
    "id": "lib:template:component-table-column__menu",
    "definitionId": "lib:definition:type-Icon",
    "children": [],
    "props": {
      "iconName": "ellipsis-vertical",
      "size": "XS"
    },
    "layout": {
      "marginLeft": "6px",
      "flexShrink": "0"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-table-cell",
    "definitionId": "lib:definition:type-Cell",
    "children": [
      "lib:template:component-table-cell__text"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-table-cell__text",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "children": "{children}"
    },
    "visual": {
      "width": "100%"
    }
  },
  {
    "id": "lib:template:component-table-row",
    "definitionId": "lib:definition:type-Row",
    "children": [],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-modal",
    "definitionId": "lib:definition:type-Modal",
    "children": [],
    "props": {},
    "visual": {
      "borderWidth": "1px"
    }
  },
  {
    "id": "lib:template:component-sidenavitem",
    "definitionId": "lib:definition:type-SideNavItem",
    "children": [
      "lib:template:component-sidenavitem__content"
    ],
    "props": {
      "textValue": "Item"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-sidenavitem__content",
    "definitionId": "lib:definition:type-SideNavItemContent",
    "children": [
      "lib:template:component-sidenavitem__link",
      "lib:template:component-sidenavitem__chevron"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-sidenavitem__icon",
    "definitionId": "lib:definition:type-Icon",
    "children": [],
    "props": {
      "iconName": "{icon}",
      "size": "S"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-sidenavitem__link",
    "definitionId": "lib:definition:type-SideNavItemLink",
    "children": [
      "lib:template:component-sidenavitem__icon",
      "lib:template:component-sidenavitem__label"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-sidenavitem__label",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "children": "{label}"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-sidenavitem__chevron",
    "definitionId": "lib:definition:type-Button",
    "children": [
      "lib:template:component-sidenavitem__chevron__icon"
    ],
    "props": {
      "slot": "chevron",
      "size": "S",
      "children": ""
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-sidenavitem__chevron__icon",
    "definitionId": "lib:definition:type-Icon",
    "children": [],
    "props": {
      "iconName": "chevron-right",
      "size": "XS"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-sidenav",
    "definitionId": "lib:definition:type-SideNav",
    "children": [
      "lib:template:component-sidenav__item-1",
      "lib:template:component-sidenav__item-2",
      "lib:template:component-sidenav__item-3"
    ],
    "props": {
      "aria-label": "Navigation",
      "expandedKeys": [
        "item-2"
      ]
    },
    "visual": {
      "height": "100%"
    },
    "slot": {
      "name": "Items",
      "required": false
    }
  },
  {
    "id": "lib:template:component-sidenav__item-1",
    "definitionId": "lib:definition:origin-component-sidenavitem",
    "children": [],
    "props": {
      "id": "item-1",
      "textValue": "Home",
      "href": "/"
    },
    "visual": {},
    "descendantPatches": [
      {
        "templatePath": [
          "lib:template:component-sidenavitem",
          "lib:template:component-sidenavitem__content",
          "lib:template:component-sidenavitem__link",
          "lib:template:component-sidenavitem__icon"
        ],
        "props": {
          "iconName": "house"
        }
      },
      {
        "templatePath": [
          "lib:template:component-sidenavitem",
          "lib:template:component-sidenavitem__content",
          "lib:template:component-sidenavitem__link",
          "lib:template:component-sidenavitem__label"
        ],
        "props": {
          "children": "Home"
        }
      }
    ]
  },
  {
    "id": "lib:template:component-sidenav__item-2",
    "definitionId": "lib:definition:origin-component-sidenavitem",
    "children": [
      "lib:template:component-sidenav__item-2-1"
    ],
    "props": {
      "id": "item-2",
      "textValue": "Guides"
    },
    "visual": {},
    "descendantPatches": [
      {
        "templatePath": [
          "lib:template:component-sidenavitem",
          "lib:template:component-sidenavitem__content",
          "lib:template:component-sidenavitem__link",
          "lib:template:component-sidenavitem__icon"
        ],
        "props": {
          "iconName": "book-open"
        }
      },
      {
        "templatePath": [
          "lib:template:component-sidenavitem",
          "lib:template:component-sidenavitem__content",
          "lib:template:component-sidenavitem__link",
          "lib:template:component-sidenavitem__label"
        ],
        "props": {
          "children": "Guides"
        }
      }
    ]
  },
  {
    "id": "lib:template:component-sidenav__item-2-1",
    "definitionId": "lib:definition:origin-component-sidenavitem",
    "children": [],
    "props": {
      "id": "item-2-1",
      "textValue": "Getting started",
      "href": "/guides/getting-started"
    },
    "visual": {},
    "descendantPatches": [
      {
        "templatePath": [
          "lib:template:component-sidenavitem",
          "lib:template:component-sidenavitem__content",
          "lib:template:component-sidenavitem__link",
          "lib:template:component-sidenavitem__label"
        ],
        "props": {
          "children": "Getting started"
        }
      }
    ]
  },
  {
    "id": "lib:template:component-sidenav__item-3",
    "definitionId": "lib:definition:origin-component-sidenavitem",
    "children": [],
    "props": {
      "id": "item-3",
      "textValue": "Settings",
      "href": "/settings"
    },
    "visual": {},
    "descendantPatches": [
      {
        "templatePath": [
          "lib:template:component-sidenavitem",
          "lib:template:component-sidenavitem__content",
          "lib:template:component-sidenavitem__link",
          "lib:template:component-sidenavitem__icon"
        ],
        "props": {
          "iconName": "settings"
        }
      },
      {
        "templatePath": [
          "lib:template:component-sidenavitem",
          "lib:template:component-sidenavitem__content",
          "lib:template:component-sidenavitem__link",
          "lib:template:component-sidenavitem__label"
        ],
        "props": {
          "children": "Settings"
        }
      }
    ]
  },
  {
    "id": "lib:template:component-sidenavpanel",
    "definitionId": "lib:definition:type-SideNavPanel",
    "children": [
      "lib:template:component-sidenavpanel__content",
      "lib:template:component-sidenavpanel__footer"
    ],
    "props": {
      "aria-label": "Side navigation"
    },
    "visual": {
      "width": "240px"
    }
  },
  {
    "id": "lib:template:component-sidenavpanel__content",
    "definitionId": "lib:definition:type-frame",
    "slot": {
      "name": "Content",
      "required": false
    },
    "children": [
      "lib:template:component-sidenavpanel__nav"
    ],
    "props": {},
    "visual": {
      "minHeight": 0
    },
    "layout": {
      "display": "flex",
      "flexDirection": "column",
      "flexGrow": "1",
      "flexShrink": "1"
    }
  },
  {
    "id": "lib:template:component-sidenavpanel__footer",
    "definitionId": "lib:definition:type-frame",
    "children": [
      "lib:template:component-sidenavpanel__collapse"
    ],
    "props": {},
    "visual": {},
    "layout": {
      "display": "flex",
      "flexGrow": "0",
      "flexShrink": "0",
      "marginTop": "4px",
      "marginBottom": "4px",
      "marginLeft": "4px"
    }
  },
  {
    "id": "lib:template:component-sidenavpanel__nav",
    "definitionId": "lib:definition:origin-component-sidenav",
    "children": [
      "lib:template:component-sidenavpanel__item-1",
      "lib:template:component-sidenavpanel__item-2",
      "lib:template:component-sidenavpanel__item-3"
    ],
    "props": {},
    "visual": {},
    "slotFills": [
      {
        "templatePath": [
          "lib:template:component-sidenav"
        ],
        "childIds": [
          "lib:template:component-sidenavpanel__item-1",
          "lib:template:component-sidenavpanel__item-2",
          "lib:template:component-sidenavpanel__item-3"
        ]
      }
    ]
  },
  {
    "id": "lib:template:component-sidenavpanel__item-1",
    "definitionId": "lib:definition:origin-component-sidenavitem",
    "children": [],
    "props": {
      "id": "item-1",
      "textValue": "Home",
      "href": "/"
    },
    "visual": {},
    "descendantPatches": [
      {
        "templatePath": [
          "lib:template:component-sidenavitem",
          "lib:template:component-sidenavitem__content",
          "lib:template:component-sidenavitem__link",
          "lib:template:component-sidenavitem__icon"
        ],
        "props": {
          "iconName": "house"
        }
      },
      {
        "templatePath": [
          "lib:template:component-sidenavitem",
          "lib:template:component-sidenavitem__content",
          "lib:template:component-sidenavitem__link",
          "lib:template:component-sidenavitem__label"
        ],
        "props": {
          "children": "Home"
        }
      }
    ]
  },
  {
    "id": "lib:template:component-sidenavpanel__item-2",
    "definitionId": "lib:definition:origin-component-sidenavitem",
    "children": [
      "lib:template:component-sidenavpanel__item-2-1"
    ],
    "props": {
      "id": "item-2",
      "textValue": "Guides"
    },
    "visual": {},
    "descendantPatches": [
      {
        "templatePath": [
          "lib:template:component-sidenavitem",
          "lib:template:component-sidenavitem__content",
          "lib:template:component-sidenavitem__link",
          "lib:template:component-sidenavitem__icon"
        ],
        "props": {
          "iconName": "book-open"
        }
      },
      {
        "templatePath": [
          "lib:template:component-sidenavitem",
          "lib:template:component-sidenavitem__content",
          "lib:template:component-sidenavitem__link",
          "lib:template:component-sidenavitem__label"
        ],
        "props": {
          "children": "Guides"
        }
      }
    ]
  },
  {
    "id": "lib:template:component-sidenavpanel__item-2-1",
    "definitionId": "lib:definition:origin-component-sidenavitem",
    "children": [],
    "props": {
      "id": "item-2-1",
      "textValue": "Getting started",
      "href": "/guides/getting-started"
    },
    "visual": {},
    "descendantPatches": [
      {
        "templatePath": [
          "lib:template:component-sidenavitem",
          "lib:template:component-sidenavitem__content",
          "lib:template:component-sidenavitem__link",
          "lib:template:component-sidenavitem__label"
        ],
        "props": {
          "children": "Getting started"
        }
      }
    ]
  },
  {
    "id": "lib:template:component-sidenavpanel__item-3",
    "definitionId": "lib:definition:origin-component-sidenavitem",
    "children": [],
    "props": {
      "id": "item-3",
      "textValue": "Settings",
      "href": "/settings"
    },
    "visual": {},
    "descendantPatches": [
      {
        "templatePath": [
          "lib:template:component-sidenavitem",
          "lib:template:component-sidenavitem__content",
          "lib:template:component-sidenavitem__link",
          "lib:template:component-sidenavitem__icon"
        ],
        "props": {
          "iconName": "settings"
        }
      },
      {
        "templatePath": [
          "lib:template:component-sidenavitem",
          "lib:template:component-sidenavitem__content",
          "lib:template:component-sidenavitem__link",
          "lib:template:component-sidenavitem__label"
        ],
        "props": {
          "children": "Settings"
        }
      }
    ]
  },
  {
    "id": "lib:template:component-sidenavpanel__collapse",
    "definitionId": "lib:definition:origin-component-actionbutton",
    "children": [],
    "props": {
      "slot": "collapse",
      "isQuiet": true,
      "icon": "panel-left",
      "label": ""
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-sidenavitem--current",
    "definitionId": "lib:definition:origin-component-sidenavitem",
    "children": [],
    "props": {},
    "visual": {},
    "displayState": "current"
  },
  {
    "id": "lib:template:component-sidenavitem--disabled",
    "definitionId": "lib:definition:origin-component-sidenavitem",
    "children": [],
    "props": {},
    "visual": {},
    "displayState": "disabled"
  },
  {
    "id": "lib:template:component-sidenavpanel--collapsed",
    "definitionId": "lib:definition:origin-component-sidenavpanel",
    "children": [],
    "props": {},
    "visual": {},
    "displayState": "collapsed"
  },
  {
    "id": "lib:template:component-previewtrigger",
    "definitionId": "lib:definition:type-PreviewTrigger",
    "children": [
      "lib:template:component-previewtrigger__trigger",
      "lib:template:component-previewtrigger__overlay"
    ],
    "props": {
      "delay": "{delay}",
      "closeDelay": "{closeDelay}",
      "isDisabled": "{isDisabled}"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-previewtrigger__trigger",
    "definitionId": "lib:definition:origin-component-button",
    "children": [],
    "props": {
      "label": "Preview"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-previewtrigger__overlay",
    "definitionId": "lib:definition:type-Popover",
    "children": [
      "lib:template:component-previewtrigger__arrow",
      "lib:template:component-previewtrigger__content-region"
    ],
    "props": {
      "size": "{size}",
      "placement": "{placement}",
      "offset": "{offset}",
      "crossOffset": "{crossOffset}",
      "shouldFlip": "{shouldFlip}",
      "containerPadding": "{containerPadding}"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-previewtrigger__content-region",
    "definitionId": "lib:definition:type-frame",
    "slot": {
      "name": "content",
      "required": false
    },
    "children": [
      "lib:template:component-previewtrigger__1",
      "lib:template:component-previewtrigger__2"
    ],
    "props": {},
    "visual": {},
    "layout": {
      "display": "flex",
      "flexDirection": "column",
      "rowGap": "12px",
      "columnGap": "0"
    }
  },
  {
    "id": "lib:template:component-previewtrigger__arrow",
    "definitionId": "lib:definition:type-OverlayArrow",
    "children": [],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-previewtrigger__1",
    "definitionId": "lib:definition:origin-component-heading",
    "children": [],
    "props": {
      "children": "Preview",
      "size": "S"
    },
    "visual": {},
    "layout": {
      "display": "block"
    }
  },
  {
    "id": "lib:template:component-previewtrigger__2",
    "definitionId": "lib:definition:origin-component-description",
    "children": [],
    "props": {
      "children": "Interactive preview content.",
      "size": "S"
    },
    "visual": {},
    "layout": {
      "display": "block"
    }
  },
  {
    "id": "lib:template:component-sheet",
    "definitionId": "lib:definition:type-SheetTrigger",
    "children": [
      "lib:template:component-sheet__trigger",
      "lib:template:component-sheet__overlay"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-sheet__trigger",
    "definitionId": "lib:definition:origin-component-button",
    "children": [],
    "props": {
      "label": "Open Sheet"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-sheet__overlay",
    "definitionId": "lib:definition:type-SheetOverlay",
    "children": [
      "lib:template:component-sheet__backdrop",
      "lib:template:component-sheet__sheet"
    ],
    "props": {
      "position": "{position}",
      "swipeDirection": "{swipeDirection}",
      "snapPoints": "{snapPoints}",
      "preventDismissal": "{preventDismissal}"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-sheet__backdrop",
    "definitionId": "lib:definition:type-SheetBackdrop",
    "children": [],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-sheet__sheet",
    "definitionId": "lib:definition:type-Sheet",
    "children": [
      "lib:template:component-sheet__content"
    ],
    "props": {
      "overscrollPadding": "{overscrollPadding}"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-sheet__content",
    "definitionId": "lib:definition:type-SheetContent",
    "children": [
      "lib:template:component-sheet__title",
      "lib:template:component-sheet__body",
      "lib:template:component-sheet__actions"
    ],
    "props": {
      "aria-label": "Sheet"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-sheet__title",
    "definitionId": "lib:definition:origin-component-heading",
    "children": [],
    "props": {
      "children": "Sheet",
      "slot": "title",
      "size": "S"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-sheet__body",
    "definitionId": "lib:definition:type-frame",
    "children": [
      "lib:template:component-sheet__description"
    ],
    "props": {},
    "visual": {},
    "slot": {
      "name": "content",
      "required": false
    },
    "layout": {
      "display": "flex",
      "flexDirection": "column"
    }
  },
  {
    "id": "lib:template:component-sheet__description",
    "definitionId": "lib:definition:origin-component-description",
    "children": [],
    "props": {
      "children": "Sheet content goes here.",
      "size": "S"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-sheet__actions",
    "definitionId": "lib:definition:type-ButtonGroup",
    "children": [
      "lib:template:component-sheet__close"
    ],
    "props": {
      "align": "end"
    },
    "layout": {
      "marginTop": "16px"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-sheet__close",
    "definitionId": "lib:definition:origin-component-button",
    "children": [],
    "props": {
      "label": "Close",
      "slot": "close",
      "variant": "secondary"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-tokenfield",
    "definitionId": "lib:definition:type-TokenField",
    "children": [
      "lib:template:component-tokenfield__label-row",
      "lib:template:component-tokenfield__group",
      "lib:template:component-tokenfield__description",
      "lib:template:component-tokenfield__error"
    ],
    "props": {
      "value": "{value}"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-tokenfield__label-row",
    "definitionId": "lib:definition:type-FieldLabel",
    "children": [
      "lib:template:component-tokenfield__label"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-tokenfield__label",
    "definitionId": "lib:definition:origin-component-label",
    "children": [
      "lib:template:component-tokenfield__label__label-content",
      "lib:template:component-tokenfield__label__necessity-space",
      "lib:template:component-tokenfield__label__necessity-icon",
      "lib:template:component-tokenfield__label__necessity-label"
    ],
    "props": {
      "children": "{label}"
    },
    "visual": {},
    "presentWhen": "nonEmptyText"
  },
  {
    "id": "lib:template:component-tokenfield__group",
    "definitionId": "lib:definition:type-Group",
    "children": [
      "lib:template:component-tokenfield__input"
    ],
    "props": {},
    "visual": {}
  },
  {
    "id": "lib:template:component-tokenfield__input",
    "definitionId": "lib:definition:type-TokenInput",
    "children": [
      "lib:template:component-tokenfield__token"
    ],
    "props": {
      "children": "{value}",
      "placeholder": "{placeholder}"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-tokenfield__token",
    "definitionId": "lib:definition:type-Token",
    "children": [],
    "props": {
      "children": "{tokenText}"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-tokenfield__description",
    "definitionId": "lib:definition:origin-component-description",
    "children": [],
    "props": {
      "children": "{description}",
      "slot": "description"
    },
    "visual": {},
    "presentWhen": "nonEmptyText"
  },
  {
    "id": "lib:template:component-tokenfield__error",
    "definitionId": "lib:definition:origin-component-fielderror",
    "children": [],
    "props": {
      "children": "{errorMessage}"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-tokenfield__label__label-content",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "children": "{fieldLabel}",
      "slot": "label-content"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-tokenfield__label__necessity-space",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "children": " ",
      "slot": "necessity-space"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-tokenfield__label__necessity-icon",
    "definitionId": "lib:definition:type-Icon",
    "children": [],
    "props": {
      "iconName": "s2-asterisk",
      "slot": "necessity-icon"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-tokenfield__label__necessity-label",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "children": "{necessityLabel}",
      "slot": "necessity-label"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-colorfield__1__label-content",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "children": "{fieldLabel}",
      "slot": "label-content"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-colorfield__1__necessity-icon",
    "definitionId": "lib:definition:type-Icon",
    "children": [],
    "props": {
      "iconName": "s2-asterisk",
      "slot": "necessity-icon"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-colorfield__1__necessity-label",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "children": "{necessityLabel}",
      "slot": "necessity-label"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-numberfield__1__label-content",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "children": "{fieldLabel}",
      "slot": "label-content"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-numberfield__1__necessity-icon",
    "definitionId": "lib:definition:type-Icon",
    "children": [],
    "props": {
      "iconName": "s2-asterisk",
      "slot": "necessity-icon"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-numberfield__1__necessity-label",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "children": "{necessityLabel}",
      "slot": "necessity-label"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-radiogroup__1__label-content",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "children": "{fieldLabel}",
      "slot": "label-content"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-radiogroup__1__necessity-icon",
    "definitionId": "lib:definition:type-Icon",
    "children": [],
    "props": {
      "iconName": "s2-asterisk",
      "slot": "necessity-icon"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-radiogroup__1__necessity-label",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "children": "{necessityLabel}",
      "slot": "necessity-label"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-datefield__1__label-content",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "children": "{fieldLabel}",
      "slot": "label-content"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-datefield__1__necessity-icon",
    "definitionId": "lib:definition:type-Icon",
    "children": [],
    "props": {
      "iconName": "s2-asterisk",
      "slot": "necessity-icon"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-datefield__1__necessity-label",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "children": "{necessityLabel}",
      "slot": "necessity-label"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-combobox__1__label-content",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "children": "{fieldLabel}",
      "slot": "label-content"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-combobox__1__necessity-icon",
    "definitionId": "lib:definition:type-Icon",
    "children": [],
    "props": {
      "iconName": "s2-asterisk",
      "slot": "necessity-icon"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-combobox__1__necessity-label",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "children": "{necessityLabel}",
      "slot": "necessity-label"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-timefield__1__label-content",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "children": "{fieldLabel}",
      "slot": "label-content"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-timefield__1__necessity-icon",
    "definitionId": "lib:definition:type-Icon",
    "children": [],
    "props": {
      "iconName": "s2-asterisk",
      "slot": "necessity-icon"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-timefield__1__necessity-label",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "children": "{necessityLabel}",
      "slot": "necessity-label"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-searchfield__1__label-content",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "children": "{fieldLabel}",
      "slot": "label-content"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-searchfield__1__necessity-icon",
    "definitionId": "lib:definition:type-Icon",
    "children": [],
    "props": {
      "iconName": "s2-asterisk",
      "slot": "necessity-icon"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-searchfield__1__necessity-label",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "children": "{necessityLabel}",
      "slot": "necessity-label"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-select__1__label-content",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "children": "{fieldLabel}",
      "slot": "label-content"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-select__1__necessity-icon",
    "definitionId": "lib:definition:type-Icon",
    "children": [],
    "props": {
      "iconName": "s2-asterisk",
      "slot": "necessity-icon"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-select__1__necessity-label",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "children": "{necessityLabel}",
      "slot": "necessity-label"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-checkboxgroup__1__label-content",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "children": "{fieldLabel}",
      "slot": "label-content"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-checkboxgroup__1__necessity-icon",
    "definitionId": "lib:definition:type-Icon",
    "children": [],
    "props": {
      "iconName": "s2-asterisk",
      "slot": "necessity-icon"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-checkboxgroup__1__necessity-label",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "children": "{necessityLabel}",
      "slot": "necessity-label"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-daterangepicker__1__label-content",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "children": "{fieldLabel}",
      "slot": "label-content"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-daterangepicker__1__necessity-icon",
    "definitionId": "lib:definition:type-Icon",
    "children": [],
    "props": {
      "iconName": "s2-asterisk",
      "slot": "necessity-icon"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-daterangepicker__1__necessity-label",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "children": "{necessityLabel}",
      "slot": "necessity-label"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-datepicker__1__label-content",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "children": "{fieldLabel}",
      "slot": "label-content"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-datepicker__1__necessity-icon",
    "definitionId": "lib:definition:type-Icon",
    "children": [],
    "props": {
      "iconName": "s2-asterisk",
      "slot": "necessity-icon"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-datepicker__1__necessity-label",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "children": "{necessityLabel}",
      "slot": "necessity-label"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-textarea__1__label-content",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "children": "{fieldLabel}",
      "slot": "label-content"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-textarea__1__necessity-icon",
    "definitionId": "lib:definition:type-Icon",
    "children": [],
    "props": {
      "iconName": "s2-asterisk",
      "slot": "necessity-icon"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-textarea__1__necessity-label",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "children": "{necessityLabel}",
      "slot": "necessity-label"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-textfield__1__label-content",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "children": "{fieldLabel}",
      "slot": "label-content"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-textfield__1__necessity-icon",
    "definitionId": "lib:definition:type-Icon",
    "children": [],
    "props": {
      "iconName": "s2-asterisk",
      "slot": "necessity-icon"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-textfield__1__necessity-label",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "children": "{necessityLabel}",
      "slot": "necessity-label"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-textfield__1__necessity-space",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "children": " ",
      "slot": "necessity-space"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-password-input__1__label-content",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "children": "{fieldLabel}",
      "slot": "label-content"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-password-input__1__necessity-icon",
    "definitionId": "lib:definition:type-Icon",
    "children": [],
    "props": {
      "iconName": "s2-asterisk",
      "slot": "necessity-icon"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-password-input__1__necessity-label",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "children": "{necessityLabel}",
      "slot": "necessity-label"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-password-input__1__necessity-space",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "children": " ",
      "slot": "necessity-space"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-textarea__1__necessity-space",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "children": " ",
      "slot": "necessity-space"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-numberfield__1__necessity-space",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "children": " ",
      "slot": "necessity-space"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-searchfield__1__necessity-space",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "children": " ",
      "slot": "necessity-space"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-colorfield__1__necessity-space",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "children": " ",
      "slot": "necessity-space"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-checkboxgroup__1__necessity-space",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "children": " ",
      "slot": "necessity-space"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-radiogroup__1__necessity-space",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "children": " ",
      "slot": "necessity-space"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-select__1__necessity-space",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "children": " ",
      "slot": "necessity-space"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-combobox__1__necessity-space",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "children": " ",
      "slot": "necessity-space"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-datepicker__1__necessity-space",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "children": " ",
      "slot": "necessity-space"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-daterangepicker__1__necessity-space",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "children": " ",
      "slot": "necessity-space"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-datefield__1__necessity-space",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "children": " ",
      "slot": "necessity-space"
    },
    "visual": {}
  },
  {
    "id": "lib:template:component-timefield__1__necessity-space",
    "definitionId": "lib:definition:text",
    "children": [],
    "props": {
      "children": " ",
      "slot": "necessity-space"
    },
    "visual": {}
  },
{
  "id": "lib:template:component-linkbutton",
  "definitionId": "lib:definition:type-LinkButton",
  "children": [
    "lib:template:component-linkbutton__icon",
    "lib:template:component-linkbutton__label"
  ],
  "props": {
    "variant": "primary",
    "size": "M",
    "fillStyle": "fill",
    "isDisabled": false,
    "href": "#"
  },
  "visual": {}
},
{
  "id": "lib:template:component-linkbutton__icon",
  "definitionId": "lib:definition:type-Icon",
  "children": [],
  "props": {
    "slot": "icon",
    "iconName": "{icon}"
  },
  "visual": {}
},
{
  "id": "lib:template:component-linkbutton__label",
  "definitionId": "lib:definition:text",
  "children": [],
  "props": {
    "slot": "label",
    "children": "{label}"
  },
  "presentWhen": "nonEmptyText",
  "visual": {
    "width": "fit-content"
  }
},
{
  "id": "lib:template:component-labeledvalue",
  "definitionId": "lib:definition:type-LabeledValue",
  "children": [
    "lib:template:component-labeledvalue__label-row",
    "lib:template:component-labeledvalue__value"
  ],
  "props": {
    "size": "M",
    "labelPosition": "top",
    "labelAlign": "start"
  },
  "visual": {
    "width": "100%"
  }
},
{
  "id": "lib:template:component-labeledvalue__label-row",
  "definitionId": "lib:definition:type-FieldLabel",
  "children": [
    "lib:template:component-labeledvalue__label"
  ],
  "props": {},
  "visual": {}
},
{
  "id": "lib:template:component-labeledvalue__label",
  "definitionId": "lib:definition:origin-component-label",
  "children": [],
  "props": {
    "children": "{label}",
    "size": "{size}"
  },
  "presentWhen": "nonEmptyText",
  "visual": {}
},
{
  "id": "lib:template:component-labeledvalue__value",
  "definitionId": "lib:definition:text",
  "children": [],
  "props": {
    "slot": "value",
    "children": "{formattedValue}"
  },
  "visual": {
    "width": "100%"
  }
},
  ...RANGE_SEGMENT_TEMPLATES
];
