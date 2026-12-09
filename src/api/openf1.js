// OpenF1: schedule and sessions (free), gmt_offset for track time, track outline from /location. Live timing needs the paid Sponsor tier.
// Field names below were checked against openf1.org/docs on 27 Oct 2026. Historical data is free; real-time data is paid.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { cachedJSON, liveJSON, HOUR, DAY } from '../lib/cache';
import { nicePart, splitName } from '../lib/names';
import { circuitFor } from '../data/circuits';
import { STATIC_OUTLINES } from '../data/staticOutlines';
export const OPENF1 = 'https://api.openf1.org/v1';
// The current season. It switches by itself on 1 January 2027 (the app picks it up the next time it starts). Until then the app shows 2026 and offers 2027 as the next season.
export const YEAR = new Date().getFullYear() >= 2027 ? 2027 : 2026;
export const NEXT_YEAR = Math.min(YEAR + 1, 2027); // there is no data beyond 2027 yet, so in 2027 there is no "next season" to show
const get = (path, ttl) => cachedJSON(`${OPENF1}${path}`, ttl);

export async function openf1Season() {
  const ms = await get(`/meetings?year=${YEAR}`, HOUR);
  if (!Array.isArray(ms)) throw new Error('Unexpected OpenF1 response');
  const races = ms.filter((m) => !m.is_cancelled && !/test/i.test(m.meeting_name))
    .sort((a, b) => Date.parse(a.date_start) - Date.parse(b.date_start)).map((m, i) => ({ ...m, round: i + 1 }));
  if (!races.length) throw new Error('No meetings returned');
  const sprints = new Set((await get(`/sessions?year=${YEAR}&session_name=Sprint`, HOUR)).map((x) => x.meeting_key));
  races.forEach((r) => { r.has_sprint = sprints.has(r.meeting_key); });
  return races;
}
// Every session of the season in one request (for the calendar export).
export async function yearSessions() {
  const s = await get(`/sessions?year=${YEAR}`, HOUR); if (!Array.isArray(s)) throw new Error('Unexpected OpenF1 response');
  return s.filter((x) => !x.is_cancelled && !/test/i.test(x.meeting_name || '')).sort((a, b) => Date.parse(a.date_start) - Date.parse(b.date_start));
}
export async function fetchSessions(meetingKey) {
  const s = await get(`/sessions?meeting_key=${meetingKey}`, 15 * 60e3);
  if (!Array.isArray(s)) throw new Error('Unexpected OpenF1 response');
  return s.filter((x) => !x.is_cancelled).sort((a, b) => Date.parse(a.date_start) - Date.parse(b.date_start));
}
// Real track outline: one clean lap of a past race at this circuit, plotted from x/y samples (about 3.7 per second).
// A meeting from the timing service carries its own circuit key. A meeting from the schedule (a new season, not yet on the timing service) does not, so the circuit
// is recognised by name and its map is found through an earlier season, or from the bundled outline.
export const circuitKeyOf = (m) => { if (!m) return null; if (m.circuit_key) return m.circuit_key; const c = circuitFor(m); return c ? `c:${c.key}` : null; };
export async function fetchOutline(circuitKey) {
  if (!circuitKey) return null;
  if (typeof circuitKey === 'string' && circuitKey.startsWith('c:')) {
    const ck = circuitKey.slice(2); if (STATIC_OUTLINES[ck]) return STATIC_OUTLINES[ck];
    for (const y of [2026, 2025, 2024]) {
      try { const ms = await get(`/meetings?year=${y}`, 7 * DAY); const hit = Array.isArray(ms) && ms.find((m) => { const c = circuitFor(m); return c && c.key === ck; }); if (hit) { const p = await fetchOutline(hit.circuit_key); if (p && p.length > 20) return p; } } catch {}
    }
    return null;
  }
  const all = await get(`/sessions?circuit_key=${circuitKey}&session_name=Race`, 7 * DAY);
  const sess = all.filter((x) => Date.parse(x.date_end) < Date.now()).sort((a, b) => Date.parse(b.date_start) - Date.parse(a.date_start))[0];
  if (!sess) return null;
  const laps = await get(`/laps?session_key=${sess.session_key}&lap_number=3`, 7 * DAY);
  const lap = laps.find((l) => l.lap_duration && l.date_start && !l.is_pit_out_lap);
  if (!lap) return null;
  const end = new Date(Date.parse(lap.date_start) + lap.lap_duration * 1000).toISOString();
  const loc = await get(`/location?session_key=${sess.session_key}&driver_number=${lap.driver_number}&date%3E=${lap.date_start}&date%3C=${end}`, 30 * DAY);
  return loc.filter((p) => p.x || p.y).map((p) => [p.x, p.y]);
}
// Classification for any session. In qualifying-type sessions duration and gap_to_leader are arrays of three values.
const lapFmt = (t) => { const m = Math.floor(t / 60); return `${m}:${(t - m * 60).toFixed(3).padStart(6, '0')}`; };
const last = (v) => (Array.isArray(v) ? [...v].reverse().find((x) => x != null) : v);
export async function sessionClassification(sessionKey) {
  const [res, drv] = await Promise.all([get(`/session_result?session_key=${sessionKey}`, 2 * 60e3), get(`/drivers?session_key=${sessionKey}`, DAY)]);
  return res.sort((a, b) => (a.position ?? 99) - (b.position ?? 99)).map((r) => {
    const d = drv.find((x) => x.driver_number === r.driver_number) || {}, best = last(r.duration), gap = last(r.gap_to_leader);
    const nm = d.last_name ? { first: nicePart(d.first_name), last: nicePart(d.last_name, true) } : splitName(d.full_name || `#${r.driver_number}`);
    return { position: r.position, number: r.driver_number, first: nm.first, last: nm.last, driver: `${nm.first} ${nm.last}`.trim(), team: d.team_name, color: d.team_colour ? `#${d.team_colour}` : null,
      time: typeof best === 'number' ? lapFmt(best) : r.dsq ? 'DSQ' : r.dns ? 'DNS' : r.dnf ? 'DNF' : '—', gap: typeof gap === 'number' && gap > 0 ? `+${gap.toFixed(3)}` : '' };
  });
}
// Tire stints of a finished race, ordered by finishing position. Compounds as OpenF1 names them (SOFT, MEDIUM, HARD, INTERMEDIATE, WET).
export async function raceStints(sessionKey) {
  const [stints, rows] = await Promise.all([get(`/stints?session_key=${sessionKey}`, DAY), sessionClassification(sessionKey)]);
  if (!Array.isArray(stints)) throw new Error('Unexpected OpenF1 response');
  const laps = Math.max(0, ...stints.map((s) => s.lap_end || 0));
  const by = {}; stints.forEach((s) => { (by[s.driver_number] ||= []).push({ n: s.stint_number, compound: String(s.compound || 'UNKNOWN').toUpperCase(), from: s.lap_start || 1, to: s.lap_end || laps, age: s.tyre_age_at_start || 0 }); });
  const out = rows.filter((r) => by[r.number]).map((r) => ({ position: r.position, number: r.number, last: r.last, team: r.team, color: r.color, stints: by[r.number].sort((a, b) => a.n - b.n) }));
  return { laps, rows: out };
}
// Pit stops of a session, fastest first. OpenF1 reports the stationary time as stop_duration (newer data) or the lane time as pit_duration.
export async function pitStops(sessionKey) {
  const [pits, drv] = await Promise.all([get(`/pit?session_key=${sessionKey}`, DAY), get(`/drivers?session_key=${sessionKey}`, DAY)]);
  if (!Array.isArray(pits)) throw new Error('Unexpected OpenF1 response');
  const stat = pits.some((p) => typeof p.stop_duration === 'number'); const val = (p) => (stat ? p.stop_duration : p.pit_duration ?? p.lane_duration);
  const rows = pits.filter((p) => typeof val(p) === 'number' && val(p) > 0 && val(p) < 90).map((p) => { const d = drv.find((x) => x.driver_number === p.driver_number) || {};
    return { number: p.driver_number, last: d.last_name ? nicePart(d.last_name, true) : `#${p.driver_number}`, team: d.team_name, color: d.team_colour ? `#${d.team_colour}` : null, lap: p.lap_number, dur: Math.round(val(p) * 100) / 100 }; }).sort((a, b) => a.dur - b.dur);
  return { stat, rows, total: pits.length };
}
// Race pace: each driver's average and best "clean" lap. Pit-out laps, the first lap and laps more than 7% slower than the driver's own median
// (safety car, in-laps, heavy traffic) are left out, so the number reflects pace and not the race's incidents.
export async function racePace(sessionKey) {
  const [laps, drv] = await Promise.all([get(`/laps?session_key=${sessionKey}`, DAY), get(`/drivers?session_key=${sessionKey}`, DAY)]);
  if (!Array.isArray(laps)) throw new Error('Unexpected OpenF1 response');
  const by = {}; laps.forEach((l) => { if (typeof l.lap_duration === 'number' && l.lap_duration > 30 && l.lap_number > 1 && !l.is_pit_out_lap) (by[l.driver_number] = by[l.driver_number] || []).push(l.lap_duration); });
  const rows = Object.keys(by).map((n) => { const all = by[n].slice().sort((a, b) => a - b); if (all.length < 8) return null; const med = all[Math.floor(all.length / 2)]; const clean = all.filter((x) => x <= med * 1.07);
    const d = drv.find((x) => String(x.driver_number) === n) || {}; const avg = clean.reduce((a, b) => a + b, 0) / clean.length;
    return { number: Number(n), last: d.last_name ? nicePart(d.last_name, true) : `#${n}`, team: d.team_name, color: d.team_colour ? `#${d.team_colour}` : null, avg, best: all[0], laps: clean.length }; }).filter(Boolean).sort((a, b) => a.avg - b.avg);
  if (!rows.length) return { rows: [] }; const ref = rows[0].avg; rows.forEach((r) => { r.gap = r.avg - ref; });
  return { rows, fastest: rows.reduce((a, b) => (b.best < a.best ? b : a)) };
}
// Qualifying gaps. Each driver's gap is measured inside the last segment they reached (Q1, Q2 or Q3), against the quickest car of that segment,
// so a Q1 exit is not compared with a Q3 pole lap. Team-mate gaps use the deepest segment both drivers reached.
export async function qualiGaps(sessionKey) {
  const [res, drv] = await Promise.all([get(`/session_result?session_key=${sessionKey}`, 2 * 60e3), get(`/drivers?session_key=${sessionKey}`, DAY)]);
  if (!Array.isArray(res) || !res.length || !res.some((r) => Array.isArray(r.duration))) return { rows: [], mates: [] };
  const segs = (r) => (Array.isArray(r.duration) ? r.duration : []); const num = (x) => typeof x === 'number' && x > 0;
  const fastest = []; res.forEach((r) => segs(r).forEach((t, i) => { if (num(t) && (fastest[i] == null || t < fastest[i])) fastest[i] = t; }));
  const info = (r) => { const d = drv.find((x) => x.driver_number === r.driver_number) || {}; return { number: r.driver_number, last: d.last_name ? nicePart(d.last_name, true) : `#${r.driver_number}`, team: d.team_name, color: d.team_colour ? `#${d.team_colour}` : null }; };
  const rows = res.map((r) => { const s = segs(r); let k = -1; s.forEach((t, i) => { if (num(t)) k = i; }); if (k < 0) return null; return { ...info(r), pos: r.position ?? 99, seg: k + 1, time: s[k], gap: s[k] - fastest[k] }; }).filter(Boolean).sort((a, b) => a.pos - b.pos);
  const mates = []; const teams = {}; res.forEach((r) => { const t = info(r).team; if (t) (teams[t] = teams[t] || []).push(r); });
  Object.values(teams).forEach((pair) => { if (pair.length !== 2) return; const [a, b] = pair.map(segs); let c = -1; for (let i = 0; i < Math.min(a.length, b.length); i++) if (num(a[i]) && num(b[i])) c = i; if (c < 0) return;
    const d = a[c] - b[c]; const [fast, slow] = d <= 0 ? pair : [pair[1], pair[0]]; mates.push({ team: info(pair[0]).team, color: info(pair[0]).color, fast: info(fast).last, slow: info(slow).last, gap: Math.abs(d), seg: c + 1 }); });
  mates.sort((x, y) => y.gap - x.gap); return { rows, mates };
}
// Session key of a past session (the schedule rebuilt from Jolpica has none): OpenF1 has sessions from 2023 on.
export async function findSessionKey(year, name, dateISO) {
  if (Number(year) < 2023) return null;
  const l = await get(`/sessions?year=${year}&session_name=${encodeURIComponent(name)}`, DAY);
  if (!Array.isArray(l)) return null;
  const t = Date.parse(dateISO), hit = l.map((x) => ({ x, d: Math.abs(Date.parse(x.date_start) - t) })).sort((a, b) => a.d - b.d)[0];
  return hit && hit.d < 4 * 86400e3 ? hit.x.session_key : null;
}
// The OpenF1 race of a Grand Prix by its date: gives the circuit key (for the track outline) and the session key. OpenF1 has sessions from 2023 on.
export async function raceSessionAt(year, dateISO) {
  if (Number(year) < 2023) return null;
  const l = await get(`/sessions?year=${year}&session_name=Race`, DAY); if (!Array.isArray(l)) return null;
  const t = Date.parse(dateISO), hit = l.map((x) => ({ x, d: Math.abs(Date.parse(x.date_start) - t) })).sort((a, b) => a.d - b.d)[0];
  return hit && hit.d < 4 * 86400e3 ? { sessionKey: hit.x.session_key, circuitKey: hit.x.circuit_key } : null;
}
// Safety car and virtual safety car periods of a race as lap ranges: [{ kind: 'SC' | 'VSC', from, to }].
export async function raceNeutral(sessionKey) {
  const msgs = (await sessionRaceControl(sessionKey)).filter((m) => m.lap != null); const out = []; let open = null;
  msgs.forEach((m) => {
    const t = m.text.toUpperCase();
    if (/^VIRTUAL SAFETY CAR DEPLOYED/.test(t)) open = { kind: 'VSC', from: m.lap };
    else if (/^SAFETY CAR DEPLOYED/.test(t)) open = { kind: 'SC', from: m.lap };
    else if (open && (/VIRTUAL SAFETY CAR ENDING/.test(t) || /SAFETY CAR IN THIS LAP/.test(t) || /^(GREEN|CLEAR)/.test(t) || /^TRACK CLEAR/.test(t))) { out.push({ ...open, to: Math.max(open.from, m.lap) }); open = null; }
  });
  if (open) out.push({ ...open, to: open.from });
  return out;
}
// Penalties the stewards announced, read from the race control messages: { number, kind, text, places, secs, date }.
// kind: grid (places back), back (back of the grid), pit (pit lane start), time (seconds added), stopgo, drive, dsq. Messages saying a penalty was
// served, withdrawn, or that no action is taken are ignored. A driver is matched by car number.
export async function racePenalties(sessionKey) {
  const msgs = await get(`/race_control?session_key=${sessionKey}`, 10 * 60e3);
  if (!Array.isArray(msgs)) return [];
  const out = [], seen = new Set();
  [...msgs].sort((a, b) => Date.parse(a.date) - Date.parse(b.date)).forEach((m) => {
    const t = String(m.message || '').toUpperCase();
    if (!t || /SERVED|DELETED|NO FURTHER|NO INVESTIGATION|NOTED|UNDER INVESTIGATION|WILL BE INVESTIGATED|REVIEW|WARNING|WITHDRAWN|CANCELLED/.test(t)) return;
    const num = m.driver_number ?? Number((/CAR (\d+)/.exec(t) || [])[1]); if (!num) return;
    let x, p = null;
    if ((x = /(\d+)[ -](?:GRID )?PLACES?[ -](?:GRID )?(?:PENALTY|DROP)/.exec(t) || /GRID (?:PENALTY|DROP) OF (\d+)/.exec(t) || /(\d+)[ -]GRID PLACES?/.exec(t))) p = { kind: 'grid', places: Number(x[1]), text: `Grid −${x[1]}` };
    else if (/BACK OF THE GRID/.test(t)) p = { kind: 'back', text: 'Back of the grid' };
    else if (/PIT ?LANE/.test(t) && /START/.test(t)) p = { kind: 'pit', text: 'Pit lane start' };
    else if ((x = /(\d+) SECOND TIME PENALTY/.exec(t))) p = { kind: 'time', secs: Number(x[1]), text: `+${x[1]}s penalty` };
    else if ((x = /(\d+) SECOND STOP.?GO/.exec(t))) p = { kind: 'stopgo', text: `${x[1]}s stop-go` };
    else if (/DRIVE.?THROUGH/.test(t)) p = { kind: 'drive', text: 'Drive-through' };
    else if (/DISQUALIFIED|EXCLUDED/.test(t) && !/LAP|TIME \d/.test(t)) p = { kind: 'dsq', text: 'Disqualified' };
    if (!p) return;
    const key = `${num}:${p.text}`; if (seen.has(key)) return; seen.add(key);
    out.push({ number: Number(num), date: m.date, ...p });
  });
  return out;
}

