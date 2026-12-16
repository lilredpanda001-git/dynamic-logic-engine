import { useEffect, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { useUniverse } from "../../context/UniverseContext";
import type { DeepLink, LogicIssue } from "../../types/universe";
import AddCharacterModal from "../modals/AddCharacterModal";
import AddRelationshipModal from "../modals/AddRelationshipModal";
import CommandPaletteModal from "../modals/CommandPaletteModal";
import ConfirmDeleteModal from "../modals/ConfirmDeleteModal";
import CreateUniverseModal from "../modals/CreateUniverseModal";
import EditCharacterModal from "../modals/EditCharacterModal";
import FactionModal from "../modals/FactionModal";
import OnboardingTour from "../modals/OnboardingTour";
import WorkspaceSettingsModal from "../modals/WorkspaceSettingsModal";
import Dashboard from "../screens/Dashboard";
import LogicSimulator from "../screens/LogicSimulator";
import PowerMatrix from "../screens/PowerMatrix";
import RelationalGraph from "../screens/RelationalGraph";
import Sidebar from "./Sidebar";
import TopHeader from "./TopHeader";

type PendingDeletion = {
  link: DeepLink;
  name: string;
  impact: string;
};

export default function MainLayout() {
  const { profileError } = useAuth();
  const {
    activeNavigation,
    setActiveNavigation,
    activeProject,
    activePatch,
    isReadOnly,
    setDeepLink,
    createPatch,
    selectPatch,
    deleteCharacter,
    deleteFaction,
    evaluateDraft,
    cloudLoading,
    syncError,
    clearSyncError,
  } = useUniverse();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [addCharacterOpen, setAddCharacterOpen] = useState(false);
  const [addRelationshipOpen, setAddRelationshipOpen] = useState(false);
  const [addFactionOpen, setAddFactionOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<DeepLink | null>(null);
  const [pendingDeletion, setPendingDeletion] = useState<PendingDeletion | null>(null);
  const [createProjectOpen, setCreateProjectOpen] = useState(false);
  const [workspaceSettingsOpen, setWorkspaceSettingsOpen] = useState(false);
  const [tourStep, setTourStep] = useState<number | null>(0);
  const [scanning, setScanning] = useState(false);
  const issues = evaluateDraft();

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setCommandPaletteOpen(true);
      }
      if (event.key === "Escape") {
        setCommandPaletteOpen(false);
        setAddCharacterOpen(false);
        setAddRelationshipOpen(false);
        setAddFactionOpen(false);
        setEditTarget(null);
        setPendingDeletion(null);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  useEffect(() => {
    if (!scanning) return;
    const timeout = window.setTimeout(() => setScanning(false), 900);
    return () => window.clearTimeout(timeout);
  }, [scanning]);

  useEffect(() => {
    if (!isReadOnly) return;
    setAddCharacterOpen(false);
    setAddRelationshipOpen(false);
    setAddFactionOpen(false);
    setEditTarget(null);
    setPendingDeletion(null);
  }, [activeProject.activePatchId, isReadOnly]);

  const navigate = (
    tab: "dashboard" | "graph" | "matrix" | "logic",
    entityId?: string,
    entityType?: "character" | "faction",
  ) => {
    setActiveNavigation(tab);
    setDeepLink(entityId && entityType ? { entityId, entityType } : null);
  };
  const handleManualIssue = (issue: LogicIssue) => {
    if (
      (issue.entityId &&
        issue.entityType === "character" &&
        !activeProject.characters.some((character) => character.id === issue.entityId)) ||
      (issue.entityId &&
        issue.entityType === "faction" &&
        !activeProject.factions.some((faction) => faction.id === issue.entityId))
    ) {
      return;
    }
    if (issue.id.startsWith("power-") && issue.entityId)
      navigate("matrix", issue.entityId, "character");
    else if (issue.entityId && issue.entityType === "character")
      navigate("graph", issue.entityId, "character");
    else if (issue.entityId && issue.entityType === "faction")
      navigate("graph", issue.entityId, "faction");
    else navigate("graph");
  };
  const handleSearchNavigate = (link: DeepLink) => {
    navigate(link.entityType === "character" ? "matrix" : "graph", link.entityId, link.entityType);
    setCommandPaletteOpen(false);
  };
  const requestDeleteEntity = (link: DeepLink) => {
    if (link.entityType === "character") {
      const character = activeProject.characters.find((item) => item.id === link.entityId);
      if (!character) return;
      const relationships = activeProject.relationships.filter(
        (item) => item.sourceId === link.entityId || item.targetId === link.entityId,
      ).length;
      setPendingDeletion({
        link,
        name: character.name,
        impact: `This will also remove ${relationships} relationship ${relationships === 1 ? "link" : "links"}.`,
      });
      return;
    }

    const faction = activeProject.factions.find((item) => item.id === link.entityId);
    if (!faction) return;
    const relationships = activeProject.relationships.filter(
      (item) => item.sourceId === link.entityId || item.targetId === link.entityId,
    ).length;
    const characters = activeProject.characters.filter(
      (item) => item.factionId === link.entityId,
    ).length;
    setPendingDeletion({
      link,
      name: faction.name,
      impact: `This will remove ${relationships} relationship ${relationships === 1 ? "link" : "links"} and mark ${characters} ${characters === 1 ? "character" : "characters"} as Unaffiliated.`,
    });
  };
  const confirmDeleteEntity = () => {
    if (!pendingDeletion) return;
    const { entityId, entityType } = pendingDeletion.link;
    if (entityType === "character") deleteCharacter(entityId);
    else deleteFaction(entityId);
    setPendingDeletion(null);
  };

  if (cloudLoading) {
    return (
      <main className="auth-loading">
        <div className="loading-mark">DL</div>
        <p>Loading your projects from Firebase...</p>
      </main>
    );
  }

  return (
    <div className={`app-shell ${sidebarCollapsed ? "sidebar-collapsed" : ""}`}>
      <Sidebar
        collapsed={sidebarCollapsed}
        setCollapsed={setSidebarCollapsed}
        issueCount={issues.length}
        issues={issues}
        onNavigate={navigate}
        onReplayTour={() => setTourStep(0)}
        onOpenSettings={() => setWorkspaceSettingsOpen(true)}
      />
      <TopHeader
        onOpenSearch={() => setCommandPaletteOpen(true)}
        onAddCharacter={() => setAddCharacterOpen(true)}
        onCreateProject={() => setCreateProjectOpen(true)}
        onOpenWorkspaceSettings={() => setWorkspaceSettingsOpen(true)}
        issues={issues}
        onNavigate={navigate}
      />
      <main className="main">
        {(syncError || profileError) && (
          <div className="sync-error-banner" role="alert">
            <span>{syncError ?? profileError}</span>
            {syncError && (
              <button onClick={clearSyncError} aria-label="Dismiss sync error">
                ×
              </button>
            )}
          </div>
        )}
        <div className="screen-fade" key={`${activeProject.id}-${activeNavigation}`}>
          {isReadOnly && (
            <div className="readonly-banner" role="status">
              <span>
                Viewing archived snapshot: <strong>{activePatch.label}</strong> (Read-only).
              </span>
              <div className="row">
                <button
                  onClick={() =>
                    createPatch({
                      label: `${activePatch.label} · Draft`,
                      notes: "",
                      branchFromId: activePatch.id,
                    })
                  }
                >
                  Branch New Draft From This
                </button>
                <button
                  onClick={() => {
                    const latestDraft = Object.values(activeProject.patches)
                      .filter((patch) => patch.status === "draft")
                      .sort((left, right) => right.updatedAt - left.updatedAt)[0];
                    if (latestDraft) selectPatch(latestDraft.id);
                  }}
                  disabled={
                    !Object.values(activeProject.patches).some((patch) => patch.status === "draft")
                  }
                >
                  Return to Latest Draft
                </button>
              </div>
            </div>
          )}
          {activeNavigation === "dashboard" && (
            <Dashboard
              issues={issues}
              onAddCharacter={() => setAddCharacterOpen(true)}
              onNavigate={navigate}
            />
          )}
          {activeNavigation === "graph" && (
            <RelationalGraph
              onAddRelationship={() => setAddRelationshipOpen(true)}
              onAddFaction={() => setAddFactionOpen(true)}
              onNavigateToMatrix={(entityId, entityType) =>
                navigate("matrix", entityId, entityType)
              }
              onSelectionChange={setDeepLink}
              onEditEntity={setEditTarget}
              onDeleteEntity={requestDeleteEntity}
            />
          )}
          {activeNavigation === "matrix" && (
            <PowerMatrix
              onAddCharacter={() => setAddCharacterOpen(true)}
              onSelectionChange={setDeepLink}
              onEditCharacter={(characterId) =>
                setEditTarget({ entityId: characterId, entityType: "character" })
              }
              onDeleteCharacter={(characterId) =>
                requestDeleteEntity({ entityId: characterId, entityType: "character" })
              }
            />
          )}
          {activeNavigation === "logic" && (
            <LogicSimulator
              issues={issues}
              scanning={scanning}
              onRunCheck={() => setScanning(true)}
              onManual={handleManualIssue}
            />
          )}
        </div>
      </main>
      {commandPaletteOpen && (
        <CommandPaletteModal
          onClose={() => setCommandPaletteOpen(false)}
          onNavigate={handleSearchNavigate}
        />
      )}
      {addCharacterOpen && !isReadOnly && (
        <AddCharacterModal
          onClose={() => setAddCharacterOpen(false)}
          onCreated={(characterId) => {
            setAddCharacterOpen(false);
            navigate("matrix", characterId, "character");
          }}
        />
      )}
      {addRelationshipOpen && !isReadOnly && (
        <AddRelationshipModal onClose={() => setAddRelationshipOpen(false)} />
      )}
      {addFactionOpen && !isReadOnly && <FactionModal onClose={() => setAddFactionOpen(false)} />}
      {editTarget?.entityType === "character" &&
        !isReadOnly &&
        activeProject.characters.some((item) => item.id === editTarget.entityId) && (
          <EditCharacterModal
            character={activeProject.characters.find((item) => item.id === editTarget.entityId)!}
            onClose={() => setEditTarget(null)}
          />
        )}
      {editTarget?.entityType === "faction" &&
        !isReadOnly &&
        activeProject.factions.some((item) => item.id === editTarget.entityId) && (
          <FactionModal
            faction={activeProject.factions.find((item) => item.id === editTarget.entityId)!}
            onClose={() => setEditTarget(null)}
          />
        )}
      {pendingDeletion && !isReadOnly && (
        <ConfirmDeleteModal
          title={`Delete ${pendingDeletion.link.entityType}?`}
          name={pendingDeletion.name}
          impact={pendingDeletion.impact}
          onCancel={() => setPendingDeletion(null)}
          onConfirm={confirmDeleteEntity}
        />
      )}
      {createProjectOpen && <CreateUniverseModal onClose={() => setCreateProjectOpen(false)} />}
      {workspaceSettingsOpen && (
        <WorkspaceSettingsModal onClose={() => setWorkspaceSettingsOpen(false)} />
      )}
      {tourStep !== null && (
        <OnboardingTour step={tourStep} setStep={setTourStep} close={() => setTourStep(null)} />
      )}
    </div>
  );
}
