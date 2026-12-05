// Newest power unit numbers: a GitHub job reads formula1dashboard.com a few times a day and saves them in remote-data/pu.json.
// They replace the built-in snapshot in memory; if the file cannot be loaded, the snapshot stays (never an empty screen).
import { useEffect, useState } from 'react';
import { cachedJSON, HOUR } from './cache';
import { UPDATE_REPO } from '../config';
import { PU, PU_ROWS, PU_ALLOW } from '../data/puUsage';
import { norm } from './names';

const URL = `https://raw.githubusercontent.com/${UPDATE_REPO}/main/remote-data/pu.json`;
const KEYS = ['ICE', 'TC', 'EXH', 'MGUK', 'ES', 'CE', 'ANC']; // order of PU_ROWS columns 4..10
const subs = new Set(); let started = false;
const slug = (s) => norm(s).replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');

function apply(d) {
  if (!d || !Array.isArray(d.rows) || d.rows.length < 16) return false;
  const old = PU_ROWS.slice(); const next = [];
  for (const r of d.rows) {
    if (!r || !r.name || KEYS.slice(0, 6).some((k) => !(r[k] >= 0 && r[k] <= 30))) return false; // anything odd: keep the snapshot
    const last = norm(r.name);
    const k = old.find((x) => norm(x[1]) === last || norm(x[1]).endsWith(` ${last}`) || norm(x[1]).split(' ').pop() === last);
    next.push([k ? k[0] : slug(r.name), k ? k[1] : r.name, k ? k[2] : null, r.maker || (k ? k[3] : ''), ...KEYS.map((c) => (r[c] >= 0 ? r[c] : 0))]);
  }
  PU_ROWS.splice(0, PU_ROWS.length, ...next);
  const al = d.allowed || {}; ['ICE', 'TC', 'EXH', 'MGUK', 'ES', 'CE'].forEach((c) => { if (al[c] >= 0) PU_ALLOW[2026][c] = al[c]; });
  const when = d.updated ? new Date(d.updated) : null;
  PU.asOf = when && !Number.isNaN(+when) ? `checked ${when.getUTCDate()} ${when.toLocaleString('en-GB', { month: 'short', timeZone: 'UTC' })} ${when.getUTCFullYear()}` : 'latest check';
  PU.source = 'formula1dashboard.com'; PU.live = true;
  return true;
}
export async function loadPuLive() {
  try { if (apply(await cachedJSON(URL, 3 * HOUR))) subs.forEach((f) => f()); } catch {}
}
// Call in a screen that shows power unit numbers: loads the newest file once and redraws the screen when it arrives.
export function usePuLive() {
  const [, bump] = useState(0);
  useEffect(() => { const f = () => bump((n) => n + 1); subs.add(f); if (!started) { started = true; loadPuLive(); } else loadPuLive(); return () => subs.delete(f); }, []);
  return PU;
}
