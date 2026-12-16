import { useMemo, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { useUniverse } from "../../context/UniverseContext";
import { calculateFactionPower } from "../../utils/logicEngine";
import type { LogicIssue, NavigationTab } from "../../types/universe";
import { Avatar, Modal, Pill, ScreenHeader, StatusFooter } from "../common/UI";

const tiers = ["E", "D", "C", "B", "A", "S"];
type ChartMode = "By tier" | "By faction";
type Timeframe = "Last 30 days" | "Current vs. Baseline" | "All activity";

function fmt(value: number) {
  return Math.round(value).toLocaleString("en-US");
}

function ageInHours(value: string): number | null {
  if (/just now/i.test(value)) return 0;
  const relative = value.match(/(\d+)\s*(min|minute|hr|hour|day|week|month|year)s?\s+ago/i);
  if (relative) {
    const amount = Number(relative[1]);
    const unit = relative[2].toLowerCase();
    const multiplier = unit.startsWith("min")
      ? 1 / 60
      : unit.startsWith("hr") || unit.startsWith("hour")
        ? 1
        : unit.startsWith("day")
          ? 24
          : unit.startsWith("week")
            ? 24 * 7
            : unit.startsWith("month")
              ? 24 * 30
              : 24 * 365;
    return amount * multiplier;
  }
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? null : Math.max(0, (Date.now() - parsed) / 3_600_000);
}

function ActivityRow({
  item,
  index,
  ownName,
  photoDataUrl,
  avatarColor,
}: {
  item: { id: string; title: string; detail: string; actor: string; time: string };
  index: number;
  ownName: string;
  photoDataUrl?: string | null;
  avatarColor?: string;
}) {
  const isOwn = item.actor === "You" || item.actor === ownName;
  return (
    <div className="activity">
      {isOwn ? (
        <Avatar
          displayName={ownName}
          photoDataUrl={photoDataUrl}
          color={avatarColor}
          className="activity-avatar"
        />
      ) : (
        <span className={`activity-avatar activity-initials ${index === 1 ? "green" : ""}`}>
          {item.actor.slice(0, 1).toUpperCase()}
        </span>
      )}
      <div>
        <strong>{item.title}</strong>
        <span>{item.detail}</span>
      </div>
      <small>{item.actor}</small>
      <small>{item.time}</small>
    </div>
  );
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
  const { activeProject, activePatch, isReadOnly } = useUniverse();
  const { userProfile, currentUser } = useAuth();
  const [chartMode, setChartMode] = useState<ChartMode>("By tier");
  const [timeframe, setTimeframe] = useState<Timeframe>("Last 30 days");
  const [activityOpen, setActivityOpen] = useState(false);
  const factionPower = calculateFactionPower(activeProject.factions, activeProject.characters);
  const tierTotals = tiers.map((tier) =>
    activeProject.characters
      .filter((character) => character.tier.toUpperCase() === tier)
      .reduce((sum, character) => sum + character.powerRating, 0),
  );
  const sortedFactions = useMemo(
    () => [...factionPower].sort((a, b) => b.power - a.power),
    [factionPower],
  );
  const averageFactionPower = activeProject.factions.length
    ? activeProject.characters.reduce((sum, character) => sum + character.powerRating, 0) /
      activeProject.factions.length
    : 0;
  const baselinePatch =
    activeProject.patches[activeProject.comparePatchId ?? activePatch.branchedFromId ?? ""] ?? null;
  const baselineVisible = timeframe === "Current vs. Baseline" && !!baselinePatch;
  const chartEntries =
    chartMode === "By tier"
      ? tierTotals.map((power, index) => ({
          id: tiers[index],
          label: tiers[index],
          power,
          previousPower:
            baselinePatch?.snapshot.characters
              .filter((character) => character.tier.toUpperCase() === tiers[index])
              .reduce((sum, character) => sum + character.powerRating, 0) ?? 0,
          overIndexed: power > activeProject.powerCeiling,
        }))
      : sortedFactions.map((entry) => {
          const faction = activeProject.factions.find((item) => item.id === entry.factionId);
          return {
            id: entry.factionId,
            label: faction?.name ?? "Faction",
            power: entry.power,
            previousPower:
              baselinePatch?.snapshot.characters
                .filter((character) => character.factionId === entry.factionId)
                .reduce((sum, character) => sum + character.powerRating, 0) ?? 0,
            overIndexed: averageFactionPower > 0 && entry.power > averageFactionPower,
          };
        });
  const maxCurrent = Math.max(
    1,
    activeProject.powerCeiling,
    ...chartEntries.flatMap((entry) =>
      baselineVisible ? [entry.power, entry.previousPower] : [entry.power],
    ),
  );
  const activityItems = useMemo(() => {
    const items = activeProject.activityLog;
    if (timeframe === "All activity") return items;
    const cutoff = timeframe === "Last 30 days" ? 30 * 24 : 7 * 24;
    return items.filter((item) => {
      const age = ageInHours(item.time);
      return age === null || age <= cutoff;
    });
  }, [activeProject.activityLog, timeframe]);
  const modeName =
    activeProject.workspaceMode === "gamedev" ? "Game Dev Patch" : "Fiction Universe";

  const openActivity = () => setActivityOpen(true);

  return (
    <>
      <ScreenHeader
        title={
          activeProject.workspaceMode === "gamedev" ? "Workspace overview" : "Universe overview"
        }
        subtitle={
          activeProject.workspaceMode === "gamedev"
            ? "Keep your world consistent. Make every character count."
            : "Keep your canon consistent. Make every story count."
        }
        action={
          <div className="row">
            <select
              className="control dashboard-timeframe"
              value={timeframe}
              onChange={(event) => setTimeframe(event.target.value as Timeframe)}
              aria-label="Activity timeframe and chart comparison"
            >
              <option>Last 30 days</option>
              <option>Current vs. Baseline</option>
              <option>All activity</option>
            </select>
            <button className="primary" onClick={onAddCharacter} disabled={isReadOnly}>
              ＋ Add character
            </button>
          </div>
        }
      />
      <div className="kpi-grid">
        {[
          [
            "Total factions",
            String(activeProject.factions.length),
            "In this universe",
            "Factions in your universe",
          ],
          [
            "Roster size",
            String(activeProject.characters.length),
            "Characters",
            "Characters across all factions",
          ],
          [
            "Power ceiling score",
            fmt(activeProject.powerCeiling),
            "Universe limit",
            "Universe-wide upper limit",
          ],
          [
            "Active logic warnings",
            String(issues.length).padStart(2, "0"),
            issues.length ? `${Math.min(2, issues.length)} critical` : "All clear",
            issues.length ? "Characters & factions affected" : "All checks passed",
          ],
        ].map((item, index) => (
          <div className="card kpi" key={item[0]}>
            <label>{item[0]}</label>
            <div>
              <strong className="mono">{item[1]}</strong>
              <Pill
                tone={index === 3 && issues.length ? "danger" : index === 2 ? "indigo" : "success"}
              >
                {item[2]}
              </Pill>
            </div>
            <small>{item[3]}</small>
          </div>
        ))}
      </div>
      <div className="dashboard-grid">
        <section className="card chart-card">
          <div className="card-title">
            <div>
              <h3>Power distribution</h3>
              <p>
                {chartMode === "By tier"
                  ? "Power grouped by character tier."
                  : "Faction power compared with average balance."}
              </p>
            </div>
            <select
              className="control chart-mode-select"
              value={chartMode}
              onChange={(event) => setChartMode(event.target.value as ChartMode)}
              aria-label="Power distribution grouping"
            >
              <option>By tier</option>
              <option>By faction</option>
            </select>
          </div>
          <div className="legend">
            <span>
              <i className="current" />
              Current: {activePatch.label}
            </span>
            {baselineVisible && (
              <span>
                <i />
                Previous: {baselinePatch?.label}
              </span>
            )}
            {chartMode === "By faction" && (
              <span>
                <i className="over-indexed-legend" />
                Over-indexed
              </span>
            )}
          </div>
          <div className="bar-chart" data-tour="alerts">
            <div
              className="ceiling"
              style={{ bottom: `${(activeProject.powerCeiling / (maxCurrent * 1.1)) * 100}%` }}
            >
              <span>Ceiling {fmt(activeProject.powerCeiling)}</span>
            </div>
            {chartEntries.map((entry) => (
              <div className="bar-group" key={entry.id}>
                <div className="bars">
                  {baselineVisible && (
                    <span
                      className="baseline-bar"
                      title={`${baselinePatch?.label}: ${fmt(entry.previousPower)}`}
                      style={{
                        height: `${(entry.previousPower / (maxCurrent * 1.1)) * 100}%`,
                      }}
                    />
                  )}
                  <span
                    className={`current-bar ${entry.overIndexed ? "breach" : ""}`}
                    title={`${entry.label}: ${fmt(entry.power)}`}
                    style={{ height: `${(entry.power / (maxCurrent * 1.1)) * 100}%` }}
                  />
                </div>
                <b title={entry.label}>{entry.label}</b>
              </div>
            ))}
          </div>
        </section>
        <section className="card alerts-card">
          <div className="card-title">
            <h3>
              <span className="danger-text">△</span> Power creep alerts
            </h3>
            <Pill tone={issues.length ? "danger" : "success"}>{issues.length} active</Pill>
          </div>
          {issues.slice(0, 3).map((issue) => (
            <div
              className={issue.level === "warning" ? "alert warning-alert" : "alert danger-alert"}
              key={issue.id}
            >
              <div className="between row">
                <strong>{issue.title}</strong>
                <Pill tone={issue.level === "warning" ? "indigo" : "danger"}>
                  {issue.level === "warning" ? "Warning" : "Critical"}
                </Pill>
              </div>
              <p>{issue.description}</p>
              <button
                onClick={() =>
                  onNavigate(
                    issue.entityType === "character" ? "matrix" : "graph",
                    issue.entityId,
                    issue.entityType,
                  )
                }
              >
                Review {issue.entityType ?? "issue"} <span>→</span>
              </button>
            </div>
          ))}
          {!issues.length && (
            <div className="alert resolved-alert">
              <strong>✓ Universe rules are balanced</strong>
              <p>No power or draft consistency issues detected.</p>
            </div>
          )}
          <button className="text-link" onClick={() => onNavigate("logic")}>
            View all {issues.length} warnings <span>→</span>
          </button>
        </section>
        <section className="card activity-card">
          <div className="card-title">
            <h3>Recent activity</h3>
            <button onClick={openActivity}>All activity ↗</button>
          </div>
          {activityItems.slice(0, 4).map((item, index) => (
            <ActivityRow
              key={item.id}
              item={item}
              index={index}
              ownName={userProfile?.displayName ?? currentUser?.displayName ?? "Creator"}
              photoDataUrl={userProfile?.photoDataUrl}
              avatarColor={userProfile?.avatarColor}
            />
          ))}
          {!activityItems.length && (
            <p className="modal-intro">No activity matches this timeframe.</p>
          )}
        </section>
        <section className="card faction-card">
          <div className="card-title">
            <div>
              <h3>Faction balance</h3>
              <p>Top factions by cumulative power</p>
            </div>
          </div>
          {sortedFactions.slice(0, 4).map(({ factionId, power }) => {
            const faction = activeProject.factions.find((item) => item.id === factionId);
            if (!faction) return null;
            const memberCount = activeProject.characters.filter(
              (character) => character.factionId === faction.id,
            ).length;
            const overIndexed = averageFactionPower > 0 && power > averageFactionPower;
            return (
              <button
                className="faction-progress faction-progress-button"
                key={faction.id}
                onClick={() => onNavigate("graph", faction.id, "faction")}
                aria-label={`Open ${faction.name} in relational graph`}
              >
                <div>
                  <span>{faction.name}</span>
                  <small>
                    {memberCount} members · {fmt(power)} PR
                  </small>
                </div>
                <i>
                  <b
                    className={overIndexed ? "danger-fill" : ""}
                    style={{ width: `${Math.min(100, (power / Math.max(1, maxCurrent)) * 100)}%` }}
                  />
                </i>
              </button>
            );
          })}
          {!activeProject.factions.length && (
            <p className="modal-intro">Add factions to compare cumulative power.</p>
          )}
        </section>
      </div>
      <StatusFooter right={`${modeName} · ${activeProject.name}`} />
      {activityOpen && (
        <Modal title="All project activity" onClose={() => setActivityOpen(false)}>
          <p className="modal-intro">Complete project history.</p>
          <div className="activity-history">
            {activeProject.activityLog.map((item, index) => (
              <ActivityRow
                key={item.id}
                item={item}
                index={index}
                ownName={userProfile?.displayName ?? currentUser?.displayName ?? "Creator"}
                photoDataUrl={userProfile?.photoDataUrl}
                avatarColor={userProfile?.avatarColor}
              />
            ))}
            {!activeProject.activityLog.length && (
              <p className="modal-intro">No activity recorded yet.</p>
            )}
          </div>
          <div className="modal-actions">
            <button className="secondary" onClick={() => setActivityOpen(false)}>
              Close
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
