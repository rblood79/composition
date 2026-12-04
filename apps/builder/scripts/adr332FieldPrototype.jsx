// G0 P1 · P3. 실제 문서의 필드 binding과 자식 renderer를 조립한다.
// 소유자의 draft를 실제 binding에 전달하며 locale Provider도 제품 경로를 사용한다.
import { createRoot } from "react-dom/client";
import { cloneElement, useRef, useState } from "react";
import { Popover } from "react-aria-components/Popover";
import { Dialog } from "react-aria-components/Dialog";
import "../../publish/src/styles/index.css";
import { parseDate } from "@internationalized/date";
import { buildCodeCatalogLibrary } from "../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import { createPublishedSession } from "../../publish/src/catalogSession";
import { loadCatalogProjectText } from "../../publish/src/catalogProject";
import { CATALOG_DELEGATED_DOM } from "../../../packages/shared/src/catalog/runtime/delegatedDom.runtime";
import { renderCatalogDom } from "../../../packages/shared/src/catalog/runtime/domBinding";
import {
  catalogColumnFilterCondition,
  catalogColumnFilterDraft,
} from "../../../packages/shared/src/catalog/runtime/tableColumnFilterDraft";

export async function mount(text) {
  const library = await buildCodeCatalogLibrary();
  const project = await loadCatalogProjectText(text, library);
  const { root } = createPublishedSession(project, library);
  const top = (type) =>
    [...root.domInputs.values()].find(
      (n) => root.typeOf(n) === type && n.ruleId === type,
    );
  const title = top("TextField"),
    date = top("DateField");
  const field = (record, authored, props) => {
    return CATALOG_DELEGATED_DOM[record.bindingId].render({
      root,
      node: { ...record, props: { ...record.props, ...authored } },
      style: {},
      fieldOf: () => props,
      renderChild: (id) =>
        renderCatalogDom(root, id, {
          controlPart: (node, el) =>
            node.ruleId === "Input" && props.type
              ? cloneElement(el, {
                  type: props.type,
                  step: props.type === "number" ? "any" : undefined,
                })
              : el,
        }),
    });
  };
  function Prototype() {
    const [name, setName] = useState("가다");
    const [target, setTarget] = useState("2026-12-01");
    const [locked, setLocked] = useState(false);
    const [changes, count] = useState(0);
    const [kind, setKind] = useState("number");
    const [stored, store] = useState(undefined);
    const blank = (op) => ({ op, text: "", to: "", picked: [], unit: "day" });
    const [draft, setDraft] = useState(blank("equals"));
    const [open, setOpen] = useState(true);
    const value = (key) =>
      field(
        title,
        {},
        {
          type: kind,
          value: draft[key],
          onChange: (v) => setDraft({ ...draft, [key]: v }),
        },
      );
    const trigger = useRef(null);
    const [inPopover, showPopover] = useState(false);
    const filterForm = (
      <form
        id="filter"
        onSubmit={(e) => {
          e.preventDefault();
          store(catalogColumnFilterCondition(kind, draft));
          setOpen(false);
        }}
      >
        <select
          aria-label="Comparison"
          value={draft.op}
          onChange={(e) => setDraft(blank(e.target.value))}
        >
          {["exists", "equals", "between"].map((op) => (
            <option key={op}>{op}</option>
          ))}
        </select>
        {draft.op !== "exists" && <div>{value("text")}</div>}
        {draft.op === "between" && <div>{value("to")}</div>}
        <button>Apply</button>
      </form>
    );
    return (
      <>
        <section id="title">
          {field(title, {}, { value: name, onChange: setName })}
        </section>
        <section id="date">
          {field(
            date,
            { locale: "ko-KR" },
            {
              value: parseDate(target),
              isReadOnly: locked,
              onChange: (v) => {
                setTarget(v.toString());
                count((n) => n + 1);
              },
            },
          )}
        </section>
        <button
          onClick={() => {
            setTarget("2026-12-04");
            setLocked(true);
          }}
        >
          Target B
        </button>
        <button onClick={() => setLocked(false)}>Allow changes</button>
        <output id="changes">{changes}</output>
        <select
          aria-label="Kind"
          value={kind}
          onChange={(e) => {
            setKind(e.target.value);
            setDraft(blank("equals"));
          }}
        >
          <option>number</option>
          <option>date</option>
        </select>
        <button ref={trigger} onClick={() => showPopover(true)}>
          Test date in overlay
        </button>
        {open ? (
          inPopover ? (
            <Popover triggerRef={trigger} isOpen onOpenChange={showPopover}>
              <Dialog aria-label="Filter">{filterForm}</Dialog>
            </Popover>
          ) : (
            filterForm
          )
        ) : (
          <button
            onClick={() => {
              setDraft(
                catalogColumnFilterDraft({
                  kind,
                  ops: ["exists", "equals", "between"],
                  condition: stored,
                }),
              );
              setOpen(true);
            }}
          >
            Reopen
          </button>
        )}
        <output id="condition">{JSON.stringify(stored)}</output>
      </>
    );
  }
  createRoot(document.getElementById("root")).render(<Prototype />);
}