// Fallback for practice sessions whose official result is not published (yet): each driver's best lap, from the lap data.
export async function sessionBestLaps(sessionKey) {
  const [laps, drv] = await Promise.all([get(`/laps?session_key=${sessionKey}`, 120000), get(`/drivers?session_key=${sessionKey}`, DAY)]);
  if (!Array.isArray(laps)) return [];
  const best = {}; laps.forEach((l) => { if (typeof l.lap_duration === 'number' && l.lap_duration > 0 && !(best[l.driver_number] <= l.lap_duration)) best[l.driver_number] = l.lap_duration; });
  const rows = Object.keys(best).map((n) => ({ n: Number(n), t: best[n] })).sort((a, b) => a.t - b.t);
  return rows.map((r, i) => { const d = drv.find((x) => x.driver_number === r.n) || {}; const nm = d.last_name ? { first: nicePart(d.first_name), last: nicePart(d.last_name, true) } : splitName(d.full_name || `#${r.n}`);
    return { position: i + 1, number: r.n, first: nm.first, last: nm.last, driver: `${nm.first} ${nm.last}`.trim(), team: d.team_name, color: d.team_colour ? `#${d.team_colour}` : null, time: lapFmt(r.t), gap: i ? `+${(r.t - rows[0].t).toFixed(3)}` : '' }; });
}

