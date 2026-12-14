import { useEffect, useMemo, useRef, useState } from "react";

type Screen = "dashboard" | "graph" | "matrix" | "logic";
type Relation = "Allied" | "Hostile" | "Neutral";
type Character = {
  id: string;
  name: string;
  faction: string;
  tier: string;
  hp: number;
  atk: number;
  def: number;
  spd: number;
  power: number;
};

const A = "/assets/";
const icon = {
  logo: `${A}19a964faeae25878.svg`,
  dashboard: `${A}c0bebf25f27f5bc7.svg`,
  graph: `${A}04576d830821df74.svg`,
  matrix: `${A}76bc12ef75a1044a.svg`,
  logic: `${A}db6938931a2e5b04.svg`,
  search: `${A}021bf9d095bc14ac.svg`,
  bell: `${A}de3646640171fd53.svg`,
  book: `${A}442ea154c8501d1a.svg`,
  avatar: `${A}9819bdfdddca6806.png`,
  bolt: `${A}00d7683179eac148.svg`,
  help: `${A}d391a704f6b2584f.svg`,
  settings: `${A}b6b14951a89af55a.svg`,
};

const initialCharacters: Character[] = [
  { id: "vael", name: "Vael, the Riftwalker", faction: "Ember Collective", tier: "S", hp: 12500, atk: 3400, def: 2100, spd: 1050, power: 10030 },
  { id: "seraphine", name: "Seraphine", faction: "Dawn Order", tier: "S", hp: 10800, atk: 2450, def: 2200, spd: 960, power: 8100 },
  { id: "kael", name: "Kael Voss", faction: "Iron Covenant", tier: "A", hp: 11200, atk: 2180, def: 2500, spd: 800, power: 7600 },
  { id: "nyx", name: "Nyx", faction: "Veil Syndicate", tier: "A", hp: 7800, atk: 2900, def: 1600, spd: 1300, power: 7250 },
  { id: "orin", name: "Orin Ashford", faction: "Dawn Order", tier: "A", hp: 9400, atk: 2300, def: 1900, spd: 920, power: 6850 },
  { id: "mira", name: "Mira Sol", faction: "Dawn Order", tier: "B", hp: 7200, atk: 1850, def: 1700, spd: 850, power: 5900 },
  { id: "talon", name: "Talon Reed", faction: "Iron Covenant", tier: "B", hp: 8600, atk: 1600, def: 2150, spd: 700, power: 5450 },
];

const factions = ["Dawn Order", "Iron Covenant", "Ember Collective", "Veil Syndicate"];
const graphNodes = [
  { id: "dawn", name: "Dawn Order", type: "Faction", meta: "36 characters · Order", x: 42, y: 10 },
  { id: "iron", name: "Iron Covenant", type: "Faction", meta: "32 characters · Defense", x: 15, y: 42 },
  { id: "ember", name: "Ember Collective", type: "Faction", meta: "28 characters · Chaos", x: 67, y: 42 },
  { id: "veil", name: "Veil Syndicate", type: "Faction", meta: "24 characters · Intrigue", x: 42, y: 74 },
  { id: "vael", name: "Vael, the Riftwalker", type: "Character", meta: "Tier S", x: 43, y: 42 },
  { id: "seraphine", name: "Seraphine", type: "Character", meta: "Tier S", x: 4, y: 16 },
  { id: "orin", name: "Orin Ashford", type: "Character", meta: "Tier A", x: 72, y: 16 },
  { id: "kael", name: "Kael Voss", type: "Character", meta: "Tier A", x: 15, y: 75 },
  { id: "nyx", name: "Nyx", type: "Character", meta: "Tier A", x: 72, y: 75 },
];

const initialRelations: Record<string, Relation> = {
  "dawn-iron": "Allied",
  "dawn-ember": "Hostile",
  "dawn-vael": "Neutral",
  "dawn-seraphine": "Allied",
  "dawn-orin": "Neutral",
  "iron-veil": "Neutral",
  "iron-vael": "Allied",
  "iron-kael": "Neutral",
  "ember-veil": "Hostile",
  "veil-vael": "Hostile",
  "veil-nyx": "Hostile",
};

const nav = [
  ["dashboard", "Dashboard", icon.dashboard],
  ["graph", "Relational Graph", icon.graph],
  ["matrix", "Power Matrix", icon.matrix],
  ["logic", "Logic Simulator", icon.logic],
] as const;

function fmt(value: number) {
  return Math.round(value).toLocaleString("en-US");
}

function projectedPower(c: Character) {
  return Math.round(((c.hp * 0.35 + c.atk * 0.85 + c.def * 0.55 + c.spd * 1.4) * 1.014) / 10) * 10;
}

function AppIcon({ src, className = "" }: { src: string; className?: string }) {
  return <img alt="" className={`app-icon ${className}`} src={src} />;
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div className="modal-card" onMouseDown={(event) => event.stopPropagation()}>
        <div className="row between">
          <h2>{title}</h2>
          <button className="icon-button" onClick={onClose} aria-label="Close">×</button>
        </div>
        {children}
      </div>
    </div>
  );
}

function Pill({ children, tone = "neutral" }: { children: React.ReactNode; tone?: string }) {
  return <span className={`pill ${tone}`}>{children}</span>;
}

