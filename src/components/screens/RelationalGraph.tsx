import { useRef, useState } from "react";
import { useUniverse } from "../../context/UniverseContext";
import type {
  DeepLink,
  EntityPosition,
  Relationship,
  RelationshipStatus,
} from "../../types/universe";
import { ActionIcon, Pill, ScreenHeader, StatusFooter } from "../common/UI";

type GraphNode = {
  id: string;
  name: string;
  type: "Faction" | "Character";
  meta: string;
  position: EntityPosition;
};

function fmt(value: number) {
  return Math.round(value).toLocaleString("en-US");
}

function edgePosition(node: GraphNode) {
  return { x: node.position.x * 10 + 85, y: node.position.y * 6.2 + 30 };
}

export default function RelationalGraph({
  onAddRelationship,
  onAddFaction,
  onNavigateToMatrix,
  onSelectionChange,
  onEditEntity,
  onDeleteEntity,
}: {
  onAddRelationship: () => void;
  onAddFaction: () => void;
  onNavigateToMatrix: (characterId: string) => void;
  onSelectionChange: (link: DeepLink | null) => void;
  onEditEntity: (link: DeepLink) => void;
  onDeleteEntity: (link: DeepLink) => void;
}) {
  const {
    activeProject,
    updateRelationship,
    updateRelationshipStatus,
    deleteRelationship,
    updateNodePosition,
    deepLink,
  } = useUniverse();
  const [filter, setFilter] = useState("All entities");
  const [relationshipFilter, setRelationshipFilter] = useState("All relationships");
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [openRelationshipId, setOpenRelationshipId] = useState<string | null>(null);
  const [relationshipLabel, setRelationshipLabel] = useState("");
  const panDrag = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const nodeDrag = useRef<{ id: string; pointerId: number } | null>(null);

  const nodes: GraphNode[] = [
    ...activeProject.factions.map((faction) => ({
      id: faction.id,
      name: faction.name,
      type: "Faction" as const,
      meta: `${activeProject.characters.filter((character) => character.factionId === faction.id).length} characters · ${faction.description}`,
      position: faction.position,
    })),
    ...activeProject.characters
      .filter((character) => character.showOnGraph !== false)
      .map((character) => ({
        id: character.id,
        name: character.name,
        type: "Character" as const,
        meta: `Tier ${character.tier}`,
        position: character.position,
      })),
  ];
  const nodeById = new Map(nodes.map((node) => [node.id, node]));
  const visible = nodes.filter(
    (node) => filter === "All entities" || node.type === filter.slice(0, -1),
  );
  const selectedNode = nodes.find((node) => node.id === deepLink?.entityId);
  const selectedCharacter = activeProject.characters.find(
    (character) => character.id === selectedNode?.id,
  );
  const selectedFaction = activeProject.factions.find((faction) => faction.id === selectedNode?.id);
  const visibleRelationships = activeProject.relationships.filter((relationship) => {
    if (
      relationshipFilter !== "All relationships" &&
      relationship.status !== relationshipFilter.toLowerCase()
    )
      return false;
    return (
      visible.some((node) => node.id === relationship.sourceId) &&
      visible.some((node) => node.id === relationship.targetId)
    );
  });
  const cycleStatus = (relationship: Relationship) => {
    const next: Record<RelationshipStatus, RelationshipStatus> = {
      allied: "hostile",
      hostile: "neutral",
      neutral: "allied",
    };
    updateRelationshipStatus(relationship.id, next[relationship.status]);
  };
  const onCanvasDown = (event: React.MouseEvent<HTMLDivElement>) => {
    if (event.target === event.currentTarget || (event.target as HTMLElement).tagName === "svg") {
      panDrag.current = { x: event.clientX, y: event.clientY, ox: pan.x, oy: pan.y };
    }
  };
  const onCanvasMove = (event: React.MouseEvent<HTMLDivElement>) => {
    if (panDrag.current) {
      setPan({
        x: panDrag.current.ox + event.clientX - panDrag.current.x,
        y: panDrag.current.oy + event.clientY - panDrag.current.y,
      });
    }
  };
  const onNodePointerMove = (event: React.PointerEvent<HTMLButtonElement>) => {
    const dragging = nodeDrag.current;
    if (
      !dragging ||
      dragging.id !== event.currentTarget.dataset.nodeId ||
      dragging.pointerId !== event.pointerId
    )
      return;
    const canvas = event.currentTarget.closest(".graph-canvas");
    if (!(canvas instanceof HTMLElement)) return;
    const bounds = canvas.getBoundingClientRect();
    const leftOffset = pan.x + ((1 - zoom) * bounds.width) / 2;
    const topOffset = pan.y + ((1 - zoom) * bounds.height) / 2;
    const position = {
      x: Math.max(
        0,
        Math.min(100, ((event.clientX - bounds.left - leftOffset) / zoom / bounds.width) * 100),
      ),
      y: Math.max(
        0,
        Math.min(100, ((event.clientY - bounds.top - topOffset) / zoom / bounds.height) * 100),
      ),
    };
    updateNodePosition(dragging.id, position);
  };
  const startNodeDrag = (event: React.PointerEvent<HTMLButtonElement>, node: GraphNode) => {
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    nodeDrag.current = { id: node.id, pointerId: event.pointerId };
  };
  const endNodeDrag = () => {
    nodeDrag.current = null;
  };

  return (
    <>
      <ScreenHeader
        title="Relational graph"
        subtitle="Map alliances, expose rivalries, and connect the dots in your universe."
        action={
          <div className="row">
            <button className="secondary" onClick={onAddFaction}>
              ＋ Add faction
            </button>
            <button className="primary" onClick={onAddRelationship}>
              ＋ Add relationship
            </button>
          </div>
        }
      />
      <div className="graph-toolbar" data-tour="modules">
        <div className="tabs">
          {["All entities", "Factions", "Characters"].map((item) => (
            <button
              className={filter === item ? "active" : ""}
              onClick={() => setFilter(item)}
              key={item}
            >
              {item}
            </button>
          ))}
        </div>
        <span>{activeProject.factions.length} factions</span>
        <span>{activeProject.characters.length} characters</span>
        <select
          value={relationshipFilter}
          onChange={(event) => setRelationshipFilter(event.target.value)}
        >
          <option>All relationships</option>
          <option>Allied</option>
          <option>Hostile</option>
          <option>Neutral</option>
        </select>
      </div>
      <div className="graph-shell">
        <div
          className="graph-canvas"
          onMouseDown={onCanvasDown}
          onMouseMove={onCanvasMove}
          onMouseUp={() => {
            panDrag.current = null;
          }}
          onMouseLeave={() => {
            panDrag.current = null;
          }}
        >
          <div
            className="graph-world"
            style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` }}
          >
            <svg className="edges" viewBox="0 0 1000 620" preserveAspectRatio="none">
              {visibleRelationships.map((relationship) => {
                const source = nodeById.get(relationship.sourceId);
                const target = nodeById.get(relationship.targetId);
                if (!source || !target) return null;
                const start = edgePosition(source);
                const end = edgePosition(target);
                return (
                  <line
                    key={relationship.id}
                    className={`edge ${relationship.status}`}
                    x1={start.x}
                    y1={start.y}
                    x2={end.x}
                    y2={end.y}
                  />
                );
              })}
            </svg>
            {visibleRelationships.map((relationship) => {
              const source = nodeById.get(relationship.sourceId);
              const target = nodeById.get(relationship.targetId);
              if (!source || !target) return null;
              const isOpen = relationship.id === openRelationshipId;
              return (
                <div
                  className="relation-control"
                  key={relationship.id}
                  style={{
                    left: `${(source.position.x + target.position.x) / 2 + 7}%`,
                    top: `${(source.position.y + target.position.y) / 2 + 4}%`,
                  }}
                >
                  <button
                    className={`relation-pill ${relationship.status}`}
                    aria-expanded={isOpen}
                    onClick={() => {
                      setOpenRelationshipId(isOpen ? null : relationship.id);
                      setRelationshipLabel(relationship.label ?? "");
                    }}
                  >
                    {relationship.label || relationship.status}
                  </button>
                  {isOpen && (
                    <div
                      className="relationship-popover"
                      onClick={(event) => event.stopPropagation()}
                    >
                      <div className="row between">
                        <strong>Relationship</strong>
                        <button
                          className="popover-close"
                          onClick={() => setOpenRelationshipId(null)}
                          aria-label="Close relationship controls"
                        >
                          ×
                        </button>
                      </div>
                      <div className="relationship-status-options">
                        {(["allied", "hostile", "neutral"] as const).map((status) => (
                          <button
                            key={status}
                            className={`${relationship.status === status ? "active " : ""}${status}`}
                            onClick={() => updateRelationship(relationship.id, { status })}
                          >
                            {status}
                          </button>
                        ))}
                      </div>
                      <label className="popover-label">
                        Short label
                        <input
                          maxLength={40}
                          value={relationshipLabel}
                          onChange={(event) => setRelationshipLabel(event.target.value)}
                          onKeyDown={(event) => {
                            if (event.key === "Enter") {
                              updateRelationship(relationship.id, {
                                label: relationshipLabel || null,
                              });
                              setOpenRelationshipId(null);
                            }
                          }}
                        />
                      </label>
                      <button
                        className="secondary popover-save"
                        onClick={() => {
                          updateRelationship(relationship.id, { label: relationshipLabel || null });
                          setOpenRelationshipId(null);
                        }}
                      >
                        Save label
                      </button>
                      <button
                        className="popover-delete"
                        onClick={() => {
                          deleteRelationship(relationship.id);
                          setOpenRelationshipId(null);
                        }}
                      >
                        Remove relationship
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
            {visible.map((node) => {
              const character = activeProject.characters.find((item) => item.id === node.id);
              return (
                <button
                  key={node.id}
                  data-node-id={node.id}
                  onClick={() =>
                    onSelectionChange({
                      entityId: node.id,
                      entityType: character ? "character" : "faction",
                    })
                  }
                  onPointerDown={(event) => startNodeDrag(event, node)}
                  onPointerMove={onNodePointerMove}
                  onPointerUp={endNodeDrag}
                  onPointerCancel={endNodeDrag}
                  className={`graph-node ${node.type.toLowerCase()} ${deepLink?.entityId === node.id ? "selected" : ""}`}
                  style={{
                    left: `${node.position.x}%`,
                    top: `${node.position.y}%`,
                    touchAction: "none",
                  }}
                >
                  <small>{node.type.toUpperCase()}</small>
                  <strong>{node.name}</strong>
                  <span className="mono">
                    {character ? `${character.tier} · ${fmt(character.powerRating)} PR` : node.meta}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="graph-legend">
            <span className="allied">— Allied</span>
            <span className="hostile">— Hostile</span>
            <span className="neutral">--- Neutral</span>
          </div>
          <div className="zoom-controls">
            <button onClick={() => setZoom(Math.max(0.7, zoom - 0.1))}>−</button>
            <span className="mono">{Math.round(zoom * 100)}%</span>
            <button onClick={() => setZoom(Math.min(1.4, zoom + 0.1))}>＋</button>
            <button
              onClick={() => {
                setZoom(1);
                setPan({ x: 0, y: 0 });
              }}
            >
              Fit
            </button>
          </div>
          <div className="graph-helper">
            Click nodes to inspect · Click relationship pills to edit · Drag nodes to move them
          </div>
        </div>
        {selectedNode && (
          <aside className="card graph-drawer">
            <div className="graph-drawer-heading">
              <small>{selectedNode.type.toUpperCase()} DETAILS</small>
              <div className="row">
                <button
                  className="entity-action"
                  onClick={() =>
                    onEditEntity({
                      entityId: selectedNode.id,
                      entityType: selectedCharacter ? "character" : "faction",
                    })
                  }
                >
                  <ActionIcon name="edit" /> Edit
                </button>
                <button
                  className="entity-action delete"
                  onClick={() =>
                    onDeleteEntity({
                      entityId: selectedNode.id,
                      entityType: selectedCharacter ? "character" : "faction",
                    })
                  }
                >
                  <ActionIcon name="delete" /> Delete
                </button>
                <button
                  className="drawer-close"
                  onClick={() => onSelectionChange(null)}
                  aria-label="Close details"
                >
                  ×
                </button>
              </div>
            </div>
            <h2>{selectedNode.name}</h2>
            <p>
              {selectedCharacter
                ? (activeProject.factions.find(
                    (faction) => faction.id === selectedCharacter.factionId,
                  )?.name ?? "Unaffiliated")
                : (selectedFaction?.archetype ?? selectedNode.meta)}
            </p>
            {selectedCharacter ? (
              <>
                <div className="row">
                  <Pill tone="indigo">Tier {selectedCharacter.tier}</Pill>
                  {selectedCharacter.powerRating > activeProject.powerCeiling && (
                    <Pill tone="danger">Power creep</Pill>
                  )}
                </div>
                <div className="drawer-power">
                  <small>POWER RATING</small>
                  <strong className="mono">{fmt(selectedCharacter.powerRating)}</strong>
                  <span
                    className={
                      selectedCharacter.powerRating > activeProject.powerCeiling
                        ? "danger-text"
                        : "success-text"
                    }
                  >
                    {selectedCharacter.powerRating > activeProject.powerCeiling
                      ? `+${Math.round((selectedCharacter.powerRating / activeProject.powerCeiling - 1) * 100)}% above ceiling`
                      : "Balanced"}
                  </span>
                  <i>
                    <b
                      style={{
                        width: `${Math.min(100, (selectedCharacter.powerRating / activeProject.powerCeiling) * 100)}%`,
                      }}
                    />
                  </i>
                </div>
              </>
            ) : (
              <div className="drawer-power">
                <small>MEMBERS</small>
                <strong className="mono">
                  {
                    activeProject.characters.filter(
                      (character) => character.factionId === selectedNode.id,
                    ).length
                  }
                </strong>
                <span>Active faction</span>
              </div>
            )}
            <div className="relations-list">
              <h4>Relationships</h4>
              {activeProject.relationships
                .filter(
                  (item) => item.sourceId === selectedNode.id || item.targetId === selectedNode.id,
                )
                .slice(0, 4)
                .map((relationship) => {
                  const other = nodeById.get(
                    relationship.sourceId === selectedNode.id
                      ? relationship.targetId
                      : relationship.sourceId,
                  );
                  if (!other) return null;
                  return (
                    <div key={relationship.id}>
                      <i className={relationship.status} />
                      <span>{other.name}</span>
                      <button
                        className={`relation-status-button ${relationship.status}`}
                        onClick={() => cycleStatus(relationship)}
                        title="Change relationship status"
                      >
                        {relationship.status}
                      </button>
                      <button
                        className="relation-remove"
                        onClick={() => deleteRelationship(relationship.id)}
                        aria-label={`Remove relationship with ${other.name}`}
                        title="Remove relationship"
                      >
                        ×
                      </button>
                    </div>
                  );
                })}
              {!activeProject.relationships.some(
                (item) => item.sourceId === selectedNode.id || item.targetId === selectedNode.id,
              ) && <p className="empty-relations">No relationships yet.</p>}
            </div>
            <button
              className="primary open-character"
              onClick={() =>
                selectedCharacter
                  ? onNavigateToMatrix(selectedCharacter.id)
                  : onSelectionChange({ entityId: selectedNode.id, entityType: "faction" })
              }
            >
              Open {selectedCharacter ? "character" : "faction"} →
            </button>
          </aside>
        )}
      </div>
      <StatusFooter
        right={`${nodes.length} entities in view · ${visibleRelationships.length} relationships`}
      />
    </>
  );
}
