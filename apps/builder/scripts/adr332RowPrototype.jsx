// P2. 반복 행이 보는 문서 record는 공유하고 실행 저장소는 소유자·행·부품으로 주소를 정한다.
import { cloneElement, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { buildCodeCatalogLibrary } from "../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import { createPublishedSession } from "../../publish/src/catalogSession";
import { loadCatalogProjectText } from "../../publish/src/catalogProject";
import { renderCatalogDom } from "../../../packages/shared/src/catalog/runtime/domBinding";

function rowRuntime(owner, key) {
  const state = new Map(),
    listeners = new Map();
  const address = (id) => JSON.stringify([owner, key, id]);
  return {
    revisionOf: (id) => state.get(address(id))?.version ?? 0,
    overrideOf: (id) => state.get(address(id))?.props,
    handlersOf: () => ({}),
    setRuntimeProps(id, patch) {
      const a = address(id),
        prev = state.get(a);
      state.set(a, {
        version: (prev?.version ?? 0) + 1,
        props: { ...prev?.props, ...patch },
      });
      listeners.get(a)?.forEach((fn) => fn());
    },
    subscribe(id, fn) {
      const a = address(id);
      if (!listeners.has(a)) listeners.set(a, new Set());
      listeners.get(a).add(fn);
      return () => listeners.get(a)?.delete(fn);
    },
  };
}

export async function mount(text) {
  const library = await buildCodeCatalogLibrary();
  const project = await loadCatalogProjectText(text, library);
  const { root } = createPublishedSession(project, library);
  const records = [...root.domInputs.values()];
  const menu = records.find((n) => n.bindingId === "menutrigger");
  const select = records.find(
    (n) => n.bindingId === "select" && n.sourceId.startsWith("project:"),
  );
  function Condition({ id, change }) {
    const runtime = useMemo(() => rowRuntime("conditions", id), [id]);
    const context = {
      runtime,
      controlPart: (node, el) => {
        if (node.bindingId === "menu")
          return cloneElement(el, { onAction: () => change(id) });
        return el;
      },
    };
    return <div data-row={id}>{renderCatalogDom(root, menu.id, context)}</div>;
  }
  function Rows() {
    const [count, setCount] = useState(0),
      [picked, pick] = useState("");
    const [ids, setIds] = useState(["A", "B"]),
      [edits, setEdits] = useState([]);
    const context = {
      controlPart: (node, el) => {
        if (node.bindingId === "select")
          return cloneElement(el, {
            value: picked || null,
            onChange: (key) => pick(String(key)),
          });
        if (node.bindingId !== "listbox") return el;
        const item = node.children
          .map((id) => root.domInputs.get(id))
          .find((n) => n?.bindingId === "listboxitem");
        const options = Array.from({ length: count }, (_, index) => {
          const key = "task-" + index;
          const label = "Task " + index;
          const content = renderCatalogDom(root, item.id, {
            controlPart: (part, element) => {
              if (part.id === item.id)
                return cloneElement(element, {
                  id: key,
                  textValue: label,
                  "aria-label": label,
                });
              if (part.bindingId === "text")
                return cloneElement(element, {}, label);
              return element;
            },
          });
          return cloneElement(content, { key });
        });
        return cloneElement(el, {}, options);
      },
    };
    return (
      <>
        <select
          aria-label="Candidates"
          value={count}
          onChange={(e) => {
            setCount(Number(e.target.value));
            pick("");
          }}
        >
          {[0, 1, 200].map((n) => (
            <option key={n}>{n}</option>
          ))}
        </select>
        {count > 0 && (
          <section id="parents">
            {renderCatalogDom(root, select.id, context)}
          </section>
        )}
        <output id="picked">{picked}</output>
        {ids.map((id) => (
          <Condition
            key={id}
            id={id}
            change={(key) => setEdits((list) => [...list, key])}
          />
        ))}
        <button
          id="reorder"
          onClick={() => setIds((list) => [...list].reverse())}
        >
          Reorder
        </button>
        <button
          id="delete"
          onClick={() =>
            setIds((list) => list.map((id) => (id === "B" ? "C" : id)))
          }
        >
          Replace B
        </button>
        <output id="edits">{edits.join(",")}</output>
      </>
    );
  }
  createRoot(document.getElementById("root")).render(<Rows />);
}