function Shell({
  screen,
  setScreen,
  issueCount,
  mode,
  setMode,
  collapsed,
  setCollapsed,
  patch,
  setPatch,
  setQuickSearch,
  setAddCharacter,
  replayTour,
  children,
}: {
  screen: Screen;
  setScreen: (s: Screen) => void;
  issueCount: number;
  mode: "Game Dev Patch" | "Fiction Universe";
  setMode: (m: "Game Dev Patch" | "Fiction Universe") => void;
  collapsed: boolean;
  setCollapsed: (v: boolean) => void;
  patch: string;
  setPatch: (v: string) => void;
  setQuickSearch: (v: boolean) => void;
  setAddCharacter: (v: boolean) => void;
  replayTour: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className={`app-shell ${collapsed ? "sidebar-collapsed" : ""}`}>
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark"><AppIcon src={icon.logo} /></div>
          {!collapsed && <div><strong>Dynamic Logic</strong><span>ENGINE</span></div>}
          <button onClick={() => setCollapsed(!collapsed)} className="collapse-button">{collapsed ? "›" : "‹"}</button>
        </div>
        <div className="mode-switch" data-tour="mode">
          {(["Game Dev Patch", "Fiction Universe"] as const).map((item, index) => (
            <button className={mode === item ? "active" : ""} key={item} onClick={() => setMode(item)}>
              <span>{index === 0 ? "ϟ" : "▣"}</span>{!collapsed && item}{!collapsed && mode === item && <b>✓</b>}
            </button>
          ))}
        </div>
        {!collapsed && <div className="section-label">WORKSPACE</div>}
        <nav>
          {nav.map(([id, label, src]) => (
            <button className={screen === id ? "active" : ""} key={id} onClick={() => setScreen(id)}>
              <AppIcon src={src} />{!collapsed && <span>{label}</span>}
              {!collapsed && id === "logic" && issueCount > 0 && <b>{issueCount}</b>}
            </button>
          ))}
        </nav>
        {!collapsed && (
          <>
            <div className="sidebar-divider" />
            <div className="section-label">PROJECT</div>
            <div className="project-row"><i /><div>Aether Chronicles<span>12 factions · 148 characters</span></div></div>
          </>
        )}
        <div className="sidebar-bottom">
          {!collapsed && (
            <div className="health-card">
              <strong><span>✓</span> Universe health</strong>
              <p>{issueCount ? `${issueCount} consistency ${issueCount === 1 ? "issue needs" : "issues need"} attention.` : "Your next great story starts with consistent rules."}</p>
              <button onClick={() => setScreen("logic")}>View universe health ↗</button>
            </div>
          )}
          <button className="subnav"><AppIcon src={icon.settings} />{!collapsed && "Workspace settings"}</button>
          <button className="subnav" onClick={replayTour}><AppIcon src={icon.help} />{!collapsed && "Help & documentation"}</button>
        </div>
      </aside>
      <header className="topbar">
        <div className="project-title"><AppIcon src={icon.book} />Aether Chronicles <span>/</span></div>
        <select value={patch} onChange={(event) => setPatch(event.target.value)} aria-label="Select patch">
          <option>Patch v2.4.0</option>
          <option>Patch v2.3.2</option>
        </select>
        <button className="global-search" onClick={() => setQuickSearch(true)}><AppIcon src={icon.search} />Search your universe...<kbd>⌘ K</kbd></button>
        <button className="bare"><AppIcon src={icon.bell} /></button>
        <div className="top-divider" />
        <img className="avatar" src={icon.avatar} alt="User" />
        <span className="chevron">⌄</span>
      </header>
      <main className="main">
        <div className="screen-fade" key={screen}>{children}</div>
      </main>
      <button className="mobile-add" onClick={() => setAddCharacter(true)}>+ Add</button>
    </div>
  );
}

function ScreenHeader({ title, subtitle, action }: { title: string; subtitle: string; action?: React.ReactNode }) {
  return (
    <div className="screen-header">
      <div><h1>{title}</h1><p>{subtitle}</p></div>
      {action}
    </div>
  );
}

