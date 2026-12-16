import { useEffect, useRef, useState } from "react";
import { useUniverse } from "../../context/UniverseContext";
import type { Character, LogicIssue, PatchVersion, Relationship } from "../../types/universe";
import { calculatePowerRating } from "../../utils/logicEngine";
import { Pill, ScreenHeader, StatusFooter } from "../common/UI";

type TextDiffLine = { kind: "added" | "removed" | "unchanged"; text: string };

function diffLines(beforeText: string, afterText: string): TextDiffLine[] {
  const before = beforeText.split("\n");
  const after = afterText.split("\n");
  if (before.length * after.length > 250_000) {
    const result: TextDiffLine[] = [];
    for (let index = 0; index < Math.max(before.length, after.length); index += 1) {
      if (before[index] === after[index]) {
        if (before[index] !== undefined) result.push({ kind: "unchanged", text: before[index] });
      } else {
        if (before[index] !== undefined) result.push({ kind: "removed", text: before[index] });
        if (after[index] !== undefined) result.push({ kind: "added", text: after[index] });
      }
    }
    return result;
  }
  const table = Array.from({ length: before.length + 1 }, () => new Uint32Array(after.length + 1));
  for (let row = before.length - 1; row >= 0; row -= 1) {
    for (let column = after.length - 1; column >= 0; column -= 1) {
      table[row][column] =
        before[row] === after[column]
          ? table[row + 1][column + 1] + 1
          : Math.max(table[row + 1][column], table[row][column + 1]);
    }
  }
  const result: TextDiffLine[] = [];
  let row = 0;
  let column = 0;
  while (row < before.length && column < after.length) {
    if (before[row] === after[column]) {
      result.push({ kind: "unchanged", text: before[row] });
      row += 1;
      column += 1;
    } else if (table[row + 1][column] >= table[row][column + 1]) {
      result.push({ kind: "removed", text: before[row] });
      row += 1;
    } else {
      result.push({ kind: "added", text: after[column] });
      column += 1;
    }
  }
  while (row < before.length) result.push({ kind: "removed", text: before[row++] });
  while (column < after.length) result.push({ kind: "added", text: after[column++] });
  return result;
}

function fmt(value: number) {
  return Math.round(value).toLocaleString("en-US");
}

function deltaText(value: number) {
  return `${value >= 0 ? "+" : ""}${fmt(value)}`;
}

function patchDraftText(patch: PatchVersion) {
  return `Story editor\n${patch.draft.storyText}\n\nPatch notes\n${patch.draft.notesText}`;
}

function relationshipKey(relationship: Relationship) {
  return [relationship.sourceId, relationship.targetId].sort().join(":");
}

function formatRelationshipStatus(status: Relationship["status"]) {
  return `${status[0].toUpperCase()}${status.slice(1)}`;
}

function characterById(characters: Character[]) {
  return new Map(characters.map((character) => [character.id, character]));
}

