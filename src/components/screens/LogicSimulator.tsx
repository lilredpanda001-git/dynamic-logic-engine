import { useEffect, useRef, useState } from "react";
import { useUniverse } from "../../context/UniverseContext";
import type { LogicIssue } from "../../types/universe";
import { calculatePowerRating } from "../../utils/logicEngine";
import { Pill, ScreenHeader, StatusFooter } from "../common/UI";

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
  const { activeProject, updateDraftText, updateCharacterStats, addActivity } = useUniverse();
  const [tab, setTab] = useState("Write");
  const editorRef = useRef<HTMLElement | null>(null);
  const checksPassed = Math.max(
    0,
    activeProject.characters.length + activeProject.factions.length + 3 - issues.length,
  );

  useEffect(() => {
    if (!editorRef.current) return;
    const article = editorRef.current;
    article.replaceChildren();
    for (const [index, line] of activeProject.draft.text.split("\n").entries()) {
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
  }, [activeProject.draft.id]);

  const fixIssue = (issue: LogicIssue) => {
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
        const text = activeProject.draft.text.replace(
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
        updateDraftText(activeProject.draft.text.replaceAll(`@${missingName}`, missingName));
    }
  };
  const handleEditorInput = () => {
    if (editorRef.current) updateDraftText(editorRef.current.innerText);
  };

  return (
    <>
      <ScreenHeader
        title="Logic simulator"
        subtitle="Write freely. Let the engine catch what doesn’t add up."
        action={
          <div className="row">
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
            {["Write", "Preview Diff", "Patch Summary"].map((item) => (
              <button
                className={tab === item ? "active" : ""}
                onClick={() => setTab(item)}
                key={item}
              >
                {item}
              </button>
            ))}
            <span className="mono">DRAFT · {activeProject.draft.version}</span>
          </div>
          <div className="editor-toolbar">
            <button>H1</button>
            <button>H2</button>
            <button>Bold</button>
            <button>Bullet List</button>
            <button>@Mention Entity</button>
            <span>Title · narrative</span>
          </div>
          <article
            ref={editorRef}
            contentEditable
            suppressContentEditableWarning
            onInput={handleEditorInput}
          />
          <div className="editor-footer">
            <span>● Auto-saved</span>
            <span>Type @ to mention an entity</span>
          </div>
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
                    <button className="ai-button" onClick={() => fixIssue(issue)}>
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
            : `Checking against ${activeProject.draft.version}`
        }
      />
    </>
  );
}