function Dashboard({
  characters,
  unresolved,
  balanced,
  setScreen,
  selectCharacter,
  patch,
  mode,
  addCharacter,
}: {
  characters: Character[];
  unresolved: Set<string>;
  balanced: boolean;
  setScreen: (s: Screen) => void;
  selectCharacter: (id: string) => void;
  patch: string;
  mode: string;
  addCharacter: () => void;
}) {
  const vael = characters.find((c) => c.id === "vael")!;
  const current = patch === "Patch v2.3.2" ? [1200, 1950, 3400, 4700, 6800, 8200] : [1350, 2250, 3700, 5600, 7300, Math.max(8100, vael.power)];
  const previous = [1000, 1850, 3200, 4800, 6600, 7900];
  const max = 11000;
  return (
    <>
      <ScreenHeader
        title={mode === "Game Dev Patch" ? "Workspace overview" : "Universe overview"}
        subtitle={mode === "Game Dev Patch" ? "Keep your world consistent. Make every character count." : "Keep your canon consistent. Make every story count."}
        action={<div className="row"><select className="control"><option>Last 30 days</option><option>Last 7 days</option></select><button className="primary" onClick={addCharacter}>＋ Add character</button></div>}
      />
      <div className="kpi-grid">
        {[
          ["Total factions", "12", "+2 this month", "Factions in your universe"],
          ["Roster size", "148", "+8 this month", "Characters across all factions"],
          ["Power ceiling score", "8,500", "Tier S", "Universe-wide upper limit"],
          ["Active logic warnings", String(unresolved.size).padStart(2, "0"), unresolved.size ? `${Math.min(2, unresolved.size)} critical` : "All clear", unresolved.size ? "Characters & factions affected" : "16 checks passed"],
        ].map((item, index) => (
          <div className="card kpi" key={item[0]}>
            <label>{item[0]}</label>
            <div><strong className="mono">{item[1]}</strong><Pill tone={index === 3 && unresolved.size ? "danger" : index === 2 ? "indigo" : "success"}>{item[2]}</Pill></div>
            <small>{item[3]}</small>
          </div>
        ))}
      </div>
      <div className="dashboard-grid">
        <section className="card chart-card">
          <div className="card-title"><div><h3>Power distribution</h3><p>A balanced roster has room to grow.</p></div><Pill>By tier⌄</Pill></div>
          <div className="legend"><span><i className="current" />Current patch</span><span><i />Previous patch</span></div>
          <div className="bar-chart" data-tour="alerts">
            <div className="ceiling" style={{ bottom: `${(8500 / max) * 100}%` }}><span>Ceiling 8,500</span></div>
            {["E", "D", "C", "B", "A", "S"].map((tier, index) => (
              <div className="bar-group" key={tier}>
                <div className="bars">
                  <button title={`Previous ${fmt(previous[index])}`} style={{ height: `${(previous[index] / max) * 100}%` }} />
                  <button className={tier === "S" && !balanced ? "breach" : ""} title={`Current ${fmt(current[index])}`} style={{ height: `${(current[index] / max) * 100}%` }} />
                </div>
                <b>{tier}</b>
              </div>
            ))}
          </div>
        </section>
        <section className="card alerts-card">
          <div className="card-title"><h3><span className="danger-text">△</span> Power creep alerts</h3><Pill tone={unresolved.size ? "danger" : "success"}>{unresolved.size} active</Pill></div>
          {unresolved.has("ceiling") ? (
            <div className="alert danger-alert">
              <div className="between row"><strong>Vael, the Riftwalker</strong><Pill tone="danger">Critical</Pill></div>
              <p>New hero exceeds Tier-S power ceiling by {Math.max(0, Math.round((vael.power / 8500 - 1) * 100))}%, risking power creep.</p>
              <button onClick={() => { selectCharacter("vael"); setScreen("matrix"); }}>Review character <span>→</span></button>
            </div>
          ) : (
            <div className="alert resolved-alert"><strong>✓ Tier-S roster balanced</strong><p>All heroes are currently below the 8,500 ceiling.</p></div>
          )}
          {unresolved.has("ember") && <div className="alert warning-alert"><div className="between row"><strong>Ember Collective</strong><Pill tone="danger">Warning</Pill></div><p>Faction power rose 12% in the latest patch.</p><button onClick={() => setScreen("graph")}>Review faction <span>→</span></button></div>}
          <button className="text-link" onClick={() => setScreen("logic")}>View all {unresolved.size} warnings <span>→</span></button>
        </section>
        <section className="card activity-card">
          <div className="card-title"><h3>Recent activity</h3><button>All activity ↗</button></div>
          {[
            [balanced ? "Vael’s power rating balanced" : "Vael’s power rating updated", balanced ? "10,030 → 8,320" : "8,200 → 10,030", "Jules", "12 min ago"],
            ["Alliance established", "Iron Covenant ↔ Dawn Order", "Alex", "38 min ago"],
            ["Seraphine’s ATK rebalanced", "2,600 → 2,450", "Jules", "1 hr ago"],
            ["Patch v2.4.0 created", "Branched from v2.3.2", "Alex", "2 hrs ago"],
          ].map((row, index) => <div className="activity" key={row[0]}><i className={index === 1 ? "green" : ""} /><div><strong>{row[0]}</strong><span>{row[1]}</span></div><small>{row[2]}</small><small>{row[3]}</small></div>)}
        </section>
        <section className="card faction-card">
          <div className="card-title"><div><h3>Faction balance</h3><p>Top factions by cumulative power</p></div></div>
          {[["Dawn Order", 36, 92], ["Iron Covenant", 32, 78], ["Ember Collective", 28, balanced ? 66 : 86], ["Veil Syndicate", 24, 58]].map((row, index) => (
            <div className="faction-progress" key={row[0] as string}><div><span>{row[0]}</span><small>{row[1]} members</small></div><i><b className={index === 2 && !balanced ? "danger-fill" : ""} style={{ width: `${row[2]}%` }} /></i></div>
          ))}
        </section>
      </div>
      <StatusFooter right="Last synced just now" />
    </>
  );
}

function StatusFooter({ right }: { right: string }) {
  return <div className="status-footer"><span><i />All changes saved</span><span>{right}</span></div>;
}

function MiniRadar({ character, active }: { character: Character; active?: boolean }) {
  const values = [character.hp / 25000, character.atk / 4500, character.def / 3000, character.spd / 1500, character.power / 10500];
  const points = values.map((v, index) => {
    const angle = -Math.PI / 2 + (index * Math.PI * 2) / 5;
    return `${25 + Math.cos(angle) * 20 * v},${25 + Math.sin(angle) * 20 * v}`;
  }).join(" ");
  return <svg className="radar" viewBox="0 0 50 50"><polygon className="radar-grid" points="25,3 46,18 38,43 12,43 4,18" /><polygon className={active ? "radar-shape danger-radar" : "radar-shape"} points={points} /></svg>;
}

