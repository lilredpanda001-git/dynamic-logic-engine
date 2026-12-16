import { useState } from "react";
import { createPortal } from "react-dom";
import { icons } from "../../data/icons";
import type { LogicIssue, NavigationTab } from "../../types/universe";
import { useUniverse } from "../../context/UniverseContext";
import { AppIcon } from "../common/UI";
import UniverseHealthModal from "../modals/UniverseHealthModal";

const navigation: Array<[NavigationTab, string, string]> = [
  ["dashboard", "Dashboard", icons.dashboard],
  ["graph", "Relational Graph", icons.graph],
  ["matrix", "Power Matrix", icons.matrix],
  ["logic", "Logic Simulator", icons.logic],
];

export default function Sidebar({
  collapsed,
  setCollapsed,
  issueCount,
  issues,
  onNavigate,
  onReplayTour,
  onOpenSettings,
}: {
  collapsed: boolean;
  setCollapsed: (collapsed: boolean) => void;
  issueCount: number;
  issues: LogicIssue[];
  onNavigate: (tab: NavigationTab, entityId?: string, entityType?: "character" | "faction") => void;
  onReplayTour: () => void;
  onOpenSettings: () => void;
}) {
  const { activeNavigation, setActiveNavigation, activeProject, setWorkspaceMode } = useUniverse();
  const [healthOpen, setHealthOpen] = useState(false);

  return (
    <aside className="sidebar">
      <div className="brand">
        <div className="brand-mark">
          <AppIcon src={icons.logo} />
        </div>
        {!collapsed && (
          <div>
            <strong>Dynamic Logic</strong>
            <span>ENGINE</span>
          </div>
        )}
        <button onClick={() => setCollapsed(!collapsed)} className="collapse-button">
          {collapsed ? "›" : "‹"}
        </button>
      </div>
      <div className="mode-switch" data-tour="mode">
        {(["gamedev", "fiction"] as const).map((mode, index) => (
          <button
            className={activeProject.workspaceMode === mode ? "active" : ""}
            key={mode}
            onClick={() => setWorkspaceMode(mode)}
            title={mode === "gamedev" ? "Game Dev Patch" : "Fiction Universe"}
          >
            <span>{index === 0 ? "ϟ" : "▣"}</span>
            {!collapsed && (mode === "gamedev" ? "Game Dev Patch" : "Fiction Universe")}
            {!collapsed && activeProject.workspaceMode === mode && <b>✓</b>}
          </button>
        ))}
      </div>
      {!collapsed && <div className="section-label">WORKSPACE</div>}
      <nav>
        {navigation.map(([id, label, src]) => (
          <button
            className={activeNavigation === id ? "active" : ""}
            key={id}
            onClick={() => setActiveNavigation(id)}
          >
            <AppIcon src={src} />
            {!collapsed && <span>{label}</span>}
            {!collapsed && id === "logic" && issueCount > 0 && <b>{issueCount}</b>}
          </button>
        ))}
      </nav>
      {!collapsed && (
        <>
          <div className="sidebar-divider" />
          <div className="section-label">PROJECT</div>
          <div className="project-row">
            <i />
            <div>
              {activeProject.name}
              <span>
                {activeProject.factions.length} factions · {activeProject.characters.length}{" "}
                characters
              </span>
            </div>
          </div>
        </>
      )}
      <div className="sidebar-bottom">
        {!collapsed && (
          <div className="health-card">
            <strong>
              <span>✓</span> Universe health
            </strong>
            <p>
              {issueCount
                ? `${issueCount} consistency ${issueCount === 1 ? "issue needs" : "issues need"} attention.`
                : "Your next great story starts with consistent rules."}
            </p>
            <button onClick={() => setHealthOpen(true)}>View universe health ↗</button>
          </div>
        )}
        <button className="subnav" onClick={onOpenSettings}>
          <AppIcon src={icons.settings} />
          {!collapsed && "Workspace settings"}
        </button>
        <button className="subnav" onClick={onReplayTour}>
          <AppIcon src={icons.help} />
          {!collapsed && "Help & documentation"}
        </button>
      </div>
      {healthOpen &&
        createPortal(
          <UniverseHealthModal
            issues={issues}
            onNavigate={onNavigate}
            onClose={() => setHealthOpen(false)}
          />,
          document.body,
        )}
    </aside>
  );
}
