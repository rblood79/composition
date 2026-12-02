import type { CatalogGraph } from "../../document/graph";
import type { CatalogEntry, NodeEntry, NodeId } from "../../document/types";
import type { CatalogOperation } from "../../transactions/transaction";
import type { Rng } from "./rng";

/**
 * Random operations over the current graph: valid edits (move · insert · delete subtree · field
 * writes · descendant overrides) mixed with edits the validator must refuse (double ownership,
 * cycles, orphans, dangling references, unknown keys). A transaction is 1–4 of them.
 */
let fresh = 0;

const nodesOf = (graph: CatalogGraph) =>
  Object.values(graph.exportDocument().entries).filter(
    (entry): entry is NodeEntry => entry.kind === "node",
  );

function ownersOf(graph: CatalogGraph): CatalogEntry[] {
  return Object.values(graph.exportDocument().entries).filter(
    (entry) => entry.kind === "page" || entry.kind === "node",
  );
}

const childrenOf = (entry: CatalogEntry): NodeId[] =>
  "children" in entry && Array.isArray(entry.children)
    ? [...(entry.children as NodeId[])]
    : [];

const withChildren = (entry: CatalogEntry, children: NodeId[]) =>
  ({ ...entry, children }) as CatalogEntry;

function descendants(graph: CatalogGraph, id: string): string[] {
  const out: string[] = [];
  const stack = [id];
  while (stack.length) {
    const next = stack.pop()!;
    out.push(next);
    const entry = graph.getEntry(next);
    if (entry) stack.push(...childrenOf(entry));
  }
  return out;
}

const VISUAL_KEYS = [
  "color",
  "backgroundColor",
  "fontSize",
  "opacity",
  "width",
];
const PROP_KEYS = [
  "children",
  "children",
  "label",
  "constructor",
  "toString",
  "__proto__",
];
const TOKEN_WRITE = {
  kind: "set",
  value: { kind: "token", tokenId: "project:token:brand" },
} as const;

export interface GeneratorOptions {
  /**
   * Include the known open undo hazard (finding F2 in README.md): more than one op on the same
   * entry in one transaction. (Keys named after `Object.prototype` members — F1, fixed — are
   * always generated.)
   */
  readonly knownHazards: boolean;
}

