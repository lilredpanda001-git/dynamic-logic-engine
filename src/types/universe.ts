export type WorkspaceMode = "gamedev" | "fiction";
export type RelationshipStatus = "allied" | "hostile" | "neutral";
export type CharacterTier = "E" | "D" | "C" | "B" | "A" | "S";
export type CreatorRole =
  | "Lead Narrative Designer"
  | "Game Developer"
  | "Indie Author"
  | "Worldbuilder";
export type EntityPosition = { x: number; y: number };

export interface Character {
  id: string;
  name: string;
  factionId: string | null;
  tier: CharacterTier;
  title?: string;
  notes?: string;
  hp: number;
  atk: number;
  def: number;
  spd: number;
  powerRating: number;
  position: EntityPosition;
  showOnGraph?: boolean;
}

export interface Faction {
  id: string;
  name: string;
  archetype: string;
  description: string;
  position: EntityPosition;
}

export interface Relationship {
  id: string;
  sourceId: string;
  targetId: string;
  status: RelationshipStatus;
  label?: string;
  notes?: string;
}

export type CharacterUpdates = Partial<
  Pick<Character, "name" | "tier" | "hp" | "atk" | "def" | "spd">
> & {
  factionId?: string | null;
  title?: string | null;
  notes?: string | null;
};

export type FactionUpdates = Partial<Pick<Faction, "name" | "archetype" | "description">>;

export type RelationshipUpdates = Partial<Pick<Relationship, "status">> & {
  label?: string | null;
  notes?: string | null;
};

export interface PatchDraft {
  id: string;
  title: string;
  version: string;
  text: string;
}

export interface LogicIssue {
  id: string;
  level: "critical" | "warning";
  title: string;
  description: string;
  entityId?: string;
  entityType?: "character" | "faction";
  overagePercent?: number;
}

export interface ActivityLogItem {
  id: string;
  title: string;
  detail: string;
  actor: string;
  time: string;
}

export interface Project {
  id: string;
  name: string;
  patchVersion: string;
  workspaceMode: WorkspaceMode;
  powerCeiling: number;
  characters: Character[];
  factions: Faction[];
  relationships: Relationship[];
  draft: PatchDraft;
  activityLog: ActivityLogItem[];
  updatedAt?: number;
}

export interface UserProfile {
  displayName: string;
  role: CreatorRole;
  avatarColor: string;
  email: string;
}

export type NavigationTab = "dashboard" | "graph" | "matrix" | "logic";

export interface DeepLink {
  entityId: string;
  entityType: "character" | "faction";
}
