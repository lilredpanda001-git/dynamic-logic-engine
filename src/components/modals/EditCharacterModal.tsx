import { useState } from "react";
import { useUniverse } from "../../context/UniverseContext";
import type { Character, CharacterTier } from "../../types/universe";
import { Modal } from "../common/UI";

const tiers: CharacterTier[] = ["E", "D", "C", "B", "A", "S"];

export default function EditCharacterModal({
  character,
  onClose,
}: {
  character: Character;
  onClose: () => void;
}) {
  const { activeProject, updateCharacter } = useUniverse();
  const [name, setName] = useState(character.name);
  const [factionId, setFactionId] = useState(character.factionId ?? "");
  const [tier, setTier] = useState<CharacterTier>(character.tier);
  const [title, setTitle] = useState(character.title ?? "");
  const [notes, setNotes] = useState(character.notes ?? "");
  const [stats, setStats] = useState({
    hp: String(character.hp),
    atk: String(character.atk),
    def: String(character.def),
    spd: String(character.spd),
  });
  const [error, setError] = useState("");

  const save = () => {
    setError("");
    try {
      updateCharacter(character.id, {
        name,
        factionId: factionId || null,
        tier,
        title,
        notes,
        hp: Number(stats.hp),
        atk: Number(stats.atk),
        def: Number(stats.def),
        spd: Number(stats.spd),
      });
      onClose();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Unable to update character.");
    }
  };

  return (
    <Modal title="Edit character" onClose={onClose}>
      <p className="modal-intro">Update this character’s roster details and base stats.</p>
      <label className="field-label">
        Character name
        <input autoFocus value={name} onChange={(event) => setName(event.target.value)} />
      </label>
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
      <div className="form-grid">
        <label className="field-label">
          Tier
          <select value={tier} onChange={(event) => setTier(event.target.value as CharacterTier)}>
            {tiers.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </label>
        <label className="field-label">
          Title / role
          <input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Optional"
          />
        </label>
      </div>
      <div className="form-grid">
        {(["hp", "atk", "def", "spd"] as const).map((stat) => (
          <label className="field-label" key={stat}>
            {stat.toUpperCase()}
            <input
              type="number"
              min="0"
              value={stats[stat]}
              onChange={(event) =>
                setStats((current) => ({ ...current, [stat]: event.target.value }))
              }
            />
          </label>
        ))}
      </div>
      <label className="field-label">
        Notes
        <textarea
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          rows={3}
          placeholder="Optional notes"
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
          Save character
        </button>
      </div>
    </Modal>
  );
}
