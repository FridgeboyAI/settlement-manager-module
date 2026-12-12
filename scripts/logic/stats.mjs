/**
 * Settlement stats (spec §5, decisions D9 and D19). Stored values come from core and change only by GM edit;
 * everything a building adds is calculated here on the fly. No Foundry dependency.
 */
import { halfLevels } from "./leaders.mjs";

const sumEffect = (defs, key) => defs.reduce((n, d) => n + (Number(d?.effects?.[key]) || 0), 0);
const lines = (defs, key, where) => defs.filter(d => Number(d?.effects?.[key])).map(d => ({ label: d.label || d.id, value: Number(d.effects[key]), where }));
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export const LEADER_NOTES = {
  unavailable: "Leaders: settlement-teams isn't active, so no Leader Security is counted.",
  none: "Leaders: none stationed at the home hex (only a Team's Leader whose Team is at the home hex counts)."
};

/**
 * @param settlement   core settlement record
 * @param settlementBuilt  finished, undamaged building definitions in the settlement's slots
 * @param homeBuilt    finished, undamaged building definitions on the home tile
 * @param tileSecurity core.tileSecurity(home) — already includes both lists' security
 * @param isSecure     core.isSecure
 * @param leaders      Leaders stationed at the home hex: [{ name, level }] (logic/leaders.mjs); null when settlement-teams
 *                     isn't available
 * @param leaderSecurity core.leaderSecurity (half each level, rounded down)
 */
export function computeStats({ settlement, settlementBuilt = [], homeBuilt = [], tileSecurity = 0, isSecure = (s, p) => s >= p && s > 0, leaders = null, leaderSecurity = halfLevels }) {
  const population = Math.max(0, Number(settlement?.population) || 0);
  const housingLines = [...lines(settlementBuilt, "houses", "settlement"), ...lines(homeBuilt, "houses", "home tile")];
  const housing = sumEffect(settlementBuilt, "houses") + sumEffect(homeBuilt, "houses");

  const moraleBase = Number(settlement?.morale) || 0;
  const moraleLines = [...lines(settlementBuilt, "morale", "settlement"), ...lines(homeBuilt, "morale", "home tile")];
  const moraleBonus = sumEffect(settlementBuilt, "morale") + sumEffect(homeBuilt, "morale");
  const morale = clamp(moraleBase + moraleBonus, -10, 10);

  const atHex = settlement?.home ? leaders || [] : [];
  const fromLeaders = Number(leaderSecurity(atHex.map(l => l.level))) || 0;
  const security = (Number(tileSecurity) || 0) + fromLeaders;
  const securityLines = settlement?.home
    ? [...lines(homeBuilt, "security", "home tile"), ...lines(settlementBuilt, "security", "settlement"),
       ...atHex.map(l => ({ label: `${l.name} (Leader, level ${l.level})`, value: Math.floor(Math.max(0, l.level) / 2), where: "leader" }))]
    : [];
  const leaderNote = leaders === null ? LEADER_NOTES.unavailable : atHex.length ? "" : LEADER_NOTES.none;
  const secure = !!isSecure(security, population);

  const warnings = [];
  if (population > housing) warnings.push({ id: "overCapacity", text: `Over capacity: ${population} people, housing for ${housing}.` });
  if (!secure) warnings.push({ id: "notSecure", text: `Not secure: Security ${security} against population ${population}.` });
  if (!settlement?.home) warnings.push({ id: "noHome", text: "No home hex: Security from the map can't be counted." });

  return {
    population, housing, housingLines,
    moraleBase, moraleBonus, morale, moraleLines,
    security, securityLines, leaderSecurity: fromLeaders, leaders: atHex, leaderNote, secure,
    warnings
  };
}

/** A one-line breakdown for a tooltip, e.g. "Security 25 = Shelter I 5 + Portal Hall 20". */
export function breakdown(name, total, parts, extra = []) {
  const body = parts.length ? parts.map(p => `${p.label} ${p.value >= 0 ? "" : ""}${p.value}`).join(" + ") : "nothing";
  return [`${name} ${total} = ${body}`, ...extra.filter(Boolean)].join("\n");
}
