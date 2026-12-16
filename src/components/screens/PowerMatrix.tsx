import { useEffect, useMemo, useState } from "react";
import { icons } from "../../data/icons";
import { useUniverse } from "../../context/UniverseContext";
import { calculatePowerRating } from "../../utils/logicEngine";
import type { Character, DeepLink } from "../../types/universe";
import { ActionIcon, AppIcon, Pill, ScreenHeader, StatusFooter } from "../common/UI";

function fmt(value: number) {
  return Math.round(value).toLocaleString("en-US");
}

function MiniRadar({ character, active }: { character: Character; active?: boolean }) {
  const values = [
    character.hp / 25000,
    character.atk / 4500,
    character.def / 3000,
    character.spd / 1500,
    character.powerRating / 10500,
  ];
  const points = values
    .map((value, index) => {
      const angle = -Math.PI / 2 + (index * Math.PI * 2) / 5;
      return `${25 + Math.cos(angle) * 20 * value},${25 + Math.sin(angle) * 20 * value}`;
    })
    .join(" ");
  return (
    <svg className="radar" viewBox="0 0 50 50">
      <polygon className="radar-grid" points="25,3 46,18 38,43 12,43 4,18" />
      <polygon className={active ? "radar-shape danger-radar" : "radar-shape"} points={points} />
    </svg>
  );
}

