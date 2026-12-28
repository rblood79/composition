/**
 * ADR-284 Decision 6 — the endpoint's query format: how the data views reading its collection go
 * into the request. `suffix` names a parameter per comparison (json-server's table by default —
 * `{field}_like`), `body` sends the condition tree as JSON, `none` filters the loaded rows. The
 * views the format cannot carry whole are listed here (the format-change moment of the three
 * warnings — never silently dropped).
 */
import { endpointReadsTemplate } from "../../../../../../../packages/shared/src/collections/executeCollectionEndpoint";
import { collectionHierarchies } from "../../../../../../../packages/shared/src/collections/hierarchy";
import type { ApiEndpointDefinition } from "../../../../../../../packages/shared/src/types/collection.types";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
} from "react";
// (The file, not the `@composition/shared` barrel — the serializer stays out of the Preview's
// initial chunk: only its lazy session uses it.)
import {
  DEFAULT_QUERY_SUFFIXES,
  VIEW_LOCAL_LOAD_CAP,
  endpointUrlKeys,
  viewQueryLimits,
  type EndpointQuerySerialization,
  type SerializationWarning,
} from "../../../../../../../packages/shared/src/collections/view/serialize";
import {
  QUERY_PRESET_IDS,
  applyQueryPreset,
  queryPresetMapping,
  queryPresetParams,
  queryPresetSuggestions,
  type QueryPresetId,
} from "../../../../../../../packages/shared/src/collections/view/queryPresets";
import {
  VIEW_COMPARISONS,
  type NodeId,
  type ViewComparison,
} from "../../../../../../../packages/shared/src/catalog/document/types";
import { catalogBindingViews } from "../../../../../../../packages/shared/src/catalog/runtime/viewQuery";
import { catalogCollectionId } from "../../../../../../../packages/shared/src/catalog/runtime/dataBinding";
import type { CatalogWorkspace } from "../../../catalogRuntime/workspace";
import { catalogTargetTypeName } from "../../../catalogRuntime/interactions";
import { useOptionalI18n } from "../../../../i18n";
import { useOptionalCatalogWorkspace } from "../../../catalogRuntime/react.runtime";
import { Section } from "../../../components/panel/Section";
import { PropertySelect } from "../../../components/property/PropertySelect";
import { PropertySwitch } from "../../../components/property/PropertySwitch";
import { useDataStore } from "../../../stores/data";
import type { ApiEndpoint } from "../../../../types/builder/data.types";
import { Input } from "react-aria-components/Input";
import { isImeComposing } from "@/builder/utils/imeComposition";

type DtFn = (
  key: string,
  params?: Record<string, string | number | boolean>,
) => string;

const KINDS = ["none", "suffix", "body"] as const;
/** `between` goes as its `gte` and `lte` parameters — not a row of its own. */
const SUFFIX_ROWS = VIEW_COMPARISONS.filter((op) => op !== "between");
const FIELD = "{field}";
const SORT_STYLES = ["pair", "joined", "none"] as const;
const LIST_STYLES = ["repeat", "comma"] as const;

/** Whether a suggestion's keys are all in the format as it writes them. */
function suggestionApplied(
  format: EndpointQuerySerialization,
  patch: Partial<EndpointQuerySerialization>,
): boolean {
  return Object.entries(patch).every(
    ([key, value]) =>
      JSON.stringify((format as unknown as Record<string, unknown>)[key]) ===
      JSON.stringify(value),
  );
}

