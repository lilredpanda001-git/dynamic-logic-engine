import { useState } from "react";
import { useUniverse } from "../../context/UniverseContext";
import type { WorkspaceMode } from "../../types/universe";
import { Modal } from "../common/UI";

export default function WorkspaceSettingsModal({ onClose }: { onClose: () => void }) {
  const { activeProject, projects, updateProjectSettings, deleteProject } = useUniverse();
  const [name, setName] = useState(activeProject.name);
  const [workspaceMode, setWorkspaceMode] = useState<WorkspaceMode>(activeProject.workspaceMode);
  const [powerCeiling, setPowerCeiling] = useState(String(activeProject.defaultPowerCeiling));
  const [error, setError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [saving, setSaving] = useState(false);

  const save = () => {
    setError("");
    try {
      updateProjectSettings({ name, workspaceMode, powerCeiling: Number(powerCeiling) });
      onClose();
    } catch (saveError) {
      setError(
        saveError instanceof Error ? saveError.message : "Unable to update project settings.",
      );
    }
  };
  const removeProject = async () => {
    setSaving(true);
    setError("");
    try {
      await deleteProject(activeProject.id);
      onClose();
    } catch (deleteError) {
      setError(
        deleteError instanceof Error ? deleteError.message : "Unable to delete this project.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title="Workspace settings" onClose={onClose}>
      <p className="modal-intro">
        Update the universe name, workspace mode, and default power rules.
      </p>
      <label className="field-label">
        Universe / Project Name
        <input autoFocus value={name} onChange={(event) => setName(event.target.value)} />
      </label>
      <label className="field-label">
        Workspace Mode
        <select
          value={workspaceMode}
          onChange={(event) => setWorkspaceMode(event.target.value as WorkspaceMode)}
        >
          <option value="gamedev">Game Dev Patch</option>
          <option value="fiction">Fiction Universe</option>
        </select>
      </label>
      <label className="field-label">
        Power Ceiling
        <input
          type="number"
          min="1"
          value={powerCeiling}
          onChange={(event) => setPowerCeiling(event.target.value)}
        />
      </label>
      {projects.length > 1 && (
        <div className="delete-project">
          {!confirmDelete ? (
            <button className="danger-outline" onClick={() => setConfirmDelete(true)}>
              Delete this project
            </button>
          ) : (
            <div className="delete-confirm">
              <p>
                Delete <strong>{activeProject.name}</strong>? This removes its cloud data
                permanently.
              </p>
              <button className="danger-button" onClick={removeProject} disabled={saving}>
                {saving ? "Deleting..." : "Confirm delete"}
              </button>
              <button className="secondary" onClick={() => setConfirmDelete(false)}>
                Keep project
              </button>
            </div>
          )}
        </div>
      )}
      {error && (
        <p className="auth-error" role="alert">
          {error}
        </p>
      )}
      <div className="modal-actions">
        <button className="secondary" onClick={onClose}>
          Cancel
        </button>
        <button className="primary" onClick={save}>
          Save Settings
        </button>
      </div>
    </Modal>
  );
}
