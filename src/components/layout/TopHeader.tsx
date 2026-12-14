import { useEffect, useRef, useState, type FormEvent } from "react";
import { icons } from "../../data/icons";
import { useAuth } from "../../context/AuthContext";
import { useUniverse } from "../../context/UniverseContext";
import { AppIcon } from "../common/UI";
import ProfileModal from "../modals/ProfileModal";

export default function TopHeader({
  onOpenSearch,
  onAddCharacter,
  onCreateProject,
  onOpenWorkspaceSettings,
}: {
  onOpenSearch: () => void;
  onAddCharacter: () => void;
  onCreateProject: () => void;
  onOpenWorkspaceSettings: () => void;
}) {
  const { projects, activeProject, switchProject, loadSampleProject, updateProjectSettings } =
    useUniverse();
  const { currentUser, userProfile, logout } = useAuth();
  const [renaming, setRenaming] = useState(false);
  const [projectName, setProjectName] = useState(activeProject.name);
  const [patchVersion, setPatchVersion] = useState(activeProject.patchVersion);
  const [renameError, setRenameError] = useState("");
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [signOutError, setSignOutError] = useState("");
  const accountMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setProjectName(activeProject.name);
    setPatchVersion(activeProject.patchVersion);
  }, [activeProject.id, activeProject.name, activeProject.patchVersion]);

  useEffect(() => {
    const handleOutsideClick = (event: PointerEvent) => {
      if (event.target instanceof Node && !accountMenuRef.current?.contains(event.target)) {
        setAccountMenuOpen(false);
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
        patchVersion,
        powerCeiling: activeProject.powerCeiling,
      });
      setRenaming(false);
    } catch (error) {
      setRenameError(error instanceof Error ? error.message : "Unable to rename this project.");
    }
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
      <button className="bare">
        <AppIcon src={icons.bell} />
      </button>
      <div className="top-divider" />
      <div className="account-menu-anchor" ref={accountMenuRef}>
        <button
          className="account-trigger"
          onClick={() => setAccountMenuOpen((open) => !open)}
          aria-label="Open account menu"
          aria-expanded={accountMenuOpen}
        >
          <img
            className="avatar"
            src={icons.avatar}
            alt=""
            style={{ outlineColor: userProfile?.avatarColor ?? "#6366F1" }}
          />
          <span className="chevron">⌄</span>
        </button>
        {accountMenuOpen && (
          <div className="account-menu">
            <div className="account-menu-profile">
              <strong>{displayName}</strong>
              <span className="role-badge">{userProfile?.role ?? "Worldbuilder"}</span>
              <small>{userProfile?.email ?? currentUser?.email}</small>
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
          <label className="field-label">
            Patch or story arc
            <input value={patchVersion} onChange={(event) => setPatchVersion(event.target.value)} />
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
      <button className="mobile-add" onClick={onAddCharacter}>
        + Add
      </button>
      {profileModalOpen && <ProfileModal onClose={() => setProfileModalOpen(false)} />}
    </header>
  );
}
