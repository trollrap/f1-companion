// Results from other sources, used while Jolpica (the main results database) has not published a session yet.
// Order tried: OpenF1 (usually minutes after the flag), then ESPN's public timing data. Rows come back in exactly the shape Jolpica's rows have,
// so every screen shows them without knowing where they came from. Anything missing is left out, never invented.
import { cachedJSON, MIN } from '../lib/cache';
import { OPENF1, openf1Season, fetchSessions, YEAR } from './openf1';
import { nicePart, splitName, norm } from '../lib/names';

const NAME = { results: 'Race', qualifying: 'Qualifying', sprint: 'Sprint' };
const PTS = { results: [25, 18, 15, 12, 10, 8, 6, 4, 2, 1], sprint: [8, 7, 6, 5, 4, 3, 2, 1] };
const pad = (n, w = 2) => String(n).padStart(w, '0');
const lap = (t) => { const m = Math.floor(t / 60); return `${m}:${(t - m * 60).toFixed(3).padStart(6, '0')}`; };
const total = (t) => { const h = Math.floor(t / 3600), m = Math.floor((t - h * 3600) / 60), s = t - h * 3600 - m * 60; return `${h}:${pad(m)}:${s.toFixed(3).padStart(6, '0')}`; };
const who = (ids, number, last) => ids.find((x) => String(x.permNumber) === String(number)) || ids.find((x) => x.last && last && String(x.last).toLowerCase() === String(last).toLowerCase()) || null;

// A driver who is not in this season's standings yet (a reserve or replacement, a rookie) still needs a profile: his id is his surname the way Jolpica writes it,
// and his team is matched to a team already known from the standings, then to the usual names, so the badge, colour and team page are the right ones.
const TEAM_NAMES = [[/racing bulls|visa cash|\brb\b|alphatauri|toro rosso/i, 'rb'], [/red bull/i, 'red_bull'], [/mercedes/i, 'mercedes'], [/ferrari/i, 'ferrari'], [/mclaren/i, 'mclaren'], [/aston/i, 'aston_martin'], [/alpine/i, 'alpine'], [/williams/i, 'williams'], [/haas/i, 'haas'], [/audi/i, 'audi'], [/sauber/i, 'sauber'], [/cadillac/i, 'cadillac']];
const idOfName = (last) => norm(last).replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || undefined;
function teamIdOfName(ids, name) {
  const n = norm(name); if (!n) return undefined;
  const known = ids.find((x) => x.teamId && x.team && (norm(x.team) === n || norm(x.team).includes(n) || n.includes(norm(x.team)))); if (known) return known.teamId;
  const hit = TEAM_NAMES.find(([re]) => re.test(name)); return hit ? hit[1] : undefined;
}
const fresh = (endMs) => (Date.now() - endMs < 12 * 3600e3 ? 45e3 : 10 * MIN); // a session that just ended is looked at again within the minute

async function meetingOf(year, round) {
  if (Number(year) !== YEAR) return null;
  const m = (await openf1Season()).find((r) => Number(r.round) === Number(round));
  return m && Date.parse(m.date_start) < Date.now() ? m : null; // a weekend that has not started cannot have results
}

