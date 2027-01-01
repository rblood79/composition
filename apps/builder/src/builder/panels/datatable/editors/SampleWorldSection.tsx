/**
 * ADR-355 — the 「Business world」 part of the samples (breakdown §12): an industry, a size, a date and
 * the business models → the tables to be made, shown before they are. In a document that holds a
 * world the models join it, or make a second one. A table only a chart reads is made by itself.
 * Loaded on its own: the definitions are large.
 */
import { useEffect, useMemo, useState } from "react";
import { SelectValue } from "react-aria-components/Select";
import { ToggleButton } from "react-aria-components/ToggleButton";
import { Section } from "../../../components/panel/Section";
import { PanelDatePicker } from "../../../components/property/PanelDatePicker";
import {
  PanelSelect,
  PanelSelectItem,
} from "../../../components/property/PanelSelect";
import { PropertyCheckbox } from "../../../components/property/PropertyCheckbox";
import { PropertyNumberInput } from "../../../components/property/PropertyNumberInput";
import { PropertyFieldset } from "../../../components/property/PropertyFieldset";
import { useDataStore } from "../../../stores/data";
import {
  type BuiltSampleChange,
  buildSampleChange,
  SampleAppendError,
  type SampleMismatch,
} from "../presets/world/build";
import { chartTable, SAMPLE_CHART_TABLES } from "../presets/world/chartTables";
import { connectSample, findChartTable } from "../presets/world/connect";
import { SAMPLE_CONCEPT_TABLES } from "../presets/world/concepts";
import { sampleContent } from "../presets/world/industries";
import { findSampleWorlds } from "../presets/world/mark";
import { SAMPLE_MODELS, sampleModelsOf } from "../presets/world/models";
import {
  SAMPLE_INDUSTRIES,
  SAMPLE_SIZES,
  type SampleIndustryId,
  type SampleSizeId,
} from "../presets/world/types";
import {
  sampleUseModels,
  sampleUsesOf,
  sampleUseTable,
} from "../presets/world/uses";
import type { QuickConnectTarget } from "../types/editorTypes";
import type { QuickConnectMade } from "../utils/quickConnectPlan";
import { useDataTableI18n } from "../useDataTableI18n";

/** What the creator runs: the change from the document as it is when called. */
export interface SampleWorldDraft {
  readonly build: () => {
    readonly made: BuiltSampleChange;
    /** Opened from a component: the same change and how the component reads the chosen table. */
    readonly connection?: QuickConnectMade;
  };
  /** The first chosen model's first table — opened when it is made. */
  readonly firstTable: string;
  /** The connected table's field keys (what a Table's columns are compared with). */
  readonly fields: readonly { readonly key: string }[];
  /** A refusal in the reader's words; undefined = not one of ours. */
  readonly explain: (error: unknown) => string | undefined;
}

const NEW_WORLD = "new";
const isChartTable = (name: string) => Object.hasOwn(SAMPLE_CHART_TABLES, name);
/** Today where the person is (an ISO date is UTC's: yesterday, in the morning in Seoul). */
const localToday = () => {
  const now = new Date();
  const two = (value: number) => String(value).padStart(2, "0");
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
};

