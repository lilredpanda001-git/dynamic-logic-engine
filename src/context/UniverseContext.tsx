import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { onValue, ref, remove, set, update, type Database } from "firebase/database";
import { EMPTY_UNIVERSE_TEMPLATE, SAMPLE_UNIVERSE } from "../data/sampleUniverse";
import { calculatePowerRating, runDynamicLogicCheck } from "../utils/logicEngine";
import type {
  ActivityLogItem,
  Character,
  CharacterUpdates,
  DeepLink,
  EntityPosition,
  Faction,
  FactionUpdates,
  NavigationTab,
  Project,
  Relationship,
  RelationshipStatus,
  RelationshipUpdates,
  WorkspaceMode,
} from "../types/universe";

export interface CreateProjectInput {
  name: string;
  patchVersion: string;
  workspaceMode: WorkspaceMode;
  powerCeiling: number;
  startWithSample: boolean;
}

export interface ProjectSettingsInput {
  name: string;
  patchVersion: string;
  powerCeiling: number;
}

interface UniverseContextValue {
  projects: Project[];
  activeProject: Project;
  activeNavigation: NavigationTab;
  deepLink: DeepLink | null;
  cloudLoading: boolean;
  syncError: string | null;
  setActiveNavigation: (tab: NavigationTab) => void;
  setDeepLink: (link: DeepLink | null) => void;
  clearSyncError: () => void;
  switchProject: (projectId: string) => void;
  setWorkspaceMode: (mode: WorkspaceMode) => void;
  addCharacter: (input: Pick<Character, "name" | "factionId" | "tier">) => Character;
  updateCharacter: (characterId: string, updates: CharacterUpdates) => void;
  deleteCharacter: (characterId: string) => void;
  updateCharacterStats: (
    characterId: string,
    stats: Pick<Character, "hp" | "atk" | "def" | "spd">,
  ) => void;
  addFaction: (input: Pick<Faction, "name" | "archetype" | "description">) => Faction;
  updateFaction: (factionId: string, updates: FactionUpdates) => void;
  deleteFaction: (factionId: string) => void;
  addRelationship: (sourceId: string, targetId: string, status: RelationshipStatus) => void;
  updateRelationship: (relationshipId: string, updates: RelationshipUpdates) => void;
  deleteRelationship: (relationshipId: string) => void;
  updateRelationshipStatus: (relationshipId: string, status: RelationshipStatus) => void;
  updateNodePosition: (entityId: string, position: EntityPosition) => void;
  updateDraftText: (text: string) => void;
  createNewProject: (input: CreateProjectInput) => Project;
  loadSampleProject: () => void;
  updateProjectSettings: (settings: ProjectSettingsInput) => void;
  deleteProject: (projectId: string) => Promise<void>;
  evaluateDraft: () => ReturnType<typeof runDynamicLogicCheck>;
  addActivity: (item: Omit<ActivityLogItem, "id">) => void;
}

const UniverseContext = createContext<UniverseContextValue | null>(null);

function makeId(label: string): string {
  const slug = label
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `${slug || "entity"}-${crypto.randomUUID().slice(0, 8)}`;
}

function projectFromDatabase(id: string, value: Project): Project {
  const project = value && typeof value === "object" ? value : SAMPLE_UNIVERSE;
  const factions = Array.isArray(project.factions) ? project.factions : [];
  const characters = Array.isArray(project.characters) ? project.characters : [];
  return {
    ...project,
    id: typeof project.id === "string" && project.id ? project.id : id,
    patchVersion: project.patchVersion || project.draft?.version || "v1.0.0",
    factions: factions.map((faction) => ({
      ...faction,
      archetype: faction.archetype || faction.description || "Other",
    })),
    characters: characters.map((character) => ({
      ...character,
      factionId:
        typeof character.factionId === "string" && character.factionId ? character.factionId : null,
    })),
    relationships: Array.isArray(project.relationships) ? project.relationships : [],
    activityLog: Array.isArray(project.activityLog) ? project.activityLog : [],
    draft: project.draft ?? { ...EMPTY_UNIVERSE_TEMPLATE.draft },
  };
}

function sanitizeValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => (item === undefined ? null : sanitizeValue(item)));
  }
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value)
        .filter(([, item]) => item !== undefined)
        .map(([key, item]) => [key, sanitizeValue(item)]),
    );
  }
  return value;
}

function sanitizeProject(project: Project): Record<string, unknown> {
  return sanitizeValue(project) as Record<string, unknown>;
}

function appendActivity(project: Project, title: string, detail: string): Project {
  const item: ActivityLogItem = {
    id: makeId("activity"),
    title,
    detail,
    actor: "You",
    time: "Just now",
  };
  return { ...project, activityLog: [item, ...project.activityLog].slice(0, 12) };
}

function reportDatabaseError(
  error: Error,
  setSyncError: (message: string) => void,
  action: string,
) {
  console.error(`Firebase ${action} failed.`, error);
  setSyncError(`Firebase could not ${action}. Check your database connection and access rules.`);
}

export function UniverseProvider({
  userId,
  database,
  children,
}: {
  userId: string;
  database: Database;
  children: ReactNode;
}) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [activeNavigation, setActiveNavigation] = useState<NavigationTab>("dashboard");
  const [deepLink, setDeepLink] = useState<DeepLink | null>(null);
  const [cloudLoading, setCloudLoading] = useState(true);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [pendingWriteIds, setPendingWriteIds] = useState<string[]>([]);
  const pendingProjects = useRef(new Map<string, Project>());
  const userRoot = `users/${userId}`;
  const projectsPath = `${userRoot}/projects`;
  const activeProjectPath = `${userRoot}/activeProjectId`;

  const clearSyncError = useCallback(() => setSyncError(null), []);

  useEffect(() => {
    let seedingSample = false;
    setCloudLoading(true);
    setSyncError(null);
    pendingProjects.current.clear();
    setPendingWriteIds([]);

    const unsubscribeProjects = onValue(
      ref(database, projectsPath),
      (snapshot) => {
        if (!snapshot.exists()) {
          if (!seedingSample) {
            seedingSample = true;
            const sample = { ...SAMPLE_UNIVERSE, updatedAt: Date.now() };
            Promise.all([
              set(ref(database, `${projectsPath}/${sample.id}`), sanitizeProject(sample)),
              set(ref(database, activeProjectPath), sample.id),
            ]).catch((error: Error) => {
              reportDatabaseError(error, setSyncError, "initialize the sample universe");
              setProjects((current) => (current.length ? current : [SAMPLE_UNIVERSE]));
              setActiveProjectId((current) => current ?? SAMPLE_UNIVERSE.id);
              setCloudLoading(false);
            });
          }
          return;
        }

        const values = snapshot.val() as Record<string, Project>;
        const loadedProjects = Object.entries(values).map(([id, value]) =>
          projectFromDatabase(id, value),
        );
        setProjects(
          loadedProjects.map((project) => pendingProjects.current.get(project.id) ?? project),
        );
        setCloudLoading(false);
      },
      (error) => {
        reportDatabaseError(error, setSyncError, "load your projects");
        setProjects((current) => (current.length ? current : [SAMPLE_UNIVERSE]));
        setActiveProjectId((current) => current ?? SAMPLE_UNIVERSE.id);
        setCloudLoading(false);
      },
    );
    const unsubscribeActiveProject = onValue(
      ref(database, activeProjectPath),
      (snapshot) => {
        const value = snapshot.val();
        if (typeof value === "string") setActiveProjectId(value);
      },
      (error) => reportDatabaseError(error, setSyncError, "load your active project"),
    );

    return () => {
      unsubscribeProjects();
      unsubscribeActiveProject();
    };
  }, [database, userId, projectsPath, activeProjectPath]);

  useEffect(() => {
    if (cloudLoading || !projects.length) return;
    if (!activeProjectId || !projects.some((project) => project.id === activeProjectId)) {
      const firstProject = projects[0];
      setActiveProjectId(firstProject.id);
      set(ref(database, activeProjectPath), firstProject.id).catch((error: Error) =>
        reportDatabaseError(error, setSyncError, "save your active project"),
      );
    }
  }, [activeProjectId, activeProjectPath, cloudLoading, database, projects]);

  useEffect(() => {
    if (cloudLoading || !pendingWriteIds.length) return;
    const timers = pendingWriteIds.flatMap((projectId) => {
      const project = projects.find((item) => item.id === projectId);
      if (!project) return [];
      const timer = window.setTimeout(() => {
        const latestProject = pendingProjects.current.get(projectId) ?? project;
        const updatedProject = { ...latestProject, updatedAt: Date.now() };
        update(ref(database, `${projectsPath}/${projectId}`), sanitizeProject(updatedProject))
          .then(() => {
            if (pendingProjects.current.get(projectId) === latestProject) {
              pendingProjects.current.delete(projectId);
              setPendingWriteIds((ids) => ids.filter((id) => id !== projectId));
            } else {
              setPendingWriteIds((ids) => [...ids]);
            }
            setSyncError(null);
          })
          .catch((error: Error) => {
            reportDatabaseError(error, setSyncError, "save your project");
            if (pendingProjects.current.get(projectId) === latestProject) {
              setPendingWriteIds((ids) => ids.filter((id) => id !== projectId));
            } else {
              setPendingWriteIds((ids) => [...ids]);
            }
          });
      }, 400);
      return [timer];
    });
    return () => timers.forEach(window.clearTimeout);
  }, [cloudLoading, database, pendingWriteIds, projects, projectsPath]);

  const activeProject =
    projects.find((project) => project.id === activeProjectId) ?? projects[0] ?? SAMPLE_UNIVERSE;

  const queueProjectWrite = useCallback((project: Project) => {
    pendingProjects.current.set(project.id, project);
    setPendingWriteIds((ids) => (ids.includes(project.id) ? [...ids] : [...ids, project.id]));
  }, []);

  const updateActiveProject = useCallback(
    (updateProject: (project: Project) => Project) => {
      const projectId = activeProject.id;
      const currentProject = pendingProjects.current.get(projectId) ?? activeProject;
      const updatedProject = updateProject(currentProject);
      queueProjectWrite(updatedProject);
      setProjects((current) =>
        current.map((project) => (project.id === projectId ? updatedProject : project)),
      );
    },
    [activeProject, queueProjectWrite],
  );

  const addActivity = useCallback(
    (item: Omit<ActivityLogItem, "id">) => {
      updateActiveProject((project) => ({
        ...project,
        activityLog: [{ ...item, id: makeId("activity") }, ...project.activityLog].slice(0, 12),
      }));
    },
    [updateActiveProject],
  );

  const addCharacter = useCallback(
    (input: Pick<Character, "name" | "factionId" | "tier">) => {
      const name = input.name.trim();
      if (!name) throw new Error("Character name cannot be empty.");
      if (
        input.factionId &&
        !activeProject.factions.some((faction) => faction.id === input.factionId)
      ) {
        throw new Error("Select an existing faction or choose Unaffiliated.");
      }
      const character: Character = {
        ...input,
        name,
        factionId: input.factionId || null,
        id: makeId(name),
        hp: 7000,
        atk: 1800,
        def: 1600,
        spd: 800,
        powerRating: calculatePowerRating({ hp: 7000, atk: 1800, def: 1600, spd: 800 }),
        position: {
          x: 14 + (activeProject.characters.length % 5) * 17,
          y: 18 + (activeProject.characters.length % 4) * 19,
        },
        showOnGraph: true,
      };
      updateActiveProject((project) => ({
        ...project,
        characters: [...project.characters, character],
      }));
      return character;
    },
    [activeProject.characters.length, updateActiveProject],
  );

  const updateCharacter = useCallback(
    (characterId: string, updates: CharacterUpdates) => {
      const current = activeProject.characters.find((character) => character.id === characterId);
      if (!current) throw new Error("Character not found.");
      if (updates.name !== undefined && !updates.name.trim()) {
        throw new Error("Character name cannot be empty.");
      }
      if (
        updates.factionId &&
        !activeProject.factions.some((faction) => faction.id === updates.factionId)
      ) {
        throw new Error("Select an existing faction or choose Unaffiliated.");
      }
      for (const key of ["hp", "atk", "def", "spd"] as const) {
        const value = updates[key];
        if (value !== undefined && (!Number.isFinite(value) || value < 0)) {
          throw new Error(`${key.toUpperCase()} must be a non-negative number.`);
        }
      }
      const stats = {
        hp: updates.hp ?? current.hp,
        atk: updates.atk ?? current.atk,
        def: updates.def ?? current.def,
        spd: updates.spd ?? current.spd,
      };
      const statsChanged =
        updates.hp !== undefined ||
        updates.atk !== undefined ||
        updates.def !== undefined ||
        updates.spd !== undefined;
      const title =
        updates.title === undefined ? current.title : updates.title?.trim() || undefined;
      const notes =
        updates.notes === undefined ? current.notes : updates.notes?.trim() || undefined;
      const factionId =
        updates.factionId === undefined ? current.factionId : updates.factionId || null;
      updateActiveProject((project) =>
        appendActivity(
          {
            ...project,
            characters: project.characters.map((character) =>
              character.id === characterId
                ? {
                    ...character,
                    ...updates,
                    name: updates.name?.trim() ?? character.name,
                    factionId,
                    title,
                    notes,
                    ...(statsChanged ? { ...stats, powerRating: calculatePowerRating(stats) } : {}),
                  }
                : character,
            ),
          },
          `${updates.name?.trim() || current.name} updated`,
          "Character details and stats saved",
        ),
      );
    },
    [activeProject.characters, activeProject.factions, updateActiveProject],
  );

  const deleteCharacter = useCallback(
    (characterId: string) => {
      const character = activeProject.characters.find((item) => item.id === characterId);
      if (!character) throw new Error("Character not found.");
      const linkedCount = activeProject.relationships.filter(
        (relationship) =>
          relationship.sourceId === characterId || relationship.targetId === characterId,
      ).length;
      updateActiveProject((project) =>
        appendActivity(
          {
            ...project,
            characters: project.characters.filter((item) => item.id !== characterId),
            relationships: project.relationships.filter(
              (relationship) =>
                relationship.sourceId !== characterId && relationship.targetId !== characterId,
            ),
          },
          `${character.name} deleted`,
          `Removed character and ${linkedCount} relationship ${linkedCount === 1 ? "link" : "links"}`,
        ),
      );
      if (deepLink?.entityId === characterId) setDeepLink(null);
    },
    [
      activeProject.characters,
      activeProject.relationships,
      deepLink,
      setDeepLink,
      updateActiveProject,
    ],
  );

  const updateCharacterStats = useCallback(
    (characterId: string, stats: Pick<Character, "hp" | "atk" | "def" | "spd">) => {
      updateActiveProject((project) => ({
        ...project,
        characters: project.characters.map((character) =>
          character.id === characterId
            ? { ...character, ...stats, powerRating: calculatePowerRating(stats) }
            : character,
        ),
      }));
    },
    [updateActiveProject],
  );

  const addFaction = useCallback(
    (input: Pick<Faction, "name" | "archetype" | "description">) => {
      const name = input.name.trim();
      if (!name) throw new Error("Faction name cannot be empty.");
      const faction: Faction = {
        id: makeId(name),
        name,
        archetype: input.archetype.trim() || "Other",
        description: input.description.trim(),
        position: {
          x: 18 + (activeProject.factions.length % 4) * 20,
          y: 15 + (activeProject.factions.length % 3) * 26,
        },
      };
      updateActiveProject((project) => ({
        ...project,
        factions: [...project.factions, faction],
      }));
      return faction;
    },
    [activeProject.factions.length, updateActiveProject],
  );

  const updateFaction = useCallback(
    (factionId: string, updates: FactionUpdates) => {
      const current = activeProject.factions.find((faction) => faction.id === factionId);
      if (!current) throw new Error("Faction not found.");
      if (updates.name !== undefined && !updates.name.trim()) {
        throw new Error("Faction name cannot be empty.");
      }
      updateActiveProject((project) =>
        appendActivity(
          {
            ...project,
            factions: project.factions.map((faction) =>
              faction.id === factionId
                ? {
                    ...faction,
                    ...updates,
                    name: updates.name?.trim() ?? faction.name,
                    archetype: updates.archetype?.trim() || faction.archetype,
                    description: updates.description?.trim() ?? faction.description,
                  }
                : faction,
            ),
          },
          `${updates.name?.trim() || current.name} updated`,
          "Faction details saved",
        ),
      );
    },
    [activeProject.factions, updateActiveProject],
  );

  const deleteFaction = useCallback(
    (factionId: string) => {
      const faction = activeProject.factions.find((item) => item.id === factionId);
      if (!faction) throw new Error("Faction not found.");
      const unalignedCount = activeProject.characters.filter(
        (character) => character.factionId === factionId,
      ).length;
      const relationshipCount = activeProject.relationships.filter(
        (relationship) =>
          relationship.sourceId === factionId || relationship.targetId === factionId,
      ).length;
      updateActiveProject((project) =>
        appendActivity(
          {
            ...project,
            factions: project.factions.filter((item) => item.id !== factionId),
            characters: project.characters.map((character) =>
              character.factionId === factionId ? { ...character, factionId: null } : character,
            ),
            relationships: project.relationships.filter(
              (relationship) =>
                relationship.sourceId !== factionId && relationship.targetId !== factionId,
            ),
          },
          `${faction.name} deleted`,
          `Removed ${relationshipCount} relationship ${relationshipCount === 1 ? "link" : "links"}; ${unalignedCount} ${unalignedCount === 1 ? "character is" : "characters are"} now unaffiliated`,
        ),
      );
      if (deepLink?.entityId === factionId) setDeepLink(null);
    },
    [
      activeProject.characters,
      activeProject.factions,
      activeProject.relationships,
      deepLink,
      setDeepLink,
      updateActiveProject,
    ],
  );

  const addRelationship = useCallback(
    (sourceId: string, targetId: string, status: RelationshipStatus) => {
      if (sourceId === targetId) {
        throw new Error("A relationship must connect two different entities.");
      }
      const entityIds = new Set([
        ...activeProject.factions.map((faction) => faction.id),
        ...activeProject.characters.map((character) => character.id),
      ]);
      if (!entityIds.has(sourceId) || !entityIds.has(targetId)) {
        throw new Error("Relationships must connect existing entities.");
      }
      const relationship: Relationship = {
        id: makeId(`${sourceId}-${targetId}`),
        sourceId,
        targetId,
        status,
      };
      updateActiveProject((project) => ({
        ...project,
        relationships: [
          ...project.relationships.filter(
            (item) =>
              !(
                (item.sourceId === sourceId && item.targetId === targetId) ||
                (item.sourceId === targetId && item.targetId === sourceId)
              ),
          ),
          relationship,
        ],
      }));
    },
    [activeProject.characters, activeProject.factions, updateActiveProject],
  );

  const updateRelationship = useCallback(
    (relationshipId: string, updates: RelationshipUpdates) => {
      const current = activeProject.relationships.find(
        (relationship) => relationship.id === relationshipId,
      );
      if (!current) throw new Error("Relationship not found.");
      const label =
        updates.label === undefined ? current.label : updates.label?.trim() || undefined;
      const notes =
        updates.notes === undefined ? current.notes : updates.notes?.trim() || undefined;
      updateActiveProject((project) =>
        appendActivity(
          {
            ...project,
            relationships: project.relationships.map((relationship) =>
              relationship.id === relationshipId
                ? { ...relationship, ...updates, label, notes }
                : relationship,
            ),
          },
          "Relationship updated",
          `${updates.status ?? current.status} relationship details saved`,
        ),
      );
    },
    [activeProject.relationships, updateActiveProject],
  );

  const deleteRelationship = useCallback(
    (relationshipId: string) => {
      const relationship = activeProject.relationships.find((item) => item.id === relationshipId);
      if (!relationship) throw new Error("Relationship not found.");
      const entities = new Map([
        ...activeProject.factions.map((faction) => [faction.id, faction.name] as const),
        ...activeProject.characters.map((character) => [character.id, character.name] as const),
      ]);
      updateActiveProject((project) =>
        appendActivity(
          {
            ...project,
            relationships: project.relationships.filter((item) => item.id !== relationshipId),
          },
          "Relationship removed",
          `${entities.get(relationship.sourceId) ?? "Entity"} ↔ ${entities.get(relationship.targetId) ?? "Entity"}`,
        ),
      );
    },
    [
      activeProject.characters,
      activeProject.factions,
      activeProject.relationships,
      updateActiveProject,
    ],
  );

  const updateRelationshipStatus = useCallback(
    (relationshipId: string, status: RelationshipStatus) =>
      updateRelationship(relationshipId, { status }),
    [updateRelationship],
  );

  const updateNodePosition = useCallback(
    (entityId: string, position: EntityPosition) => {
      updateActiveProject((project) => ({
        ...project,
        factions: project.factions.map((faction) =>
          faction.id === entityId ? { ...faction, position } : faction,
        ),
        characters: project.characters.map((character) =>
          character.id === entityId ? { ...character, position } : character,
        ),
      }));
    },
    [updateActiveProject],
  );

  const updateDraftText = useCallback(
    (text: string) => {
      updateActiveProject((project) => ({
        ...project,
        draft: { ...project.draft, text },
      }));
    },
    [updateActiveProject],
  );

  const switchProject = useCallback(
    (projectId: string) => {
      if (!projects.some((project) => project.id === projectId)) {
        throw new Error(`Unknown project: ${projectId}`);
      }
      setActiveProjectId(projectId);
      setDeepLink(null);
      set(ref(database, activeProjectPath), projectId).catch((error: Error) =>
        reportDatabaseError(error, setSyncError, "switch projects"),
      );
    },
    [activeProjectPath, database, projects],
  );

  const createNewProject = useCallback(
    (input: CreateProjectInput) => {
      const id = makeId(input.name);
      const base = input.startWithSample ? SAMPLE_UNIVERSE : EMPTY_UNIVERSE_TEMPLATE;
      const draft = input.startWithSample
        ? { ...base.draft, id: makeId("draft"), version: input.patchVersion }
        : {
            ...base.draft,
            id: makeId("draft"),
            title: input.workspaceMode === "gamedev" ? "New patch" : "New story arc",
            version: input.patchVersion,
          };
      const project: Project = {
        ...base,
        id,
        name: input.name.trim(),
        patchVersion: input.patchVersion.trim(),
        workspaceMode: input.workspaceMode,
        powerCeiling: input.powerCeiling,
        factions: input.startWithSample ? base.factions.map((faction) => ({ ...faction })) : [],
        characters: input.startWithSample
          ? base.characters.map((character) => ({ ...character }))
          : [],
        relationships: input.startWithSample
          ? base.relationships.map((relationship) => ({ ...relationship }))
          : [],
        draft,
        activityLog: input.startWithSample ? base.activityLog.map((item) => ({ ...item })) : [],
        updatedAt: Date.now(),
      };
      pendingProjects.current.set(project.id, project);
      setProjects((current) => [...current, project]);
      setPendingWriteIds((ids) => [...ids, project.id]);
      setActiveProjectId(project.id);
      setActiveNavigation("dashboard");
      setDeepLink(null);
      set(ref(database, activeProjectPath), project.id).catch((error: Error) =>
        reportDatabaseError(error, setSyncError, "activate your new project"),
      );
      return project;
    },
    [activeProjectPath, database],
  );

  const loadSampleProject = useCallback(() => {
    const existing = projects.find((project) => project.id === SAMPLE_UNIVERSE.id);
    if (existing) {
      switchProject(existing.id);
      setActiveNavigation("dashboard");
      return;
    }
    const sample = { ...SAMPLE_UNIVERSE, updatedAt: Date.now() };
    pendingProjects.current.set(sample.id, sample);
    setProjects((current) => [...current, sample]);
    setPendingWriteIds((ids) => [...ids, sample.id]);
    setActiveProjectId(sample.id);
    setActiveNavigation("dashboard");
    setDeepLink(null);
    set(ref(database, activeProjectPath), sample.id).catch((error: Error) =>
      reportDatabaseError(error, setSyncError, "activate the sample project"),
    );
  }, [activeProjectPath, database, projects, switchProject]);

  const updateProjectSettings = useCallback(
    (settings: ProjectSettingsInput) => {
      const name = settings.name.trim();
      const patchVersion = settings.patchVersion.trim();
      if (!name) throw new Error("Project name cannot be empty.");
      if (!patchVersion) throw new Error("Patch or story arc label cannot be empty.");
      if (!Number.isFinite(settings.powerCeiling) || settings.powerCeiling <= 0) {
        throw new Error("Power ceiling must be a positive number.");
      }
      updateActiveProject((project) => ({
        ...project,
        name,
        patchVersion,
        powerCeiling: settings.powerCeiling,
        draft: { ...project.draft, version: patchVersion },
      }));
    },
    [updateActiveProject],
  );

  const deleteProject = useCallback(
    async (projectId: string) => {
      if (projects.length <= 1) throw new Error("At least one project must remain.");
      const remaining = projects.filter((project) => project.id !== projectId);
      if (remaining.length === projects.length) throw new Error("Project not found.");
      const nextProject = remaining[0];
      setProjects(remaining);
      if (activeProjectId === projectId) {
        setActiveProjectId(nextProject.id);
        set(ref(database, activeProjectPath), nextProject.id).catch((error: Error) =>
          reportDatabaseError(error, setSyncError, "activate the replacement project"),
        );
      }
      setPendingWriteIds((ids) => ids.filter((id) => id !== projectId));
      pendingProjects.current.delete(projectId);
      try {
        await remove(ref(database, `${projectsPath}/${projectId}`));
      } catch (error) {
        reportDatabaseError(error as Error, setSyncError, "delete the project");
        throw error;
      }
    },
    [activeProjectId, activeProjectPath, database, projects, projectsPath],
  );

  const evaluateDraft = useCallback(
    () =>
      runDynamicLogicCheck(
        activeProject.draft.text,
        activeProject.characters,
        activeProject.factions,
        activeProject.relationships,
        activeProject.powerCeiling,
      ),
    [activeProject],
  );

  const value = useMemo<UniverseContextValue>(
    () => ({
      projects,
      activeProject,
      activeNavigation,
      deepLink,
      cloudLoading,
      syncError,
      setActiveNavigation,
      setDeepLink,
      clearSyncError,
      switchProject,
      setWorkspaceMode: (mode) =>
        updateActiveProject((project) => ({ ...project, workspaceMode: mode })),
      addCharacter,
      updateCharacter,
      deleteCharacter,
      updateCharacterStats,
      addFaction,
      updateFaction,
      deleteFaction,
      addRelationship,
      updateRelationship,
      deleteRelationship,
      updateRelationshipStatus,
      updateNodePosition,
      updateDraftText,
      createNewProject,
      loadSampleProject,
      updateProjectSettings,
      deleteProject,
      evaluateDraft,
      addActivity,
    }),
    [
      projects,
      activeProject,
      activeNavigation,
      deepLink,
      cloudLoading,
      syncError,
      clearSyncError,
      switchProject,
      updateActiveProject,
      addCharacter,
      updateCharacter,
      deleteCharacter,
      updateCharacterStats,
      addFaction,
      updateFaction,
      deleteFaction,
      addRelationship,
      updateRelationship,
      deleteRelationship,
      updateRelationshipStatus,
      updateNodePosition,
      updateDraftText,
      createNewProject,
      loadSampleProject,
      updateProjectSettings,
      deleteProject,
      evaluateDraft,
      addActivity,
    ],
  );

  return <UniverseContext.Provider value={value}>{children}</UniverseContext.Provider>;
}

export function useUniverse(): UniverseContextValue {
  const context = useContext(UniverseContext);
  if (!context) throw new Error("useUniverse must be used within a UniverseProvider.");
  return context;
}