async function viaOpenF1(m, kind, ids) {
  const s = (await fetchSessions(m.meeting_key)).find((x) => x.session_name === NAME[kind]);
  if (!s || !(Date.parse(s.date_end) < Date.now())) return null;
  const ttl = fresh(Date.parse(s.date_end));
  const [res, drv, grid] = await Promise.all([
    cachedJSON(`${OPENF1}/session_result?session_key=${s.session_key}`, ttl), cachedJSON(`${OPENF1}/drivers?session_key=${s.session_key}`, 24 * 3600e3),
    kind === 'results' ? cachedJSON(`${OPENF1}/starting_grid?session_key=${s.session_key}`, ttl).catch(() => []) : Promise.resolve([]),
  ]);
  if (!Array.isArray(res) || !res.length) return null;
  const list = [...res].sort((a, b) => (a.position ?? 999) - (b.position ?? 999));
  return list.map((r, i) => {
    const d = (drv || []).find((x) => x.driver_number === r.driver_number) || {};
    const nm = d.last_name ? { first: nicePart(d.first_name), last: nicePart(d.last_name, true) } : splitName(d.full_name || `#${r.driver_number}`);
    const k = who(ids, r.driver_number, nm.last); const base = { driver: `${nm.first} ${nm.last}`.trim(), first: k?.first || nm.first, last: k?.last || nm.last, driverId: k?.driverId || idOfName(nm.last), team: k?.team || d.team_name, teamId: k?.teamId || teamIdOfName(ids, d.team_name), code: k?.code || d.name_acronym };
    const pos = r.position ?? null; const position = pos ?? i + 1;
    if (kind === 'qualifying') { const q = Array.isArray(r.duration) ? r.duration : []; return { position, ...base, q1: typeof q[0] === 'number' ? lap(q[0]) : undefined, q2: typeof q[1] === 'number' ? lap(q[1]) : undefined, q3: typeof q[2] === 'number' ? lap(q[2]) : undefined }; }
    const out = r.dsq || r.dns || r.dnf; const gap = Array.isArray(r.gap_to_leader) ? r.gap_to_leader.at(-1) : r.gap_to_leader; const dur = Array.isArray(r.duration) ? r.duration.at(-1) : r.duration;
    const time = out ? (r.dsq ? 'Disqualified' : r.dns ? 'Did not start' : 'Retired') : position === 1 ? (typeof dur === 'number' ? total(dur) : 'Finished') : typeof gap === 'number' ? `+${gap.toFixed(3)}` : typeof gap === 'string' && gap ? gap : 'Finished';
    const g = (grid || []).find((x) => x.driver_number === r.driver_number);
    return { position, positionText: pos == null ? 'D' : out ? 'R' : String(position), ...base, grid: g?.position ?? -1, time, points: out ? 0 : (PTS[kind][position - 1] || 0), fastest: false, status: out ? (r.dsq ? 'Disqualified' : r.dns ? 'Did not start' : 'Retired') : 'Finished' };
  });
}

const ESPN = 'https://site.api.espn.com/apis/site/v2/sports/racing/f1/scoreboard';
const ESPN_CORE = 'https://sports.core.api.espn.com/v2/sports/racing/leagues/f1/events';
const ymd = (ms) => { const d = new Date(ms); return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}`; };
const ABBR = { results: /^race$/i, qualifying: /^qual/i, sprint: /^(sprint|sr)$/i };
async function viaEspn(m, kind, ids) {
  const a = Date.parse(m.date_start) - 86400e3, b = Date.parse(m.date_end) + 86400e3;
  const sb = await cachedJSON(`${ESPN}?dates=${ymd(a)}-${ymd(b)}`, 60e3);
  const ev = (sb.events || [])[0]; if (!ev) return null;
  const comp = (ev.competitions || []).find((c) => ABBR[kind].test(c.type?.abbreviation || ''));
  if (!comp || Date.parse(comp.date) + 70 * 60e3 > Date.now()) return null; // not over yet
  const core = await cachedJSON(`${ESPN_CORE}/${ev.id}/competitions/${comp.id}/competitors`, 60e3);
  const items = (core.items || []).filter((x) => Number(x.order) >= 1).sort((p, q) => p.order - q.order);
  if (items.length < 5 || (kind !== 'qualifying' && !items.some((x) => x.winner))) return null; // a table that is still empty or half-filled
  return items.map((x, i) => {
    const num = x.vehicle?.number; const k = who(ids, num, ''); const position = Number(x.order);
    const base = { driver: k ? `${k.first} ${k.last}` : `#${num}`, first: k?.first || '', last: k?.last || `#${num}`, driverId: k?.driverId, team: k?.team || x.vehicle?.manufacturer, teamId: k?.teamId, code: k?.code };
    if (kind === 'qualifying') return { position, ...base };
    return { position, positionText: String(position), ...base, grid: Number(x.startOrder) >= 1 ? Number(x.startOrder) : -1, time: position === 1 ? 'Finished' : '', points: PTS[kind][position - 1] || 0, fastest: false, status: 'Finished' };
  });
}

// Rows for one session of the current season, or null when no source has them yet.
export async function fallbackRows(year, round, kind, ids = []) {
  const m = await meetingOf(year, round).catch(() => null); if (!m) return null;
  for (const src of [viaOpenF1, viaEspn]) { try { const r = await src(m, kind, ids); if (r && r.length) return r; } catch {} }
  return null;
}
// The most recent finished race is newer than the one Jolpica still calls "last": build it from the other sources.
export async function newerRace(afterRound, ids = []) {
  const races = await openf1Season(); const m = races.find((r) => Number(r.round) === Number(afterRound) + 1);
  if (!m || !(Date.parse(m.date_end) < Date.now())) return null;
  const rows = await fallbackRows(YEAR, m.round, 'results', ids); if (!rows) return null;
  return { round: Number(m.round), date: String(m.date_end || '').slice(0, 10), name: m.meeting_name, rows };
}