export default function PowerMatrix({
  onAddCharacter,
  onSelectionChange,
  onEditCharacter,
  onDeleteCharacter,
}: {
  onAddCharacter: () => void;
  onSelectionChange: (link: DeepLink | null) => void;
  onEditCharacter: (characterId: string) => void;
  onDeleteCharacter: (characterId: string) => void;
}) {
  const { activeProject, isReadOnly, updateCharacterStats, addActivity, deepLink } = useUniverse();
  const characters = activeProject.characters;
  const selectedId = deepLink?.entityType === "character" ? deepLink.entityId : null;
  const [search, setSearch] = useState("");
  const [factionId, setFactionId] = useState("all");
  const [tier, setTier] = useState("all");
  const [ascending, setAscending] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [powerCreepOnly, setPowerCreepOnly] = useState(false);
  const [unaffiliatedOnly, setUnaffiliatedOnly] = useState(false);
  const selected = characters.find((character) => character.id === selectedId) ?? null;
  const [draft, setDraft] = useState<Character | null>(selected);
  const ceiling = activeProject.powerCeiling;

  useEffect(() => {
    if (
      deepLink?.entityType === "faction" &&
      deepLink.entityId &&
      activeProject.factions.some((faction) => faction.id === deepLink.entityId)
    ) {
      setFactionId(deepLink.entityId);
    }
  }, [deepLink?.entityId, deepLink?.entityType]);
  useEffect(() => {
    if (
      deepLink?.entityType !== "faction" &&
      factionId !== "all" &&
      !activeProject.factions.some((faction) => faction.id === factionId)
    ) {
      setFactionId("all");
    }
  }, [activeProject.factions, deepLink?.entityType, factionId]);

  useEffect(() => {
    setDraft(selected ? { ...selected } : null);
  }, [
    selectedId,
    selected?.name,
    selected?.factionId,
    selected?.tier,
    selected?.hp,
    selected?.atk,
    selected?.def,
    selected?.spd,
  ]);

  const filtered = useMemo(
    () =>
      characters
        .filter(
          (character) =>
            character.name.toLowerCase().includes(search.toLowerCase()) &&
            (factionId === "all" || character.factionId === factionId) &&
            (tier === "all" || character.tier === tier) &&
            (!powerCreepOnly || character.powerRating > ceiling) &&
            (!unaffiliatedOnly || character.factionId === null),
        )
        .sort((a, b) =>
          ascending ? a.powerRating - b.powerRating : b.powerRating - a.powerRating,
        ),
    [characters, search, factionId, tier, ascending, powerCreepOnly, unaffiliatedOnly, ceiling],
  );
  const updateStat = (key: "hp" | "atk" | "def" | "spd", value: number) => {
    setDraft((current) => {
      if (!current) return current;
      const stats = { ...current, [key]: value };
      return { ...stats, powerRating: calculatePowerRating(stats) };
    });
  };
  const save = () => {
    if (!draft) return;
    updateCharacterStats(draft.id, draft);
    addActivity({
      title: `${draft.name}’s power rating updated`,
      detail: `${fmt(selected?.powerRating ?? 0)} → ${fmt(draft.powerRating)}`,
      actor: "You",
      time: "Just now",
    });
  };
  const balancedPreset = () => {
    if (!draft) return;
    const stats = { hp: 11000, atk: 2700, def: 1700, spd: 800 };
    setDraft({ ...draft, ...stats, powerRating: calculatePowerRating(stats) });
  };
  return (
    <>
      <ScreenHeader
        title="Power matrix"
        subtitle="Compare your roster. Tune the outliers before they break your world."
        action={
          <button className="primary" onClick={onAddCharacter} disabled={isReadOnly}>
            ＋ Add character
          </button>
        }
      />
      <div className={`matrix-layout ${selected ? "drawer-open" : ""}`}>
        <div className="matrix-main">
          <div className="filters">
            <label className="search-control">
              <AppIcon src={icons.search} />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search characters..."
              />
            </label>
            <select value={factionId} onChange={(event) => setFactionId(event.target.value)}>
              <option value="all">All factions</option>
              {activeProject.factions.map((faction) => (
                <option value={faction.id} key={faction.id}>
                  {faction.name}
                </option>
              ))}
            </select>
            <select value={tier} onChange={(event) => setTier(event.target.value)}>
              <option value="all">All tiers</option>
              <option>S</option>
              <option>A</option>
              <option>B</option>
              <option>C</option>
              <option>D</option>
              <option>E</option>
            </select>
            <div className="matrix-filter-anchor">
              <button
                className={`control ${filtersOpen ? "active" : ""}`}
                onClick={() => setFiltersOpen((open) => !open)}
                aria-expanded={filtersOpen}
                aria-controls="matrix-filter-menu"
              >
                ☷ Filters
              </button>
              {filtersOpen && (
                <div className="matrix-filter-menu" id="matrix-filter-menu">
                  <strong>Additional filters</strong>
                  <label>
                    <input
                      type="checkbox"
                      checked={powerCreepOnly}
                      onChange={(event) => setPowerCreepOnly(event.target.checked)}
                    />
                    Power Creep Only (&gt; Ceiling)
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      checked={unaffiliatedOnly}
                      onChange={(event) => setUnaffiliatedOnly(event.target.checked)}
                    />
                    Unaffiliated Characters
                  </label>
                  <button
                    className="reset-button"
                    onClick={() => {
                      setSearch("");
                      setFactionId("all");
                      setTier("all");
                      setPowerCreepOnly(false);
                      setUnaffiliatedOnly(false);
                    }}
                  >
                    Reset All Filters
                  </button>
                </div>
              )}
            </div>
            <span className="table-total">{characters.length} total</span>
          </div>
          <div className="card roster-table">
            <div className="table-row table-head">
              <span>□</span>
              <span>Character</span>
              <span>Faction</span>
              <span>Tier</span>
              <span>HP</span>
              <span>ATK</span>
              <button onClick={() => setAscending(!ascending)}>
                Power {ascending ? "↑" : "↓"}
              </button>
              <span>Profile</span>
              <span>Actions</span>
            </div>
            {filtered.map((character) => {
              const overCeiling = character.powerRating > ceiling;
              const faction = activeProject.factions.find(
                (item) => item.id === character.factionId,
              );
              return (
                <div
                  className={`table-row ${selectedId === character.id ? "selected" : ""} ${overCeiling ? "over" : ""}`}
                  key={character.id}
                  role="button"
                  tabIndex={0}
                  onClick={() =>
                    onSelectionChange({ entityId: character.id, entityType: "character" })
                  }
                  onKeyDown={(event) => {
                    if (event.target !== event.currentTarget) return;
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      onSelectionChange({ entityId: character.id, entityType: "character" });
                    }
                  }}
                >
                  <span className="checkbox">{selectedId === character.id ? "✓" : ""}</span>
                  <span className="char-name">
                    <strong>{character.name}</strong>
                    <small>
                      CHR-{character.id.toUpperCase().slice(0, 4)}
                      {character.powerRating % 100}
                    </small>
                  </span>
                  <span>{faction?.name ?? "Unaffiliated"}</span>
                  <span>
                    <Pill tone="indigo">{character.tier}</Pill>
                  </span>
                  <span className="mono">{fmt(character.hp)}</span>
                  <span className="mono">{fmt(character.atk)}</span>
                  <span className={`mono power ${overCeiling ? "danger-text" : ""}`}>
                    {fmt(character.powerRating)}
                    {overCeiling && (
                      <small>+{Math.round((character.powerRating / ceiling - 1) * 100)}%</small>
                    )}
                  </span>
                  <span>
                    <MiniRadar character={character} active={overCeiling} />
                  </span>
                  <span className="row-actions">
                    <button
                      className="table-action"
                      aria-label={`Edit ${character.name}`}
                      title="Edit character"
                      disabled={isReadOnly}
                      onClick={(event) => {
                        event.stopPropagation();
                        onEditCharacter(character.id);
                      }}
                    >
                      <ActionIcon name="edit" />
                    </button>
                    <button
                      className="table-action delete"
                      aria-label={`Delete ${character.name}`}
                      title="Delete character"
                      disabled={isReadOnly}
                      onClick={(event) => {
                        event.stopPropagation();
                        onDeleteCharacter(character.id);
                      }}
                    >
                      <ActionIcon name="delete" />
                    </button>
                  </span>
                </div>
              );
            })}
            {!filtered.length && (
              <p className="modal-intro">
                {characters.length
                  ? "No characters match these filters."
                  : "Add a character to start tuning your roster."}
              </p>
            )}
            <div className="table-pagination">
              <span>
                Showing {filtered.length} of {characters.length} characters
              </span>
              <span>
                ‹　<b>1</b>　›
              </span>
            </div>
          </div>
          <div className="info-banner">
            <span>ⓘ</span>
            <div>
              <strong>Strong characters. Stronger constraints.</strong>
              <p>
                Power ratings combine survivability, damage, defense, and speed. Adjust stats in the
                simulator to explore changes without affecting your live roster.
              </p>
            </div>
          </div>
        </div>
        {draft && (
          <aside className="card simulate-drawer">
            <div className="drawer-heading">
              <div>
                <h3>Simulate character</h3>
                <p>Preview changes. Keep your roster intact.</p>
              </div>
              <button onClick={() => onSelectionChange(null)}>×</button>
            </div>
            <div className="drawer-character">
              <div className="row between">
                <strong>{draft.name}</strong>
                <button
                  className="entity-action"
                  onClick={() => onEditCharacter(draft.id)}
                  disabled={isReadOnly}
                >
                  <ActionIcon name="edit" /> Edit character
                </button>
              </div>
              <span>
                {activeProject.factions.find((faction) => faction.id === draft.factionId)?.name ??
                  "Unaffiliated"}{" "}
                · Tier {draft.tier}
              </span>
            </div>
            <div className="sliders">
              {(
                [
                  ["hp", "HP", 25000],
                  ["atk", "ATK", 4500],
                  ["def", "DEF", 3000],
                  ["spd", "SPD", 1500],
                ] as const
              ).map(([key, label, max]) => (
                <label key={key}>
                  <div>
                    <span>{label}</span>
                    <output className="mono">{fmt(draft[key])}</output>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max={max}
                    step="50"
                    value={draft[key]}
                    onChange={(event) => updateStat(key, Number(event.target.value))}
                    disabled={isReadOnly}
                  />
                  <small>
                    <span>0</span>
                    <span>{fmt(max)}</span>
                  </small>
                </label>
              ))}
            </div>
            <div className={`projection ${draft.powerRating > ceiling ? "danger" : "balanced"}`}>
              <small>PROJECTED POWER RATING</small>
              <div>
                <strong className="mono">{fmt(draft.powerRating)}</strong>
                <span>
                  {draft.powerRating > ceiling
                    ? `+${Math.round((draft.powerRating / ceiling - 1) * 100)}% vs. ceiling`
                    : `${(((ceiling - draft.powerRating) / ceiling) * 100).toFixed(1)}% below ceiling`}
                </span>
              </div>
              <p>
                {draft.powerRating > ceiling
                  ? `△ Exceeds ceiling by ${fmt(draft.powerRating - ceiling)}`
                  : "✓ Balanced · Safe to publish"}
              </p>
            </div>
            {draft.id === "vael" && (
              <button className="secondary preset" onClick={balancedPreset} disabled={isReadOnly}>
                Apply balanced preset ·{" "}
                {fmt(calculatePowerRating({ hp: 11000, atk: 2700, def: 1700, spd: 800 }))}
              </button>
            )}
            <button className="primary save-scenario" onClick={save} disabled={isReadOnly}>
              Save scenario
            </button>
            <button
              className="reset-button"
              onClick={() => setDraft(selected ? { ...selected } : null)}
              disabled={isReadOnly}
            >
              Reset to live stats
            </button>
            <button
              className="delete-character-button"
              onClick={() => onDeleteCharacter(draft.id)}
              disabled={isReadOnly}
            >
              <ActionIcon name="delete" /> Delete character
            </button>
          </aside>
        )}
      </div>
      <StatusFooter right={`Power ceiling: ${fmt(ceiling)}`} />
    </>
  );
}
