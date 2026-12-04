import { memo } from "react";
import { OWNER_DRAWN_PART_OWNERS } from "@composition/shared";
import { Button } from "react-aria-components/Button";
import {
  ChevronRight,
  EyeOff,
  GripVertical,
  Repeat,
  Settings2,
  TriangleAlert,
} from "lucide-react";
import type { CatalogLayerNode } from "../../../catalogRuntime/layerTree";
import { ORIGIN_VIEW_NODE } from "../../../catalogRuntime/originView";
import { ACTION_ICONS } from "../../../config/actionIcons";
import { ICON_EDIT_PROPS } from "../tree/helpers";
import { IndentGuides } from "../tree/LayerTree/IndentGuides";
import { CatalogLayerIcon } from "./CatalogLayerIcon";

const DeleteIcon = ACTION_ICONS.delete;

/**
 * ADR-248 Phase 4e-4: one Layers row (same markup and classes as the old row): indent guides,
 * expand chevron, name, drag handle and delete. The page body row is neither draggable nor
 * deletable; a library template row (inside an instance) is not draggable.
 */
export const CatalogLayerItem = memo(CatalogLayerItemBody, sameLayerItemProps);

type CatalogLayerItemProps = Parameters<typeof CatalogLayerItemBody>[0];

/**
 * `memo` comparison: every prop by identity except the indent guides, which the row builds as a new
 * array on each render (it walks the parents) — by identity every visible row re-rendered on each
 * selection change. They compare by value (2026-12-02 perf: 17 rows · 3 components each per selection).
 */
export function sameLayerItemProps(
  a: CatalogLayerItemProps,
  b: CatalogLayerItemProps,
): boolean {
  for (const key of Object.keys(a) as (keyof CatalogLayerItemProps)[])
    if (key !== "activeGuides" && a[key] !== b[key]) return false;
  if (Object.keys(a).length !== Object.keys(b).length) return false;
  const ga = a.activeGuides;
  const gb = b.activeGuides;
  if (ga === gb) return true;
  if (ga.length !== gb.length) return false;
  for (let i = 0; i < ga.length; i += 1) if (ga[i] !== gb[i]) return false;
  return true;
}