export default function SampleWorldSection({
  connect,
  onDraft,
}: {
  /** Opened from this component: a table that fits it is chosen and connected. */
  connect?: Pick<QuickConnectTarget, "elementType" | "chartType">;
  onDraft: (draft: SampleWorldDraft | null) => void;
}) {
  const { localize, t, i18n } = useDataTableI18n();
  const locale = i18n?.locale.startsWith("ko") ? "ko" : "en";
  const say = (value: readonly [string, string]) =>
    value[locale === "ko" ? 1 : 0];
  const collections = useDataStore((state) => state.collections);
  const all = useMemo(
    () => [...collections.values()].filter((table) => !table.system),
    [collections],
  );
  const worlds = useMemo(
    () => findSampleWorlds(all, SAMPLE_CONCEPT_TABLES),
    [all],
  );
  const [target, setTarget] = useState<string>();
  const [industry, setIndustry] = useState<SampleIndustryId>(
    SAMPLE_INDUSTRIES[0],
  );
  const [size, setSize] = useState<SampleSizeId>("medium");
  const [refDate, setRefDate] = useState(localToday);
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set());
  const [fitTable, setFitTable] = useState<string>();
  const [ownTable, setOwnTable] = useState<string>();
  // (A chart's table only: in a world they would undo what its tables say of each other.)
  const [blankPercent, setBlankPercent] = useState(0);
  const [worstCase, setWorstCase] = useState(false);
  // (One seed and one id for this visit: what is shown is what is made.)
  const [seed] = useState(() => Math.floor(Math.random() * 1_000_000_000));
  const [newId] = useState(() => crypto.randomUUID());

  const world =
    target === NEW_WORLD
      ? undefined
      : (worlds.find((item) => item.world === target) ?? worlds[0]);
  const shownIndustry = world?.input.industry ?? industry;
  const shownSize = world?.input.size ?? size;
  const nameOf = (id: string | undefined) =>
    id === undefined ? "" : (collections.get(id)?.name ?? "");
  const models = sampleModelsOf(shownIndustry);
  const isThere = (model: (typeof SAMPLE_MODELS)[number]) =>
    !!world &&
    Object.keys(model.tables).some((name) => Object.hasOwn(world.tables, name));
  const offered = connect
    ? sampleUsesOf(shownIndustry, connect.elementType, connect.chartType).map(
        (item) => ({
          ...sampleUseTable(item),
          use: item,
          models: sampleUseModels(item),
        }),
      )
    : [];
  // (A table a person took away from a model that is there is not made again.)
  const fits = offered.filter(
    ({ name, models: from }) =>
      !world ||
      isChartTable(name) ||
      Object.hasOwn(world.tables, name) ||
      from.some((model) => !isThere(model)),
  );
  const fit = fits.find(({ use: item }) => item.table === fitTable);
  const use = fit?.use;
  const needed = fit?.models ?? [];
  /** What is made by itself, if that is what was chosen. */
  const alone = !connect
    ? ownTable
    : fit && isChartTable(fit.name)
      ? fit.name
      : undefined;
  /** A chart no business table is for: there is no world to choose. */
  const onlyAlone =
    offered.length > 0 && offered.every(({ name }) => isChartTable(name));
  /** (Nothing is made: there is no size or day to choose.) */
  const isAloneThere = !!(alone && use && findChartTable(use, all));
  const picked = models
    .filter(
      (model) =>
        (chosen.has(model.id) || needed.includes(model)) && !isThere(model),
    )
    .map((model) => model.id)
    .join(" ");
  const worldId = world?.world;
  const worldInput = world?.input;
  const chartType = connect?.chartType;

  const draft = useMemo((): SampleWorldDraft | null => {
    const wanted = SAMPLE_MODELS.filter((model) =>
      picked.split(" ").includes(model.id),
    );
    if (connect ? !use : !wanted.length && !alone) return null;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(refDate)) return null;
    const line = (item: SampleMismatch) =>
      item.kind === "key" && !item.rows
        ? t("worldMismatch.keyMissing", { table: item.table, key: item.key! })
        : t(`worldMismatch.${item.kind}`, {
            table: item.table,
            field: item.field ?? "",
            key: item.key ?? "",
            rows: item.rows ?? 0,
          });
    const build = () => {
      const current = [...useDataStore.getState().collections.values()].filter(
        (table) => !table.system,
      );
      const found = alone
        ? // (The Data panel makes another; a component reads the one that is there.)
          use && findChartTable(use, current)
        : worldId === undefined
          ? undefined
          : findSampleWorlds(current, SAMPLE_CONCEPT_TABLES).find(
              (item) => item.world === worldId,
            );
      if (!alone && worldId !== undefined && !found)
        throw new Error(t("worldGone"));
      const existing = found && { found, tables: current };
      const made = buildSampleChange(
        // (Beside a world, as of its day and in its language.)
        {
          ...((alone && worldInput) || { industry, size, refDate, locale }),
          seed,
        },
        alone ? [] : wanted,
        {
          ...(alone
            ? {
                base: chartTable(alone, {
                  blankRate: blankPercent / 100,
                  worstCase,
                }),
              }
            : {}),
          newId: () => newId,
          takenNames: new Set(current.map((table) => table.name)),
          ...(existing ? { existing } : {}),
        },
      );
      return use
        ? { made, connection: connectSample(use, chartType, made, existing) }
        : { made };
    };
    return {
      firstTable: use
        ? sampleUseTable(use).name
        : (alone ?? Object.keys(wanted[0]!.tables)[0]!),
      fields: use
        ? Object.keys(sampleUseTable(use).defined.fields).map((key) => ({
            key,
          }))
        : [],
      explain: (error) =>
        error instanceof SampleAppendError
          ? error.mismatches.map(line).join("\n")
          : undefined,
      build,
    };
  }, [
    connect,
    use,
    chartType,
    picked,
    alone,
    blankPercent,
    worstCase,
    worldId,
    worldInput,
    industry,
    size,
    seed,
    refDate,
    locale,
    newId,
    t,
  ]);

  const shown = useMemo(() => {
    void collections; // (Built again when the document's tables change.)
    if (!draft) return undefined;
    try {
      return { made: draft.build().made };
    } catch (error) {
      const refused = draft.explain(error) ?? (error as Error).message;
      return { refused };
    }
  }, [draft, collections]);
  const ready = shown?.made ? draft : null;
  useEffect(() => onDraft(ready), [ready, onDraft]);

  const made = shown?.made ? Object.values(shown.made.tables) : [];
  const created = made.filter((table) => table.created);
  // (Nothing is made: the connection is all there is to tell.)
  const groups = !created.length
    ? []
    : ([
        [
          alone ? "worldChartTables" : "worldSharedTables",
          created.filter((table) => table.shared),
        ],
        ["worldModelTables", created.filter((table) => !table.shared)],
        ["worldReusedTables", made.filter((table) => !table.created)],
      ] as const);

  if (connect && !offered.length)
    return (
      <Section
        id="creator-fit"
        title={localize("worldFit", "Tables for this component")}
        collapsible={false}
      >
        <p className="creator-form-hint">
          {localize(
            "worldFitNone",
            "No sample fits this component. Choose another way to start.",
          )}
        </p>
      </Section>
    );

  const gaps = (
    <>
      <PropertyNumberInput
        label={localize("blankRate", "Blank %")}
        value={blankPercent}
        min={0}
        max={90}
        allowEmpty={false}
        onChange={(value) => setBlankPercent(value ?? 0)}
      />
      {import.meta.env.DEV && (
        <PropertyCheckbox
          label={localize("worstCase", "Worst-case data (dev)")}
          isSelected={worstCase}
          onChange={setWorstCase}
        />
      )}
    </>
  );

  return (
    <>
      {connect && (
        <Section
          id="creator-fit"
          title={localize("worldFit", "Tables for this component")}
          className="creator-preset-section"
          collapsible={false}
        >
          <div className="list-group">
            {fits.map(({ use: item, name, defined, models: from }) => {
              const there = isChartTable(name)
                ? findChartTable(item, all)?.tables[name]
                : world?.tables[name];
              const missing = from.find((model) => !isThere(model));
              // (As the table will be called: the industry's word for it.)
              const called = there
                ? nameOf(there)
                : say(
                    sampleContent(shownIndustry).names[item.table] ??
                      defined.name,
                  );
              return (
                <ToggleButton
                  key={item.table}
                  className={`list-item preset-card ${item === use ? "selected" : ""}`}
                  data-fit-table={name}
                  isSelected={item === use}
                  onChange={(selected) =>
                    setFitTable(selected ? item.table : undefined)
                  }
                >
                  <div className="list-item-meta">
                    {missing
                      ? say(missing.name)
                      : there
                        ? localize("worldModelAdded", "Added")
                        : isChartTable(name)
                          ? localize("worldChartTables", "Tables for a chart")
                          : localize("worldSharedTables", "Shared tables")}
                  </div>
                  <div className="list-item-name">{called}</div>
                  {defined.description[0] !== defined.name[0] && (
                    <div className="list-item-desc">
                      {say(defined.description)}
                    </div>
                  )}
                </ToggleButton>
              );
            })}
          </div>
        </Section>
      )}
      {!isAloneThere && (
        <Section
          id="creator-world"
          title={
            onlyAlone
              ? localize("worldChartTables", "Tables for a chart")
              : localize("world", "Business world")
          }
          className="creator-preset-section"
          collapsible={false}
        >
          <p className="creator-form-hint">
            {onlyAlone
              ? localize(
                  "worldChartHint",
                  "A table one kind of chart reads, tied to no other. None of it is real data.",
                )
              : localize(
                  "worldHint",
                  "Connected tables of one made-up organization. None of it is real data.",
                )}
          </p>
          {worlds.length > 0 && !onlyAlone && (
            <PropertyFieldset legend={localize("worldTarget", "Add to")}>
              <PanelSelect
                aria-label={localize("worldTarget", "Add to")}
                trigger={<SelectValue />}
                selectedKey={worldId ?? NEW_WORLD}
                onSelectionChange={(key) => setTarget(String(key))}
              >
                {[
                  ...worlds.map((item) => (
                    <PanelSelectItem
                      key={item.world}
                      id={item.world}
                      label={t("worldNamed", {
                        industry: t(`worldIndustries.${item.input.industry}`),
                        table: nameOf(item.tables.assets),
                      })}
                    />
                  )),
                  <PanelSelectItem
                    key={NEW_WORLD}
                    id={NEW_WORLD}
                    label={localize("worldNew", "A new world")}
                  />,
                ]}
              </PanelSelect>
            </PropertyFieldset>
          )}
          <div className="fieldset-row creator-generate-options">
            {!onlyAlone && (
              <PropertyFieldset legend={localize("worldIndustry", "Industry")}>
                <PanelSelect
                  aria-label={localize("worldIndustry", "Industry")}
                  trigger={<SelectValue />}
                  isDisabled={!!world}
                  selectedKey={shownIndustry}
                  onSelectionChange={(key) =>
                    setIndustry(key as SampleIndustryId)
                  }
                >
                  {SAMPLE_INDUSTRIES.map((id) => (
                    <PanelSelectItem
                      key={id}
                      id={id}
                      label={t(`worldIndustries.${id}`)}
                    />
                  ))}
                </PanelSelect>
              </PropertyFieldset>
            )}
            <PropertyFieldset legend={localize("worldSize", "Size")}>
              <PanelSelect
                aria-label={localize("worldSize", "Size")}
                trigger={<SelectValue />}
                isDisabled={!!world}
                selectedKey={shownSize}
                onSelectionChange={(key) => setSize(key as SampleSizeId)}
              >
                {SAMPLE_SIZES.map((id) => (
                  <PanelSelectItem
                    key={id}
                    id={id}
                    label={t(`worldSizes.${id}`)}
                  />
                ))}
              </PanelSelect>
            </PropertyFieldset>
          </div>
          <PropertyFieldset legend={localize("worldDate", "Today in the data")}>
            {world ? (
              <span className="creator-world-date">{world.input.refDate}</span>
            ) : (
              <PanelDatePicker
                aria-label={localize("worldDate", "Today in the data")}
                value={refDate}
                onValueChange={setRefDate}
              />
            )}
          </PropertyFieldset>
          {onlyAlone && gaps}
          {connect && !onlyAlone && (
            <p className="creator-form-hint">
              {localize(
                "worldMoreModels",
                "The chosen table's business model is made with it. You can add others too.",
              )}
            </p>
          )}
          {!onlyAlone && (
            <div
              className="list-group"
              role="group"
              aria-label={localize("worldModels", "Business models")}
            >
              {models.map((model) => {
                const there = isThere(model);
                const isNeeded = needed.includes(model);
                const isChosen = !there && (isNeeded || chosen.has(model.id));
                return (
                  <ToggleButton
                    key={model.id}
                    className={`list-item preset-card ${isChosen ? "selected" : ""}`}
                    data-world-model={model.id}
                    isDisabled={there || isNeeded}
                    isSelected={isChosen}
                    onChange={(selected) => {
                      setOwnTable(undefined);
                      setChosen((current) => {
                        const next = new Set(current);
                        if (selected) next.add(model.id);
                        else next.delete(model.id);
                        return next;
                      });
                    }}
                  >
                    <div className="list-item-meta">
                      {there
                        ? localize("worldModelAdded", "Added")
                        : t("worldTableCount", {
                            count: Object.keys(model.tables).length,
                          })}
                    </div>
                    <div className="list-item-name">{say(model.name)}</div>
                    <div className="list-item-desc">
                      {say(model.description)}
                    </div>
                  </ToggleButton>
                );
              })}
            </div>
          )}
        </Section>
      )}
      {!connect && (
        <Section
          id="creator-chart-tables"
          title={localize("worldChartTables", "Tables for a chart")}
          className="creator-preset-section"
          collapsible={false}
        >
          <p className="creator-form-hint">
            {localize(
              "worldChartHint",
              "A table one kind of chart reads, tied to no other. None of it is real data.",
            )}
          </p>
          <div
            className="list-group"
            role="group"
            aria-label={localize("worldChartTables", "Tables for a chart")}
          >
            {Object.entries(SAMPLE_CHART_TABLES).map(([name, { tables }]) => (
              <ToggleButton
                key={name}
                className={`list-item preset-card ${name === ownTable ? "selected" : ""}`}
                data-chart-table={name}
                isSelected={name === ownTable}
                onChange={(selected) => {
                  setChosen(new Set());
                  setOwnTable(selected ? name : undefined);
                }}
              >
                <div className="list-item-name">{say(tables[name]!.name)}</div>
                <div className="list-item-desc">
                  {say(tables[name]!.description)}
                </div>
              </ToggleButton>
            ))}
          </div>
          {alone && gaps}
        </Section>
      )}
      {shown?.refused && (
        <Section
          id="creator-world-refused"
          title={localize("worldRefused", "Cannot join this world")}
          collapsible={false}
        >
          <ul className="creator-schema-report" role="alert">
            {shown.refused.split("\n").map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          <p className="creator-form-hint">
            {localize(
              "worldRefusedHint",
              "Your tables are left as they are. Choose “A new world” to make a separate set.",
            )}
          </p>
        </Section>
      )}
      {shown?.made && (
        <Section
          id="creator-world-summary"
          title={
            created.length
              ? t("worldSummary", {
                  tables: created.length,
                  rows: created.reduce((sum, table) => sum + table.rowCount, 0),
                })
              : localize(
                  "worldConnectOnly",
                  "Connects a table that is already there",
                )
          }
          collapsible={false}
        >
          {groups.map(([key, tables]) =>
            tables.length ? (
              <div key={key} className="list-subgroup" data-world-group={key}>
                <div className="list-subgroup-header">
                  <span className="list-subgroup-title">{t(key)}</span>
                  <span className="list-subgroup-count">{tables.length}</span>
                </div>
                {tables.map((table) => (
                  <div
                    key={table.collectionId}
                    className="creator-schema-field"
                  >
                    <span className="schema-field-name">{table.name}</span>
                    <span className="schema-field-type">
                      {t("worldRows", { count: table.rowCount })}
                    </span>
                    {!table.created && table.added.length > 0 && (
                      <span className="schema-field-label">
                        {`+ ${table.added.join(", ")}`}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            ) : null,
          )}
        </Section>
      )}
    </>
  );
}
