import {
  ArchiveRestore,
  Database,
  File,
  LayoutTemplate,
  Minus,
  Move,
  Pencil,
  Sparkles,
  SwatchBook,
  Variable,
  Workflow,
  type LucideIcon,
} from "lucide-react";
import { ACTION_ICONS } from "../../config/actionIcons";

type IconKind =
  | "add"
  | "remove"
  | "edit"
  | "move"
  | "group"
  | "ungroup"
  | "component"
  | "page"
  | "pagePosition"
  | "layout"
  | "theme"
  | "variable"
  | "interaction"
  | "slot"
  | "data"
  | "guide"
  | "ai";

/** The old History panel's icon vocabulary (entry type → tool icon), per catalog label family. */
const ICONS: Record<IconKind, LucideIcon> = {
  add: ACTION_ICONS.add,
  remove: Minus,
  edit: Pencil,
  move: Move,
  group: ACTION_ICONS.group,
  ungroup: ACTION_ICONS.ungroup,
  component: ACTION_ICONS.component,
  page: File,
  pagePosition: LayoutTemplate,
  layout: LayoutTemplate,
  theme: SwatchBook,
  variable: Variable,
  interaction: Workflow,
  slot: ArchiveRestore,
  data: Database,
  guide: ACTION_ICONS.toggleRulers,
  ai: Sparkles,
};

/**
 * Every label a catalog history entry can carry (the commands' defaults and the labels the
 * Builder passes — `catalogRuntime`, panels, the AI host) → its `history.labels.*` key and icon
 * family. A label not listed (a data change, already localized by its recorder; a model-written
 * proposal) shows as written with the edit icon.
 */
