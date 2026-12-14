import type { Character, Faction, LogicIssue, Relationship } from "../types/universe";

type CharacterStats = Pick<Character, "hp" | "atk" | "def" | "spd">;

export function calculatePowerRating(stats: CharacterStats): number {
  return (
    Math.round(
      ((stats.hp * 0.35 + stats.atk * 0.85 + stats.def * 0.55 + stats.spd * 1.4) * 1.014) / 10,
    ) * 10
  );
}

export function evaluatePowerCreep(characters: Character[], powerCeiling: number): LogicIssue[] {
  return characters
    .filter((character) => character.powerRating > powerCeiling)
    .map((character) => {
      const overagePercent = ((character.powerRating - powerCeiling) / powerCeiling) * 100;
      return {
        id: `power-${character.id}`,
        level: "critical",
        title: `${character.name} exceeds the power ceiling`,
        description: `${character.name}’s Power Rating (${character.powerRating.toLocaleString("en-US")}) exceeds the universe ceiling (${powerCeiling.toLocaleString("en-US")}) by ${overagePercent.toFixed(1)}%.`,
        entityId: character.id,
        entityType: "character",
        overagePercent,
      };
    });
}

export function calculateFactionPower(
  factions: Faction[],
  characters: Character[],
): Array<{ factionId: string; power: number }> {
  return factions.map((faction) => ({
    factionId: faction.id,
    power: characters
      .filter((character) => character.factionId !== null && character.factionId === faction.id)
      .reduce((total, character) => total + character.powerRating, 0),
  }));
}

export function runDynamicLogicCheck(
  draftText: string,
  characters: Character[],
  factions: Faction[],
  relationships: Relationship[],
  powerCeiling: number,
): LogicIssue[] {
  const issues = evaluatePowerCreep(characters, powerCeiling);
  const factionByName = new Map(factions.map((faction) => [faction.name.toLowerCase(), faction]));
  const factionById = new Map(factions.map((faction) => [faction.id, faction]));

  for (const character of characters) {
    const escapedName = character.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const pledgePattern = new RegExp(
      `${escapedName}[\\s\\S]{0,100}?(?:pledges?|swears? allegiance to)\\s+(?:the\\s+)?([^.,;\\n]+)`,
      "i",
    );
    const pledgeMatch = draftText.match(pledgePattern);
    if (!pledgeMatch) continue;

    const pledgedFaction = [...factionByName.values()].find((faction) =>
      pledgeMatch[1].toLowerCase().includes(faction.name.toLowerCase()),
    );
    const currentFaction = character.factionId ? factionById.get(character.factionId) : undefined;
    if (
      pledgedFaction &&
      currentFaction &&
      pledgedFaction.id !== currentFaction.id &&
      relationships.some(
        (relationship) =>
          relationship.status === "hostile" &&
          ((relationship.sourceId === currentFaction.id &&
            relationship.targetId === pledgedFaction.id) ||
            (relationship.targetId === currentFaction.id &&
              relationship.sourceId === pledgedFaction.id)),
      )
    ) {
      issues.push({
        id: `allegiance-${character.id}`,
        level: "critical",
        title: `${character.name} has conflicting allegiance`,
        description: `${character.name} is pledged to ${currentFaction.name} and ${pledgedFaction.name}, which are hostile factions.`,
        entityId: character.id,
        entityType: "character",
      });
    }
  }

  for (const [, mention] of draftText.matchAll(/@([A-Z][\w'-]*(?:\s+[A-Z][\w'-]*)*)/g)) {
    const name = mention.trim();
    const exists =
      characters.some((character) => character.name.toLowerCase() === name.toLowerCase()) ||
      factions.some((faction) => faction.name.toLowerCase() === name.toLowerCase());
    if (!exists) {
      issues.push({
        id: `missing-${name.toLowerCase().replace(/\W+/g, "-")}`,
        level: "warning",
        title: `Referenced entity “${name}” is not in the roster`,
        description: `Add ${name} to the universe roster or correct the @mention in this draft.`,
      });
    }
  }

  return issues;
}
