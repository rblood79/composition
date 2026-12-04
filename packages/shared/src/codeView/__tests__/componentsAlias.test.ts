import { describe, expect, it } from "vitest";
import {
  codeViewComponentsAlias,
  codeViewComponentsAliases,
  codeViewComponentsTagType,
} from "../files/names";
import { parseCodeView } from "../inverse/parse";

/**
 * 사용자 결정 2026-12-04 — a file's own name's component is imported as `Components<Name>` (S2's
 * `Button as RACButton`). The alias steps past the project's names (a user component the file may
 * place — an unlocked Library origin's file too, whose name is not a project name), and the code
 * reads it back from the file's own import line.
 */
describe("Code view — Components<Name> alias", () => {
  it("takes the next number past a name the project uses (`ComponentsPopover` → `ComponentsPopover2`)", () => {
    expect(codeViewComponentsAlias("Popover")).toBe("ComponentsPopover");
    expect(
      codeViewComponentsAlias(
        "Popover",
        new Set(["ComponentsPopover", "ComponentsPopover2"]),
      ),
    ).toBe("ComponentsPopover3");
  });

  it("reads the alias from the import line, only for the file's own name", () => {
    const aliases = codeViewComponentsAliases(
      [
        "import {OverlayArrow, Popover as ComponentsPopover2} from '@composition/components/Popover';",
        "import {Button as Other} from '@composition/components/Button';",
      ],
      "Popover",
    );
    expect([...aliases]).toEqual([["ComponentsPopover2", "Popover"]]);
    expect(codeViewComponentsTagType("ComponentsPopover2", aliases)).toBe(
      "Popover",
    );
    // (A user component of that name placed in the file stays itself.)
    expect(codeViewComponentsTagType("ComponentsPopover", aliases)).toBe(
      "ComponentsPopover",
    );
  });

  it("parses an aliased element as its type and a same-named user component as itself", () => {
    const parsed = parseCodeView(
      [
        "import {DialogTrigger} from '@composition/components/Dialog';",
        "import {Popover as ComponentsPopover2} from '@composition/components/Popover';",
        "import {ComponentsPopover} from './ComponentsPopover';",
        "",
        "type PopoverProps = {};",
        "",
        "export function Popover(props: PopoverProps) {",
        "",
        "  return (",
        "    <>",
        "      <DialogTrigger>",
        "        <ComponentsPopover2 />",
        "        <ComponentsPopover />",
        "      </DialogTrigger>",
        "    </>",
        "  );",
        "}",
      ].join("\n"),
    );
    const trigger = parsed.jsx!.roots[0]!;
    expect(trigger.children.map((child) => child.type)).toEqual([
      "Popover",
      "ComponentsPopover",
    ]);
  });
});
