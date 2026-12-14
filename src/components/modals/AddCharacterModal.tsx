import { useState } from "react";
import { useUniverse } from "../../context/UniverseContext";
import type { CharacterTier } from "../../types/universe";
import { Modal } from "../common/UI";

export default function AddCharacterModal({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (characterId: string) => void;
}) {
  const { activeProject, addCharacter } = useUniverse();
  const [name, setName] = useState("");
  const [factionId, setFactionId] = useState(activeProject.factions[0]?.id ?? "");
  const [tier, setTier] = useState<CharacterTier>("B");

  const create = () => {
    if (!name.trim()) return;
    const character = addCharacter({
      name: name.trim(),
      factionId: activeProject.factions.some((faction) => faction.id === factionId)
        ? factionId
        : null,
      tier,
    });
    onCreated(character.id);
  };

  return (
    <Modal title="Add character" onClose={onClose}>
      <p className="modal-intro">Add a new character to the {activeProject.name} roster.</p>
      <label className="field-label">
        Character name
        <input
          autoFocus
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="e.g. Elara Voss"
        />
      </label>
      <div className="form-grid">
        <label className="field-label">
          Faction
          <select value={factionId} onChange={(event) => setFactionId(event.target.value)}>
            <option value="">Unaffiliated / None</option>
            {activeProject.factions.map((faction) => (
              <option value={faction.id} key={faction.id}>
                {faction.name}
              </option>
            ))}
          </select>
        </label>
        <label className="field-label">
          Tier
          <select value={tier} onChange={(event) => setTier(event.target.value as CharacterTier)}>
            {["E", "D", "C", "B", "A", "S"].map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </label>
      </div>
      <div className="modal-actions">
        <button className="secondary" onClick={onClose}>
          Cancel
        </button>
        <button className="primary" onClick={create} disabled={!name.trim()}>
          Add character
        </button>
      </div>
    </Modal>
  );
}
