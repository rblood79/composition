/**
 * ADR-355 G1 — a small model that uses every place a definition's name can stand and that the
 * shared tables do not: no-overlap periods, a formula, an aggregate over it, `orderBy`, an as-of
 * date, limits by path on every step, an object field's title, component uses. Test support.
 */
import {
  code,
  date,
  formula,
  level,
  link,
  number,
  rollup,
  text,
} from "../../fields";
import type { SampleModel } from "../../types";
import { DAY } from "../../world";

export const COVER_MODEL: SampleModel = {
  id: "cover",
  name: ["Cover", "시험"],
  description: ["Cover", "시험"],
  industries: ["defense", "manufacturing"],
  tables: {
    tasks: {
      name: ["Tasks", "작업"],
      description: ["Tasks on assets", "자산의 작업"],
      keyField: "§tasks.id",
      titleField: "§tasks.name",
      periods: {
        span: {
          start: "§tasks.start",
          end: "§tasks.end",
          label: ["Task", "작업 기간"],
        },
      },
      fields: {
        id: code(["Task no.", "작업 번호"]),
        name: text(["Name", "이름"]),
        asset: link(["Asset", "자산"], "§assets", "code", {
          required: true,
          noOverlap: "§tasks#span",
        }),
        item: link(["Item", "품목"], "§items", "code"),
        start: date(["Start", "시작"]),
        end: date(["End", "종료"]),
        asOf: date(["As of", "기준일"]),
        quantity: number(["Quantity", "수량"], {
          unit: { fieldId: "§tasks.unit" },
          limit: {
            max: ["§tasks.ceiling"],
            min: ["§tasks.floor"],
            warn: { at: ["§tasks.caution"] },
            action: { at: ["§tasks.urgent"] },
          },
        }),
        ceiling: number(["Ceiling", "상한"]),
        floor: number(["Floor", "하한"]),
        caution: number(["Caution", "주의"]),
        urgent: number(["Urgent", "조치"]),
        quantityLevel: level(["Level", "등급"], "§tasks.quantity"),
        unit: {
          type: "string",
          label: ["Unit", "단위"],
          sharedDefinition: "§items.unit",
        },
        price: number(["Price", "단가"]),
        amount: formula(
          ["Amount", "금액"],
          "'§tasks.quantity' * '§tasks.price'",
        ),
        place: {
          type: "object",
          label: ["Place", "장소"],
          titleField: "label",
          children: {
            label: text(["Label", "이름"]),
            floor: number(["Floor", "층"]),
          },
        },
      },
    },
  },
  sharedFields: {
    assets: {
      taskAmount: rollup(["Task amount", "작업 금액"], "§tasks.asset", {
        fn: "sum",
        field: "§tasks.amount",
        where: [{ field: "§tasks.quantity", op: "gt", value: 0 }],
      }),
      lastTask: {
        ...rollup(["Last task", "마지막 작업"], "§tasks.asset", {
          fn: "last",
          field: "§tasks.name",
          orderBy: { field: "§tasks.start", direction: "ascending" },
        }),
        type: "string",
      },
      tasksAtStart: rollup(
        ["Tasks at introduction", "도입 때 작업 수"],
        "§tasks.asset",
        {
          period: "§tasks#span",
          asOf: { field: "§assets.introducedOn" },
        },
      ),
    },
  },
  dependsOn: ["§items.unit"],
  uses: [
    {
      component: "Timeline",
      table: "§tasks",
      roles: { start: "§tasks.start", value: ["§tasks.asset", "§assets.name"] },
      template: { title: ["§tasks.item", "§items.name"] },
      groupBy: "§tasks.unit",
    },
  ],
  rows: (world) => ({
    tasks: world.assets.flatMap((asset, index) =>
      [0, 1].map((turn) => ({
        id: `T-${index}-${turn}`,
        name: `task ${index}-${turn}`,
        asset: asset.code,
        item: world.items[0]!.code,
        start: new Date(world.start + turn * 10 * DAY)
          .toISOString()
          .slice(0, 10),
        end: new Date(world.start + (turn * 10 + 5) * DAY)
          .toISOString()
          .slice(0, 10),
        quantity: 10 + turn,
        ceiling: 20,
        floor: 1,
        caution: 11,
        urgent: 15,
        unit: "EA",
        price: 3,
        place: { label: "A", floor: 1 },
      })),
    ),
  }),
};
