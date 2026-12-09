import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { successor } from '../data/lineage';
const Ctx = createContext(null);
const clean = (f) => ({ drivers: [...new Set(Array.isArray(f && f.drivers) ? f.drivers : [])], teams: [...new Set(Array.isArray(f && f.teams) ? f.teams : [])] });
export function FavsProvider({ children }) {
  const [f, setF] = useState({ drivers: [], teams: [] });
  const ref = useRef(f); const loaded = useRef(false); const touched = useRef(false);
  // The saved list is read once. If the user already changed something before the read came back, the change wins (nothing is overwritten by an older copy).
  useEffect(() => { AsyncStorage.getItem('favs').then((r) => { if (r && !touched.current) { try { const n = clean(JSON.parse(r)); ref.current = n; setF(n); } catch {} } }).catch(() => {}).finally(() => { loaded.current = true; }); }, []);
  // Every change is built from the latest list (not from the one the screen last drew), so quick taps never undo each other, and the list is written straight away.
  const change = (fn) => { touched.current = true; const n = clean(fn(ref.current)); ref.current = n; setF(n); AsyncStorage.setItem('favs', JSON.stringify(n)).catch(() => {}); };
  // A team favourited under an old name (Toro Rosso, Racing Point...) counts as favourite for the team that carries it today, so it shows as a current team.
  const teamOn = (id) => f.teams.includes(id) || f.teams.some((t) => successor[t] === id);
  const toggleTeam = (id) => change((c) => { const on = c.teams.includes(id) || c.teams.some((t) => successor[t] === id); return { ...c, teams: on ? c.teams.filter((x) => x !== id && successor[x] !== id) : [...c.teams, id] }; });
  const toggleDriver = (id) => change((c) => ({ ...c, drivers: c.drivers.includes(id) ? c.drivers.filter((x) => x !== id) : [...c.drivers, id] }));
  return <Ctx.Provider value={{ ...f, isDriver: (id) => f.drivers.includes(id), isTeam: teamOn, toggleDriver, toggleTeam }}>{children}</Ctx.Provider>;
}
export const useFavs = () => useContext(Ctx);