const LABELS: Readonly<Record<string, readonly [string, IconKind]>> = {
  Insert: ["insert", "add"],
  Edit: ["edit", "edit"],
  "Edit items": ["editItems", "edit"],
  Move: ["move", "move"],
  "Move to slot": ["moveToSlot", "move"],
  Delete: ["delete", "remove"],
  Duplicate: ["duplicate", "add"],
  Paste: ["paste", "add"],
  Group: ["group", "group"],
  Ungroup: ["ungroup", "ungroup"],
  Detach: ["detach", "component"],
  "Create component": ["createComponent", "component"],
  "Dissolve component": ["dissolveComponent", "component"],
  "Delete component": ["dissolveComponent", "component"],
  "Duplicate component": ["duplicateComponent", "component"],
  "Edit component default": ["editComponentDefault", "component"],
  "Unlock origin": ["unlockOrigin", "component"],
  "Reset origin": ["resetOrigin", "component"],
  "Reset origins": ["resetOrigins", "component"],
  "Unlock library": ["unlockLibrary", "component"],
  "Lock library": ["lockLibrary", "component"],
  "Add page": ["addPage", "page"],
  "Edit page": ["editPage", "page"],
  "Reorder pages": ["reorderPages", "page"],
  "Delete page": ["deletePage", "page"],
  "Duplicate page": ["duplicatePage", "page"],
  "Move page": ["movePage", "pagePosition"],
  "Align pages": ["alignPages", "pagePosition"],
  "Rename page": ["renamePage", "page"],
  "Page route": ["pageRoute", "page"],
  "Parent page": ["parentPage", "page"],
  "Update route": ["updateRoute", "page"],
  "Page layout": ["pageLayout", "pagePosition"],
  "Toast placement": ["toastPlacement", "page"],
  "Toast shape": ["toastShape", "page"],
  "Add layout": ["addLayout", "layout"],
  "Delete layout": ["deleteLayout", "layout"],
  "Rename layout": ["renameLayout", "layout"],
  "Apply layout preset": ["applyLayoutPreset", "layout"],
  "Layout slot": ["layoutSlot", "layout"],
  Rename: ["rename", "edit"],
  "Rename component": ["renameComponent", "component"],
  "Add theme": ["addTheme", "theme"],
  "Duplicate theme": ["duplicateTheme", "theme"],
  "Delete theme": ["deleteTheme", "theme"],
  "Edit theme": ["editTheme", "theme"],
  "Switch theme": ["switchTheme", "theme"],
  "Edit token": ["editToken", "theme"],
  "Add design system": ["addDesignSystem", "theme"],
  "Edit design system": ["editDesignSystem", "theme"],
  "Delete design system": ["deleteDesignSystem", "theme"],
  "Add view": ["addView", "data"],
  "Edit view": ["editView", "data"],
  "Delete view": ["deleteView", "data"],
  "Share view": ["shareView", "data"],
  "Add collection": ["addCollection", "data"],
  "Edit collection": ["editCollection", "data"],
  "Delete collection": ["deleteCollection", "data"],
  "Edit API": ["editApi", "data"],
  "Delete API": ["deleteApi", "data"],
  "Edit API server": ["editApiServer", "data"],
  "Delete API server": ["deleteApiServer", "data"],
  "Site settings": ["siteSettings", "page"],
  "Edit typography": ["editTypography", "theme"],
  "Add variable": ["addVariable", "variable"],
  "Rename variable": ["renameVariable", "variable"],
  "Name state": ["nameState", "variable"],
  "Edit variable": ["editVariable", "variable"],
  "Delete variable": ["deleteVariable", "variable"],
  "Move variable to page": ["moveVariableToPage", "variable"],
  "Add interaction": ["addInteraction", "interaction"],
  "Edit interaction": ["editInteraction", "interaction"],
  "Edit interactions": ["editInteractions", "interaction"],
  "Delete interaction": ["deleteInteraction", "interaction"],
  "Add item": ["addItem", "add"],
  "Add column": ["addColumn", "add"],
  "Add row": ["addRow", "add"],
  "Edit size": ["editSize", "edit"],
  Resize: ["resize", "edit"],
  Ratio: ["ratio", "edit"],
  Fill: ["fill", "edit"],
  "Edit properties": ["editProperties", "edit"],
  "Edit id": ["editId", "edit"],
  Reset: ["reset", "edit"],
  "Edit slot": ["editSlot", "slot"],
  "Remove slot": ["removeSlot", "slot"],
  "Fill slot": ["fillSlot", "slot"],
  "Restore slot content": ["restoreSlotContent", "slot"],
  "Remove from slot": ["removeFromSlot", "slot"],
  Padding: ["padding", "edit"],
  Gap: ["gap", "edit"],
  Reorder: ["reorder", "move"],
  "Edit text": ["editText", "edit"],
  "Bind data": ["bindData", "data"],
  "Unbind data": ["unbindData", "data"],
  "Show item part": ["showItemPart", "edit"],
  "Hide item part": ["hideItemPart", "edit"],
  "Absolute position": ["absolutePosition", "move"],
  "Flow position": ["flowPosition", "move"],
  Align: ["align", "move"],
  Distribute: ["distribute", "move"],
  "Add element": ["addElement", "add"],
  "Edit item field": ["editCardField", "edit"],
  "Button icon": ["buttonIcon", "edit"],
  "Remove button icon": ["removeButtonIcon", "edit"],
  "Button label": ["buttonLabel", "edit"],
  "Add guide": ["addGuide", "guide"],
  "Delete guide": ["deleteGuide", "guide"],
  "Move guide": ["moveGuide", "guide"],
  "Edit style": ["editStyle", "edit"],
  "Reset fill": ["resetFill", "edit"],
  "Reset style": ["resetStyle", "edit"],
  "Add override": ["addOverride", "edit"],
  "Remove override": ["removeOverride", "edit"],
  Show: ["show", "edit"],
  Hide: ["hide", "edit"],
  "Edit column span": ["editColumnSpan", "edit"],
  "Show when": ["showWhen", "edit"],
  "Create property": ["createProperty", "component"],
  "Apply property": ["applyProperty", "component"],
  "Detach property": ["detachProperty", "component"],
  "Rename property": ["renameProperty", "component"],
  "Delete property": ["deleteProperty", "component"],
  "Preferred components": ["preferredComponents", "slot"],
  "Push changes to component": ["pushChanges", "component"],
  "Reset all changes": ["resetAllChanges", "component"],
  "Reset override": ["resetOverride", "component"],
  "Reset swap": ["resetSwap", "component"],
  "Set instance property": ["setInstanceProperty", "component"],
  "Swap instance": ["swapInstance", "component"],
  "Edit data": ["editData", "data"],
  "AI: edit": ["aiEdit", "ai"],
  "AI: delete": ["aiDelete", "ai"],
  "AI: interaction": ["aiInteraction", "ai"],
  "AI: clip": ["aiClip", "ai"],
  "AI: component": ["aiComponent", "ai"],
  "AI: fill": ["aiFill", "ai"],
  "AI: slot": ["aiSlot", "ai"],
  "AI: style": ["aiStyle", "ai"],
  "Add API": ["addApi", "data"],
  "Add column chooser": ["addColumnChooser", "add"],
  "Add content": ["addContent", "add"],
  "Add detail row": ["addDetailRow", "add"],
  "Add filter bar": ["addFilterBar", "add"],
  "Add filter": ["addFilter", "add"],
  "Add or filter": ["addOrFilter", "add"],
  "Add search": ["addSearch", "add"],
  "Add totals row": ["addTotalsRow", "add"],
  Arrange: ["arrange", "move"],
  Bind: ["bindData", "data"],
  "Calendar header": ["calendarHeader", "edit"],
  "Calendar heading": ["calendarHeading", "edit"],
  "Calendar month and year pickers": ["calendarMonthAndYearPickers", "edit"],
  "Calendar picker": ["calendarPicker", "edit"],
  "Cell display": ["cellDisplay", "edit"],
  "Close empty rows": ["closeEmptyRows", "edit"],
  Code: ["editCode", "edit"],
  "Connect column chooser": ["connectColumnChooser", "data"],
  "Connect data file": ["connectDataFile", "data"],
  "Connect filter bar": ["connectFilterBar", "data"],
  "Connect pagination": ["connectPagination", "data"],
  "Contextual help": ["contextualHelp", "edit"],
  "Create components page": ["createComponentsPage", "page"],
  "Disconnect column chooser": ["disconnectColumnChooser", "data"],
  "Disconnect filter bar": ["disconnectFilterBar", "data"],
  "Disconnect pagination": ["disconnectPagination", "data"],
  "Edit accent": ["editAccent", "theme"],
  "Edit code": ["editCode", "edit"],
  "Edit drag and drop": ["editDragAndDrop", "interaction"],
  "Edit events": ["editEvents", "interaction"],
  "Edit filter": ["editFilter", "edit"],
  "Edit formula": ["editFormula", "data"],
  "Edit grid": ["editGrid", "edit"],
  "Edit icon size": ["editIconSize", "edit"],
  "Edit option selection": ["editOptionSelection", "edit"],
  "Edit property": ["editProperty", "edit"],
  Items: ["editItems", "edit"],
  "Make column editable": ["makeColumnEditable", "edit"],
  "Make column read-only": ["makeColumnReadOnly", "edit"],
  "Page item": ["pageItem", "page"],
  "Page settings": ["pageSettings", "page"],
  "Pages row template": ["pagesRowTemplate", "edit"],
  Position: ["position", "move"],
  Prefix: ["prefix", "edit"],
  "Remove contextual help": ["removeContextualHelp", "remove"],
  "Remove data file": ["removeDataFile", "remove"],
  "Remove detail row": ["removeDetailRow", "remove"],
  "Remove filter": ["removeFilter", "remove"],
  "Remove prefix": ["removePrefix", "remove"],
  "Remove search": ["removeSearch", "remove"],
  "Remove totals row": ["removeTotalsRow", "remove"],
  "Remove variable": ["removeVariable", "variable"],
  "Rename column": ["renameColumn", "edit"],
  "Replace inherited rule": ["replaceInheritedRule", "interaction"],
  Routes: ["routes", "page"],
  "Row display": ["rowDisplay", "edit"],
  "Row fields": ["rowFields", "data"],
  Rules: ["editInteractions", "interaction"],
  "Set by variable": ["setByVariable", "variable"],
  "Set interaction target": ["setInteractionTarget", "interaction"],
  "Shuffle theme": ["shuffleTheme", "theme"],
  Swap: ["swap", "move"],
  "Sync components page": ["syncComponentsPage", "page"],
  "Turn inherited rule off": ["turnInheritedRuleOff", "interaction"],
  "Turn inherited rule on": ["turnInheritedRuleOn", "interaction"],
  "Turn on batch save": ["turnOnBatchSave", "data"],
  "Turn off batch save": ["turnOffBatchSave", "data"],
  "Follow sort": ["followSort", "data"],
  "Show applied condition count": ["showAppliedConditionCount", "add"],
  "Show result count": ["showResultCount", "add"],
  "Group into a list": ["groupIntoList", "data"],
  "Group into columns": ["groupIntoColumns", "data"],
  "Show referenced value": ["showReferencedValue", "add"],
  "Count referencing rows": ["countReferencingRows", "add"],
  "Use as row template": ["useAsRowTemplate", "edit"],
};