function PowerMatrix({
  characters,
  setCharacters,
  selectedId,
  setSelectedId,
  resolveCeiling,
  addCharacter,
}: {
  characters: Character[];
  setCharacters: React.Dispatch<React.SetStateAction<Character[]>>;
  selectedId: string | null;
  setSelectedId: (id: string | null) => void;
  resolveCeiling: (resolved: boolean) => void;
  addCharacter: () => void;
}) {
  const [search, setSearch] = useState("");
  const [faction, setFaction] = useState("All factions");
  const [tier, setTier] = useState("All tiers");
  const [ascending, setAscending] = useState(false);
  const selected = characters.find((c) => c.id === selectedId) || null;
  const [draft, setDraft] = useState<Character | null>(selected);
  useEffect(() => setDraft(selected ? { ...selected } : null), [selectedId, selected?.power]);
  const filtered = useMemo(() => characters.filter((c) => c.name.toLowerCase().includes(search.toLowerCase()) && (faction === "All factions" || c.faction === faction) && (tier === "All tiers" || c.tier === tier)).sort((a, b) => ascending ? a.power - b.power : b.power - a.power), [characters, search, faction, tier, ascending]);
  const updateStat = (key: "hp" | "atk" | "def" | "spd", value: number) => {
    if (!draft) return;
    const next = { ...draft, [key]: value };
    next.power = projectedPower(next);
    setDraft(next);
  };
  const save = () => {
    if (!draft) return;
    setCharacters((items) => items.map((c) => c.id === draft.id ? draft : c));
    if (draft.id === "vael") resolveCeiling(draft.power <= 8500);
  };
  const balancedPreset = () => {
    if (!draft) return;
    const next = { ...draft, hp: 11000, atk: 2700, def: 1700, spd: 800, power: 8320 };
    setDraft(next);
  };
  return (
    <>
      <ScreenHeader title="Power matrix" subtitle="Compare your roster. Tune the outliers before they break your world." action={<button className="primary" onClick={addCharacter}>＋ Add character</button>} />
      <div className={`matrix-layout ${selected ? "drawer-open" : ""}`}>
        <div className="matrix-main">
          <div className="filters">
            <label className="search-control"><AppIcon src={icon.search} /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search characters..." /></label>
            <select value={faction} onChange={(e) => setFaction(e.target.value)}><option>All factions</option>{factions.map((f) => <option key={f}>{f}</option>)}</select>
            <select value={tier} onChange={(e) => setTier(e.target.value)}><option>All tiers</option><option>S</option><option>A</option><option>B</option></select>
            <button className="control">☷ Filters</button><span className="table-total">148 total</span>
          </div>
          <div className="card roster-table">
            <div className="table-row table-head"><span>□</span><span>Character</span><span>Faction</span><span>Tier</span><span>HP</span><span>ATK</span><button onClick={() => setAscending(!ascending)}>Power {ascending ? "↑" : "↓"}</button><span>Profile</span></div>
            {filtered.map((character) => (
              <button className={`table-row ${selectedId === character.id ? "selected" : ""} ${character.power > 8500 ? "over" : ""}`} key={character.id} onClick={() => setSelectedId(character.id)}>
                <span className="checkbox">{selectedId === character.id ? "✓" : ""}</span>
                <span className="char-name"><strong>{character.name}</strong><small>CHR-{character.id.toUpperCase().slice(0, 4)}{character.power % 100}</small></span>
                <span>{character.faction}</span><span><Pill tone="indigo">{character.tier}</Pill></span>
                <span className="mono">{fmt(character.hp)}</span><span className="mono">{fmt(character.atk)}</span>
                <span className={`mono power ${character.power > 8500 ? "danger-text" : ""}`}>{fmt(character.power)}{character.power > 8500 && <small>+{Math.round((character.power / 8500 - 1) * 100)}%</small>}</span>
                <span><MiniRadar character={character} active={character.power > 8500} /></span>
              </button>
            ))}
            <div className="table-pagination"><span>Showing {filtered.length} of 7 loaded · 148 total characters</span><span>‹　<b>1</b>　2　›</span></div>
          </div>
          <div className="info-banner"><span>ⓘ</span><div><strong>Strong characters. Stronger constraints.</strong><p>Power ratings combine survivability, damage, defense, and speed. Adjust stats in the simulator to explore changes without affecting your live roster.</p></div></div>
        </div>
        {draft && (
          <aside className="card simulate-drawer">
            <div className="drawer-heading"><div><h3>Simulate character</h3><p>Preview changes. Keep your roster intact.</p></div><button onClick={() => setSelectedId(null)}>×</button></div>
            <div className="drawer-character"><strong>{draft.name}</strong><span>{draft.faction} · Tier {draft.tier}</span></div>
            <div className="sliders">
              {([
                ["hp", "HP", 25000],
                ["atk", "ATK", 4500],
                ["def", "DEF", 3000],
                ["spd", "SPD", 1500],
              ] as const).map(([key, label, max]) => (
                <label key={key}><div><span>{label}</span><output className="mono">{fmt(draft[key])}</output></div><input type="range" min="0" max={max} step="50" value={draft[key]} onChange={(e) => updateStat(key, Number(e.target.value))} /><small><span>0</span><span>{fmt(max)}</span></small></label>
              ))}
            </div>
            <div className={`projection ${draft.power > 8500 ? "danger" : "balanced"}`}>
              <small>PROJECTED POWER RATING</small><div><strong className="mono">{fmt(draft.power)}</strong><span>{draft.power > 8500 ? `+${Math.round((draft.power / 8500 - 1) * 100)}% vs. ceiling` : `${((8500 - draft.power) / 8500 * 100).toFixed(1)}% below ceiling`}</span></div>
              <p>{draft.power > 8500 ? `△ Exceeds ceiling by ${fmt(draft.power - 8500)}` : "✓ Balanced · Safe to publish"}</p>
            </div>
            {draft.id === "vael" && <button className="secondary preset" onClick={balancedPreset}>Apply balanced preset · 8,320</button>}
            <button className="primary save-scenario" onClick={save}>Save scenario</button>
            <button className="reset-button" onClick={() => setDraft(selected ? { ...selected } : null)}>Reset to live stats</button>
          </aside>
        )}
      </div>
      <StatusFooter right="Power ceiling: 8,500" />
    </>
  );
}

