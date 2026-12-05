// Files the GitHub jobs save in remote-data/ (scraped from formula1dashboard.com). Loaded with the normal cache; a failure keeps whatever was loaded before.
import { useEffect, useState } from 'react';
import { cachedJSON, HOUR } from './cache';
import { UPDATE_REPO } from '../config';
export function useRemoteData(name, ok) {
  const [st, set] = useState({ loading: true });
  const load = () => { set((s) => ({ ...s, loading: true, error: null })); cachedJSON(`https://raw.githubusercontent.com/${UPDATE_REPO}/main/remote-data/${name}.json`, 3 * HOUR).then((d) => (d && ok(d) ? set({ data: d }) : set({ error: new Error('This data has not been collected yet. It appears after the next scheduled check.') }))).catch((e) => set({ error: e })); };
  useEffect(load, [name]);
  return { ...st, reload: load };
}
export const asOf = (iso) => { const d = iso ? new Date(iso) : null; return d && !Number.isNaN(+d) ? `${d.getUTCDate()} ${d.toLocaleString('en-GB', { month: 'short', timeZone: 'UTC' })} ${d.getUTCFullYear()}` : ''; };
