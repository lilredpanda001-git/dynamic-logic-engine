import { useState } from "react";
import { useUniverse } from "../../context/UniverseContext";
import { Modal } from "../common/UI";

export default function CreatePatchModal({ onClose }: { onClose: () => void }) {
  const { activeProject, activePatch, createPatch } = useUniverse();
  const [label, setLabel] = useState(
    activeProject.workspaceMode === "gamedev" ? "Patch v2.4.1" : "Arc 2 · Draft 1",
  );
  const [branchFromId, setBranchFromId] = useState(activePatch.id);
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");

  const create = () => {
    setError("");
    try {
      createPatch({ label, notes, branchFromId });
      onClose();
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : "Unable to create a draft.");
    }
  };

  const actionLabel =
    activeProject.workspaceMode === "gamedev" ? "New Patch Version" : "New Story Arc / Chapter";

  return (
    <Modal title={actionLabel} onClose={onClose}>
      <p className="modal-intro">
        Create a draft snapshot branched from any saved version in this project.
      </p>
      <label className="field-label">
        Label
        <input autoFocus value={label} onChange={(event) => setLabel(event.target.value)} />
      </label>
      <label className="field-label">
        Branch from
        <select value={branchFromId} onChange={(event) => setBranchFromId(event.target.value)}>
          {Object.values(activeProject.patches).map((patch) => (
            <option key={patch.id} value={patch.id}>
              {patch.label} · {patch.status}
            </option>
          ))}
        </select>
      </label>
      <label className="field-label">
        Summary notes <span className="muted">(optional)</span>
        <textarea
          rows={3}
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          placeholder="What changes in this patch or story arc?"
        />
      </label>
      {error && (
        <p className="auth-error" role="alert">
          {error}
        </p>
      )}
      <div className="modal-actions">
        <button className="secondary" onClick={onClose}>
          Cancel
        </button>
        <button className="primary" onClick={create} disabled={!label.trim()}>
          Create draft
        </button>
      </div>
    </Modal>
  );
}