function Graph({
  characters,
  selectedId,
  setSelectedId,
  setScreen,
  relations,
  setRelations,
  addRelationship,
}: {
  characters: Character[];
  selectedId: string | null;
  setSelectedId: (id: string | null) => void;
  setScreen: (s: Screen) => void;
  relations: Record<string, Relation>;
  setRelations: React.Dispatch<React.SetStateAction<Record<string, Relation>>>;
  addRelationship: () => void;
}) {
  const [filter, setFilter] = useState("All entities");
  const [relFilter, setRelFilter] = useState("All relationships");
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const selectedNode = graphNodes.find((n) => n.id === selectedId);
  const selectedCharacter = characters.find((c) => c.id === selectedId);
  const cycle = (key: string) => setRelations((old) => ({ ...old, [key]: old[key] === "Allied" ? "Hostile" : old[key] === "Hostile" ? "Neutral" : "Allied" }));
  const visible = graphNodes.filter((n) => filter === "All entities" || n.type === filter.slice(0, -1));
  const nodeById = Object.fromEntries(graphNodes.map((n) => [n.id, n]));
  return (
    <>
      <ScreenHeader title="Relational graph" subtitle="Map alliances, expose rivalries, and connect the dots in your universe." action={<button className="primary" onClick={addRelationship}>＋ Add relationship</button>} />
      <div className="graph-toolbar" data-tour="modules">
        <div className="tabs">{["All entities", "Factions", "Characters"].map((t) => <button className={filter === t ? "active" : ""} onClick={() => setFilter(t)} key={t}>{t}</button>)}</div>
        <span>12 factions</span><span>148 characters</span>
        <select value={relFilter} onChange={(e) => setRelFilter(e.target.value)}><option>All relationships</option><option>Allied</option><option>Hostile</option><option>Neutral</option></select>
      </div>
      <div className="graph-shell">
        <div
          className="graph-canvas"
          onMouseDown={(e) => { if (e.target === e.currentTarget || (e.target as HTMLElement).tagName === "svg") drag.current = { x: e.clientX, y: e.clientY, ox: pan.x, oy: pan.y }; }}
          onMouseMove={(e) => { if (drag.current) setPan({ x: drag.current.ox + e.clientX - drag.current.x, y: drag.current.oy + e.clientY - drag.current.y }); }}
          onMouseUp={() => { drag.current = null; }}
          onMouseLeave={() => { drag.current = null; }}
        >
          <div className="graph-world" style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` }}>
            <svg className="edges" viewBox="0 0 1000 620" preserveAspectRatio="none">
              {Object.entries(relations).map(([key, relation]) => {
                if (relFilter !== "All relationships" && relation !== relFilter) return null;
                const [a, b] = key.split("-"); const n1 = nodeById[a]; const n2 = nodeById[b];
                if (!n1 || !n2 || !visible.includes(n1) || !visible.includes(n2)) return null;
                return <line key={key} className={`edge ${relation.toLowerCase()}`} x1={n1.x * 10 + 85} y1={n1.y * 6.2 + 30} x2={n2.x * 10 + 85} y2={n2.y * 6.2 + 30} />;
              })}
            </svg>
            {Object.entries(relations).map(([key, relation]) => {
              if (relFilter !== "All relationships" && relation !== relFilter) return null;
              const [a, b] = key.split("-"); const n1 = nodeById[a]; const n2 = nodeById[b];
              if (!n1 || !n2 || !visible.includes(n1) || !visible.includes(n2)) return null;
              return <button key={key} className={`relation-pill ${relation.toLowerCase()}`} onClick={() => cycle(key)} style={{ left: `${(n1.x + n2.x) / 2 + 7}%`, top: `${(n1.y + n2.y) / 2 + 4}%` }}>{relation}</button>;
            })}
            {visible.map((node) => {
              const char = characters.find((c) => c.id === node.id);
              return <button key={node.id} onClick={() => setSelectedId(node.id)} className={`graph-node ${node.type.toLowerCase()} ${selectedId === node.id ? "selected" : ""}`} style={{ left: `${node.x}%`, top: `${node.y}%` }}><small>{node.type.toUpperCase()}</small><strong>{node.name}</strong><span className="mono">{char ? `${char.tier} · ${fmt(char.power)} PR` : node.meta}</span></button>;
            })}
          </div>
          <div className="graph-legend"><span className="allied">— Allied</span><span className="hostile">— Hostile</span><span className="neutral">--- Neutral</span></div>
          <div className="zoom-controls"><button onClick={() => setZoom(Math.max(.7, zoom - .1))}>−</button><span className="mono">{Math.round(zoom * 100)}%</span><button onClick={() => setZoom(Math.min(1.4, zoom + .1))}>＋</button><button onClick={() => { setZoom(1); setPan({ x: 0, y: 0 }); }}>Fit</button></div>
          <div className="graph-helper">Click any node to inspect stats & relations · Click relationship pills to switch status · Drag canvas to pan</div>
        </div>
        {selectedNode && (
          <aside className="card graph-drawer">
            <button className="drawer-close" onClick={() => setSelectedId(null)}>×</button>
            <small>{selectedNode.type.toUpperCase()} DETAILS</small>
            <h2>{selectedNode.name}</h2><p>{selectedCharacter?.faction || selectedNode.meta}</p>
            {selectedCharacter ? <><div className="row"><Pill tone="indigo">Tier {selectedCharacter.tier}</Pill>{selectedCharacter.power > 8500 && <Pill tone="danger">Power creep</Pill>}</div><div className="drawer-power"><small>POWER RATING</small><strong className="mono">{fmt(selectedCharacter.power)}</strong><span className={selectedCharacter.power > 8500 ? "danger-text" : "success-text"}>{selectedCharacter.power > 8500 ? `+${Math.round((selectedCharacter.power / 8500 - 1) * 100)}% above ceiling` : "Balanced"}</span><i><b style={{ width: `${Math.min(100, selectedCharacter.power / 100)}%` }} /></i></div></> : <div className="drawer-power"><small>MEMBERS</small><strong className="mono">{selectedNode.meta.split(" ")[0]}</strong><span>Active faction</span></div>}
            <div className="relations-list"><h4>Relationships</h4>{Object.entries(relations).filter(([k]) => k.split("-").includes(selectedNode.id)).slice(0, 4).map(([key, relation]) => <div key={key}><i className={relation.toLowerCase()} /><span>{nodeById[key.split("-").find((id) => id !== selectedNode.id)!]?.name}</span><b className={relation.toLowerCase()}>{relation}</b></div>)}</div>
            <button className="primary open-character" onClick={() => setScreen(selectedCharacter ? "matrix" : "graph")}>Open {selectedCharacter ? "character" : "faction"} →</button>
          </aside>
        )}
      </div>
      <StatusFooter right="9 entities in view · 11 relationships" />
    </>
  );
}

const issueCopy: Record<string, { level: string; title: string; desc: string; manual: string }> = {
  ceiling: { level: "CRITICAL", title: "Tier-S ceiling exceeded", desc: "Vael’s Power Rating (10,030) exceeds universe ceiling (8,500) by +18%.", manual: "Edit in Power Matrix ↗" },
  ember: { level: "WARNING", title: "Ember Collective is over-indexed", desc: "Ember Collective cumulative power exceeds patch balance curve.", manual: "Compare Faction ↗" },
  nyx: { level: "CRITICAL", title: "Nyx already has a sworn allegiance", desc: "Nyx already holds active allegiance to Veil Syndicate in Relational Graph.", manual: "Edit in Relational Graph ↗" },
  relic: { level: "CRITICAL", title: "The sealed rift requires a relic", desc: "Canon Rule #04: Entering a sealed rift requires an Aether Relic.", manual: "Edit Line Manually" },
};

function LogicSimulator({
  unresolved,
  autoFix,
  manual,
  scanning,
  runCheck,
  vaelPower,
}: {
  unresolved: Set<string>;
  autoFix: (id: string) => void;
  manual: (id: string) => void;
  scanning: boolean;
  runCheck: () => void;
  vaelPower: number;
}) {
  const [tab, setTab] = useState("Write");
  const all = Object.keys(issueCopy);
  return (
    <>
      <ScreenHeader title="Logic simulator" subtitle="Write freely. Let the engine catch what doesn’t add up." action={<div className="row"><span className="saved">Saved just now</span><button className="primary" onClick={runCheck}>ϟ {scanning ? "Scanning rules..." : "Run logic check"}</button></div>} />
      <div className="logic-layout" data-tour="logic">
        <section className="card editor">
          <div className="editor-tabs">{["Write", "Preview Diff", "Patch Summary"].map((t) => <button className={tab === t ? "active" : ""} onClick={() => setTab(t)} key={t}>{t}</button>)}<span className="mono">DRAFT · v2.4.0</span></div>
          <div className="editor-toolbar"><button>H1</button><button>H2</button><button>Bold</button><button>Bullet List</button><button>@Mention Entity</button><span>Title · narrative</span></div>
          <article contentEditable suppressContentEditableWarning>
            <small>PATCH v2.4.0　/　AETHER CHRONICLES</small>
            <h2>The Riftfall update</h2><p>A new force enters the fray.</p><p>In the shattered city of Auris, the Ember Collective prepares for a new era. Not every change is without consequence.</p>
            <hr /><h3><b>01</b> Character updates</h3><h4>Vael, the Riftwalker</h4>
            <p>Power rating increased from 8,200 to <u className={unresolved.has("ceiling") ? "conflict" : "resolved-text"}>{unresolved.has("ceiling") ? fmt(vaelPower) : "8,320"}</u>.</p>
            <ul><li>ATK increased to 3,400.</li><li>Rift Strike cooldown reduced from 12s to 9s.</li></ul>
            <h3><b>02</b> World & faction updates</h3>
            <p><u className={unresolved.has("ember") ? "warning-underline" : "resolved-text"}>{unresolved.has("ember") ? "Ember Collective gains 12% cumulative power." : "Ember Collective receives a balanced 4% power adjustment."}</u></p>
            <p><u className={unresolved.has("nyx") ? "conflict" : "resolved-text"}>{unresolved.has("nyx") ? "Nyx pledges sole allegiance to the Dawn Order." : "Nyx renews her independent pact with the Veil Syndicate."}</u></p>
            <p>The Iron Covenant renews its alliance with the Dawn Order.</p>
            <h3><b>03</b> Narrative beat</h3>
            <p><u className={unresolved.has("relic") ? "conflict" : "resolved-text"}>{unresolved.has("relic") ? "Without the relic" : "Bearing the Aether Relic"}, Vael steps through the sealed rift...</u></p>
            <p>On the other side, a familiar voice calls his name.</p>
          </article>
          <div className="editor-footer"><span>● Auto-saved</span><span>Type @ to mention an entity</span></div>
        </section>
        <aside className="card logic-panel">
          <div className="logic-title"><h3>Logic check</h3><Pill tone="indigo">◉ AI Auto-Scan: ON</Pill><span>● Live</span></div>
          <div className="logic-count"><b className={unresolved.size ? "danger-text" : "success-text"}>{unresolved.size} issues</b><b className="success-text">· {16 - unresolved.size} checks passed</b></div>
          <p>Fix issues automatically with AI or jump directly to the source screen to rebalance manually.</p>
          <div className={`issues ${scanning ? "scanning" : ""}`}>
            {all.map((id, index) => {
              const data = issueCopy[id]; const resolved = !unresolved.has(id);
              return <div className={`issue-card ${resolved ? "resolved" : data.level.toLowerCase()}`} key={id}>
                <small>{resolved ? "✓ RESOLVED" : `△ ${data.level}`}　/　 CHECK 0{index + 1}</small>
                <strong>{data.title}</strong><p>{resolved ? "Rule recalibrated and source text updated." : data.desc}</p>
                {!resolved && <div><button className="ai-button" onClick={() => autoFix(id)}>✦ Auto-Fix with AI</button><button className="manual-button" onClick={() => manual(id)}>{data.manual}</button></div>}
              </div>;
            })}
          </div>
          <button className="primary run-bottom" onClick={runCheck}>{scanning ? "Scanning 16 universe rules..." : `Run logic check ${unresolved.size ? `(against Patch v2.4.0)` : "· All clear"}`}</button>
          <small className="logic-note">Checks validate this draft · universe source is unchanged until saved</small>
        </aside>
      </div>
      <StatusFooter right={scanning ? "Running consistency engine..." : "Checking against Patch v2.4.0"} />
    </>
  );
}

function Onboarding({ step, setStep, close }: { step: number; setStep: (n: number) => void; close: () => void }) {
  const steps = [
    ["Choose how you build", "Switch between Game Dev Patch and Fiction Universe. The engine adapts terminology and alerts to your workflow.", "top-left"],
    ["Catch power creep early", "Live warnings show characters and factions that have moved beyond your universe constraints.", "center"],
    ["See every connection", "Explore the Relational Graph and balance character stats in the Power Matrix.", "center"],
    ["Validate every rule", "Run Logic Simulator checks, auto-fix conflicts, or jump directly to the source.", "right"],
  ];
  const item = steps[step];
  return (
    <div className="tour-layer">
      <div className={`tour-card ${item[2]}`}>
        <div className="tour-progress">{steps.map((_, i) => <i className={i <= step ? "active" : ""} key={i} />)}</div>
        <small>STEP {step + 1} OF 4</small><h2>{item[0]}</h2><p>{item[1]}</p>
        <div className="tour-actions"><button className="text-link" onClick={close}>Skip tour</button><span />{step > 0 && <button className="secondary" onClick={() => setStep(step - 1)}>Back</button>}<button className="primary" onClick={() => step === 3 ? close() : setStep(step + 1)}>{step === 3 ? "Start Exploring" : "Next"}</button></div>
      </div>
    </div>
  );
}

export default function App() {
  const [screen, setScreen] = useState<Screen>("dashboard");
  const [mode, setMode] = useState<"Game Dev Patch" | "Fiction Universe">("Game Dev Patch");
  const [patch, setPatch] = useState("Patch v2.4.0");
  const [collapsed, setCollapsed] = useState(false);
  const [characters, setCharacters] = useState(initialCharacters);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [relations, setRelations] = useState(initialRelations);
  const [unresolved, setUnresolved] = useState(new Set(["ceiling", "ember", "nyx", "relic"]));
  const [quickSearch, setQuickSearch] = useState(false);
  const [addCharacter, setAddCharacter] = useState(false);
  const [addRelation, setAddRelation] = useState(false);
  const [tourStep, setTourStep] = useState<number | null>(0);
  const [scanning, setScanning] = useState(false);
  const [query, setQuery] = useState("");
  const [newName, setNewName] = useState("");

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") { event.preventDefault(); setQuickSearch(true); }
      if (event.key === "Escape") { setQuickSearch(false); setAddCharacter(false); setAddRelation(false); }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  const shownIssues = patch === "Patch v2.3.2" ? new Set<string>() : unresolved;
  const balanced = !shownIssues.has("ceiling");
  const resolve = (id: string) => setUnresolved((old) => { const next = new Set(old); next.delete(id); return next; });
  const autoFix = (id: string) => {
    if (id === "ceiling") setCharacters((items) => items.map((c) => c.id === "vael" ? { ...c, hp: 11000, atk: 2700, def: 1700, spd: 800, power: 8320 } : c));
    if (id === "nyx") setRelations((old) => ({ ...old, "dawn-nyx": "Neutral", "veil-nyx": "Allied" }));
    resolve(id);
  };
  const manual = (id: string) => {
    if (id === "ceiling") { setSelectedId("vael"); setScreen("matrix"); }
    else if (id === "ember") { setSelectedId("ember"); setScreen("graph"); }
    else if (id === "nyx") { setSelectedId("nyx"); setScreen("graph"); }
    else { resolve("relic"); }
  };
  const runCheck = () => { setScanning(true); window.setTimeout(() => setScanning(false), 900); };
  const goToSearchResult = (type: string, id: string) => { setSelectedId(id); setScreen(type === "Faction" ? "graph" : "matrix"); setQuickSearch(false); };
  const searchResults = [...characters.map((c) => ({ name: c.name, id: c.id, type: "Character", meta: c.faction })), ...factions.map((f) => ({ name: f, id: f.split(" ")[0].toLowerCase(), type: "Faction", meta: "Faction" }))].filter((x) => x.name.toLowerCase().includes(query.toLowerCase()));
  const createCharacter = () => {
    if (!newName.trim()) return;
    const id = newName.toLowerCase().replace(/\W+/g, "-");
    setCharacters((old) => [...old, { id, name: newName, faction: "Dawn Order", tier: "B", hp: 7000, atk: 1800, def: 1600, spd: 800, power: 5600 }]);
    setNewName(""); setAddCharacter(false); setSelectedId(id); setScreen("matrix");
  };
  return (
    <Shell {...{ screen, setScreen, mode, setMode, collapsed, setCollapsed, patch, setPatch, setQuickSearch, setAddCharacter }} issueCount={shownIssues.size} replayTour={() => setTourStep(0)}>
      {screen === "dashboard" && <Dashboard characters={characters} unresolved={shownIssues} balanced={balanced} setScreen={setScreen} selectCharacter={setSelectedId} patch={patch} mode={mode} addCharacter={() => setAddCharacter(true)} />}
      {screen === "graph" && <Graph characters={characters} selectedId={selectedId} setSelectedId={setSelectedId} setScreen={setScreen} relations={relations} setRelations={setRelations} addRelationship={() => setAddRelation(true)} />}
      {screen === "matrix" && <PowerMatrix characters={characters} setCharacters={setCharacters} selectedId={selectedId} setSelectedId={setSelectedId} resolveCeiling={(done) => done ? resolve("ceiling") : setUnresolved((old) => new Set(old).add("ceiling"))} addCharacter={() => setAddCharacter(true)} />}
      {screen === "logic" && <LogicSimulator unresolved={shownIssues} autoFix={autoFix} manual={manual} scanning={scanning} runCheck={runCheck} vaelPower={characters.find((c) => c.id === "vael")!.power} />}
      {quickSearch && <Modal title="Quick search" onClose={() => setQuickSearch(false)}><label className="modal-search"><AppIcon src={icon.search} /><input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search characters and factions..." /><kbd>ESC</kbd></label><div className="search-results">{searchResults.slice(0, 8).map((r) => <button key={`${r.type}-${r.id}`} onClick={() => goToSearchResult(r.type, r.id)}><span className="result-avatar">{r.type === "Faction" ? "F" : r.name[0]}</span><div><strong>{r.name}</strong><small>{r.type} · {r.meta}</small></div><span>↗</span></button>)}</div></Modal>}
      {addCharacter && <Modal title="Add character" onClose={() => setAddCharacter(false)}><p className="modal-intro">Add a new character to the Aether Chronicles roster.</p><label className="field-label">Character name<input autoFocus value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="e.g. Elara Voss" /></label><div className="form-grid"><label className="field-label">Faction<select><option>Dawn Order</option><option>Iron Covenant</option><option>Ember Collective</option><option>Veil Syndicate</option></select></label><label className="field-label">Tier<select><option>B</option><option>A</option><option>S</option></select></label></div><div className="modal-actions"><button className="secondary" onClick={() => setAddCharacter(false)}>Cancel</button><button className="primary" onClick={createCharacter}>Add character</button></div></Modal>}
      {addRelation && <Modal title="Add relationship" onClose={() => setAddRelation(false)}><p className="modal-intro">Connect two entities in your universe.</p><div className="form-grid"><label className="field-label">From<select id="rel-from">{graphNodes.map((n) => <option value={n.id} key={n.id}>{n.name}</option>)}</select></label><label className="field-label">To<select id="rel-to">{graphNodes.slice().reverse().map((n) => <option value={n.id} key={n.id}>{n.name}</option>)}</select></label></div><label className="field-label">Relationship<select id="rel-type"><option>Allied</option><option>Hostile</option><option>Neutral</option></select></label><div className="modal-actions"><button className="secondary" onClick={() => setAddRelation(false)}>Cancel</button><button className="primary" onClick={() => { const from = (document.getElementById("rel-from") as HTMLSelectElement).value; const to = (document.getElementById("rel-to") as HTMLSelectElement).value; const type = (document.getElementById("rel-type") as HTMLSelectElement).value as Relation; setRelations((old) => ({ ...old, [`${from}-${to}`]: type })); setAddRelation(false); }}>Add relationship</button></div></Modal>}
      {tourStep !== null && <Onboarding step={tourStep} setStep={setTourStep} close={() => setTourStep(null)} />}
    </Shell>
  );
}
