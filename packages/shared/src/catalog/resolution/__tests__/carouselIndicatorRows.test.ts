import { expect, it, vi } from "vitest";
import { documentOf, node, PAGE, run } from "../../commands/__tests__/fixture";
import { setFields } from "../../commands/setFields";
import {
  CAROUSEL_INDICATOR_TEMPLATE,
  CAROUSEL_ROOT_TEMPLATE,
} from "../../document/carouselOrigins";
import { buildCodeCatalogLibrary } from "../../document/codeCatalogLibrary";
import { CatalogGraph } from "../../document/graph";
import { childPositions, pagePositions } from "../positions";
import { catalogRowRecordId } from "../recordIdentity";
import {
  resolveCatalogNode,
  type CatalogRowSource,
  type ResolvedCatalogNode,
} from "../resolver";

const id = "project:node:carousel";
const groupId = "lib:template:component-carousel__indicators";
const progressId = "lib:template:component-carousel__progress";
const findGroup = (
  record: ResolvedCatalogNode,
): ResolvedCatalogNode | undefined =>
  record.sourceId === groupId
    ? record
    : record.children.map(findGroup).find((child) => !!child);

it.each([false, true])(
  "projects one authored indicator template (saved Parts fill: %s)",
  async (filled) => {
    const authored = node(
      "carousel",
      "lib:definition:origin-component-carousel",
    );
    const track = node("saved-track", "lib:definition:type-CarouselTrack");
    const graph = new CatalogGraph(
      documentOf(
        [
          {
            ...authored,
            props: {
              showIndicators: { kind: "set", value: true },
              defaultPage: { kind: "set", value: 2 },
            },
            ...(filled
              ? {
                  descendantOverrides: [
                    {
                      kind: "fillSlot",
                      address: {
                        instances: [authored.id],
                        templatePath: [CAROUSEL_ROOT_TEMPLATE],
                      },
                      childIds: [track.id],
                    },
                  ],
                }
              : {}),
          },
          ...(filled ? [track] : []),
        ],
        ["carousel"],
      ),
      await buildCodeCatalogLibrary(),
    );
    const show = (carouselPages: CatalogRowSource["carouselPages"]) =>
      findGroup(
        resolveCatalogNode(
          graph,
          id,
          undefined,
          undefined,
          "desktop",
          undefined,
          Object.assign(() => undefined, { carouselPages }),
        ),
      )!.children;
    const count = vi.fn(() => 3);
    const indicators = show(count);
    expect(count).toHaveBeenCalledWith(`${id}::${id}`);
    expect(
      indicators.map(({ sourceId, rowKey, props, children }) => ({
        sourceId,
        rowKey,
        page: props._carouselPage,
        label: children[0]?.props.children,
      })),
    ).toEqual(
      [1, 2, 3].map((page) => ({
        sourceId: CAROUSEL_INDICATOR_TEMPLATE,
        rowKey: page === 1 ? undefined : String(page),
        page,
        label: String(page),
      })),
    );
    expect(indicators.map((entry) => entry.props._carouselCurrent)).toEqual([
      false,
      true,
      false,
    ]);
    expect(indicators[1]?.props).toMatchObject({
      variant: "accent",
      fillStyle: "fill",
    });
    expect(show(() => undefined)[0]?.props._carouselPage).toBe(1);
    expect(show(() => 1)).toEqual([]);
    expect(show(() => 0)).toEqual([]);
    const carousel = pagePositions(graph, PAGE)[0]!;
    if (filled)
      expect(childPositions(graph, carousel)[0]?.sourceId).toBe(track.id);
    const group = childPositions(graph, carousel).find(
      (position) => position.sourceId === groupId,
    )!;
    const templates = childPositions(graph, group);
    expect(templates.map(({ sourceId }) => sourceId)).toEqual([
      CAROUSEL_INDICATOR_TEMPLATE,
    ]);
    run(
      graph,
      setFields({
        targets: [templates[0]!.target],
        props: { variant: { kind: "set", value: "primary" } },
      }),
    );
    expect(show(count).map((entry) => entry.props.variant)).toEqual([
      "primary",
      "primary",
      "primary",
    ]);
    expect(show(count)[1]?.props).toMatchObject({
      _carouselDefaultVariant: false,
      _carouselDefaultFillStyle: true,
    });
  },
);

it("queries the measured page count for each distinct repeated Carousel", async () => {
  const inner = node("carousel", "lib:definition:origin-component-carousel", {
    props: { showIndicators: { kind: "set", value: true } },
  });
  const slide = node("slide", "lib:definition:type-CarouselSlide", {
    children: [inner.id],
    repeat: true,
    binding: { collectionId: "data:collection:rows", fieldMap: {} },
  });
  const track = node("track", "lib:definition:type-CarouselTrack", {
    children: [slide.id],
  });
  const outer = node("outer", "lib:definition:type-Carousel", {
    children: [track.id],
  });
  const graph = new CatalogGraph(
    documentOf([outer, track, slide, inner], ["outer"]),
    await buildCodeCatalogLibrary(),
  );
  const base = `${outer.id}/${track.id}/${slide.id}/${inner.id}::${inner.id}`;
  const counts = new Map([
    [base, 2],
    [catalogRowRecordId(base, "row/two"), 3],
  ]);
  const rows = Object.assign(
    () => [
      { key: "row one", values: {} },
      { key: "row/two", values: {} },
    ],
    { carouselPages: (identity: string) => counts.get(identity) },
  );
  const tree = resolveCatalogNode(
    graph,
    outer.id,
    undefined,
    undefined,
    "desktop",
    undefined,
    rows,
  );
  expect(
    tree.children[0]?.children.map(
      (entry) => findGroup(entry)?.children.length,
    ),
  ).toEqual([2, 3]);
});

it("shows editable progress parts in the Carousel's layer positions when enabled", async () => {
  const graph = new CatalogGraph(
    documentOf(
      [node("carousel", "lib:definition:origin-component-carousel")],
      ["carousel"],
    ),
    await buildCodeCatalogLibrary(),
  );
  const carousel = pagePositions(graph, PAGE)[0]!;
  const progressPosition = () =>
    childPositions(graph, carousel).find(
      ({ sourceId }) => sourceId === progressId,
    );
  expect(progressPosition()).toBeUndefined();
  run(
    graph,
    setFields({
      targets: [carousel.target],
      props: { showProgress: { kind: "set", value: true } },
    }),
  );

  const progress = progressPosition()!;
  const [track] = childPositions(graph, progress);
  const [fill] = childPositions(graph, track!);
  expect([track?.sourceId, fill?.sourceId]).toEqual([
    `${progressId}-track`,
    `${progressId}-fill`,
  ]);
  run(
    graph,
    setFields({
      targets: [fill!.target],
      visual: { backgroundColor: { kind: "set", value: "#e00000" } },
    }),
  );
  const tree = resolveCatalogNode(graph, id);
  const resolvedFill = tree.children[0]?.children.find(
    ({ sourceId }) => sourceId === progressId,
  )?.children[0]?.children[0];
  expect(resolvedFill).toMatchObject({
    visual: { backgroundColor: "#e00000" },
  });
});
