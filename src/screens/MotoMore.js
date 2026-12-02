import React, { useEffect, useMemo, useState } from 'react';
import { View, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Skeleton from '../components/Skeleton';
import { Text } from '../components/Text';
import Screen, { Card, Eyebrow, Note, ErrorNote } from '../components/Screen';
import Grad from '../components/Grad';
import Press from '../components/Press';
import { useAsync } from '../hooks/useAsync';
import { seasons, events, categories, standings, winnersByEvent, groupStandings, riderIndex, flagOf, bikeColor } from '../api/motogp';
import { SearchBox } from './CompareScreen';
import { matches } from '../lib/search';
import { up } from '../lib/i18n';
import { colors, alpha, teamColor } from '../theme';

const Line = ({ pos, title, sub, right, onPress }) => (
  <Pressable onPress={onPress} disabled={!onPress} style={({ pressed }) => [s.row, pressed && { opacity: 0.7 }]}>
    <View style={s.pos}><Text style={s.posT}>{pos}</Text></View>
    <View style={{ flex: 1 }}><Text style={s.name} numberOfLines={1}>{title}</Text>{sub ? <Text style={s.sub} numberOfLines={1}>{sub}</Text> : null}</View>
    {right ? <Text style={s.right}>{right}</Text> : null}{onPress ? <Ionicons name="chevron-forward" size={16} color={colors.muted} /> : null}
  </Pressable>);

// Season facts for the current MotoGP season, built from the standings and the race winners.
export function MotoStats({ navigation }) {
  const data = useAsync(async () => {
    const ss = await seasons(); const se = ss.find((x) => x.current) || ss[0]; if (!se) return null;
    const cats = await categories(se.id); const top = cats[0]; if (!top) return null;
    const [rows, evs] = await Promise.all([standings(se.id, top.id), events(se.id, se.year)]);
    const wins = await winnersByEvent(se.id, se.year).catch(() => ({}));
    return { se, top, rows, evs, wins };
  }, []);
  const d = data.v;
  const winners = useMemo(() => { if (!d) return []; const c = {}; Object.values(d.wins || {}).forEach((w) => { c[w.name] = (c[w.name] || 0) + 1; }); return Object.entries(c).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])); }, [d]);
  const done = d ? d.evs.filter((e) => Date.parse(e.end) < Date.now()).length : 0;
  const teams = d ? groupStandings(d.rows, 'team').slice(0, 5) : [], bikes = d ? groupStandings(d.rows, 'bike').slice(0, 5) : [];
  return (
    <Screen>
      <Pressable onPress={() => navigation.navigate('MotoRiderSearch')} style={({ pressed }) => pressed && { opacity: 0.85 }}>
        <Grad color={colors.accent} from={0.4} to={0.08} radius={22} border style={{ padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Ionicons name="search" size={24} color={colors.fg} />
          <View style={{ flex: 1 }}><Text style={{ color: colors.fg, fontSize: 18, fontWeight: '800' }}>Find any rider</Text><Text style={{ color: colors.onSoft, fontSize: 13 }}>World champions and every rider since 1949</Text></View>
          <Ionicons name="chevron-forward" size={20} color={colors.fg} />
        </Grad>
      </Pressable>
      <Pressable onPress={() => navigation.navigate('MotoLab')} style={({ pressed }) => pressed && { opacity: 0.85 }}>
        <Grad color={colors.good} from={0.35} to={0.06} radius={22} border style={{ padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Ionicons name="trending-up" size={24} color={colors.fg} />
          <View style={{ flex: 1 }}><Text style={{ color: colors.fg, fontSize: 18, fontWeight: '800' }}>Points race, form and head to head</Text><Text style={{ color: colors.onSoft, fontSize: 13 }}>Season charts and rider comparison</Text></View>
          <Ionicons name="chevron-forward" size={20} color={colors.fg} />
        </Grad>
      </Pressable>
      {data.loading && <Skeleton rows={5} />}
      {data.error && <ErrorNote error={data.error} onRetry={data.reload} />}
      {data.v === null && <Note>No season data yet.</Note>}
      {d && (<>
        <Card>
          <Eyebrow>{`${d.se.year} at a glance`}</Eyebrow>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
            {[['Rounds', `${done}/${d.evs.length}`], ['Different winners', winners.length || '—'], ['Leader', d.rows[0] ? (d.rows[0].name || '').split(' ').pop() : '—'], ['Lead', d.rows[1] ? `${d.rows[0].points - d.rows[1].points} pts` : '—'], ['Riders', d.rows.length]].map(([k, v]) => <View key={k} style={s.stat}><Text style={s.statK}>{up(k)}</Text><Text style={s.statV} numberOfLines={1}>{String(v)}</Text></View>)}
          </View>
        </Card>
        {winners.length > 0 && <Card><Eyebrow>Most race wins</Eyebrow><View style={{ marginTop: 8 }}>{winners.slice(0, 5).map(([n, c], i) => <Line key={n} pos={i + 1} title={n} right={`${c} ${c === 1 ? 'win' : 'wins'}`} />)}</View></Card>}
        {bikes.length > 0 && <Card><Eyebrow>Manufacturers</Eyebrow><View style={{ marginTop: 8 }}>{bikes.map((b) => <Line key={b.name} pos={b.position} title={b.name} sub={b.riders.slice(0, 3).join(' · ')} right={`${b.points} pts`} />)}</View></Card>}
        {teams.length > 0 && <Card><Eyebrow>Teams</Eyebrow><View style={{ marginTop: 8 }}>{teams.map((b) => <Line key={b.name} pos={b.position} title={b.name} sub={b.riders.slice(0, 3).join(' · ')} right={`${b.points} pts`} />)}</View></Card>}
        <Note>Counted from the published results of the {d.top.name} class.</Note>
      </>)}
    </Screen>
  );
}

const titles = (r) => r.seasons.filter((x) => x.champion).length;
const span = (r) => { const y = r.seasons.map((x) => x.year); return y.length ? (Math.min(...y) === Math.max(...y) ? `${y[0]}` : `${Math.min(...y)}–${Math.max(...y)}`) : ''; };
// Search for any rider who ever scored in the top class (500cc / MotoGP): the list is built once from every season's final standings, then kept.
export function MotoRiderSearch({ navigation }) {
  const [q, setQ] = useState(''); const [prog, setProg] = useState([0, 0]);
  const idx = useAsync(() => riderIndex((a, b) => setProg([a, b])), []);
  const list = idx.v || [];
  const shown = useMemo(() => {
    if (!q.trim()) return [...list].filter((r) => titles(r) > 0).sort((a, b) => titles(b) - titles(a) || a.name.localeCompare(b.name));
    return list.filter((r) => matches(q, r.name, ...r.seasons.map((x) => x.team))).slice(0, 80);
  }, [list, q]);
  return (
    <Screen>
      <SearchBox value={q} onChange={setQ} placeholder="Search any rider, team or bike" />
      {idx.loading && <><Skeleton rows={4} /><Note>{prog[1] ? `Reading the seasons: ${prog[0]} of ${prog[1]}. This takes a minute the first time only.` : 'Loading the seasons.'}</Note></>}
      {idx.error && <ErrorNote error={idx.error} onRetry={idx.reload} />}
      {idx.v && !q.trim() && <Eyebrow>World champions</Eyebrow>}
      {idx.v && !shown.length && <Note>Nobody found.</Note>}
      {shown.map((r) => { const t = titles(r); return (
        <Pressable key={r.riderId} onPress={() => navigation.navigate('MotoCareer', { rider: r })} style={({ pressed }) => [s.row, pressed && { opacity: 0.7 }]}>
          <Text style={{ fontSize: 22, width: 34, textAlign: 'center' }}>{flagOf(r.iso)}</Text>
          <View style={{ flex: 1 }}><Text style={s.name} numberOfLines={1}>{r.name}</Text><Text style={s.sub} numberOfLines={1}>{`${span(r)} · ${r.seasons.length} ${r.seasons.length === 1 ? 'season' : 'seasons'}${t ? ` · ${t} ${t === 1 ? 'title' : 'titles'}` : ''}`}</Text></View>
          <Ionicons name="chevron-forward" size={16} color={colors.muted} />
        </Pressable>); })}
    </Screen>
  );
}

// One rider's seasons in the top class (from the final standings); tap a season for the race by race page.
export function MotoCareer({ route, navigation }) {
  const { rider } = route.params; const L = rider.seasons; const last = L[0];
  const best = Math.min(...L.map((x) => Number(x.position)).filter(Number.isFinite), 99), pts = L.reduce((a, x) => a + (Number(x.points) || 0), 0), t = titles(rider);
  useEffect(() => { navigation.setOptions({ title: rider.name }); }, [rider.name]);
  return (
    <Screen header={false}>
      <Grad color={bikeColor(last?.bike, last?.team, colors.accent)} from={0.5} to={0.05} border={0.4} style={{ padding: 16 }}>
        <Text style={{ color: colors.fg, fontSize: 14, fontWeight: '900', letterSpacing: 2 }}>{`${rider.iso ? flagOf(rider.iso) + ' ' : ''}${span(rider)}`}</Text>
        <Text style={{ color: colors.fg, fontSize: 28, fontWeight: '800', lineHeight: 32, marginTop: 4 }} numberOfLines={2}>{rider.name}</Text>
        {t ? <Text style={{ color: colors.gold, fontSize: 14, fontWeight: '800', marginTop: 4 }}>{`${t}× world champion`}</Text> : null}
      </Grad>
      <Card>
        <Eyebrow>Top class career</Eyebrow>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
          {[['Seasons', L.length], ['Titles', t], ['Best finish', best === 99 ? '—' : `P${best}`], ['Points', Math.round(pts * 10) / 10]].map(([k, v]) => <View key={k} style={s.stat}><Text style={s.statK}>{up(k)}</Text><Text style={s.statV}>{String(v)}</Text></View>)}
        </View>
      </Card>
      <Card>
        <Eyebrow>Seasons</Eyebrow>
        <View style={{ marginTop: 8 }}>{L.map((x) => (
          <Pressable key={x.seasonId} onPress={() => navigation.navigate('MotoRider', { rider: { riderId: rider.riderId, name: rider.name, iso: rider.iso, number: x.number, team: x.team, bike: x.bike, position: x.position, points: x.points }, season: { id: x.seasonId, year: x.year } })} style={({ pressed }) => [s.row, x.champion && { borderLeftWidth: 3, borderLeftColor: colors.gold, paddingLeft: 8 }, pressed && { opacity: 0.7 }]}>
            <View style={[s.pos, x.champion && { backgroundColor: alpha(colors.gold, 0.2), borderColor: colors.gold }]}><Text style={s.posT}>{x.position ?? '–'}</Text></View>
            <View style={{ flex: 1 }}><Text style={s.name} numberOfLines={1}>{`${x.year}${x.category ? ' · ' + x.category : ''}`}</Text><Text style={s.sub} numberOfLines={1}>{[x.team, x.bike].filter(Boolean).join(' · ')}</Text></View>
            <Text style={s.right}>{`${x.points ?? 0} pts`}</Text><Ionicons name="chevron-forward" size={16} color={colors.muted} />
          </Pressable>))}</View>
        <Note>Race by race results are published for most seasons; very old ones can be incomplete.</Note>
      </Card>
    </Screen>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 9, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  pos: { width: 30, height: 30, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line },
  posT: { color: colors.fg, fontWeight: '800', fontSize: 13 }, name: { color: colors.fg, fontSize: 16, fontWeight: '700' }, sub: { color: colors.muted, fontSize: 12.5, marginTop: 1 }, right: { color: colors.fg, fontSize: 14, fontWeight: '700' },
  stat: { minWidth: '30%', flexGrow: 1, padding: 10, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.05)' }, statK: { color: colors.muted, fontSize: 10, letterSpacing: 1.2 }, statV: { color: colors.fg, fontSize: 20, fontWeight: '800', marginTop: 2 },
});