function CatalogLayerItemBody({
  node,
  isSelected,
  isExpanded,
  isFocusVisible,
  activeGuides,
  selectionRegion,
  onDelete,
  onContextMenu,
  onZoomToNode,
}: {
  node: CatalogLayerNode;
  isSelected: boolean;
  isExpanded: boolean;
  isFocusVisible: boolean;
  activeGuides: readonly boolean[];
  /**
   * The row's place in a selected row's area (Framer): `head` = the selected row with rows shown
   * under it, `body` = a row under it, `tail` = the area's last row.
   */
  selectionRegion?: "head" | "body" | "tail";
  onDelete: (node: CatalogLayerNode) => void;
  /** Right click: the Canvas element menu over this row (the old Layers row's `layer-item`). */
  onContextMenu?: (node: CatalogLayerNode, event: React.MouseEvent) => void;
  onZoomToNode: (node: CatalogLayerNode) => void;
}) {
  const { depth, hasChildren, name, body } = node;
  // A node of the Components page (derived: its frames, samples and state variants) is neither
  // draggable nor deletable.
  const derived =
    node.position.target.kind === "node" &&
    node.position.target.id.startsWith(ORIGIN_VIEW_NODE);
  // An origin the project components page lists (ADR-260 — a page node itself): deletable, but
  // it stays where it is on its page (the derived page is no place to move it to).
  const onDerivedPage = !!node.parentId?.startsWith(ORIGIN_VIEW_NODE);
  const fixed =
    body ||
    derived ||
    onDerivedPage ||
    node.fixedPart ||
    node.position.target.kind !== "node";
  return (
    <div
      className={`elementItem ${isSelected ? "active" : ""} ${
        isFocusVisible ? "focused" : ""
      }${node.columnHidden ? " layer-column-hidden" : ""}`}
      data-selection-region={selectionRegion}
      onContextMenu={(event) => onContextMenu?.(node, event)}
    >
      <IndentGuides depth={depth} activeGuides={activeGuides} />
      <div className="elementItemIcon layer-disclosure">
        {hasChildren && (
          <Button
            slot="chevron"
            className="layer-expand-button"
            aria-label={`${isExpanded ? "Collapse" : "Expand"} ${name}`}
          >
            <ChevronRight
              color={ICON_EDIT_PROPS.color}
              strokeWidth={ICON_EDIT_PROPS.stroke}
              size={ICON_EDIT_PROPS.size}
              data-chevron="true"
              aria-hidden="true"
            />
          </Button>
        )}
      </div>
      <div
        className="elementItemIcon layer-node-icon"
        onDoubleClick={(event) => {
          event.stopPropagation();
          onZoomToNode(node);
        }}
      >
        <CatalogLayerIcon node={node} />
        {node.role && (
          <span
            className={`editing-semantics-dot editing-semantics-dot--${node.role}`}
            aria-label={node.role === "origin" ? "Origin" : "Instance"}
            title={node.role === "origin" ? "Origin" : "Instance"}
          />
        )}
      </div>
      <div className="elementItemLabel">
        {/* ADR-310 Decision 3: the rows' template of a bound list — repeated per data row. */}
        {node.repeat && (
          <Repeat
            className="layer-repeat-icon"
            size={12}
            strokeWidth={ICON_EDIT_PROPS.stroke}
            aria-label="Repeats per data row"
          />
        )}
        <span className="elementItemLabelText">{name}</span>
        {/* ADR-315: a Table's hidden column — kept here to select, not drawn on the Canvas. */}
        {node.columnHidden && (
          <EyeOff
            className="layer-hidden-icon"
            size={12}
            strokeWidth={ICON_EDIT_PROPS.stroke}
            role="img"
            aria-label="Hidden column"
          >
            <title>Hidden column</title>
          </EyeOff>
        )}
        {node.repeat?.count !== undefined && (
          <span className="layer-repeat-count" translate="no">
            × {node.repeat.count}
          </span>
        )}
        {node.repeat?.keyConflicts && (
          <TriangleAlert
            className="layer-repeat-conflict"
            size={12}
            strokeWidth={ICON_EDIT_PROPS.stroke}
            role="img"
            aria-label={`Rows share a fixed item's key: ${node.repeat.keyConflicts.join(", ")}`}
          >
            <title>
              {`Rows share a fixed item's key: ${node.repeat.keyConflicts.join(", ")}`}
            </title>
          </TriangleAlert>
        )}
        {node.slot && (
          <span
            className="layer-slot-role"
            title={`Slot: ${node.slot}`}
            aria-label={`Slot ${node.slot}`}
          >
            {node.slot}
          </span>
        )}
      </div>
      <div className="elementItemActions">
        <Button
          slot="drag"
          className={`iconButton layer-drag-handle${
            fixed ? " layer-drag-handle--hidden" : ""
          }`}
          aria-label={`Drag ${name}`}
          aria-hidden={fixed}
          isDisabled={fixed}
        >
          <GripVertical
            color={ICON_EDIT_PROPS.color}
            strokeWidth={ICON_EDIT_PROPS.stroke}
            size={ICON_EDIT_PROPS.size}
          />
        </Button>
        {body && (
          <Button className="iconButton" aria-label="Settings">
            <Settings2
              color={ICON_EDIT_PROPS.color}
              strokeWidth={ICON_EDIT_PROPS.stroke}
              size={ICON_EDIT_PROPS.size}
            />
          </Button>
        )}
        {/* A part the owner draws (toggle indicator, TreeItem chevron) is the owner's own RAC element — not removable (`removeTargets`). */}
        {!body &&
          !derived &&
          !node.keptOrigin &&
          !node.fixedPart &&
          !node.emptyState &&
          !OWNER_DRAWN_PART_OWNERS[node.typeName] && (
            <Button
              className="iconButton"
              aria-label={`Delete ${node.typeName}`}
              onPress={() => onDelete(node)}
            >
              <DeleteIcon
                color={ICON_EDIT_PROPS.color}
                strokeWidth={ICON_EDIT_PROPS.stroke}
                size={ICON_EDIT_PROPS.size}
              />
            </Button>
          )}
      </div>
    </div>
  );
}
