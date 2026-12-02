// A free fallback picture for a MotoGP rider while the photo tool has not downloaded one: the lead image of the rider's Wikipedia page.
// No key, no account. Only used when there is no downloaded or own photo, and only accepted when the page is about a motorcycle racer.
import { useEffect, useState } from 'react';
import { cachedJSON } from './cache';
const mem = new Map(); const DAY = 86400e3;
export async function riderWebPhoto(name) {
  const key = String(name || '').trim(); if (!key) return null;
  if (mem.has(key)) return mem.get(key);
  let out = null;
  const base = 'https://en.wikipedia.org/w/api.php?action=query&format=json&formatversion=2&origin=*&redirects=1&prop=pageimages%7Cdescription%7Cextracts&exintro=1&explaintext=1&exchars=300&piprop=thumbnail&pithumbsize=500';
  const pick = (j) => (j && j.query && j.query.pages || []).find((p) => p && p.thumbnail && p.thumbnail.source && /motorcycle|motogp|grand prix|racer|racing rider|motorbike|superbike/i.test(`${p.description || ''} ${p.extract || ''}`.slice(0, 400)));
  for (const q of [`&titles=${encodeURIComponent(key)}`, `&generator=search&gsrlimit=3&gsrsearch=${encodeURIComponent(key + ' motorcycle racer')}`]) {
    try { const p = pick(await cachedJSON(base + q, 30 * DAY)); if (p) { out = p.thumbnail.source; break; } } catch {}
  }
  mem.set(key, out); return out;
}
export function useRiderWebPhoto(name, enabled = true) {
  const [u, setU] = useState(() => (name && mem.has(String(name).trim()) ? mem.get(String(name).trim()) : null));
  useEffect(() => { let dead = false; if (enabled && name) riderWebPhoto(name).then((x) => { if (!dead) setU(x); }); return () => { dead = true; }; }, [name, enabled]);
  return enabled ? u : null;
}