export default function LogicSimulator({
  issues,
  scanning,
  onRunCheck,
  onManual,
}: {
  issues: LogicIssue[];
  scanning: boolean;
  onRunCheck: () => void;
  onManual: (issue: LogicIssue) => void;
}) {
  const {
    activeProject,
    activePatch,
    isReadOnly,
    selectPatch,
    setComparePatch,
    updateDraftText,
    updatePatchNotes,
    updateCharacterStats,
    addActivity,
  } = useUniverse();
  const [tab, setTab] = useState("Story editor");
  const [mentionOpen, setMentionOpen] = useState(false);
  const editorRef = useRef<HTMLElement | null>(null);
  const checksPassed = Math.max(
    0,
    activeProject.characters.length + activeProject.factions.length + 3 - issues.length,
  );
  const comparePatch = activeProject.patches[activeProject.comparePatchId ?? ""] ?? null;
  const characterDeltas: string[] = [];
  const entityDeltas: string[] = [];
  const relationshipDeltas: string[] = [];
  if (comparePatch) {
    const entityNames = new Map([
      ...comparePatch.snapshot.factions.map((faction) => [faction.id, faction.name] as const),
      ...comparePatch.snapshot.characters.map(
        (character) => [character.id, character.name] as const,
      ),
      ...activeProject.factions.map((faction) => [faction.id, faction.name] as const),
      ...activeProject.characters.map((character) => [character.id, character.name] as const),
    ]);
    const relationshipName = (relationship: Relationship) =>
      `${entityNames.get(relationship.sourceId) ?? "Entity"} ↔ ${entityNames.get(relationship.targetId) ?? "Entity"}`;
    const beforeCharacters = characterById(comparePatch.snapshot.characters);
    const afterCharacters = characterById(activeProject.characters);
    const characterIds = new Set([...beforeCharacters.keys(), ...afterCharacters.keys()]);
    for (const id of characterIds) {
      const before = beforeCharacters.get(id);
      const after = afterCharacters.get(id);
      if (!before && after) entityDeltas.push(`Character added: ${after.name}`);
      else if (before && !after) entityDeltas.push(`Character removed: ${before.name}`);
      else if (before && after) {
        if (before.powerRating !== after.powerRating) {
          characterDeltas.push(
            `${after.name}: ${fmt(before.powerRating)} → ${fmt(after.powerRating)} PR (${deltaText(after.powerRating - before.powerRating)})`,
          );
        }
        for (const [key, label] of [
          ["hp", "HP"],
          ["atk", "ATK"],
          ["def", "DEF"],
          ["spd", "SPD"],
        ] as const) {
          if (before[key] !== after[key]) {
            characterDeltas.push(
              `${after.name} · ${label}: ${fmt(before[key])} → ${fmt(after[key])} (${deltaText(after[key] - before[key])})`,
            );
          }
        }
      }
    }
    const beforeFactions = new Map(
      comparePatch.snapshot.factions.map((faction) => [faction.id, faction]),
    );
    const afterFactions = new Map(activeProject.factions.map((faction) => [faction.id, faction]));
    for (const id of new Set([...beforeFactions.keys(), ...afterFactions.keys()])) {
      const before = beforeFactions.get(id);
      const after = afterFactions.get(id);
      if (!before && after) entityDeltas.push(`Faction added: ${after.name}`);
      else if (before && !after) entityDeltas.push(`Faction removed: ${before.name}`);
    }
    const beforeRelationships = new Map(
      comparePatch.snapshot.relationships.map((relationship) => [
        relationshipKey(relationship),
        relationship,
      ]),
    );
    const afterRelationships = new Map(
      activeProject.relationships.map((relationship) => [
        relationshipKey(relationship),
        relationship,
      ]),
    );
    for (const key of new Set([...beforeRelationships.keys(), ...afterRelationships.keys()])) {
      const before = beforeRelationships.get(key);
      const after = afterRelationships.get(key);
      if (before && !after) {
        relationshipDeltas.push(
          `Relationship removed: ${relationshipName(before)} · ${formatRelationshipStatus(before.status)}`,
        );
      } else if (!before && after) {
        relationshipDeltas.push(
          `Relationship added: ${relationshipName(after)} · ${formatRelationshipStatus(after.status)}`,
        );
      } else if (before && after && before.status !== after.status) {
        relationshipDeltas.push(
          `${relationshipName(after)}: ${formatRelationshipStatus(before.status)} → ${formatRelationshipStatus(after.status)}`,
        );
      }
    }
  }
  const textDiff =
    comparePatch && tab === "Compare Diff"
      ? diffLines(patchDraftText(comparePatch), patchDraftText(activePatch))
      : [];

  useEffect(() => {
    if (!editorRef.current) return;
    const article = editorRef.current;
    article.replaceChildren();
    for (const [index, line] of activeProject.draft.storyText.split("\n").entries()) {
      if (index === 0) {
        const label = document.createElement("small");
        label.textContent = line;
        article.append(label);
      } else if (index === 1) {
        const title = document.createElement("h2");
        title.textContent = line;
        article.append(title);
      } else if (/^\d{2} /.test(line)) {
        const rule = document.createElement("hr");
        const heading = document.createElement("h3");
        const section = document.createElement("b");
        section.textContent = line.slice(0, 2);
        heading.append(section, document.createTextNode(line.slice(2)));
        article.append(rule, heading);
      } else if (line === "Vael, the Riftwalker") {
        const heading = document.createElement("h4");
        heading.textContent = line;
        article.append(heading);
      } else {
        const paragraph = document.createElement("p");
        paragraph.textContent = line;
        if (line.startsWith("Power rating")) {
          const highlight = document.createElement("u");
          highlight.className = issues.some((issue) => issue.id.startsWith("power-"))
            ? "conflict"
            : "resolved-text";
          highlight.textContent = line;
          paragraph.textContent = "";
          paragraph.append(highlight);
        } else if (line.startsWith("Nyx pledges")) {
          const highlight = document.createElement("u");
          highlight.className = issues.some((issue) => issue.id.startsWith("allegiance-"))
            ? "conflict"
            : "resolved-text";
          highlight.textContent = line;
          paragraph.textContent = "";
          paragraph.append(highlight);
        }
        article.append(paragraph);
      }
    }
  }, [activeProject.activePatchId, activeProject.draft.id, tab]);

  const fixIssue = (issue: LogicIssue) => {
    if (isReadOnly) return;
    if (issue.entityType === "character" && issue.id.startsWith("power-")) {
      const character = activeProject.characters.find((item) => item.id === issue.entityId);
      if (character) {
        const ratio = (activeProject.powerCeiling / character.powerRating) * 0.98;
        const stats = {
          hp: Math.floor((character.hp * ratio) / 50) * 50,
          atk: Math.floor((character.atk * ratio) / 50) * 50,
          def: Math.floor((character.def * ratio) / 50) * 50,
          spd: Math.floor((character.spd * ratio) / 50) * 50,
        };
        updateCharacterStats(character.id, stats);
        addActivity({
          title: `${character.name}’s power rating balanced`,
          detail: `${character.powerRating.toLocaleString("en-US")} → ${calculatePowerRating(stats).toLocaleString("en-US")}`,
          actor: "You",
          time: "Just now",
        });
      }
      return;
    }

    if (issue.id.startsWith("allegiance-") && issue.entityId) {
      const character = activeProject.characters.find((item) => item.id === issue.entityId);
      const faction = activeProject.factions.find((item) => item.id === character?.factionId);
      if (character && faction) {
        const text = activeProject.draft.storyText.replace(
          new RegExp(`${character.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}[^\\n]*`, "i"),
          `${character.name} renews an independent pact with the ${faction.name}.`,
        );
        updateDraftText(text);
      }
      return;
    }

    if (issue.id.startsWith("missing-")) {
      const missingName = issue.title.match(/“([^”]+)”/)?.[1];
      if (missingName)
        updateDraftText(activeProject.draft.storyText.replaceAll(`@${missingName}`, missingName));
    }
  };
  const handleEditorInput = () => {
    if (editorRef.current && !isReadOnly) updateDraftText(editorRef.current.innerText);
  };
  const runEditorCommand = (command: string, value?: string) => {
    if (isReadOnly) return;
    editorRef.current?.focus();
    document.execCommand(command, false, value);
    handleEditorInput();
  };
  const insertMention = (name: string) => {
    if (isReadOnly) return;
    editorRef.current?.focus();
    document.execCommand("insertText", false, `@${name}`);
    handleEditorInput();
    setMentionOpen(false);
  };

  return (
    <>
      <ScreenHeader
        title="Logic simulator"
        subtitle="Write freely. Let the engine catch what doesn’t add up."
        action={
          <div className="logic-version-controls">
            <label>
              Active version
              <select
                value={activePatch.id}
                onChange={(event) => selectPatch(event.target.value)}
                aria-label="Active patch version"
              >
                {Object.values(activeProject.patches).map((patch) => (
                  <option value={patch.id} key={patch.id}>
                    {patch.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Compare against
              <select
                value={activeProject.comparePatchId ?? ""}
                onChange={(event) => setComparePatch(event.target.value || null)}
                aria-label="Compare against patch version"
              >
                <option value="">None</option>
                {Object.values(activeProject.patches).map((patch) => (
                  <option value={patch.id} key={patch.id}>
                    {patch.label}
                  </option>
                ))}
              </select>
            </label>
            <span className="saved">Saved just now</span>
            <button className="primary" onClick={onRunCheck}>
              ϟ {scanning ? "Scanning rules..." : "Run logic check"}
            </button>
          </div>
        }
      />
      <div className="logic-layout" data-tour="logic">
        <section className="card editor">
          <div className="editor-tabs">
            {["Story editor", "Patch notes", "Compare Diff"].map((item) => (
              <button
                className={tab === item ? "active" : ""}
                onClick={() => setTab(item)}
                key={item}
              >
                {item}
              </button>
            ))}
            <span className="mono">
              {activePatch.status.toUpperCase()} · {activePatch.label}
            </span>
          </div>
          {tab === "Story editor" ? (
            <>
              <div className="editor-toolbar">
                <button
                  disabled={isReadOnly}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => runEditorCommand("formatBlock", "h1")}
                >
                  H1
                </button>
                <button
                  disabled={isReadOnly}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => runEditorCommand("formatBlock", "h2")}
                >
                  H2
                </button>
                <button
                  disabled={isReadOnly}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => runEditorCommand("bold")}
                >
                  <strong>B</strong>
                </button>
                <button
                  disabled={isReadOnly}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => runEditorCommand("italic")}
                >
                  <em>I</em>
                </button>
                <button
                  disabled={isReadOnly}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => runEditorCommand("insertUnorderedList")}
                >
                  Bullet List
                </button>
                <div className="mention-control">
                  <button
                    disabled={isReadOnly}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => setMentionOpen((open) => !open)}
                    aria-expanded={mentionOpen}
                  >
                    @Mention Entity
                  </button>
                  {mentionOpen && (
                    <div className="mention-menu">
                      <strong>Insert entity mention</strong>
                      {[...activeProject.characters, ...activeProject.factions].map((entity) => (
                        <button
                          key={entity.id}
                          disabled={isReadOnly}
                          onMouseDown={(event) => event.preventDefault()}
                          onClick={() => insertMention(entity.name)}
                        >
                          {entity.name}
                        </button>
                      ))}
                      {!activeProject.characters.length && !activeProject.factions.length && (
                        <small>Add a character or faction to mention it here.</small>
                      )}
                    </div>
                  )}
                </div>
                <span>Story draft</span>
              </div>
              <article
                ref={editorRef}
                contentEditable={!isReadOnly}
                aria-readonly={isReadOnly}
                suppressContentEditableWarning
                onInput={handleEditorInput}
              />
              <div className="editor-footer">
                <span>● Auto-saved</span>
                <span>Select text to format · insert entity mentions</span>
              </div>
            </>
          ) : tab === "Patch notes" ? (
            <section className="patch-notes-section">
              <small>PATCH NOTES · {activePatch.label}</small>
              <h2>{activeProject.draft.title || "Untitled patch"}</h2>
              <p>Release notes for {activeProject.name}.</p>
              <textarea
                className="patch-note-content patch-note-editor"
                value={activeProject.draft.notesText}
                onChange={(event) => updatePatchNotes(event.target.value)}
                readOnly={isReadOnly}
                placeholder="Write the patch notes or story arc summary..."
              />
            </section>
          ) : (
            <section className="compare-diff-section">
              <div className="compare-diff-heading">
                <div>
                  <small>VERSION COMPARISON</small>
                  <h2>
                    {comparePatch
                      ? `${comparePatch.label} → ${activePatch.label}`
                      : "Select a version to compare"}
                  </h2>
                </div>
                {comparePatch && <Pill tone="indigo">Comparing snapshots</Pill>}
              </div>
              {comparePatch ? (
                <>
                  <section className="diff-summary-group">
                    <h3>Character stats & power</h3>
                    {[...characterDeltas, ...entityDeltas].length ? (
                      <ul>
                        {[...characterDeltas, ...entityDeltas].map((item) => (
                          <li key={item}>{item}</li>
                        ))}
                      </ul>
                    ) : (
                      <p>No character, power, or faction changes.</p>
                    )}
                  </section>
                  <section className="diff-summary-group">
                    <h3>Relationships</h3>
                    {relationshipDeltas.length ? (
                      <ul>
                        {relationshipDeltas.map((item) => (
                          <li key={item}>{item}</li>
                        ))}
                      </ul>
                    ) : (
                      <p>No relationship changes.</p>
                    )}
                  </section>
                  <section className="diff-summary-group text-diff-group">
                    <h3>Story & patch notes text diff</h3>
                    <pre>
                      {textDiff.map((line, index) => (
                        <span className={`diff-line ${line.kind}`} key={`${index}-${line.kind}`}>
                          <b>{line.kind === "added" ? "+" : line.kind === "removed" ? "-" : " "}</b>
                          {line.text || " "}
                          {"\n"}
                        </span>
                      ))}
                    </pre>
                  </section>
                </>
              ) : (
                <p className="modal-intro">
                  Choose a saved patch from the Compare against menu to see entity, stat, and text
                  differences.
                </p>
              )}
            </section>
          )}
        </section>
        <aside className="card logic-panel">
          <div className="logic-title">
            <h3>Logic check</h3>
            <Pill tone="indigo">◉ AI Auto-Scan: ON</Pill>
            <span>● Live</span>
          </div>
          <div className="logic-count">
            <b className={issues.length ? "danger-text" : "success-text"}>{issues.length} issues</b>
            <b className="success-text">· {checksPassed} checks passed</b>
          </div>
          <p>
            Fix issues automatically with AI or jump directly to the source screen to rebalance
            manually.
          </p>
          <div className={`issues ${scanning ? "scanning" : ""}`}>
            {issues.map((issue, index) => {
              const entityMissing =
                !!issue.entityId && issue.entityType === "character"
                  ? !activeProject.characters.some((character) => character.id === issue.entityId)
                  : !!issue.entityId && issue.entityType === "faction"
                    ? !activeProject.factions.some((faction) => faction.id === issue.entityId)
                    : false;
              return (
                <div className={`issue-card ${issue.level}`} key={issue.id}>
                  <small>
                    △ {issue.level.toUpperCase()}　/　 CHECK {String(index + 1).padStart(2, "0")}
                  </small>
                  <strong>{issue.title}</strong>
                  <p>{issue.description}</p>
                  <div>
                    <button
                      className="ai-button"
                      onClick={() => fixIssue(issue)}
                      disabled={isReadOnly}
                    >
                      ✦ Auto-Fix with AI
                    </button>
                    <button
                      className="manual-button"
                      onClick={() => onManual(issue)}
                      disabled={entityMissing}
                      title={
                        entityMissing
                          ? "This referenced entity was removed from the roster."
                          : undefined
                      }
                    >
                      {entityMissing
                        ? "Entity no longer available"
                        : issue.id.startsWith("power-")
                          ? "Edit in Power Matrix ↗"
                          : "Review in Relational Graph ↗"}
                    </button>
                  </div>
                </div>
              );
            })}
            {!issues.length && (
              <div className="issue-card resolved">
                <small>✓ ALL CLEAR</small>
                <strong>No consistency issues detected</strong>
                <p>Your draft and universe rules are currently in sync.</p>
              </div>
            )}
          </div>
          <button className="primary run-bottom" onClick={onRunCheck}>
            {scanning
              ? "Scanning universe rules..."
              : `Run logic check ${issues.length ? `(${activeProject.draft.version})` : "· All clear"}`}
          </button>
          <small className="logic-note">
            Checks validate this draft · universe source is unchanged until saved
          </small>
        </aside>
      </div>
      <StatusFooter
        right={
          scanning
            ? "Running consistency engine..."
            : comparePatch
              ? `Comparing vs. ${comparePatch.label}`
              : `Checking against ${activePatch.label}`
        }
      />
    </>
  );
}