/** `AI: add Button` (the AI host's add) and `AI batch (3)` (a merged AI batch). */
const AI_ADD = /^AI: add (.+)$/;
const AI_BATCH = /^AI batch \((\d+)\)$/;

export interface CatalogHistoryEntryView {
  readonly text: string;
  readonly Icon: LucideIcon;
}

/** A history entry label as the panel shows it: localized text and its family icon. */
export function catalogHistoryEntryView(
  label: string,
  t: (key: string, params?: Record<string, string | number>) => string,
): CatalogHistoryEntryView {
  const known = LABELS[label];
  if (known)
    return { text: t(`history.labels.${known[0]}`), Icon: ICONS[known[1]] };
  const add = AI_ADD.exec(label);
  if (add)
    return {
      text: t("history.labels.aiAdd", { type: add[1] }),
      Icon: ICONS.ai,
    };
  const batch = AI_BATCH.exec(label);
  if (batch)
    return {
      text: t("history.labels.aiBatch", { count: Number(batch[1]) }),
      Icon: ICONS.ai,
    };
  return { text: label, Icon: ICONS.edit };
}

/** Every translated label key (a static check reads them against both locales). */
export const CATALOG_HISTORY_LABEL_KEYS: readonly string[] = [
  ...Object.values(LABELS).map(([key]) => `history.labels.${key}`),
  "history.labels.aiAdd",
  "history.labels.aiBatch",
];