/** The views over the endpoint's collection, each with what the format cannot carry of it. */
function useViewLimits(
  workspace: CatalogWorkspace | null,
  endpoint: ApiEndpoint,
  format: EndpointQuerySerialization,
) {
  const collections = useDataStore((state) => state.collections);
  const subscribe = useCallback(
    (notify: () => void) =>
      workspace ? workspace.runtime.subscribeSteps(() => notify()) : () => {},
    [workspace],
  );
  const revision = useSyncExternalStore(subscribe, () =>
    workspace ? workspace.runtime.graph.revision : 0,
  );
  return useMemo(() => {
    void revision;
    const table = [...collections.values()].find((item) =>
      endpoint.targetCollectionId
        ? item.id === endpoint.targetCollectionId
        : item.name === endpoint.targetCollection,
    );
    if (!workspace || !table) return [];
    const graph = workspace.runtime.graph;
    const schema = table.schema.flatMap((field) =>
      field.id
        ? [
            {
              id: field.id,
              key: field.key,
              type: field.type,
              ...(field.formula ? { formula: field.formula } : {}),
            },
          ]
        : [],
    );
    const seen = new Set<string>();
    const out: { name: string; warnings: SerializationWarning[] }[] = [];
    for (const nodeId of graph.bindingsOf(catalogCollectionId(table.id))) {
      const node = graph.getEntry(nodeId as never);
      const binding = node?.kind === "node" ? node.binding : undefined;
      const queries = binding && catalogBindingViews(graph, binding);
      if (!binding || !queries) continue;
      const key = JSON.stringify(queries);
      if (seen.has(key)) continue;
      seen.add(key);
      const warnings = viewQueryLimits(
        format,
        { queries, schema },
        endpoint.method,
        endpointUrlKeys(endpoint),
      );
      const shared = binding.viewId && graph.getEntry(binding.viewId);
      // (A shared view by its name; a built-in one by its component, as the Layers name it.)
      const name =
        shared && shared.kind === "view"
          ? shared.name
          : (node?.kind === "node" && node.name) ||
            catalogTargetTypeName(graph, {
              kind: "node",
              id: nodeId as NodeId,
            }) ||
            nodeId;
      out.push({ name, warnings });
    }
    return out;
  }, [workspace, collections, endpoint, format, revision]);
}

/**
 * A table cell that saves on blur · Enter — and on unmount while focused: a tab switch removes it
 * inside React's commit, where the browser's blur is not delivered (PropertyInput has the same
 * rule). The caller's `onCommit` ignores an unchanged value.
 */
