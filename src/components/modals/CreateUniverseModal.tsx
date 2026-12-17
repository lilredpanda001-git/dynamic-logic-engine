import { useState } from "react";
import { useUniverse } from "../../context/UniverseContext";
import type { WorkspaceMode } from "../../types/universe";
import { Modal } from "../common/UI";

export default function CreateUniverseModal({ onClose }: { onClose: () => void }) {
  const { createNewProject } = useUniverse();
  const [name, setName] = useState("");
  const [patchVersion, setPatchVersion] = useState("Patch v1.0.0");
  const [workspaceMode, setWorkspaceMode] = useState<WorkspaceMode>("gamedev");
  const [powerCeiling, setPowerCeiling] = useState("8500");
  const [startWithSample, setStartWithSample] = useState(false);
  const [error, setError] = useState("");

  const create = () => {
    setError("");
    const ceiling = Number(powerCeiling);
    if (!name.trim()) {
      setError("Enter a name for your universe or project.");
      return;
    }
    if (!patchVersion.trim()) {
      setError("Enter an initial patch or story arc label.");
      return;
    }
    if (!Number.isFinite(ceiling) || ceiling <= 0) {
      setError("Power ceiling must be a positive number.");
      return;
    }
    try {
      createNewProject({
        name: name.trim(),
        patchVersion: patchVersion.trim(),
        workspaceMode,
        powerCeiling: ceiling,
        startWithSample,
      });
      setName("");
      setPatchVersion("Patch v1.0.0");
      setWorkspaceMode("gamedev");
      setPowerCeiling("8500");
      setStartWithSample(false);
      onClose();
    } catch (createError) {
      console.error("Unable to create the universe.", createError);
      setError(
        createError instanceof Error ? createError.message : "Unable to create the universe.",
      );
    }
  };

  return (
    <Modal title="Create a universe" onClose={onClose}>
      <p className="modal-intro">Set up a new project for your next world.</p>
      <label className="field-label">
        Universe / Project Name
        <input
          autoFocus
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="e.g. Aether Chronicles"
        />
      </label>
      <div className="form-grid">
        <label className="field-label">
          Initial Patch or Story Arc Label
          <input
            value={patchVersion}
            onChange={(event) => setPatchVersion(event.target.value)}
            placeholder="Patch v1.0.0 or Arc 1"
          />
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
      </div>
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
      <div className="project-start-options">
        <button
          type="button"
          className={!startWithSample ? "selected" : ""}
          onClick={() => setStartWithSample(false)}
        >
          <strong>Start Blank Universe</strong>
          <small>Build your factions and roster from scratch.</small>
        </button>
        <button
          type="button"
          className={startWithSample ? "selected" : ""}
          onClick={() => setStartWithSample(true)}
        >
          <strong>Start with Sample Data</strong>
          <small>Explore with Aether Chronicles as your starting point.</small>
        </button>
      </div>
      {error && (
        <p className="crud-error" role="alert">
          {error}
        </p>
      )}
      <div className="modal-actions">
        <button className="secondary" onClick={onClose}>
          Cancel
        </button>
        <button className="primary" onClick={create}>
          Create Project
        </button>
      </div>
    </Modal>
  );
}