export function randomOp(
  graph: CatalogGraph,
  r: Rng,
  options: GeneratorOptions = { knownHazards: true },
): CatalogOperation[] {
  const nodes = nodesOf(graph);
  const owners = ownersOf(graph);
  if (!nodes.length) return [];
  const n = r.pick(nodes);
  const owner = graph.ownerOf(n.id);
  const ownerEntry = owner ? graph.getEntry(owner) : undefined;
  switch (r.int(16)) {
    case 0:
    case 1: {
      // Move n to another owner (or reorder in the same one).
      const target = r.pick(owners);
      if (!ownerEntry) return [];
      if (target.id === ownerEntry.id) {
        const list = childrenOf(ownerEntry).filter((id) => id !== n.id);
        list.splice(r.int(list.length + 1), 0, n.id);
        return [{ kind: "put", entry: withChildren(ownerEntry, list) }];
      }
      const list = childrenOf(graph.getEntry(target.id)!);
      list.splice(r.int(list.length + 1), 0, n.id);
      return [
        {
          kind: "put",
          entry: withChildren(
            ownerEntry,
            childrenOf(ownerEntry).filter((id) => id !== n.id),
          ),
        },
        { kind: "put", entry: withChildren(target, list) },
      ];
    }
    case 2: {
      // Insert a new node under a random owner.
      const target = r.pick(owners);
      const id = `project:node:fresh${++fresh}` as NodeId;
      const definitionId = r.pick([
        "lib:definition:box",
        "lib:definition:text",
        "lib:definition:card",
        "project:definition:tile",
      ] as const);
      const list = childrenOf(target);
      list.splice(r.int(list.length + 1), 0, id);
      return [
        {
          kind: "put",
          entry: {
            kind: "node",
            id,
            definitionId,
            children: [],
            props: {},
            visual: {},
            sizing: {},
            descendantOverrides: [],
          },
        },
        { kind: "put", entry: withChildren(target, list) },
      ];
    }
    case 3: {
      // Delete n's subtree (valid when nothing else references it).
      if (!ownerEntry) return [{ kind: "remove", id: n.id }];
      return [
        {
          kind: "put",
          entry: withChildren(
            ownerEntry,
            childrenOf(ownerEntry).filter((id) => id !== n.id),
          ),
        },
        ...descendants(graph, n.id).map(
          (id) => ({ kind: "remove", id }) as CatalogOperation,
        ),
      ];
    }
    case 4: {
      // Invalid on purpose: orphan (remove n only) / double ownership / cycle.
      const mode = r.int(3);
      if (mode === 0) return [{ kind: "remove", id: n.id }];
      const target =
        mode === 1
          ? r.pick(owners)
          : graph.getEntry(r.pick(descendants(graph, n.id)))!;
      return [
        {
          kind: "put",
          entry: withChildren(target, [...childrenOf(target), n.id]),
        },
      ];
    }
    case 5:
      return [
        {
          kind: "patchNodeProp",
          id: n.id,
          key: r.pick(PROP_KEYS),
          write: r.chance(0.3)
            ? { kind: "remove" }
            : { kind: "set", value: r.pick(["a", "bb", "", 3]) },
        },
      ];
    case 6:
    case 7:
      return [
        {
          kind: "patchNodeVisual",
          id: n.id,
          key: r.pick(VISUAL_KEYS) as never,
          write: r.pick([
            { kind: "remove" },
            { kind: "mask" },
            { kind: "set", value: "#123456" },
            { kind: "set", value: 12 },
            TOKEN_WRITE,
          ] as const) as never,
          ...(r.chance(0.4)
            ? { breakpoint: r.pick(["tablet", "mobile"] as const) }
            : {}),
        },
      ];
    case 8:
      return [
        {
          kind: "patchNodeSizing",
          id: n.id,
          key: r.pick(["width", "height", "minWidth"]) as never,
          write: r.pick([
            { kind: "remove" },
            { kind: "set", value: 10 },
            { kind: "set", value: null },
          ] as const) as never,
          ...(r.chance(0.3) ? { breakpoint: "mobile" as const } : {}),
        },
      ];
    case 9:
      return [
        {
          kind: "patchNodeLayout",
          id: n.id,
          key: r.pick(["display", "gap", "flexDirection"]) as never,
          write: r.pick([
            { kind: "remove" },
            { kind: "set", value: "flex" },
            { kind: "set", value: 4 },
          ] as const) as never,
          ...(r.chance(0.3) ? { breakpoint: "tablet" as const } : {}),
        },
      ];
    case 10:
      return [
        {
          kind: "setNodeField",
          id: n.id,
          field: r.pick(["name", "metadata", "visibility"] as const),
          value: r.pick([undefined, "Named", { htmlId: "dup" }]) as never,
        } as CatalogOperation,
      ];
    case 11: {
      // Descendant patch on an instance (valid for tile instances, else refused).
      return [
        {
          kind: "upsertDescendant",
          id: n.id,
          override: {
            kind: "patch",
            address: {
              instances: [n.id],
              templatePath: r.pick([
                ["project:node:tileRoot", "project:node:tileText"],
                ["project:node:tileRoot"],
                ["lib:template:cardRoot", "lib:template:cardText"],
              ]) as never,
            },
            props: { children: { kind: "set", value: r.pick(["x", "y"]) } },
          } as never,
        },
      ];
    }
    case 12:
      return n.descendantOverrides.length
        ? [
            {
              kind: "removeDescendant",
              id: n.id,
              address: r.pick(n.descendantOverrides).address,
            },
          ]
        : [];
    case 13: {
      // Remove a referenced non-node entry, with or without its project list.
      const victim = r.pick<CatalogEntry["id"]>([
        "project:token:brand",
        "project:stateVariable:open",
        "project:interaction:go",
      ]);
      const project = graph.getEntry(graph.projectId) as Extract<
        CatalogEntry,
        { kind: "project" }
      >;
      if (!graph.getEntry(victim)) return [];
      const ops: CatalogOperation[] = [{ kind: "remove", id: victim }];
      if (r.chance(0.6))
        ops.unshift({
          kind: "put",
          entry: {
            ...project,
            tokenIds: project.tokenIds.filter((id) => id !== victim),
            stateVariableIds: project.stateVariableIds.filter(
              (id) => id !== victim,
            ),
            interactionIds: project.interactionIds.filter(
              (id) => id !== victim,
            ),
          },
        });
      return ops;
    }
    case 14:
      return [{ kind: "setNodeBinding", id: n.id, binding: undefined }];
    default: {
      // Retarget the interaction to n (valid when n is a page node).
      const interaction = graph.getEntry("project:interaction:go");
      if (interaction?.kind !== "interaction") return [];
      return [
        {
          kind: "put",
          entry: {
            ...interaction,
            ownerId: r.chance(0.5) ? n.id : interaction.ownerId,
            actions: [
              {
                opcode: "capability",
                target: { nodeId: n.id },
                capabilityId: "selectItem",
              },
            ],
          } as CatalogEntry,
        },
      ];
    }
  }
}

/** The entry an op writes. */
const targetOf = (op: CatalogOperation) =>
  op.kind === "put" ? op.entry.id : op.id;

export function randomTransaction(
  graph: CatalogGraph,
  r: Rng,
  options: GeneratorOptions = { knownHazards: true },
): CatalogOperation[] {
  const ops: CatalogOperation[] = [];
  const count = 1 + r.int(r.chance(0.7) ? 1 : 4);
  for (let i = 0; i < count; i++) {
    const next = randomOp(graph, r, options);
    // (Without the hazards: one op per entry — the staged state of every entry is its final one.)
    if (
      !options.knownHazards &&
      next.some((op) => ops.some((prior) => targetOf(prior) === targetOf(op)))
    )
      continue;
    ops.push(...next);
  }
  return ops;
}
