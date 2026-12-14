import { useMemo } from "react";
import { useUniverse } from "../../context/UniverseContext";
import { calculateFactionPower } from "../../utils/logicEngine";
import type { LogicIssue, NavigationTab } from "../../types/universe";
import { Pill, ScreenHeader, StatusFooter } from "../common/UI";

const tiers = ["E", "D", "C", "B", "A", "S"];

function fmt(value: number) {
  return Math.round(value).toLocaleString("en-US");
}

export default function Dashboard({
  issues,
  onAddCharacter,
  onNavigate,
}: {
  issues: LogicIssue[];
  onAddCharacter: () => void;
  onNavigate: (tab: NavigationTab, entityId?: string, entityType?: "character" | "faction") => void;
}) {
  const { activeProject } = useUniverse();
  const factionPower = calculateFactionPower(activeProject.factions, activeProject.characters);
  const maxTierPower = Math.max(1000, ...activeProject.characters.map((character) => character.powerRating));
  const tierTotals = tiers.map((tier) =>
    activeProject.characters
      .filter((character) => character.tier.toUpperCase() === tier)
      .reduce((sum, character) => sum + character.powerRating, 0),
  );
  const maxTierTotal = Math.max(1, ...tierTotals);
  const sortedFactions = useMemo(
    () => [...factionPower].sort((a, b) => b.power - a.power),
    [factionPower],
  );
  const maxFactionPower = Math.max(1, ...sortedFactions.map((entry) => entry.power));
  const sampleIssue = issues[0];
  const modeName = activeProject.workspaceMode === "gamedev" ? "Game Dev Patch" : "Fiction Universe";

  return (
    <>
      <ScreenHeader
        title={activeProject.workspaceMode === "gamedev" ? "Workspace overview" : "Universe overview"}
        subtitle={activeProject.workspaceMode === "gamedev" ? "Keep your world consistent. Make every character count." : "Keep your canon consistent. Make every story count."}
        action={<div className="row"><select className="control"><option>Last 30 days</option><option>Last 7 days</option></select><button className="primary" onClick={onAddCharacter}>＋ Add character</button></div>}
      />
      <div className="kpi-grid">
        {[
          ["Total factions", String(activeProject.factions.length), "In this universe", "Factions in your universe"],
          ["Roster size", String(activeProject.characters.length), "Characters", "Characters across all factions"],
          ["Power ceiling score", fmt(activeProject.powerCeiling), "Universe limit", "Universe-wide upper limit"],
          ["Active logic warnings", String(issues.length).padStart(2, "0"), issues.length ? `${Math.min(2, issues.length)} critical` : "All clear", issues.length ? "Characters & factions affected" : "All checks passed"],
        ].map((item, index) => (
          <div className="card kpi" key={item[0]}>
            <label>{item[0]}</label>
            <div><strong className="mono">{item[1]}</strong><Pill tone={index === 3 && issues.length ? "danger" : index === 2 ? "indigo" : "success"}>{item[2]}</Pill></div>
            <small>{item[3]}</small>
          </div>
        ))}
      </div>
      <div className="dashboard-grid">
        <section className="card chart-card">
          <div className="card-title"><div><h3>Power distribution</h3><p>A balanced roster has room to grow.</p></div><Pill>By tier⌄</Pill></div>
          <div className="legend"><span><i className="current" />Current patch</span><span><i />Previous patch</span></div>
          <div className="bar-chart" data-tour="alerts">
            <div className="ceiling" style={{ bottom: `${Math.min(100, (activeProject.powerCeiling / (maxTierPower * 1.2)) * 100)}%` }}><span>Ceiling {fmt(activeProject.powerCeiling)}</span></div>
            {tiers.map((tier, index) => {
              const current = tierTotals[index];
              const previous = current * 0.9;
              return (
                <div className="bar-group" key={tier}>
                  <div className="bars">
                    <button title={`Previous ${fmt(previous)}`} style={{ height: `${(previous / (maxTierTotal * 1.1)) * 100}%` }} />
                    <button className={current > activeProject.powerCeiling ? "breach" : ""} title={`Current ${fmt(current)}`} style={{ height: `${(current / (maxTierTotal * 1.1)) * 100}%` }} />
                  </div>
                  <b>{tier}</b>
                </div>
              );
            })}
          </div>
        </section>
        <section className="card alerts-card">
          <div className="card-title"><h3><span className="danger-text">△</span> Power creep alerts</h3><Pill tone={issues.length ? "danger" : "success"}>{issues.length} active</Pill></div>
          {sampleIssue ? (
            <div className={sampleIssue.level === "warning" ? "alert warning-alert" : "alert danger-alert"}>
              <div className="between row"><strong>{sampleIssue.title}</strong><Pill tone={sampleIssue.level === "warning" ? "indigo" : "danger"}>{sampleIssue.level === "warning" ? "Warning" : "Critical"}</Pill></div>
              <p>{sampleIssue.description}</p>
              <button onClick={() => onNavigate(sampleIssue.entityType === "character" ? "matrix" : "graph", sampleIssue.entityId, sampleIssue.entityType)}>Review {sampleIssue.entityType ?? "issue"} <span>→</span></button>
            </div>
          ) : (
            <div className="alert resolved-alert"><strong>✓ Universe rules are balanced</strong><p>No power or draft consistency issues detected.</p></div>
          )}
          {issues.slice(1, 3).map((issue) => (
            <div className="alert warning-alert" key={issue.id}>
              <div className="between row"><strong>{issue.title}</strong><Pill tone="danger">{issue.level}</Pill></div>
              <p>{issue.description}</p>
              <button onClick={() => onNavigate(issue.entityType === "character" ? "matrix" : "graph", issue.entityId, issue.entityType)}>Review issue <span>→</span></button>
            </div>
          ))}
          <button className="text-link" onClick={() => onNavigate("logic")}>View all {issues.length} warnings <span>→</span></button>
        </section>
        <section className="card activity-card">
          <div className="card-title"><h3>Recent activity</h3><button>All activity ↗</button></div>
          {activeProject.activityLog.slice(0, 4).map((item, index) => (
            <div className="activity" key={item.id}><i className={index === 1 ? "green" : ""} /><div><strong>{item.title}</strong><span>{item.detail}</span></div><small>{item.actor}</small><small>{item.time}</small></div>
          ))}
          {!activeProject.activityLog.length && <p className="modal-intro">Changes to your universe will appear here.</p>}
        </section>
        <section className="card faction-card">
          <div className="card-title"><div><h3>Faction balance</h3><p>Top factions by cumulative power</p></div></div>
          {sortedFactions.slice(0, 4).map(({ factionId, power }, index) => {
            const faction = activeProject.factions.find((item) => item.id === factionId);
            if (!faction) return null;
            const memberCount = activeProject.characters.filter((character) => character.factionId === faction.id).length;
            return (
              <div className="faction-progress" key={faction.id}>
                <div><span>{faction.name}</span><small>{memberCount} members</small></div>
                <i><b className={issues.some((issue) => issue.entityId === faction.id) ? "danger-fill" : ""} style={{ width: `${(power / maxFactionPower) * 100}%` }} /></i>
              </div>
            );
          })}
          {!activeProject.factions.length && <p className="modal-intro">Add factions to compare cumulative power.</p>}
        </section>
      </div>
      <StatusFooter right={`${modeName} · ${activeProject.name}`} />
    </>
  );
}
