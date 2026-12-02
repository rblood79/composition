import { useId, useState, type ReactElement } from "react";
import { Button } from "react-aria-components/Button";
import { Dialog } from "react-aria-components/Dialog";
import { Form } from "react-aria-components/Form";
import { Heading } from "react-aria-components/Heading";
import { Label } from "react-aria-components/Label";
import { ListBox, ListBoxItem } from "react-aria-components/ListBox";
import { Modal } from "react-aria-components/Modal";
import { Popover } from "react-aria-components/Popover";
import { Select, SelectValue } from "react-aria-components/Select";
import { Input, TextField } from "react-aria-components/TextField";
import type { TimelineTask } from "../resolution/tableTimelineSource";
import { ganttWords } from "../document/ganttLabels";
import type { CatalogCompositionRoot } from "./compositionRoot";
import { withRuntime, type CatalogDomRuntime } from "./domBinding.runtime";
import {
  addGanttTask,
  canAddGanttTask,
  canParentGanttTask,
} from "./ganttTaskCreation";
import { GanttColorGrid } from "./ganttColorGrid.components";
import { useCatalogLocalized } from "./localizedStrings";
import {
  ganttBinding,
  ganttColorWritable,
  type GanttScene,
} from "./tableTimelineEditing";

export function GanttAddTask({
  root,
  owner,
  runtime,
  scene,
  trigger,
  triggerId,
}: {
  root: CatalogCompositionRoot;
  owner: string;
  runtime: CatalogDomRuntime;
  scene: GanttScene;
  trigger: ReactElement;
  triggerId: string;
}) {
  const words = useCatalogLocalized(ganttWords);
  const heading = useId();
  const binding = ganttBinding(root, owner, runtime);
  const [form, setForm] = useState<{
    opened: typeof binding;
    title: string;
    color?: string;
    parent?: Pick<TimelineTask, "key" | "storeKey">;
    failed?: boolean;
  }>();
  if (!canAddGanttTask(scene, binding)) return null;
  const parents = form
    ? [...scene.trackOf.values()].filter((task) =>
        canParentGanttTask(task, binding),
      )
    : [];
  return (
    <>
      {withRuntime(trigger, {
        onPress: () => setForm({ opened: binding, title: "" }),
      })}
      {form && (
        <Modal
          isOpen
          isDismissable
          onOpenChange={(open) => {
            if (!open) setForm(undefined);
          }}
        >
          <Dialog data-gantt-task-dialog="" aria-labelledby={heading}>
            <Heading id={heading} slot="title">
              {words.addTask}
            </Heading>
            <Form
              aria-labelledby={heading}
              onSubmit={(event) => {
                event.preventDefault();
                const button = root.domInputs.get(triggerId);
                const enabled =
                  button &&
                  !button.derivedProps?.isDisabled &&
                  !(
                    runtime.overrideOf(triggerId)?.isDisabled ??
                    button.props.isDisabled
                  );
                if (
                  enabled &&
                  addGanttTask(
                    root,
                    owner,
                    runtime,
                    form.opened,
                    form.parent,
                    form.title,
                    form.color,
                  )
                )
                  setForm(undefined);
                else setForm({ ...form, failed: true });
              }}
            >
              <TextField
                autoFocus
                isRequired
                name="title"
                value={form.title}
                onChange={(title) => setForm({ ...form, title })}
              >
                <Label>{words.title}</Label>
                <Input />
              </TextField>
              {(parents.length > 0 || form.parent !== undefined) && (
                <Select
                  name="parent"
                  value={
                    form.parent === undefined
                      ? "root"
                      : "task:" + form.parent.key
                  }
                  onChange={(key) =>
                    setForm({
                      ...form,
                      parent:
                        key === "root"
                          ? undefined
                          : scene.trackOf.get(String(key).slice(5)),
                    })
                  }
                >
                  <Label>{words.parentTask}</Label>
                  <Button>
                    <SelectValue />
                  </Button>
                  <Popover>
                    <ListBox>
                      <ListBoxItem id="root">{words.topLevel}</ListBoxItem>
                      {parents.map((task) => (
                        <ListBoxItem key={task.key} id={"task:" + task.key}>
                          {task.title}
                        </ListBoxItem>
                      ))}
                    </ListBox>
                  </Popover>
                </Select>
              )}
              {ganttColorWritable(binding) && (
                <GanttColorGrid
                  value={form.color}
                  onChange={(color) => setForm({ ...form, color })}
                />
              )}
              {form.failed && <p role="alert">{words.taskFailed}</p>}
              <Button type="submit">{words.addTask}</Button>
              <Button type="button" onPress={() => setForm(undefined)}>
                {words.close}
              </Button>
            </Form>
          </Dialog>
        </Modal>
      )}
    </>
  );
}
