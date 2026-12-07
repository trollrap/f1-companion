// MotoGP data from the public timing service that motogp.com itself uses (not an official, documented API: it can change without notice).
// Flow: seasons -> events -> categories -> sessions -> classification; standings: season + category.
// Every mapper reads fields defensively: a missing field becomes a dash, never a crash or an invented value.
import { cachedJSON, MIN, HOUR, DAY } from '../lib/cache';
import { splitName } from '../lib/names';
export const MG = 'https://api.motogp.pulselive.com/motogp/v1';
const MG2 = 'https://api.motogp.pulselive.com/motogp/v2'; // the standings moved here (the old standings address now answers HTTP 410)
const get = (path, ttl) => cachedJSON(`${MG}${path}`, ttl);
const arr = (x) => (Array.isArray(x) ? x : Array.isArray(x?.classification) ? x.classification : []);
const clean = (s) => String(s || '').replace(/[™®]/g, '').trim();

let seasonsP = null, seasonsAt = 0;
// One shared answer for a few minutes: every Moto screen asks for it, and a failing calendar request must not be repeated by each of them.
export function seasons() {
  if (!seasonsP || Date.now() - seasonsAt > 5 * 60e3) { seasonsAt = Date.now(); seasonsP = loadSeasons().catch((e) => { seasonsP = null; throw e; }); }
  return seasonsP;
}
async function loadSeasons() {
  const l = arr(await get('/results/seasons', DAY));
  const out = l.map((s) => ({ id: s.id, year: Number(s.year ?? s.name), current: !!s.current })).filter((s) => s.id && s.year).sort((a, b) => b.year - a.year);
  // The service flags the next year as "current" as soon as it is set up, before its first race. Until a race has started, the season that just finished is the current one.
  const flagged = out.find((s) => s.current) || out[0]; const i = out.indexOf(flagged);
  if (flagged && out[i + 1]) {
    // The next year's calendar is often not published yet (the service answers with an error or an empty list): that counts as "not started" too.
    let started = false; try { started = (await events(flagged.id, flagged.year)).some((e) => Date.parse(e.start) <= Date.now()); } catch { started = false; }
    if (!started) { out.forEach((s) => { s.current = false; }); out[i + 1].current = true; }
  }
  return out;
}
export const currentSeason = async () => { const l = await seasons(); return l.find((s) => s.current) || l[0] || null; };
export async function events(seasonId, year) {
  const l = arr(await get(`/results/events?seasonUuid=${seasonId}`, year && year < new Date().getFullYear() ? 30 * DAY : 30 * MIN));
  return l.filter((e) => !e.test && !/test/i.test(`${e.kind || ''} ${e.name || ''}`)).map((e, i) => ({
    id: e.id, name: clean(e.sponsored_name || e.name), short: clean(e.name || e.short_name).replace(/\s*Grand Prix( of)?\s*/i, ' ').replace(/\s+/g, ' ').trim() || clean(e.short_name), start: e.date_start, end: e.date_end,
    country: e.country?.name || '', iso: e.country?.iso || '', circuit: e.circuit?.name || '', place: e.circuit?.place || '', status: e.status || '',
  })).filter((e) => e.id && e.start).sort((a, b) => Date.parse(a.start) - Date.parse(b.start)).map((e, i) => ({ ...e, round: i + 1 }));
}
export async function categories(seasonId) {
  const l = arr(await get(`/results/categories?seasonUuid=${seasonId}`, DAY));
  const rank = (n) => (/motogp/i.test(n) && !/moto[23]/i.test(n) ? 0 : /\b500\s*cc\b|^500\b/i.test(n) ? 0 : /moto2/i.test(n) ? 1 : /moto3/i.test(n) ? 2 : 3);
  return l.map((c) => ({ id: c.id, name: clean(c.name) })).filter((c) => c.id).sort((a, b) => rank(a.name) - rank(b.name));
}
const TYPE = { RAC: 'Race', SPR: 'Sprint', Q1: 'Qualifying 1', Q2: 'Qualifying 2', FP1: 'Practice 1', FP2: 'Practice 2', PR: 'Practice', WUP: 'Warm up', NQ: 'Qualifying' };
export async function sessions(eventId, categoryId) {
  const l = arr(await get(`/results/sessions?eventUuid=${eventId}&categoryUuid=${categoryId}`, 3 * MIN));
  const order = (t) => ['FP1', 'PR', 'FP2', 'Q1', 'Q2', 'NQ', 'SPR', 'WUP', 'RAC'].indexOf(t);
  return l.map((s) => ({ ...s, type: (s.type === 'FP' || s.type === 'Q') && s.number ? `${s.type}${s.number}` : s.type })).map((s) => ({ id: s.id, type: s.type, name: TYPE[s.type] || s.name || s.type || 'Session', date: s.date, status: s.status || '', number: s.number }))
    .filter((s) => s.id).sort((a, b) => (order(a.type) - order(b.type)) || (Date.parse(a.date) - Date.parse(b.date)));
}
const caseFix = (t) => { const x = String(t || '').trim(); return x && x === x.toUpperCase() && /[A-Z]/.test(x) ? x.toLowerCase().replace(/(^|[\s'’-])(\S)/g, (m, a, c) => a + c.toUpperCase()) : x; };
// Pulselive classification codes: INSTND = classified, OUTSTND = not classified (retired or did not start)
const niceStatus = (x) => { const t = String(x || '').trim().toUpperCase(); return t === 'OUTSTND' ? 'DNF' : t === 'INSTND' ? '' : (x || ''); };
const nameOf = (rd) => { // the service now sends one full_name; older answers had name and surname
  if (rd?.name && rd?.surname) return { first: caseFix(rd.name), last: caseFix(rd.surname) };
  const sp = splitName(rd?.full_name || ''); return { first: caseFix(sp.first), last: caseFix(sp.last) };
};
const person = (r) => { const nm = nameOf(r.rider); return ({ riderId: r.rider?.id || r.rider?.legacy_id, name: `${nm.first} ${nm.last}`.trim() || r.rider?.full_name || '', first: nm.first, last: nm.last, number: r.rider?.number ?? null, iso: r.rider?.country?.iso || '', team: clean(r.team?.name || r.team_name), bike: clean(r.constructor?.name) }); };
export async function classification(sessionId, year) {
  const d = await get(`/results/session/${sessionId}/classification?seasonYear=${year}&test=false`, Number(year) < new Date().getFullYear() ? 30 * DAY : 2 * MIN);
  return arr(d).map((r) => ({ ...person(r), position: r.position ?? null, points: r.points ?? null, time: r.time || r.best_lap?.time || '', lap: r.best_lap?.time || '', gap: r.gap?.first ?? '', laps: r.total_laps ?? null, speed: r.top_speed ?? null, status: niceStatus(r.status) }));
}
export async function standings(seasonId, categoryId, long) {
  const d = await cachedJSON(`${MG2}/results/world-standings?season=${seasonId}&category=${categoryId}&type=rider`, long ? 30 * DAY : 10 * MIN);
  const rows = Array.isArray(d?.classification?.rider) ? d.classification.rider : arr(d);
  return rows.map((r) => ({ ...person(r), position: r.position ?? null, points: Number(r.points ?? 0) })).filter((r) => r.name);
}
// Race of the most recent finished event, for the Home card.
export async function lastRace(seasonId, year) {
  const evs = await events(seasonId, year); const past = evs.filter((e) => Date.parse(e.end) < Date.now()).reverse();
  const cats = await categories(seasonId); const top = cats[0]; if (!top) return null;
  for (const e of past.slice(0, 3)) {
    const ss = await sessions(e.id, top.id).catch(() => []); const race = ss.find((s) => s.type === 'RAC');
    if (!race) continue; const rows = await classification(race.id, year).catch(() => []);
    if (rows.length) return { event: e, category: top, rows, pending: past[0] && past[0].id !== e.id && Date.now() - Date.parse(past[0].end) < 72 * 3600e3 ? past[0] : null };
  }
  return past[0] && Date.now() - Date.parse(past[0].end) < 72 * 3600e3 ? { event: past[0], category: top, rows: [], pending: past[0] } : null;
}
// Winner of the MotoGP race of every finished event (three letters of the surname for the calendar). Three events are read at a time, the service is rate limited.
export async function winnersByEvent(seasonId, year) {
  const evs = (await events(seasonId, year)).filter((e) => Date.parse(e.end) < Date.now()); const top = (await categories(seasonId))[0]; const out = {}; if (!top) return out;
  const one = async (e) => { try { const race = (await sessions(e.id, top.id)).find((x) => x.type === 'RAC'); if (!race) return; const w = (await classification(race.id, year)).find((r) => Number(r.position) === 1); if (w) { const parts = w.name.trim().split(/\s+/); out[e.id] = { name: w.name, last: w.last || parts.slice(1).join(' ') || w.name, team: w.team, bike: w.bike, riderId: w.riderId, code: parts.slice(1).join('').replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase() || parts[0].slice(0, 3).toUpperCase() }; } } catch {} };
  for (let i = 0; i < evs.length; i += 3) await Promise.all(evs.slice(i, i + 3).map(one));
  return out;
}
export const flagOf = (iso) => (/^[A-Za-z]{2}$/.test(iso || '') ? String.fromCodePoint(...[...iso.toUpperCase()].map((c) => 127397 + c.charCodeAt(0))) : '🏁');
export const mgDate = (e) => { const a = new Date(e.start), b = new Date(e.end || e.start), mo = (d) => d.toLocaleString('en-GB', { month: 'short', timeZone: 'UTC' }); return a.getUTCMonth() === b.getUTCMonth() ? `${a.getUTCDate()}–${b.getUTCDate()} ${mo(a)}` : `${a.getUTCDate()} ${mo(a)} – ${b.getUTCDate()} ${mo(b)}`; };

// Alerts: MotoGP-class sessions of one event in the shape the alert planner expects.
// Every MotoGP session has its own alert name now (before, Q1, the warm-up and the Friday practice had none, so they could not be switched on).
const ALERT = { FP1: 'Practice 1', FP2: 'Practice 2', PR: 'Practice', Q1: 'Qualifying 1', Q2: 'Qualifying', NQ: 'Qualifying', SPR: 'Sprint', WUP: 'Warm up', RAC: 'Race' };
export const alertName = (type) => ALERT[type] || null; // the alert type a MotoGP session belongs to (null: no alerts for it)
export async function alertSessions(event, seasonId) {
  const top = (await categories(seasonId))[0]; if (!top) return [];
  const l = await sessions(event.id, top.id);
  return l.filter((s) => ALERT[s.type] && s.date).map((s) => { const a = Date.parse(s.date); return { session_name: ALERT[s.type], date_start: new Date(a).toISOString(), date_end: new Date(a + 45 * 60000).toISOString() }; }).filter((s) => !Number.isNaN(Date.parse(s.date_start)));
}
// Teams / constructors table built from the rider standings (every rider's points go to his team and his bike).
export function groupStandings(rows, key) {
  const m = new Map();
  rows.forEach((r) => { const k = r[key]; if (!k) return; const x = m.get(k) || { name: k, points: 0, riders: [] }; x.points += r.points || 0; x.riders.push(r.name); m.set(k, x); });
  return [...m.values()].sort((a, b) => b.points - a.points).map((x, i) => ({ ...x, position: i + 1 }));
}
// Manufacturers' championship: in every race and sprint only the best-scoring rider of each manufacturer counts (not the sum of all its riders).
export async function constructorStandings(seasonId, year, categoryId, riders = []) {
  const evs = (await events(seasonId, year)).filter((e) => Date.parse(e.end) < Date.now()); const tot = new Map();
  const one = async (e) => {
    const ss = await sessions(e.id, categoryId).catch(() => []);
    for (const s of ss.filter((x) => x.type === 'RAC' || x.type === 'SPR')) {
      const rows = await classification(s.id, year).catch(() => []); const best = new Map();
      rows.forEach((r) => { if (r.bike && r.points > 0) best.set(r.bike, Math.max(best.get(r.bike) || 0, r.points)); });
      best.forEach((p, b) => tot.set(b, (tot.get(b) || 0) + p));
    }
  };
  for (let i = 0; i < evs.length; i += 6) await Promise.all(evs.slice(i, i + 6).map(one));
  if (!tot.size) return null;
  return [...tot.entries()].sort((a, b) => b[1] - a[1]).map(([name, points], i) => ({ name, points, position: i + 1, riders: riders.filter((r) => r.bike === name).map((r) => r.name) }));
}
// Everything one rider did in a season in the top class, read from the race (and sprint) classifications.
export async function riderSeason(seasonId, year, riderId) {
  const evs = (await events(seasonId, year)).filter((e) => Date.parse(e.end) < Date.now()); const top = (await categories(seasonId))[0]; if (!top) return [];
  const out = [];
  for (const e of evs) {
    const ss = await sessions(e.id, top.id).catch(() => []); const race = ss.find((s) => s.type === 'RAC'); if (!race) continue;
    const rows = await classification(race.id, year).catch(() => []); const me = rows.find((r) => r.riderId === riderId);
    const spr = ss.find((s) => s.type === 'SPR'); const sr = spr ? (await classification(spr.id, year).catch(() => [])).find((r) => r.riderId === riderId) : null;
    out.push({ event: e, race: me || null, sprint: sr || null });
  }
  return out;
}

// The whole season in one pass: for every finished event, the full race and sprint classification of the top class.
export async function seasonGrid(seasonId, year) {
  const evs = (await events(seasonId, year)).filter((e) => Date.parse(e.end) < Date.now()); const top = (await categories(seasonId))[0]; if (!top) return { top: null, rounds: [] };
  const one = async (e) => {
    const ss = await sessions(e.id, top.id).catch(() => []); const race = ss.find((x) => x.type === 'RAC'); if (!race) return null;
    const spr = ss.find((x) => x.type === 'SPR'); const [rows, srows] = await Promise.all([classification(race.id, year).catch(() => []), spr ? classification(spr.id, year).catch(() => []) : Promise.resolve([])]);
    return rows.length ? { event: e, race: rows, sprint: srows } : null;
  };
  const rounds = []; for (let i = 0; i < evs.length; i += 4) { (await Promise.all(evs.slice(i, i + 4).map(one))).forEach((x) => x && rounds.push(x)); }
  return { top, rounds };
}
// One team's season in the top class: for every finished event, how each of its riders finished (race and sprint). One pass over the events for the whole team.
export async function teamSeason(seasonId, year, riderIds) {
  const evs = (await events(seasonId, year)).filter((e) => Date.parse(e.end) < Date.now()); const top = (await categories(seasonId))[0]; if (!top) return [];
  const out = [];
  for (const e of evs) {
    const ss = await sessions(e.id, top.id).catch(() => []); const race = ss.find((s) => s.type === 'RAC'); if (!race) continue;
    const rows = await classification(race.id, year).catch(() => []); const spr = ss.find((s) => s.type === 'SPR'); const srows = spr ? await classification(spr.id, year).catch(() => []) : [];
    out.push({ event: e, riders: riderIds.map((id) => ({ id, race: rows.find((r) => r.riderId === id) || null, sprint: srows.find((r) => r.riderId === id) || null })) });
  }
  return out;
}
// Manufacturer colours (the team name is often a sponsor name, so the bike decides).
const BIKE = [[/ducati/i, '#E10600'], [/aprilia/i, '#8A2BE2'], [/ktm|gas ?gas|tech ?3/i, '#FF6600'], [/honda/i, '#E4572E'], [/yamaha/i, '#1E5BC6'], [/suzuki/i, '#1FA2E0'], [/kalex/i, '#2EA66B'], [/boscoscuro/i, '#D7263D'], [/triumph/i, '#B0B7C0'], [/honda/i, '#E4572E']];
// Satellite teams get their own colour first (estimates of their liveries), then the manufacturer's.
const TEAMS = [[/pramac/i, '#E040FB'], [/gresini/i, '#4FB3FF'], [/vr46|mooney/i, '#E6E600'], [/trackhouse/i, '#2F6BFF'], [/\blcr\b/i, '#D6D6D6'], [/tech ?3/i, '#FF8A00'], [/red bull ktm|ktm factory/i, '#FF6600'], [/honda hrc/i, '#E4572E'], [/ducati lenovo/i, '#E10600'], [/monster energy yamaha/i, '#1E5BC6'], [/aprilia racing/i, '#9B1FE8']];
export const bikeColor = (bike, team, fallback) => { const t = TEAMS.find(([r]) => r.test(team || '')); if (t) return t[1]; const h = BIKE.find(([r]) => r.test(`${bike || ''} ${team || ''}`)); return h ? h[1] : fallback; };
// Only the two main riders of each team (most points): wild cards, replacements and test riders are left out.
// Stand-ins who are not the team's own riders (they show up in the results when a rider is injured).
const STAND_INS = [/crutchlow/i];
// The two LCR entries (and any "Pro" variant of a name) are one team.
const teamKey = (t) => (/\blcr\b/i.test(t || '') ? 'LCR Honda' : String(t || '').replace(/^pro\s+/i, ''));
export const mainRiders = (rows) => { const by = new Map(); rows.filter((r) => !STAND_INS.some((x) => x.test(r.name || ''))).forEach((r) => { const k = teamKey(r.team) || r.name; (by.get(k) || by.set(k, []).get(k)).push({ ...r, team: k === 'LCR Honda' || r.team ? (/\blcr\b/i.test(r.team || '') ? 'LCR Honda' : r.team) : r.team }); }); return [...by.values()].flatMap((l) => [...l].sort((a, b) => (b.points || 0) - (a.points || 0)).slice(0, 2)).sort((a, b) => (a.position ?? 999) - (b.position ?? 999)); };

// Every rider who ever scored in the top class, built from the final standings of every season (about 150 small requests the first time, then cached on the phone).
// Used by the rider search. Four seasons are read at a time (the service is rate limited). Returns [{ riderId, name, iso, seasons: [{ year, seasonId, position, points, team, bike, number, champion }] }].
let INDEX = null;
export async function riderIndex(onProgress) {
  if (INDEX) return INDEX;
  const ss = await seasons(); const cur = ss.find((x) => x.current); const by = new Map(); let done = 0;
  const one = async (se) => {
    try {
      const top = (await categories(se.id))[0]; if (!top) return;
      const rows = await standings(se.id, top.id, !cur || se.id !== cur.id);
      rows.forEach((r) => {
        if (!r.riderId) return; const o = by.get(r.riderId) || by.set(r.riderId, { riderId: r.riderId, name: r.name, iso: r.iso, seasons: [] }).get(r.riderId);
        o.seasons.push({ year: se.year, seasonId: se.id, position: r.position, points: r.points, team: r.team, bike: r.bike, number: r.number, champion: Number(r.position) === 1, category: top.name }); if (!o.iso && r.iso) o.iso = r.iso;
      });
    } catch {} finally { done++; if (onProgress) onProgress(done, ss.length); }
  };
  for (let i = 0; i < ss.length; i += 4) await Promise.all(ss.slice(i, i + 4).map(one));
  const list = [...by.values()].map((o) => ({ ...o, seasons: o.seasons.sort((a, b) => b.year - a.year) })).sort((a, b) => a.name.localeCompare(b.name));
  if (list.length > 50) INDEX = list; // do not keep a half-empty list from a bad connection
  return list;
}
