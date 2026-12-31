/**
 * ApiServerSection — the project's API servers (ADR-356): where the endpoints send. One row a
 * server; the picked one is edited below the list. Its key is what a delivered app's environment
 * file gives another address by.
 */
import { useState } from "react";
import { Server } from "lucide-react";
import { Button } from "react-aria-components/Button";
import { GridList, GridListItem } from "react-aria-components/GridList";
import type { ApiServerDraft } from "@composition/shared";
import type { ApiServer } from "../../../../types/builder/data.types";
import { suggestApiServerKey } from "../../../../utils/data/apiServer";
import { iconEditProps, iconProps } from "../../../../utils/ui/uiConstants";
import { notifyEditError } from "../../../catalogRuntime/operationNotice";
import { ConfirmDialog } from "../../../components/overlay";
import { Section } from "../../../components/panel/Section";
import { PropertyInput } from "../../../components/property/PropertyInput";
import { PropertySwitch } from "../../../components/property/PropertySwitch";
import { ActionIconButton } from "../../../components/ui/ActionIconButton";
import { ACTION_ICONS } from "../../../config/actionIcons";
import { useApiEndpoints, useDataStore } from "../../../stores/data";
import { useDataTableI18n } from "../useDataTableI18n";

const AddIcon = ACTION_ICONS.add;
const DeleteIcon = ACTION_ICONS.delete;

export function ApiServerSection({ projectId }: { projectId: string }) {
  const { t } = useDataTableI18n();
  const serverMap = useDataStore((state) => state.apiServers);
  const endpoints = useApiEndpoints();
  const applyDataChange = useDataStore((state) => state.applyDataChange);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<ApiServer | null>(null);
  const [refused, setRefused] = useState(0);
  const servers = [...serverMap.values()];
  const editing = servers.find((server) => server.id === editingId);
  const uses = (server: ApiServer) =>
    endpoints.filter((endpoint) => endpoint.serverId === server.id).length;

  const define = async (server: ApiServerDraft) => {
    try {
      await applyDataChange(
        { ops: [{ op: "define_api_server", server }], origin: "user" },
        { projectId },
      );
    } catch (error) {
      notifyEditError(error);
      // (The refused text leaves the field: it shows what is stored.)
      setRefused((count) => count + 1);
    }
  };
  const edit = (server: ApiServer, patch: Partial<ApiServer>) =>
    void define({ ...server, ...patch });
  const add = async () => {
    const key = suggestApiServerKey("/", servers);
    const id = crypto.randomUUID();
    await define({ id, key, name: key, baseUrl: "/" });
    setEditingId(id);
  };
  const remove = async (server: ApiServer) => {
    setPendingDelete(null);
    try {
      await applyDataChange({
        ops: [{ op: "delete_api_server", serverId: server.id }],
        origin: "user",
      });
    } catch (error) {
      notifyEditError(error);
    }
  };

  return (
    <Section
      id="api-servers"
      title={t("apiServers")}
      badge={
        <span className="category-count">
          {t("countItems", { count: servers.length })}
        </span>
      }
      actions={
        <ActionIconButton
          aria-label={t("apiServerAdd")}
          tooltip={t("apiServerAdd")}
          onPress={() => void add()}
        >
          <AddIcon {...iconProps} />
        </ActionIconButton>
      }
      collapsible={false}
    >
      {servers.length > 0 && (
        <GridList
          className="datatable-tree"
          aria-label={t("apiServers")}
          selectionMode="single"
          selectionBehavior="replace"
          selectedKeys={editing ? [editing.id] : []}
          onSelectionChange={(keys) => {
            const id = keys === "all" ? undefined : [...keys][0];
            setEditingId(id === undefined ? null : String(id));
          }}
        >
          {servers.map((server) => (
            <GridListItem
              key={server.id}
              id={server.id}
              textValue={server.name}
              className="datatable-tree-item"
            >
              {({ isSelected, isFocusVisible }) => (
                <div
                  className={`elementItem ${isSelected ? "active" : ""} ${
                    isFocusVisible ? "focused" : ""
                  }`}
                >
                  <div className="elementItemIcon">
                    <Server {...iconEditProps} />
                  </div>
                  <div className="elementItemLabel">
                    <span className="datatable-tree-name">{server.name}</span>
                    <span
                      className="datatable-tree-meta"
                      title={server.baseUrl}
                    >
                      {[
                        server.baseUrl || "/",
                        t("apiServerUses", { count: uses(server) }),
                      ].join(" · ")}
                    </span>
                  </div>
                  <div className="elementItemActions">
                    <Button
                      className="iconButton"
                      isDisabled={uses(server) > 0}
                      onPress={() => setPendingDelete(server)}
                      aria-label={t("apiServerDelete", { name: server.name })}
                    >
                      <DeleteIcon {...iconEditProps} />
                    </Button>
                  </div>
                </div>
              )}
            </GridListItem>
          ))}
        </GridList>
      )}
      {editing && (
        <>
          <PropertyInput
            key={`name:${editing.id}:${refused}`}
            label={t("apiServerName")}
            value={editing.name}
            onChange={(name) => edit(editing, { name })}
          />
          <PropertyInput
            key={`key:${editing.id}:${refused}`}
            label={t("apiServerKey")}
            value={editing.key}
            onChange={(key) => edit(editing, { key })}
          />
          <PropertyInput
            key={`address:${editing.id}:${refused}`}
            label={t("apiServerAddress")}
            value={editing.baseUrl}
            onChange={(baseUrl) => edit(editing, { baseUrl: baseUrl.trim() })}
          />
          <PropertySwitch
            label={t("apiServerCookies")}
            isSelected={editing.credentials === "include"}
            onChange={(on) =>
              edit(editing, { credentials: on ? "include" : "same-origin" })
            }
          />
        </>
      )}
      <ConfirmDialog
        isOpen={pendingDelete !== null}
        title={t("apiServerDelete", { name: pendingDelete?.name ?? "" })}
        message={t("deleteMessage", { name: pendingDelete?.name ?? "" })}
        onConfirm={() => pendingDelete && void remove(pendingDelete)}
        onCancel={() => setPendingDelete(null)}
      />
    </Section>
  );
}
