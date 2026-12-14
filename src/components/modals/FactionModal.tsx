import { useState } from "react";
import { useUniverse } from "../../context/UniverseContext";
import type { Faction } from "../../types/universe";
import { Modal } from "../common/UI";

const archetypes = ["Order", "Defense", "Chaos", "Intrigue"];

export default function FactionModal({
  faction,
  onClose,
}: {
  faction?: Faction;
  onClose: () => void;
}) {
  const { addFaction, updateFaction } = useUniverse();
  const [name, setName] = useState(faction?.name ?? "");
  const [archetype, setArchetype] = useState(faction?.archetype ?? "Order");
  const [description, setDescription] = useState(faction?.description ?? "");
  const [error, setError] = useState("");

  const save = () => {
    setError("");
    try {
      const input = { name, archetype, description };
      if (faction) updateFaction(faction.id, input);
      else addFaction(input);
      onClose();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Unable to save faction.");
    }
  };

  return (
    <Modal title={faction ? "Edit faction" : "Create faction"} onClose={onClose}>
      <p className="modal-intro">
        {faction ? "Update this faction’s details." : "Create a faction to organize your universe."}
      </p>
      <label className="field-label">
        Faction name
        <input
          autoFocus
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="e.g. The Starbound"
        />
      </label>
      <label className="field-label">
        Archetype
        <select value={archetype} onChange={(event) => setArchetype(event.target.value)}>
          {!archetypes.includes(archetype) && <option value={archetype}>{archetype}</option>}
          {archetypes.map((item) => (
            <option value={item} key={item}>
              {item}
            </option>
          ))}
        </select>
      </label>
      <label className="field-label">
        Description
        <textarea
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          rows={3}
          placeholder="What defines this faction?"
        />
      </label>
      {error && (
        <p className="crud-error" role="alert">
          {error}
        </p>
      )}
      <div className="modal-actions">
        <button className="secondary" onClick={onClose}>
          Cancel
        </button>
        <button className="primary" onClick={save} disabled={!name.trim()}>
          {faction ? "Save faction" : "Create faction"}
        </button>
      </div>
    </Modal>
  );
}
