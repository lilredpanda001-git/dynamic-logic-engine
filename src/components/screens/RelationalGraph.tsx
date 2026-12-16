import { useEffect, useRef, useState } from "react";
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
  onNavigateToMatrix: (entityId: string, entityType: "character" | "faction") => void;
  onSelectionChange: (link: DeepLink | null) => void;
  onEditEntity: (link: DeepLink) => void;
  onDeleteEntity: (link: DeepLink) => void;
}) {
  const {
    activeProject,
    isReadOnly,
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
  const canvasRef = useRef<HTMLDivElement>(null);
  const worldRef = useRef<HTMLDivElement>(null);
  const panDrag = useRef<{
    pointerId: number;
    x: number;
    y: number;
    ox: number;
    oy: number;
  } | null>(null);
  const nodeDrag = useRef<{ id: string; pointerId: number } | null>(null);
  const panDirection = useRef<{ x: number; y: number } | null>(null);
  const panFrame = useRef<number | null>(null);
  const [isPanning, setIsPanning] = useState(false);

  useEffect(
    () => () => {
      if (panFrame.current !== null) cancelAnimationFrame(panFrame.current);
    },
    [],
  );

  const nodes: GraphNode[] = [
    ...activeProject.factions.map((faction) => ({
      id: faction.id,
      name: faction.name,
      type: "Faction" as const,
      meta: `${activeProject.characters.filter((character) => character.factionId === faction.id).length} characters · ${faction.description}`,
      position: faction.position,
    })),
    ...activeProject.characters
      .filter((character) => character.showOnGraph !== false || character.id === deepLink?.entityId)
      .map((character) => ({
        id: character.id,
        name: character.name,
        type: "Character" as const,
        meta: `Tier ${character.tier}`,
        position: character.position,
      })),
  ];
  const nodeById = new Map(nodes.map((node) => [node.id, node]));
  const entityNameById = new Map([
    ...activeProject.factions.map((faction) => [faction.id, faction.name] as const),
    ...activeProject.characters.map((character) => [character.id, character.name] as const),
  ]);
  const visible = nodes.filter(
    (node) => filter === "All entities" || node.type === filter.slice(0, -1),
  );
  const selectedNode = nodes.find((node) => node.id === deepLink?.entityId);
  const selectedCharacter = activeProject.characters.find(
    (character) => character.id === selectedNode?.id,
  );
  const selectedCharacterFaction =
    selectedCharacter?.factionId &&
    activeProject.factions.find((faction) => faction.id === selectedCharacter.factionId);
  const selectedFaction = activeProject.factions.find((faction) => faction.id === selectedNode?.id);
  const factionMembers = selectedFaction
    ? activeProject.characters.filter((character) => character.factionId === selectedFaction.id)
    : [];
  const factionPower = factionMembers.reduce(
    (total, character) => total + character.powerRating,
    0,
  );
  const averageFactionPower = activeProject.factions.length
    ? activeProject.characters.reduce((total, character) => total + character.powerRating, 0) /
      activeProject.factions.length
    : 0;
  useEffect(() => {
    if (!deepLink) return;
    const node = nodes.find((item) => item.id === deepLink.entityId);
    const canvas = canvasRef.current;
    const world = worldRef.current;
    if (!node || !canvas || !world) return;
    const bounds = canvas.getBoundingClientRect();
    const worldWidth = world.offsetWidth || bounds.width;
    const worldHeight = world.offsetHeight || bounds.height;
    setZoom(1);
    setPan({
      x: bounds.width / 2 - (node.position.x / 100) * worldWidth,
      y: bounds.height / 2 - (node.position.y / 100) * worldHeight,
    });
  }, [deepLink?.entityId, deepLink?.entityType]);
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
  const onCanvasPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    const isBackground = event.target === event.currentTarget || event.target === worldRef.current;
    if (!isBackground || (event.button !== 0 && event.button !== 1)) return;
    event.preventDefault();
    window.getSelection()?.removeAllRanges();
    event.currentTarget.setPointerCapture(event.pointerId);
    panDrag.current = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      ox: pan.x,
      oy: pan.y,
    };
    setIsPanning(true);
  };
  const onCanvasPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const dragging = panDrag.current;
    if (!dragging || dragging.pointerId !== event.pointerId) return;
    event.preventDefault();
    setPan({
      x: dragging.ox + event.clientX - dragging.x,
      y: dragging.oy + event.clientY - dragging.y,
    });
  };
  const endCanvasPan = (event?: React.PointerEvent<HTMLDivElement>) => {
    if (event && panDrag.current?.pointerId !== event.pointerId) return;
    panDrag.current = null;
    setIsPanning(false);
  };
  const onCanvasWheel = (event: React.WheelEvent<HTMLDivElement>) => {
    event.preventDefault();
    if (event.ctrlKey || event.shiftKey) {
      setZoom((current) => Math.min(1.4, Math.max(0.7, current * Math.exp(-event.deltaY * 0.002))));
      return;
    }
    setPan((current) => ({
      x: current.x - event.deltaX,
      y: current.y - event.deltaY,
    }));
  };
  const onGraphKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const directions: Record<string, { x: number; y: number }> = {
      ArrowUp: { x: 0, y: -1 },
      ArrowDown: { x: 0, y: 1 },
      ArrowLeft: { x: -1, y: 0 },
      ArrowRight: { x: 1, y: 0 },
    };
    const direction = directions[event.key];
    if (!direction) return;
    const target = event.target;
    if (
      target instanceof HTMLElement &&
      target.closest("input, select, textarea, button, [contenteditable='true']")
    )
      return;
    if (document.querySelector(".modal-backdrop, .tour-layer")) return;
    event.preventDefault();
    setPan((current) => ({
      x: current.x + direction.x * 80,
      y: current.y + direction.y * 80,
    }));
  };
  const startDpadPan = (
    event: React.PointerEvent<HTMLButtonElement>,
    direction: { x: number; y: number },
  ) => {
    event.preventDefault();
    event.stopPropagation();
    if (event.button !== 0) return;
    if (panDirection.current) return;
    panDirection.current = direction;
    setIsPanning(true);
    setPan((current) => ({
      x: current.x + direction.x * 80,
      y: current.y + direction.y * 80,
    }));
    let lastFrame: number | null = null;
    const continuePanning = (time: number) => {
      const activeDirection = panDirection.current;
      if (!activeDirection) return;
      if (lastFrame !== null) {
        const elapsed = Math.min(time - lastFrame, 32);
        setPan((current) => ({
          x: current.x + activeDirection.x * 240 * (elapsed / 1000),
          y: current.y + activeDirection.y * 240 * (elapsed / 1000),
        }));
      }
      lastFrame = time;
      panFrame.current = requestAnimationFrame(continuePanning);
    };
    panFrame.current = requestAnimationFrame(continuePanning);
  };
  const stopDpadPan = () => {
    panDirection.current = null;
    if (panFrame.current !== null) cancelAnimationFrame(panFrame.current);
    panFrame.current = null;
    setIsPanning(false);
  };
  const onNodePointerMove = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (isReadOnly) return;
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
    if (isReadOnly) return;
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
            <button className="secondary" onClick={onAddFaction} disabled={isReadOnly}>
              ＋ Add faction
            </button>
            <button className="primary" onClick={onAddRelationship} disabled={isReadOnly}>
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
      <div
        className={`graph-shell flex flex-1 min-h-0 overflow-hidden ${selectedNode ? "has-drawer" : ""}`}
        tabIndex={0}
        onKeyDown={onGraphKeyDown}
      >
        <div
          className="graph-canvas flex-1 min-w-0 relative select-none touch-none overflow-hidden cursor-grab active:cursor-grabbing"
          ref={canvasRef}
          style={{ userSelect: "none", WebkitUserSelect: "none" }}
          onPointerDown={onCanvasPointerDown}
          onPointerMove={onCanvasPointerMove}
          onPointerUp={endCanvasPan}
          onPointerCancel={endCanvasPan}
          onLostPointerCapture={endCanvasPan}
          onWheel={onCanvasWheel}
        >
          <div
            className={`graph-world ${isPanning ? "is-panning" : ""}`}
            ref={worldRef}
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
                    onPointerDown={(event) => event.stopPropagation()}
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
                            disabled={isReadOnly}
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
                          disabled={isReadOnly}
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
                        disabled={isReadOnly}
                        onClick={() => {
                          updateRelationship(relationship.id, { label: relationshipLabel || null });
                          setOpenRelationshipId(null);
                        }}
                      >
                        Save label
                      </button>
                      <button
                        className="popover-delete"
                        disabled={isReadOnly}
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
          {!visible.length && (
            <div className="graph-notices absolute z-20 max-w-lg" role="status">
              {nodes.length
                ? "No entities match this filter. Try another entity filter."
                : "No entities to display yet. Add a faction or character to get started."}
            </div>
          )}
          <div className="graph-hud absolute inset-x-4 bottom-4 z-20 pointer-events-none flex items-end justify-between gap-3">
            <div className="graph-legend graph-hud-legend">
              <span className="allied">— Allied</span>
              <span className="hostile">— Hostile</span>
              <span className="neutral">--- Neutral</span>
            </div>
            <div className="graph-helper graph-hud-helper">
              Click nodes to inspect · Click relationship pills to edit · Drag nodes to move them
            </div>
            <div className="graph-hud-controls">
              <div className="graph-dpad" aria-label="Pan canvas controls">
                <span aria-hidden="true" />
                <button
                  aria-label="Pan up"
                  title="Pan up"
                  onPointerDown={(event) => startDpadPan(event, { x: 0, y: -1 })}
                  onPointerUp={(event) => {
                    event.stopPropagation();
                    stopDpadPan();
                  }}
                  onPointerCancel={stopDpadPan}
                  onPointerLeave={stopDpadPan}
                  onClick={(event) => {
                    if (event.detail === 0)
                      setPan((current) => ({ ...current, y: current.y - 80 }));
                  }}
                >
                  ↑
                </button>
                <span aria-hidden="true" />
                <button
                  aria-label="Pan left"
                  title="Pan left"
                  onPointerDown={(event) => startDpadPan(event, { x: -1, y: 0 })}
                  onPointerUp={(event) => {
                    event.stopPropagation();
                    stopDpadPan();
                  }}
                  onPointerCancel={stopDpadPan}
                  onPointerLeave={stopDpadPan}
                  onClick={(event) => {
                    if (event.detail === 0)
                      setPan((current) => ({ ...current, x: current.x - 80 }));
                  }}
                >
                  ←
                </button>
                <button
                  aria-label="Reset pan and zoom"
                  title="Reset pan and zoom"
                  onPointerDown={(event) => event.stopPropagation()}
                  onClick={() => {
                    setPan({ x: 0, y: 0 });
                    setZoom(1);
                  }}
                >
                  ⌖
                </button>
                <button
                  aria-label="Pan right"
                  title="Pan right"
                  onPointerDown={(event) => startDpadPan(event, { x: 1, y: 0 })}
                  onPointerUp={(event) => {
                    event.stopPropagation();
                    stopDpadPan();
                  }}
                  onPointerCancel={stopDpadPan}
                  onPointerLeave={stopDpadPan}
                  onClick={(event) => {
                    if (event.detail === 0)
                      setPan((current) => ({ ...current, x: current.x + 80 }));
                  }}
                >
                  →
                </button>
                <span aria-hidden="true" />
                <button
                  aria-label="Pan down"
                  title="Pan down"
                  onPointerDown={(event) => startDpadPan(event, { x: 0, y: 1 })}
                  onPointerUp={(event) => {
                    event.stopPropagation();
                    stopDpadPan();
                  }}
                  onPointerCancel={stopDpadPan}
                  onPointerLeave={stopDpadPan}
                  onClick={(event) => {
                    if (event.detail === 0)
                      setPan((current) => ({ ...current, y: current.y + 80 }));
                  }}
                >
                  ↓
                </button>
                <span aria-hidden="true" />
              </div>
              <div className="zoom-controls">
                <button
                  aria-label="Zoom out"
                  onClick={() => setZoom((current) => Math.max(0.7, current - 0.1))}
                >
                  −
                </button>
                <span className="mono">{Math.round(zoom * 100)}%</span>
                <button
                  aria-label="Zoom in"
                  onClick={() => setZoom((current) => Math.min(1.4, current + 0.1))}
                >
                  ＋
                </button>
                <button
                  onClick={() => {
                    setZoom(1);
                    setPan({ x: 0, y: 0 });
                  }}
                >
                  Fit
                </button>
              </div>
            </div>
          </div>
        </div>
        {selectedNode && (
          <aside className="card graph-drawer w-96 shrink-0 border-l border-[#2A2F3D]">
            <div className="graph-drawer-heading">
              <small>{selectedNode.type.toUpperCase()} DETAILS</small>
              <div className="row">
                <button
                  className="entity-action"
                  disabled={isReadOnly}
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
                  disabled={isReadOnly}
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
            {selectedCharacter ? (
              <p className="character-faction-link">
                Faction:{" "}
                {selectedCharacterFaction ? (
                  <button
                    onClick={() => {
                      setFilter("All entities");
                      onSelectionChange({
                        entityId: selectedCharacterFaction.id,
                        entityType: "faction",
                      });
                    }}
                  >
                    {selectedCharacterFaction.name}
                  </button>
                ) : (
                  "Unaffiliated"
                )}
              </p>
            ) : (
              <p>{selectedFaction?.description}</p>
            )}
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
              <>
                <div className="faction-archetype-badge">
                  <Pill tone="indigo">{selectedFaction?.archetype ?? "Other"}</Pill>
                </div>
                <div className="drawer-power faction-power">
                  <div className="row between">
                    <small>MEMBER COUNT</small>
                    <strong className="mono">{factionMembers.length}</strong>
                  </div>
                  <div className="faction-power-heading">
                    <small>CUMULATIVE POWER</small>
                    <strong className="mono">{fmt(factionPower)}</strong>
                  </div>
                  <span>
                    {averageFactionPower > 0
                      ? `${Math.round((factionPower / averageFactionPower) * 100)}% of average faction balance`
                      : "No faction balance baseline"}
                  </span>
                  <i className="faction-balance-meter">
                    <b
                      className={
                        averageFactionPower > 0 && factionPower > averageFactionPower
                          ? "over-indexed"
                          : ""
                      }
                      style={{
                        width:
                          averageFactionPower > 0
                            ? `${Math.min(100, (factionPower / (averageFactionPower * 1.5)) * 100)}%`
                            : "0%",
                      }}
                    />
                  </i>
                  <small className="balance-baseline">
                    Average: {fmt(averageFactionPower)} power
                  </small>
                </div>
                <section className="faction-members">
                  <h4>Faction members</h4>
                  {factionMembers.map((member) => (
                    <button
                      className="faction-member"
                      key={member.id}
                      onClick={() => {
                        setFilter("All entities");
                        onSelectionChange({ entityId: member.id, entityType: "character" });
                      }}
                    >
                      <span>
                        <strong>{member.name}</strong>
                        <small>{fmt(member.powerRating)} PR</small>
                      </span>
                      <Pill tone="indigo">Tier {member.tier}</Pill>
                    </button>
                  ))}
                  {!factionMembers.length && (
                    <p className="empty-relations">No characters belong to this faction.</p>
                  )}
                </section>
              </>
            )}
            <div className="relations-list">
              <h4>Direct relationships</h4>
              {activeProject.relationships
                .filter(
                  (item) => item.sourceId === selectedNode.id || item.targetId === selectedNode.id,
                )
                .map((relationship) => {
                  const otherId =
                    relationship.sourceId === selectedNode.id
                      ? relationship.targetId
                      : relationship.sourceId;
                  const otherName = entityNameById.get(otherId);
                  if (!otherName) return null;
                  return (
                    <div key={relationship.id}>
                      <i className={relationship.status} />
                      <span>{otherName}</span>
                      <button
                        className={`relation-status-button ${relationship.status}`}
                        onClick={() => cycleStatus(relationship)}
                        title="Change relationship status"
                        aria-label={`Change relationship with ${otherName}, currently ${relationship.status}`}
                      >
                        {relationship.status}
                      </button>
                      <button
                        className="relation-remove"
                        onClick={() => deleteRelationship(relationship.id)}
                        aria-label={`Remove relationship with ${otherName}`}
                        title="Remove relationship"
                      >
                        ×
                      </button>
                    </div>
                  );
                })}
              {!activeProject.relationships.some(
                (item) => item.sourceId === selectedNode.id || item.targetId === selectedNode.id,
              ) && <p className="empty-relations">No direct relationships yet.</p>}
            </div>
            <button
              className="primary open-character"
              onClick={() =>
                selectedCharacter
                  ? onNavigateToMatrix(selectedCharacter.id, "character")
                  : onNavigateToMatrix(selectedNode.id, "faction")
              }
            >
              {selectedCharacter ? "Open character →" : "Open faction in Power Matrix →"}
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
