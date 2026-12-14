import { useMemo, useState } from "react";
import { icons } from "../../data/icons";
import { useUniverse } from "../../context/UniverseContext";
import type { DeepLink } from "../../types/universe";
import { AppIcon, Modal } from "../common/UI";

export default function CommandPaletteModal({
  onClose,
  onNavigate,
}: {
  onClose: () => void;
  onNavigate: (link: DeepLink) => void;
}) {
  const { activeProject } = useUniverse();
  const [query, setQuery] = useState("");
  const searchResults = useMemo(() => {
    const entities = [
      ...activeProject.characters.map((character) => ({
        name: character.name,
        id: character.id,
        entityType: "character" as const,
        meta: activeProject.factions.find((faction) => faction.id === character.factionId)?.name ?? "Unaligned",
      })),
      ...activeProject.factions.map((faction) => ({
        name: faction.name,
        id: faction.id,
        entityType: "faction" as const,
        meta: "Faction",
      })),
    ];
    return entities.filter((entity) => entity.name.toLowerCase().includes(query.toLowerCase()));
  }, [activeProject, query]);

  return (
    <Modal title="Quick search" onClose={onClose}>
      <label className="modal-search">
        <AppIcon src={icons.search} />
        <input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search characters and factions..." />
        <kbd>ESC</kbd>
      </label>
      <div className="search-results">
        {searchResults.slice(0, 8).map((result) => (
          <button key={`${result.entityType}-${result.id}`} onClick={() => onNavigate({ entityId: result.id, entityType: result.entityType })}>
            <span className="result-avatar">{result.entityType === "faction" ? "F" : result.name[0]}</span>
            <div><strong>{result.name}</strong><small>{result.entityType === "faction" ? "Faction" : "Character"} · {result.meta}</small></div>
            <span>↗</span>
          </button>
        ))}
        {!searchResults.length && <p className="modal-intro">No matching entities found.</p>}
      </div>
    </Modal>
  );
}
