import { useEffect, useRef, useState, type FormEvent } from "react";
import { icons } from "../../data/icons";
import { useAuth } from "../../context/AuthContext";
import { useUniverse } from "../../context/UniverseContext";
import type { LogicIssue, NavigationTab } from "../../types/universe";
import { AppIcon, Avatar, Pill } from "../common/UI";
import CreatePatchModal from "../modals/CreatePatchModal";
import ProfileModal from "../modals/ProfileModal";

function formatUpdatedAt(timestamp: number) {
  const age = Math.max(0, Date.now() - timestamp);
  if (age < 60_000) return "just now";
  if (age < 3_600_000) return `${Math.floor(age / 60_000)}m ago`;
  if (age < 86_400_000) return `${Math.floor(age / 3_600_000)}h ago`;
  return new Date(timestamp).toLocaleDateString();
}

export default function TopHeader({
  onOpenSearch,
  onAddCharacter,
  onCreateProject,
  onOpenWorkspaceSettings,
  issues,
  onNavigate,
}: {
  onOpenSearch: () => void;
  onAddCharacter: () => void;
  onCreateProject: () => void;
  onOpenWorkspaceSettings: () => void;
  issues: LogicIssue[];
  onNavigate: (tab: NavigationTab, entityId?: string, entityType?: "character" | "faction") => void;
}) {
  const {
    projects,
    activeProject,
    activePatch,
    isReadOnly,
    switchProject,
    selectPatch,
    renamePatch,
    publishPatch,
    loadSampleProject,
    updateProjectSettings,
  } = useUniverse();
  const { currentUser, userProfile, logout } = useAuth();
  const [renaming, setRenaming] = useState(false);
  const [projectName, setProjectName] = useState(activeProject.name);
  const [renameError, setRenameError] = useState("");
  const [patchMenuOpen, setPatchMenuOpen] = useState(false);
  const [createPatchOpen, setCreatePatchOpen] = useState(false);
  const [renamingPatchId, setRenamingPatchId] = useState<string | null>(null);
  const [patchLabelDraft, setPatchLabelDraft] = useState("");
  const [patchNotesDraft, setPatchNotesDraft] = useState("");
  const [patchError, setPatchError] = useState("");
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [signOutError, setSignOutError] = useState("");
  const accountMenuRef = useRef<HTMLDivElement>(null);
  const notificationsRef = useRef<HTMLDivElement>(null);
  const patchMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setProjectName(activeProject.name);
  }, [activeProject.id, activeProject.name]);

  useEffect(() => {
    const handleOutsideClick = (event: PointerEvent) => {
      if (event.target instanceof Node) {
        if (!accountMenuRef.current?.contains(event.target)) setAccountMenuOpen(false);
        if (!notificationsRef.current?.contains(event.target)) setNotificationsOpen(false);
        if (!patchMenuRef.current?.contains(event.target)) setPatchMenuOpen(false);
      }
    };
    window.addEventListener("pointerdown", handleOutsideClick);
    return () => window.removeEventListener("pointerdown", handleOutsideClick);
  }, []);

  const changeProject = (projectId: string) => {
    if (projectId === "__create__") onCreateProject();
    else switchProject(projectId);
  };
  const saveRename = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setRenameError("");
    try {
      updateProjectSettings({
        name: projectName,
        workspaceMode: activeProject.workspaceMode,
      });
      setRenaming(false);
    } catch (error) {
      setRenameError(error instanceof Error ? error.message : "Unable to rename this project.");
    }
  };
  const savePatchRename = (patchId: string) => {
    setPatchError("");
    try {
      renamePatch(patchId, patchLabelDraft, patchNotesDraft);
      setRenamingPatchId(null);
    } catch (error) {
      setPatchError(error instanceof Error ? error.message : "Unable to rename this version.");
    }
  };
  const rename = (patchId: string) => {
    const patch = activeProject.patches[patchId];
    if (!patch) return;
    setRenamingPatchId(patchId);
    setPatchLabelDraft(patch.label);
    setPatchNotesDraft(patch.notes);
    setPatchError("");
  };
  const signOut = async () => {
    setSignOutError("");
    try {
      await logout();
    } catch (error) {
      setSignOutError(error instanceof Error ? error.message : "Unable to sign out.");
    }
  };
  const displayName = userProfile?.displayName || currentUser?.displayName || "Creator";

  return (
    <header className="topbar">
      <div className="project-heading">
        <div
          className="project-title"
          onDoubleClick={() => setRenaming(true)}
          title="Double-click to rename this project"
        >
          <AppIcon src={icons.book} />
          {activeProject.name} <span>/</span>
        </div>
        <button
          className="project-rename"
          onClick={() => setRenaming((open) => !open)}
          aria-label="Rename project"
          title="Rename project"
        >
          ✎
        </button>
      </div>
      <div className="patch-version-anchor" ref={patchMenuRef}>
        <button
          className="patch-version-trigger"
          onClick={() => setPatchMenuOpen((open) => !open)}
          aria-expanded={patchMenuOpen}
          aria-label={`Current version ${activePatch.label}`}
        >
          <i className={`patch-status-dot ${activePatch.status}`} />
          <span>{activePatch.label}</span>
          <span className="patch-version-chevron">▾</span>
        </button>
        {patchMenuOpen && (
          <div className="patch-version-menu">
            <div className="patch-menu-heading">
              <strong>Patch / Story versions</strong>
              <small>{activeProject.name}</small>
            </div>
            <div className="patch-version-list">
              {Object.values(activeProject.patches)
                .sort((left, right) => right.updatedAt - left.updatedAt)
                .map((patch) => (
                  <div
                    className={`patch-version-item ${activePatch.id === patch.id ? "selected" : ""}`}
                    key={patch.id}
                  >
                    {renamingPatchId === patch.id ? (
                      <div className="patch-rename-form">
                        <input
                          autoFocus
                          value={patchLabelDraft}
                          onChange={(event) => setPatchLabelDraft(event.target.value)}
                          aria-label="Patch label"
                        />
                        <input
                          value={patchNotesDraft}
                          onChange={(event) => setPatchNotesDraft(event.target.value)}
                          placeholder="Summary notes"
                          aria-label="Patch summary notes"
                        />
                        <div className="row">
                          <button onClick={() => savePatchRename(patch.id)}>Save</button>
                          <button onClick={() => setRenamingPatchId(null)}>Cancel</button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <button
                          className="patch-version-select"
                          onClick={() => {
                            selectPatch(patch.id);
                            setPatchMenuOpen(false);
                          }}
                        >
                          <span className={`patch-status-dot ${patch.status}`} />
                          <span className="patch-version-copy">
                            <strong>{patch.label}</strong>
                            <small>Updated {formatUpdatedAt(patch.updatedAt)}</small>
                          </span>
                          <Pill tone={patch.status === "published" ? "success" : "indigo"}>
                            {patch.status === "published" ? "Published" : "Draft"}
                          </Pill>
                        </button>
                        {patch.status === "draft" && (
                          <div className="patch-version-actions">
                            <button onClick={() => rename(patch.id)}>Rename</button>
                            <button
                              onClick={() => {
                                publishPatch(patch.id);
                                setPatchMenuOpen(false);
                              }}
                            >
                              Publish
                            </button>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                ))}
            </div>
            {patchError && (
              <p className="patch-menu-error" role="alert">
                {patchError}
              </p>
            )}
            <button
              className="new-patch-action"
              onClick={() => {
                setPatchMenuOpen(false);
                setCreatePatchOpen(true);
              }}
            >
              +{" "}
              {activeProject.workspaceMode === "gamedev"
                ? "New Patch Version"
                : "New Story Arc / Chapter"}
            </button>
          </div>
        )}
      </div>
      <select
        className="project-switcher"
        aria-label="Switch project"
        value={activeProject.id}
        onChange={(event) => changeProject(event.target.value)}
      >
        {projects.map((project) => (
          <option value={project.id} key={project.id}>
            {project.name}
          </option>
        ))}
        <option value="__create__">＋ Create New Project</option>
      </select>
      <button className="bare sample-data-button" onClick={loadSampleProject}>
        Load Sample Data
      </button>
      <button className="global-search" onClick={onOpenSearch}>
        <AppIcon src={icons.search} />
        Search your universe...<kbd>⌘ K</kbd>
      </button>
      <div className="notification-anchor" ref={notificationsRef}>
        <button
          className="bare notification-trigger"
          onClick={() => setNotificationsOpen((open) => !open)}
          aria-label={`Notifications${issues.length ? `, ${issues.length} active issues` : ""}`}
          aria-expanded={notificationsOpen}
        >
          <AppIcon src={icons.bell} />
          {issues.length > 0 && <span className="notification-count">{issues.length}</span>}
        </button>
        {notificationsOpen && (
          <div className="notifications-popover">
            <div className="notifications-heading">
              <strong>Notifications</strong>
              <Pill tone={issues.length ? "danger" : "success"}>{issues.length} active</Pill>
            </div>
            {issues.length ? (
              <div className="notifications-list">
                {issues.map((issue) => (
                  <button
                    className="notification-item"
                    key={issue.id}
                    onClick={() => {
                      onNavigate(
                        issue.entityType === "character"
                          ? "matrix"
                          : issue.entityType === "faction"
                            ? "graph"
                            : "logic",
                        issue.entityId,
                        issue.entityType,
                      );
                      setNotificationsOpen(false);
                    }}
                  >
                    <span
                      className={
                        issue.level === "critical" ? "notification-dot danger" : "notification-dot"
                      }
                    />
                    <span>
                      <strong>{issue.title}</strong>
                      <small>{issue.description}</small>
                    </span>
                    <span aria-hidden="true">→</span>
                  </button>
                ))}
              </div>
            ) : (
              <p className="notifications-empty">No active power or logic warnings.</p>
            )}
          </div>
        )}
      </div>
      <div className="top-divider" />
      <div className="account-menu-anchor" ref={accountMenuRef}>
        <button
          className="account-trigger"
          onClick={() => setAccountMenuOpen((open) => !open)}
          aria-label="Open account menu"
          aria-expanded={accountMenuOpen}
        >
          <Avatar
            displayName={displayName}
            photoDataUrl={userProfile?.photoDataUrl}
            color={userProfile?.avatarColor}
          />
          <span className="chevron">⌄</span>
        </button>
        {accountMenuOpen && (
          <div className="account-menu">
            <div className="account-menu-profile">
              <Avatar
                displayName={displayName}
                photoDataUrl={userProfile?.photoDataUrl}
                color={userProfile?.avatarColor}
                className="account-menu-avatar"
              />
              <div className="account-menu-identity">
                <strong>{displayName}</strong>
                <span className="role-badge">{userProfile?.role ?? "Worldbuilder"}</span>
                <small>{userProfile?.email ?? currentUser?.email}</small>
              </div>
            </div>
            <button
              onClick={() => {
                setProfileModalOpen(true);
                setAccountMenuOpen(false);
              }}
            >
              Edit Profile
            </button>
            <button
              onClick={() => {
                onOpenWorkspaceSettings();
                setAccountMenuOpen(false);
              }}
            >
              Workspace Settings
            </button>
            {signOutError && (
              <p className="account-error" role="alert">
                {signOutError}
              </p>
            )}
            <button className="sign-out-action" onClick={signOut}>
              Sign Out
            </button>
          </div>
        )}
      </div>
      {renaming && (
        <form className="rename-popover" onSubmit={saveRename}>
          <div className="rename-popover-heading">
            <strong>Rename project</strong>
            <button type="button" onClick={() => setRenaming(false)} aria-label="Close rename form">
              ×
            </button>
          </div>
          <label className="field-label">
            Project name
            <input
              autoFocus
              value={projectName}
              onChange={(event) => setProjectName(event.target.value)}
            />
          </label>
          {renameError && (
            <p className="auth-error" role="alert">
              {renameError}
            </p>
          )}
          <button className="primary rename-save" type="submit">
            Save changes
          </button>
        </form>
      )}
      <button className="mobile-add" onClick={onAddCharacter} disabled={isReadOnly}>
        + Add
      </button>
      {profileModalOpen && <ProfileModal onClose={() => setProfileModalOpen(false)} />}
      {createPatchOpen && <CreatePatchModal onClose={() => setCreatePatchOpen(false)} />}
    </header>
  );
}
