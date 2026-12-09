import AsyncStorage from '@react-native-async-storage/async-storage';
import { jolpicaSchedule, driverStandings, lastRace } from '../api/jolpica';
import { currentSeason, events } from '../api/motogp';
import { YEAR, NEXT_YEAR } from '../api/openf1';

// Data for the home screen widgets. Every answer is saved, so a widget with no signal still shows the last real numbers (marked with the time they are from).
const KEY = (k) => `widget:${k}`;
async function snap(k, fn) {
  try { const v = await fn(); if (v) { AsyncStorage.setItem(KEY(k), JSON.stringify({ t: Date.now(), v })).catch(() => {}); return { v, t: Date.now(), stale: false }; } } catch {}
  try { const s = JSON.parse(await AsyncStorage.getItem(KEY(k))); if (s && s.v) return { v: s.v, t: s.t, stale: true }; } catch {}
  return { v: null, t: 0, stale: false };
}
const startOf = (r) => Date.parse(`${r.date}T${r.time || '12:00:00Z'}`);
const SESS = [['FirstPractice', 'Practice 1'], ['SecondPractice', 'Practice 2'], ['ThirdPractice', 'Practice 3'], ['SprintQualifying', 'Sprint qualifying'], ['SprintShootout', 'Sprint qualifying'], ['Sprint', 'Sprint'], ['Qualifying', 'Qualifying']];
export const nextRace = () => snap('next', async () => {
  const now = Date.now();
  for (const y of [YEAR, NEXT_YEAR]) {
    const list = await jolpicaSchedule(y).catch(() => null); if (!list) continue;
    const r = list.find((x) => startOf(x) + 3 * 3600e3 > now); if (!r) continue;
    const sessions = SESS.filter(([k]) => r[k] && r[k].date).map(([k, n]) => ({ name: n, ms: Date.parse(`${r[k].date}T${r[k].time || '12:00:00Z'}`) })).concat([{ name: 'Race', ms: startOf(r) }]).sort((a, b) => a.ms - b.ms);
    const next = sessions.find((s) => s.ms + 2 * 3600e3 > now) || sessions[sessions.length - 1];
    return { year: y, round: Number(r.round), name: r.raceName, place: [r.Circuit?.Location?.locality, r.Circuit?.Location?.country].filter(Boolean).join(', '), raceMs: startOf(r), next, sprint: !!r.Sprint };
  }
  return null;
});
export const lastResult = () => snap('last', async () => {
  const r = await lastRace(YEAR); if (!r || !r.rows || !r.rows.length) return null;
  return { name: r.name, date: r.date, rows: r.rows.slice(0, 3).map((x) => ({ pos: x.position, last: x.last || x.driver, code: x.code, teamId: x.teamId, time: x.time })) };
});
export const topDrivers = () => snap('stand', async () => {
  const l = await driverStandings(YEAR); if (!l || !l.length) return null;
  return { round: l.round || null, rows: l.slice(0, 5).map((x) => ({ pos: x.position, last: x.last || x.name, code: x.code, points: x.points, teamId: x.teamId })) };
});
export const nextMoto = () => snap('moto', async () => {
  const s = await currentSeason(); if (!s) return null; const now = Date.now();
  let evs = await events(s.id, s.year).catch(() => []); let e = evs.find((x) => Date.parse(x.end) > now);
  if (!e) return null;
  return { name: e.name || e.short, short: e.short || e.name, start: Date.parse(e.start), end: Date.parse(e.end), year: s.year };
});
// "3d 4h", "5h 20m", "12 min", "now"
export function until(ms, now = Date.now()) {
  const d = ms - now; if (d <= 0) return 'now'; const m = Math.floor(d / 60000), h = Math.floor(m / 60), day = Math.floor(h / 24);
  if (day >= 1) return `${day}d ${h % 24}h`; if (h >= 1) return `${h}h ${m % 60}m`; return `${Math.max(1, m)} min`;
}
export const when = (ms) => { try { return new Date(ms).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); } catch { return ''; } };
export const dayOnly = (ms) => { try { return new Date(ms).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }); } catch { return ''; } };