function CommitInput({
  defaultValue,
  placeholder,
  onCommit,
}: {
  defaultValue: string;
  placeholder: string;
  onCommit: (text: string) => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const editing = useRef(false);
  /** The text last handed to `onCommit` — a re-key after an Enter save does not send it again. */
  const sent = useRef(defaultValue);
  const latest = useRef(onCommit);
  useLayoutEffect(() => {
    latest.current = onCommit;
  });
  const commit = (text: string) => {
    sent.current = text;
    latest.current(text);
  };
  useEffect(() => {
    const input = ref.current;
    return () => {
      if (editing.current && input && input.value !== sent.current)
        commit(input.value);
    };
    // (Unmount only — `commit` reads refs.)
  }, []);
  return (
    <Input
      ref={ref}
      type="text"
      className="react-aria-Input"
      defaultValue={defaultValue}
      placeholder={placeholder}
      spellCheck={false}
      onFocus={() => {
        editing.current = true;
      }}
      onBlur={(event) => {
        editing.current = false;
        commit(event.target.value);
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter" && !isImeComposing(event))
          commit(event.currentTarget.value);
      }}
    />
  );
}

/** `name=value` or `name=field:value, field:value` — the top-level parameter. */
function topParamOf(text: string): EndpointQuerySerialization["childTopParam"] {
  const [name, ...rest] = text.split("=");
  const param = name?.trim();
  const value = rest.join("=").trim();
  if (!param || !value) return undefined;
  if (!value.includes(":")) return { name: param, value };
  const map: Record<string, string> = {};
  for (const part of value.split(",")) {
    const [field, ...tail] = part.split(":");
    if (field?.trim() && tail.length) map[field.trim()] = tail.join(":").trim();
  }
  return Object.keys(map).length ? { name: param, value: map } : undefined;
}
function topParamText(top: EndpointQuerySerialization["childTopParam"]) {
  if (!top) return "";
  return typeof top.value === "string"
    ? `${top.name}=${top.value}`
    : `${top.name}=${Object.entries(top.value)
        .map(([field, text]) => `${field}:${text}`)
        .join(", ")}`;
}

/** The JSON-body query format — not a page's `body` element type (the domain-predicate ratchet). */
const BODY_FORMAT = "body" as const;

export function QueryFormatSection({
  endpoint,
  save,
  dt,
}: {
  endpoint: ApiEndpoint;
  save: (patch: Partial<ApiEndpoint>) => Promise<void>;
  dt: DtFn;
}) {
  const i18n = useOptionalI18n();
  const workspace = useOptionalCatalogWorkspace();
  const format = useMemo<EndpointQuerySerialization>(
    () => endpoint.querySerialization ?? { kind: "none" },
    [endpoint.querySerialization],
  );
  const views = useViewLimits(workspace, endpoint, format);
  // (ADR-351 Decision 5 — the parent fields a server is asked by are the table's hierarchies; one a
  //  computed column makes is none a server knows.)
  const targetId = endpoint.targetCollectionId;
  const schema = useDataStore((state) =>
    targetId ? state.collections.get(targetId)?.schema : undefined,
  );
  const hierarchies = collectionHierarchies(schema).filter(
    (item) => !item.computed,
  );
  const parentParams = format.childParentParams ?? {};
  const parentRows = [
    ...hierarchies.map((item) => ({ key: item.key, name: item.name })),
    // (A field that is no hierarchy any more stays shown, so it can be cleared.)
    ...Object.keys(parentParams)
      .filter((key) => !hierarchies.some((item) => item.key === key))
      .map((key) => ({ key, name: key })),
  ];
  const suffixes = format.suffixes ?? DEFAULT_QUERY_SUFFIXES;
  const setFormat = (next: EndpointQuerySerialization) =>
    void save({
      querySerialization:
        next.kind === "none" && !next.suffixes && !next.childTemplateField
          ? undefined
          : next,
    });
  const setSuffix = (op: ViewComparison, text: string) => {
    const value = text.trim();
    const { [op]: _previous, ...rest } = suffixes;
    // (Empty = the comparison is not sent; `{field}` alone = the bare field.)
    const next: Partial<Record<ViewComparison, string>> = value
      ? { ...rest, [op]: value.replace(FIELD, "") }
      : rest;
    if ((suffixes[op] ?? null) === (next[op] ?? null)) return;
    setFormat({ ...format, suffixes: next });
  };
  // ADR-342 Decision 6 — a server kind fills the format and the response paths it knows in one go
  // (the author's later edits stay). Only certain keys are written — never the filter comparisons.
  const choosePreset = (id: QueryPresetId) => {
    const { querySerialization } = applyQueryPreset(format, id);
    const queryParams = queryPresetParams(
      endpoint.queryParams,
      querySerialization,
    );
    const mapping = queryPresetMapping(
      { ...(endpoint.responseMapping ?? { dataPath: "" }) },
      format.preset as QueryPresetId | undefined,
      id,
    );
    void save({
      querySerialization,
      ...(queryParams.length !== endpoint.queryParams.length
        ? { queryParams }
        : {}),
      responseMapping: mapping as unknown as ApiEndpoint["responseMapping"],
    });
  };
  const suggestions = queryPresetSuggestions(
    format.preset as QueryPresetId | undefined,
  );
  const setNumber = (key: "pageSize" | "oneOfLimit", text: string) => {
    const value = text.trim();
    const number = Number(value);
    const { [key]: _previous, ...rest } = format;
    if (!value) return setFormat(rest as EndpointQuerySerialization);
    if (!Number.isInteger(number) || number < 1) return;
    if (format[key] === number) return;
    setFormat({ ...rest, [key]: number } as EndpointQuerySerialization);
  };
  const reason = (warning: SerializationWarning) =>
    dt(`apiQueryWarn${warning.code}`, {
      condition: warning.conditionId ?? "",
      comparison: warning.comparison ?? "",
      field: warning.field ?? "",
      aggregate: warning.aggregate ?? "",
      cap: i18n?.formatNumber(VIEW_LOCAL_LOAD_CAP) ?? VIEW_LOCAL_LOAD_CAP,
    });

  return (
    <Section
      title={dt("apiQuerySection")}
      collapsible={false}
      className="datatable-api-query"
    >
      <PropertySelect
        label={dt("apiQueryPreset")}
        value={format.preset ?? ""}
        onChange={(id) => id && choosePreset(id as QueryPresetId)}
        options={[
          { value: "", label: dt("apiQueryPreset_custom") },
          ...QUERY_PRESET_IDS.map((id) => ({
            value: id,
            label: dt(`apiQueryPreset_${id}`),
          })),
        ]}
      />
      {suggestions.map((suggestion) => {
        const applied = suggestionApplied(format, suggestion.patch);
        return (
          <PropertySwitch
            key={suggestion.id}
            label={dt(`apiQuerySuggest_${suggestion.id}`)}
            isSelected={applied}
            onChange={(selected) => {
              if (selected)
                return setFormat({ ...format, ...suggestion.patch });
              const rest: Record<string, unknown> = { ...format };
              for (const key of Object.keys(suggestion.patch))
                if (key === "suffixes") rest.suffixes = {};
                else delete rest[key];
              setFormat(rest as unknown as EndpointQuerySerialization);
            }}
          />
        );
      })}
      <PropertySelect
        label={dt("apiQueryFormat")}
        value={format.kind}
        onChange={(kind) =>
          setFormat({
            ...format,
            kind: kind as EndpointQuerySerialization["kind"],
          })
        }
        options={KINDS.map((kind) => ({
          value: kind,
          label: dt(`apiQueryFormat_${kind}`),
        }))}
      />
      <p className="datatable-api-hint">
        {dt(`apiQueryFormatHint_${format.kind}`)}
      </p>
      {format.kind === "suffix" && (
        <fieldset className="properties-aria datatable-api-query-table">
          <legend className="fieldset-legend">{dt("apiQueryParams")}</legend>
          {SUFFIX_ROWS.map((op) => (
            <label className="datatable-api-query-row" key={op}>
              <span className="datatable-api-query-op">{op}</span>
              <span className="react-aria-control react-aria-Group">
                <CommitInput
                  // (Re-keyed by the saved value: a reset table shows its own.)
                  key={`${op}:${suffixes[op] ?? ""}`}
                  defaultValue={
                    suffixes[op] === undefined ? "" : `${FIELD}${suffixes[op]}`
                  }
                  placeholder={dt("apiQueryNotSent")}
                  onCommit={(text) => setSuffix(op, text)}
                />
              </span>
            </label>
          ))}
          {/* (ADR-315 Phase 3 — `searchParam`: the parameter a Table's search text goes in.
               Phase 5 증분 5g — `keyOnlyParam` · `keyExceptParam`: a Table's pinned rows' keys ·
               the page without them.) */}
          {(
            [
              "sortParam",
              "orderParam",
              "searchParam",
              "pageParam",
              "limitParam",
              "totalHeader",
              "keyOnlyParam",
              "keyExceptParam",
            ] as const
          ).map((param) => (
            <label className="datatable-api-query-row" key={param}>
              <span className="datatable-api-query-op">
                {dt(`apiQuery_${param}`)}
              </span>
              <span className="react-aria-control react-aria-Group">
                <CommitInput
                  key={`${param}:${format[param] ?? ""}`}
                  defaultValue={format[param] ?? ""}
                  placeholder={
                    param === "sortParam"
                      ? format.sortStyle === "joined"
                        ? "sort"
                        : "_sort"
                      : param === "orderParam"
                        ? "_order"
                        : param === "pageParam"
                          ? "_page"
                          : param === "limitParam"
                            ? "_limit"
                            : param === "totalHeader"
                              ? "X-Total-Count"
                              : dt("apiQueryNotSent")
                  }
                  onCommit={(text) => {
                    const value = text.trim();
                    if (value === (format[param] ?? "")) return;
                    const { [param]: _previous, ...rest } = format;
                    setFormat(value ? { ...rest, [param]: value } : rest);
                  }}
                />
              </span>
            </label>
          ))}
        </fieldset>
      )}
      {format.kind === "suffix" && (
        // ADR-315 Phase 2 — the endpoint takes several sorts as comma lists in the sort · order
        // parameters (json-server). Off: a Table on it sorts by one column (never sent short).
        <PropertySwitch
          label={dt("apiQueryMultiSort")}
          isSelected={format.multiSort === true}
          onChange={(selected) => {
            const { multiSort: _previous, ...rest } = format;
            setFormat(selected ? { ...rest, multiSort: true } : rest);
          }}
        />
      )}
      {format.kind === "suffix" && (
        <>
          {/* ADR-342 Decision 6 — how the sort goes · the first page's number · the page size ·
              a condition through a reference · a list condition's style. */}
          <PropertySelect
            label={dt("apiQuerySortStyle")}
            value={format.sortStyle ?? "pair"}
            onChange={(value) => {
              const { sortStyle: _previous, ...rest } = format;
              setFormat(
                value === "pair"
                  ? rest
                  : {
                      ...rest,
                      sortStyle: value as NonNullable<
                        EndpointQuerySerialization["sortStyle"]
                      >,
                    },
              );
            }}
            options={SORT_STYLES.map((value) => ({
              value,
              label: dt(`apiQuerySortStyle_${value}`),
            }))}
          />
          <PropertySelect
            label={dt("apiQueryPageBase")}
            value={String(format.pageBase ?? 1)}
            onChange={(value) => {
              const { pageBase: _previous, ...rest } = format;
              setFormat(value === "0" ? { ...rest, pageBase: 0 } : rest);
            }}
            options={[
              { value: "1", label: dt("apiQueryPageBase_1") },
              { value: "0", label: dt("apiQueryPageBase_0") },
            ]}
          />
          <PropertySelect
            label={dt("apiQueryListStyle")}
            value={format.listStyle ?? "repeat"}
            onChange={(value) => {
              const { listStyle: _previous, ...rest } = format;
              setFormat(
                value === "comma" ? { ...rest, listStyle: "comma" } : rest,
              );
            }}
            options={LIST_STYLES.map((value) => ({
              value,
              label: dt(`apiQueryListStyle_${value}`),
            }))}
          />
        </>
      )}
      {format.kind !== "none" && (
        <PropertySelect
          label={dt("apiQueryReferencePaths")}
          value={format.referencePaths ?? ""}
          onChange={(value) => {
            const { referencePaths: _previous, ...rest } = format;
            setFormat(
              value === "dot" ? { ...rest, referencePaths: "dot" } : rest,
            );
          }}
          options={[
            { value: "", label: dt("apiQueryReferencePaths_none") },
            { value: "dot", label: dt("apiQueryReferencePaths_dot") },
          ]}
        />
      )}
      {format.kind !== "none" && (
        <label className="datatable-api-query-row">
          <span className="datatable-api-query-op">
            {dt("apiQueryOneOfLimit")}
          </span>
          <span className="react-aria-control react-aria-Group">
            <CommitInput
              key={`oneOfLimit:${format.oneOfLimit ?? ""}`}
              defaultValue={format.oneOfLimit ? String(format.oneOfLimit) : ""}
              placeholder={dt("apiQueryNoLimit")}
              onCommit={(text) => setNumber("oneOfLimit", text)}
            />
          </span>
        </label>
      )}
      {format.kind === "suffix" && (
        <label className="datatable-api-query-row">
          <span className="datatable-api-query-op">
            {dt("apiQueryPageSize")}
          </span>
          <span className="react-aria-control react-aria-Group">
            <CommitInput
              key={`pageSize:${format.pageSize ?? ""}`}
              defaultValue={format.pageSize ? String(format.pageSize) : ""}
              placeholder={dt("apiQueryNotSent")}
              onCommit={(text) => setNumber("pageSize", text)}
            />
          </span>
        </label>
      )}
      {format.kind !== "suffix" && format.kind !== "none" && (
        // ADR-315 Phase 5 증분 5g — the server answers `keys` (`only` · `except` — rows by key,
        // exactly). Off: a Table on it pins no row (a pinned row of another page is not asked for).
        <PropertySwitch
          label={dt("apiQueryKeyRows")}
          isSelected={format.keyRows === true}
          onChange={(selected) => {
            const { keyRows: _previous, ...rest } = format;
            setFormat(selected ? { ...rest, keyRows: true } : rest);
          }}
        />
      )}
      {format.kind !== "suffix" && format.kind !== "none" && (
        // ADR-315 Phase 5 증분 5g — the server answers `groupOf` (a group's rows by its own
        // grouping). Off: a Table's grouping · totals row loads every row and runs here.
        <PropertySwitch
          label={dt("apiQueryGroupRows")}
          isSelected={format.groupRows === true}
          onChange={(selected) => {
            const { groupRows: _previous, ...rest } = format;
            setFormat(selected ? { ...rest, groupRows: true } : rest);
          }}
        />
      )}
      {format.kind !== "suffix" && format.kind !== "none" && (
        // ADR-320 사용자 결정 9 — the server answers `facet` (a field's candidate values among the
        // rows its `where` keeps). Off: a filter's candidate values are those of the loaded rows.
        <PropertySwitch
          label={dt("apiQueryFacets")}
          isSelected={format.facets === true}
          onChange={(selected) => {
            const { facets: _previous, ...rest } = format;
            setFormat(selected ? { ...rest, facets: true } : rest);
          }}
        />
      )}
      {format.kind !== "suffix" && format.kind !== "none" && (
        // ADR-315 사용자 결정 4 — the server runs median · unique · uniqueCount · extent · first ·
        // last. Off: a grouping with one of them is loaded whole and grouped here (never sent).
        <PropertySwitch
          label={dt("apiQueryExtendedAggregates")}
          isSelected={format.extendedAggregates === true}
          onChange={(selected) => {
            const { extendedAggregates: _previous, ...rest } = format;
            setFormat(selected ? { ...rest, extendedAggregates: true } : rest);
          }}
        />
      )}
      {format.kind !== "none" && (
        // ADR-342 §4.2 — a condition on a hierarchy the server answers by parent: it keeps the rows
        // that match and their ancestors at every level. Off: a condition loads the rows whole.
        <PropertySwitch
          label={dt("apiQueryTreeFilter")}
          isSelected={format.treeFilter === true}
          onChange={(selected) => {
            const { treeFilter: _previous, ...rest } = format;
            setFormat(selected ? { ...rest, treeFilter: true } : rest);
          }}
        />
      )}
      {format.kind === BODY_FORMAT && (
        // ADR-342 §4.3 — a totals · group aggregate over a hierarchy's scope (`tree: { by, scope }`)
        // and a unit field's companion aggregates (`unitCount` · `unitMin` · `unitValues`). Off: such
        // a totals row · grouping loads the rows whole and adds up here.
        <>
          <PropertySwitch
            label={dt("apiQueryTreeAggregates")}
            isSelected={format.treeAggregates === true}
            onChange={(selected) => {
              const { treeAggregates: _previous, ...rest } = format;
              setFormat(selected ? { ...rest, treeAggregates: true } : rest);
            }}
          />
          <PropertySwitch
            label={dt("apiQueryUnitStates")}
            isSelected={format.unitStates === true}
            onChange={(selected) => {
              const { unitStates: _previous, ...rest } = format;
              setFormat(selected ? { ...rest, unitStates: true } : rest);
            }}
          />
        </>
      )}
      {format.kind === BODY_FORMAT && (
        // ADR-342 §4.1 — the hierarchy the server answers by parent (`childrenOf`). Off: a Table's
        // tree loads whole and runs here, as before.
        <PropertySwitch
          label={dt("apiQueryChildRows")}
          isSelected={format.childRows === true}
          onChange={(selected) => {
            const { childRows: _previous, ...rest } = format;
            setFormat(selected ? { ...rest, childRows: true } : rest);
          }}
        />
      )}
      {format.kind === BODY_FORMAT && (
        <PropertySwitch
          label={dt("apiQueryWholeTree")}
          isSelected={format.wholeTree === true}
          onChange={(selected) => {
            const { wholeTree: _previous, ...rest } = format;
            setFormat(selected ? { ...rest, wholeTree: true } : rest);
          }}
        />
      )}
      {endpointReadsTemplate(
        endpoint as unknown as ApiEndpointDefinition,
        "parentKey",
      ) && (
        // (ADR-351 Decision 1 — a level-by-level address answers one hierarchy.)
        <PropertySelect
          label={dt("apiQueryChildTemplateField")}
          value={format.childTemplateField ?? ""}
          optionValueMode="literal"
          translateOptions={false}
          options={[
            { value: "", label: dt("fieldReferenceNone") },
            ...hierarchies.map((item) => ({
              value: item.key,
              label: item.name,
            })),
            ...(format.childTemplateField &&
            !hierarchies.some((item) => item.key === format.childTemplateField)
              ? [
                  {
                    value: format.childTemplateField,
                    label: format.childTemplateField,
                  },
                ]
              : []),
          ]}
          onChange={(key) => {
            const { childTemplateField: _previous, ...rest } = format;
            setFormat(key ? { ...rest, childTemplateField: key } : rest);
          }}
        />
      )}
      {format.kind === "suffix" && (
        <>
          {parentRows.length ? null : (
            <p className="datatable-field-hint">{dt("apiQueryNoHierarchy")}</p>
          )}
          {parentRows.map(({ key, name }) => (
            <label className="datatable-api-query-row" key={key}>
              <span className="datatable-api-query-op">
                {dt("apiQueryChildParam", { name })}
              </span>
              <span className="react-aria-control react-aria-Group">
                <CommitInput
                  key={`childParentParams:${key}:${String(parentParams[key] ?? "")}`}
                  defaultValue={String(parentParams[key] ?? "")}
                  placeholder={dt("apiQueryChildNotSent")}
                  onCommit={(text) => {
                    const { childParentParams: _previous, ...rest } = format;
                    const { [key]: _param, ...others } = parentParams;
                    const next = text.trim()
                      ? { ...others, [key]: text.trim() }
                      : others;
                    setFormat(
                      Object.keys(next).length
                        ? { ...rest, childParentParams: next }
                        : rest,
                    );
                  }}
                />
              </span>
            </label>
          ))}
          <label className="datatable-api-query-row">
            <span className="datatable-api-query-op">
              {dt("apiQueryChildTopParam")}
            </span>
            <span className="react-aria-control react-aria-Group">
              <CommitInput
                key={`childTopParam:${topParamText(format.childTopParam)}`}
                defaultValue={topParamText(format.childTopParam)}
                placeholder={dt("apiQueryChildNotSent")}
                onCommit={(text) => {
                  const { childTopParam: _previous, ...rest } = format;
                  const next = topParamOf(text);
                  setFormat(next ? { ...rest, childTopParam: next } : rest);
                }}
              />
            </span>
          </label>
          <label className="datatable-api-query-row">
            <span className="datatable-api-query-op">
              {dt("apiQueryChildTopValue")}
            </span>
            <span className="react-aria-control react-aria-Group">
              <CommitInput
                key={`childTopValue:${format.childTopValue ?? ""}`}
                defaultValue={format.childTopValue ?? ""}
                placeholder={dt("apiQueryChildNotSent")}
                onCommit={(text) => {
                  const { childTopValue: _previous, ...rest } = format;
                  setFormat(
                    text.trim()
                      ? { ...rest, childTopValue: text.trim() }
                      : rest,
                  );
                }}
              />
            </span>
          </label>
          <label className="datatable-api-query-row">
            <span className="datatable-api-query-op">
              {dt("apiQueryWholeTreeParam")}
            </span>
            <span className="react-aria-control react-aria-Group">
              <CommitInput
                key={`wholeTreeParam:${format.wholeTreeParam ?? ""}`}
                defaultValue={format.wholeTreeParam ?? ""}
                placeholder={dt("apiQueryChildNotSent")}
                onCommit={(text) => {
                  const { wholeTreeParam: _previous, ...rest } = format;
                  setFormat(
                    text.trim()
                      ? { ...rest, wholeTreeParam: text.trim() }
                      : rest,
                  );
                }}
              />
            </span>
          </label>
        </>
      )}
      {format.kind !== "none" && views.length > 0 && (
        <ul
          className="datatable-api-query-views"
          aria-label={dt("apiQueryViews")}
        >
          {views.map((view) => (
            <li
              key={view.name}
              className="datatable-api-query-view-row"
              data-carried={view.warnings.length === 0}
            >
              <span className="datatable-api-query-view">{view.name}</span>
              {view.warnings.length === 0 ? (
                <span className="datatable-api-hint">
                  {dt("apiQueryCarried")}
                </span>
              ) : (
                <ul className="datatable-api-query-warnings">
                  {view.warnings.map((warning, index) => (
                    <li key={index}>{reason(warning)}</li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}
