import { useMemo } from "react";
import { useUniverse } from "../../context/UniverseContext";
import type { LogicIssue, NavigationTab } from "../../types/universe";
import { calculateFactionPower } from "../../utils/logicEngine";
import { Modal, Pill } from "../common/UI";

export default function UniverseHealthModal({
  issues,
  onNavigate,
  onClose,
}: {
  issues: LogicIssue[];
  onNavigate: (tab: NavigationTab, entityId?: string, entityType?: "character" | "faction") => void;
  onClose: () => void;
}) {
  const { activeProject } = useUniverse();
  const overCeiling = activeProject.characters.filter(
    (character) => character.powerRating > activeProject.powerCeiling,
  );
  const factions = useMemo(
    () => calculateFactionPower(activeProject.factions, activeProject.characters),
    [activeProject.factions, activeProject.characters],
  );
  const averagePower =
    factions.length > 0
      ? factions.reduce((total, faction) => total + faction.power, 0) / factions.length
      : 0;
  const imbalancedFactionCount = factions.filter(
    (faction) => averagePower > 0 && faction.power > averagePower,
  ).length;
  const totalChecks = activeProject.characters.length + activeProject.factions.length + 3;
  const healthScore =
    totalChecks > 0
      ? Math.round((Math.max(0, totalChecks - issues.length) / totalChecks) * 100)
      : 100;

  const goToIssue = (issue: LogicIssue) => {
    onNavigate(
      issue.entityType === "character"
        ? "matrix"
        : issue.entityType === "faction"
          ? "graph"
          : "logic",
      issue.entityId,
      issue.entityType,
    );
    onClose();
  };

  return (
    <Modal title="Universe health" onClose={onClose}>
      <p className="modal-intro">A live overview of consistency checks for {activeProject.name}.</p>
      <div className="health-score-card">
        <div>
          <small>OVERALL HEALTH</small>
          <strong className="mono">{healthScore}%</strong>
        </div>
        <Pill tone={issues.length ? "warning" : "success"}>
          {issues.length ? `${issues.length} checks need attention` : "All checks passed"}
        </Pill>
      </div>
      <div className="health-metrics">
        <div>
          <span>Power ceiling compliance</span>
          <strong className={overCeiling.length ? "danger-text" : "success-text"}>
            {activeProject.characters.length - overCeiling.length}/{activeProject.characters.length}
          </strong>
          <small>
            {overCeiling.length
              ? `${overCeiling.length} character${overCeiling.length === 1 ? "" : "s"} above ${activeProject.powerCeiling.toLocaleString("en-US")} PR`
              : "All characters are within the ceiling"}
          </small>
        </div>
        <div>
          <span>Faction balance</span>
          <strong className={imbalancedFactionCount ? "danger-text" : "success-text"}>
            {!factions.length
              ? "No factions"
              : imbalancedFactionCount
                ? `${imbalancedFactionCount} over-indexed`
                : "Balanced"}
          </strong>
          <small>
            {factions.length
              ? `Average faction power: ${Math.round(averagePower).toLocaleString("en-US")}`
              : "Add factions to review balance"}
          </small>
        </div>
      </div>
      <div className="health-quick-actions">
        <h3>Quick actions</h3>
        {issues.length ? (
          issues.slice(0, 4).map((issue) => (
            <button key={issue.id} onClick={() => goToIssue(issue)}>
              <span>
                <strong>{issue.title}</strong>
                <small>{issue.description}</small>
              </span>
              <span aria-hidden="true">→</span>
            </button>
          ))
        ) : (
          <button
            onClick={() => {
              onNavigate("logic");
              onClose();
            }}
          >
            <span>
              <strong>Review logic checks</strong>
              <small>Inspect the latest consistency scan.</small>
            </span>
            <span aria-hidden="true">→</span>
          </button>
        )}
      </div>
    </Modal>
  );
}