// ---- race control messages, lap statistics, season pace (1.76) ----
// Drivers of a session by number: name, team, colour.
export async function sessionDrivers(sessionKey) {
  const drv = await get(`/drivers?session_key=${sessionKey}`, DAY); const out = {};
  (Array.isArray(drv) ? drv : []).forEach((d) => {
    const nm = d.last_name ? { first: nicePart(d.first_name), last: nicePart(d.last_name, true) } : splitName(d.full_name || `#${d.driver_number}`);
    out[d.driver_number] = { number: d.driver_number, first: nm.first, last: nm.last, code: d.name_acronym, team: d.team_name, color: d.team_colour ? `#${d.team_colour}` : null };
  });
  return out;
}
// Flags, safety cars, penalties and investigations of one session, oldest first.
export async function sessionRaceControl(sessionKey) {
  const [msgs, drv] = await Promise.all([get(`/race_control?session_key=${sessionKey}`, 10 * 60e3), sessionDrivers(sessionKey).catch(() => ({}))]);
  if (!Array.isArray(msgs)) throw new Error('Unexpected OpenF1 response');
  return msgs.sort((a, b) => Date.parse(a.date) - Date.parse(b.date)).map((m) => ({
    time: m.date, lap: m.lap_number, category: m.category, flag: m.flag, scope: m.scope, sector: m.sector, text: String(m.message || '').replace(/\s+/g, ' ').trim(),
    driver: m.driver_number != null && drv[m.driver_number] ? drv[m.driver_number].last : null, color: m.driver_number != null && drv[m.driver_number] ? drv[m.driver_number].color : null }));
}
// Top speeds (speed trap, intermediates) and best sectors of one session, per driver, from every timed lap.
export async function sessionLapStats(sessionKey) {
  const [laps, drv] = await Promise.all([get(`/laps?session_key=${sessionKey}`, 30 * 60e3), sessionDrivers(sessionKey).catch(() => ({}))]);
  if (!Array.isArray(laps)) throw new Error('Unexpected OpenF1 response');
  const by = {};
  laps.forEach((l) => {
    const o = (by[l.driver_number] ||= { number: l.driver_number, trap: 0, i1: 0, i2: 0, s1: null, s2: null, s3: null });
    if (l.st_speed > o.trap) o.trap = l.st_speed; if (l.i1_speed > o.i1) o.i1 = l.i1_speed; if (l.i2_speed > o.i2) o.i2 = l.i2_speed;
    ['s1', 's2', 's3'].forEach((k, i) => { const v = l[`duration_sector_${i + 1}`]; if (typeof v === 'number' && v > 0 && (o[k] == null || v < o[k])) o[k] = v; });
  });
  return Object.values(by).map((o) => ({ ...o, ...(drv[o.number] || { last: `#${o.number}` }), ideal: o.s1 && o.s2 && o.s3 ? o.s1 + o.s2 + o.s3 : null }));
}
// Race pace of every team in one finished race: median of the clean laps of both cars, as the gap to the quickest team in percent.
// Only this small summary is stored on the phone (the full lap data is several hundred kB per race).
async function racePaceOne(sessionKey) {
  const key = `pace:${sessionKey}`;
  try { const c = JSON.parse(await AsyncStorage.getItem(key)); if (c && c.teams) return c; } catch {}
  const tryTwice = async (u) => { let r = await liveJSON(u); if (r.status !== 200) { await new Promise((ok) => setTimeout(ok, 1500)); r = await liveJSON(u); } return r; };
  const L = await tryTwice(`${OPENF1}/laps?session_key=${sessionKey}`); const D = await tryTwice(`${OPENF1}/drivers?session_key=${sessionKey}`);
  if (L.status !== 200 || !Array.isArray(L.json) || D.status !== 200 || !Array.isArray(D.json)) throw new Error('Lap data not available');
  const team = {}; D.json.forEach((d) => { team[d.driver_number] = { name: d.team_name, color: d.team_colour ? `#${d.team_colour}` : null }; });
  const timed = L.json.filter((l) => typeof l.lap_duration === 'number' && l.lap_duration > 0 && !l.is_pit_out_lap && l.lap_number > 1);
  if (!timed.length) return { teams: {} };
  const fastest = Math.min(...timed.map((l) => l.lap_duration)); const by = {};
  timed.filter((l) => l.lap_duration <= fastest * 1.07).forEach((l) => { const t = team[l.driver_number]; if (t && t.name) (by[t.name] ||= { color: t.color, v: [] }).v.push(l.lap_duration); });
  const med = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
  const m = {}; Object.entries(by).forEach(([n, o]) => { if (o.v.length >= 8) m[n] = { med: med(o.v), color: o.color }; });
  const best = Math.min(...Object.values(m).map((x) => x.med)); const teams = {};
  Object.entries(m).forEach(([n, o]) => { teams[n] = { gap: Math.round(((o.med / best) - 1) * 10000) / 100, color: o.color }; });
  const out = { teams }; try { await AsyncStorage.setItem(key, JSON.stringify(out)); } catch {}
  return out;
}
export async function seasonRaceSessions(year = YEAR) {
  const r = await get(`/sessions?year=${year}&session_name=Race`, HOUR);
  if (!Array.isArray(r)) throw new Error('Unexpected OpenF1 response');
  return r.filter((x) => !x.is_cancelled && Date.parse(x.date_end) < Date.now()).sort((a, b) => Date.parse(a.date_start) - Date.parse(b.date_start)).map((x, i) => ({ ...x, round: i + 1 }));
}
export { racePaceOne };
