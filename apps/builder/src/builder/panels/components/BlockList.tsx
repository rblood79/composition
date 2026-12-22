import { Blocks } from "lucide-react";
import { useSemanticLabel } from "../../../i18n";
import { EmptyState } from "../../components/feedback/EmptyState";

/**
 * The Blocks tab's body of the Components panel (ADR-329 — a block is a combination of palette
 * components inserted in one step, a copy; a component is one palette item). No block is
 * registered yet: the tab keeps the two apart and tells what will be listed here.
 */
export function BlockList() {
  const textLabel = useSemanticLabel();
  return (
    <EmptyState
      icon={<Blocks size={32} />}
      message={textLabel("No blocks yet")}
      description={textLabel(
        "Blocks add a ready-made combination of components in one step.",
      )}
    />
  );
}
