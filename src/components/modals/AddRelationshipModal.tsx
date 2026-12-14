import { useState } from "react";
import { useUniverse } from "../../context/UniverseContext";
import type { RelationshipStatus } from "../../types/universe";
import { Modal } from "../common/UI";

export default function AddRelationshipModal({ onClose }: { onClose: () => void }) {
  const { activeProject, addRelationship } = useUniverse();
  const entities = [
    ...activeProject.factions.map((faction) => ({ id: faction.id, name: faction.name })),
    ...activeProject.characters.map((character) => ({ id: character.id, name: character.name })),
  ];
  const [sourceId, setSourceId] = useState(entities[0]?.id ?? "");
  const [targetId, setTargetId] = useState(entities[1]?.id ?? entities[0]?.id ?? "");
  const [status, setStatus] = useState<RelationshipStatus>("allied");

  const create = () => {
    if (!sourceId || !targetId || sourceId === targetId) return;
    addRelationship(sourceId, targetId, status);
    onClose();
  };

  return (
    <Modal title="Add relationship" onClose={onClose}>
      <p className="modal-intro">Connect two entities in your universe.</p>
      <div className="form-grid">
        <label className="field-label">
          From
          <select value={sourceId} onChange={(event) => setSourceId(event.target.value)}>
            {entities.map((entity) => <option value={entity.id} key={entity.id}>{entity.name}</option>)}
          </select>
        </label>
        <label className="field-label">
          To
          <select value={targetId} onChange={(event) => setTargetId(event.target.value)}>
            {entities.map((entity) => <option value={entity.id} key={entity.id}>{entity.name}</option>)}
          </select>
        </label>
      </div>
      <label className="field-label">
        Relationship
        <select value={status} onChange={(event) => setStatus(event.target.value as RelationshipStatus)}>
          <option value="allied">Allied</option>
          <option value="hostile">Hostile</option>
          <option value="neutral">Neutral</option>
        </select>
      </label>
      <div className="modal-actions">
        <button className="secondary" onClick={onClose}>Cancel</button>
        <button className="primary" onClick={create} disabled={entities.length < 2 || sourceId === targetId}>Add relationship</button>
      </div>
    </Modal>
  );
}
