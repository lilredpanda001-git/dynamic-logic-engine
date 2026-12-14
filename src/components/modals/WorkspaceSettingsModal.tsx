import { useState } from "react";
import { useUniverse } from "../../context/UniverseContext";
import { Modal } from "../common/UI";

export default function WorkspaceSettingsModal({ onClose }: { onClose: () => void }) {
  const { activeProject, projects, updateProjectSettings, deleteProject } = useUniverse();
  const [name, setName] = useState(activeProject.name);
  const [patchVersion, setPatchVersion] = useState(activeProject.patchVersion);
  const [powerCeiling, setPowerCeiling] = useState(String(activeProject.powerCeiling));
  const [error, setError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [saving, setSaving] = useState(false);

  const save = () => {
    setError("");
    try {
      updateProjectSettings({ name, patchVersion, powerCeiling: Number(powerCeiling) });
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
      <p className="modal-intro">Update the name, version, or power rules for this universe.</p>
      <label className="field-label">
        Universe / Project Name
        <input autoFocus value={name} onChange={(event) => setName(event.target.value)} />
      </label>
      <label className="field-label">
        Patch or Story Arc Label
        <input value={patchVersion} onChange={(event) => setPatchVersion(event.target.value)} />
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
