/**
 * Leaders who add Security (decision D19, settled 2026-11-28): only a Team's Leader whose Team is located at the
 * settlement's home hex counts, read through settlement-teams' public API. No Foundry dependency.
 */

/**
 * @param teams      settlement-teams `getTeams()`: [{ id, name, leaderId, location: { sceneId, hexKey } }]
 * @param getMembers settlement-teams `getMembers(teamId)`: the Team's people, Leader first
 * @param home       the settlement's home { sceneId, key }
 * @returns [{ id, name, level, team }]
 */
export function leadersAtHex(teams, getMembers, home) {
  if (!home?.sceneId || !home?.key) return [];
  const out = [];
  for (const t of teams || []) {
    if (!t?.leaderId || t.location?.sceneId !== home.sceneId || t.location?.hexKey !== home.key) continue;
    const leader = (getMembers(t.id) || []).find(m => m?.id === t.leaderId && m.leader);
    if (!leader) continue;
    out.push({ id: leader.id, name: leader.alias || leader.name || "Leader", level: Number(leader.level) || 0, team: t.name || "" });
  }
  return out;
}

/** Core's rule (leaderSecurity): half each Leader's level, rounded down. Used when core's function isn't passed in. */
export const halfLevels = levels => (levels || []).reduce((n, l) => n + Math.floor(Math.max(0, Number(l) || 0) / 2), 0);
