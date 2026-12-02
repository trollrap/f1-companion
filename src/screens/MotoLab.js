import React, { useMemo, useState } from 'react';
import { View, Pressable, ScrollView } from 'react-native';
import { Text } from '../components/Text';
import Skeleton from '../components/Skeleton';
import Screen, { Card, Eyebrow, Note, ErrorNote } from '../components/Screen';
import LineChart from '../components/LineChart';
import Reveal from '../components/Reveal';
import { Segmented } from '../components/Shared';
import { StatHeader } from '../components/StatRows';
import { useAsync } from '../hooks/useAsync';
import { seasons, standings, seasonGrid, bikeColor, flagOf } from '../api/motogp';
import { colors, alpha } from '../theme';

// MotoGP versions of the F1 statistics pages: points race, form table and head to head, all from the published race and sprint results of the top class.
const pts = (r) => (Number.isFinite(Number(r?.points)) ? Number(r.points) : 0);
export default function MotoLabScreen({ navigation }) {
  const [tab, setTab] = useState('race'); const [a, setA] = useState(null); const [b, setB] = useState(null);
  const data = useAsync(async () => {
    const ss = await seasons(); const se = ss.find((x) => x.current) || ss[0]; if (!se) return null;
    const grid = await seasonGrid(se.id, se.year); if (!grid.top) return null;
    const st = await standings(se.id, grid.top.id); return { se, grid, st };
  }, []);
  const D = data.v;
  const L = useMemo(() => {
    if (!D) return null;
    const rounds = D.grid.rounds; const riders = D.st.slice(0, 22); const by = {};
    riders.forEach((r) => { by[r.riderId] = { r, cum: [], tot: 0, finishes: [], sprints: [], dnf: 0 }; });
    rounds.forEach((rd) => {
      riders.forEach((x) => {
        const o = by[x.riderId]; const me = rd.race.find((q) => q.riderId === x.riderId), sp = rd.sprint.find((q) => q.riderId === x.riderId);
        o.tot += pts(me) + pts(sp); o.cum.push(o.tot);
        o.finishes.push(me ? { pos: Number.isFinite(Number(me.position)) ? Number(me.position) : null, status: me.status } : null);
        o.sprints.push(sp ? (Number.isFinite(Number(sp.position)) ? Number(sp.position) : null) : undefined);
        if (me && !Number.isFinite(Number(me.position))) o.dnf++;
      });
    });
    return { rounds, riders: riders.map((x) => by[x.riderId]) };
  }, [D]);
  const colorOf = (r) => bikeColor(r.bike, r.team, colors.accent);
  const pickA = L && (a ? L.riders.find((o) => o.r.riderId === a) : L.riders[0]); const pickB = L && (b ? L.riders.find((o) => o.r.riderId === b) : L.riders[1]);
  const h2h = useMemo(() => {
    if (!L || !pickA || !pickB) return null; let qa = 0, qb = 0, sa = 0, sb = 0, both = 0; const ia = [], ib = [];
    L.rounds.forEach((_, i) => { const x = pickA.finishes[i], y = pickB.finishes[i]; if (x && y) { both++; const px = x.pos ?? 99, py = y.pos ?? 99; if (px < py) qa++; else if (py < px) qb++; if (x.pos) ia.push(x.pos); if (y.pos) ib.push(y.pos); }
      const u = pickA.sprints[i], v = pickB.sprints[i]; if (u !== undefined && v !== undefined) { const pu = u ?? 99, pv = v ?? 99; if (pu < pv) sa++; else if (pv < pu) sb++; } });
    const avg = (l) => (l.length ? (l.reduce((p, c) => p + c, 0) / l.length).toFixed(1) : '—');
    return { both, qa, qb, sa, sb, avgA: avg(ia), avgB: avg(ib) };
  }, [L, pickA, pickB]);
  const series = L ? L.riders.slice(0, 6).map((o, i) => ({ id: o.r.riderId, label: o.r.last || o.r.name, color: colorOf(o.r), dash: L.riders.slice(0, i).some((p) => colorOf(p.r) === colorOf(o.r)), values: o.cum })) : [];
  const Chip = ({ o, on, onPress }) => (<Pressable accessibilityRole="button" onPress={onPress} style={{ paddingHorizontal: 12, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? alpha(colorOf(o.r), 0.35) : colors.surface2, borderWidth: 1, borderColor: on ? colorOf(o.r) : colors.line }}><Text style={{ color: on ? colors.fg : colors.muted, fontWeight: '700', fontSize: 13 }}>{o.r.last || o.r.name}</Text></Pressable>);
  const Pair = ({ k, x, y, hi }) => (<View style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 9, borderTopWidth: 1, borderTopColor: colors.line }}>
    <Text style={{ width: 70, textAlign: 'center', color: hi === 'a' ? colors.good : colors.fg, fontSize: 20, fontWeight: '900' }}>{x}</Text><Text style={{ flex: 1, textAlign: 'center', color: colors.muted, fontSize: 11, letterSpacing: 1.4, fontWeight: '700' }}>{k}</Text><Text style={{ width: 70, textAlign: 'center', color: hi === 'b' ? colors.good : colors.fg, fontSize: 20, fontWeight: '900' }}>{y}</Text></View>);
  return (
    <Screen header={false}>
      <StatHeader title={`MotoGP statistics${D ? ` · ${D.se.year}` : ''}`} icon="stats-chart" color={colors.accent} note="The points race, the form table and a head to head, built from every race and sprint result of the season." />
      <Segmented value={tab} onChange={setTab} items={[['race', 'Points race'], ['form', 'Form'], ['h2h', 'Head to head']]} />
      {data.loading && <><Skeleton rows={4} /><Note>Reading the season's results. The first time can take a few seconds.</Note></>}
      {data.error && <ErrorNote error={data.error} onRetry={data.reload} />}
      {data.v === null && <Note>No season data yet.</Note>}
      {L && !L.rounds.length ? <Card><Note>No race results yet this season.</Note></Card> : null}
      {L && L.rounds.length && tab === 'race' ? (
        <Card>
          <Eyebrow>Points after each round, top 6</Eyebrow>
          <View style={{ marginTop: 12 }}><LineChart series={series} rounds={L.rounds.map((r, i) => ({ round: i + 1, name: r.event.name || r.event.shortName || `Round ${i + 1}` }))} /></View>
          <Note>Race and sprint points added up. Pinch or drag the chart to zoom, press to read values.</Note>
        </Card>) : null}
      {L && L.rounds.length && tab === 'form' ? (<>
        <Eyebrow>Last 5 races</Eyebrow>
        {L.riders.map((o, i) => { const last5 = o.finishes.slice(-5); const done = last5.filter((x) => x && x.pos); const avg = done.length ? (done.reduce((p, c) => p + c.pos, 0) / done.length).toFixed(1) : '—'; return (
          <Reveal key={o.r.riderId} index={Math.min(i, 6)}>
            <Pressable accessibilityRole="button" onPress={() => navigation.navigate('MotoRider', { rider: { riderId: o.r.riderId, name: o.r.name, iso: o.r.iso, number: o.r.number, team: o.r.team, bike: o.r.bike, position: o.r.position, points: o.r.points }, season: { id: D.se.id, year: D.se.year } })} style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 16, backgroundColor: colors.card, borderWidth: 1, borderColor: alpha(colorOf(o.r), 0.45), opacity: pressed ? 0.85 : 1 }]}>
              <Text style={{ fontSize: 20 }}>{flagOf(o.r.iso)}</Text>
              <View style={{ flex: 1 }}><Text style={{ color: colors.fg, fontSize: 16, fontWeight: '800' }} numberOfLines={1}>{o.r.name}</Text><Text style={{ color: colors.muted, fontSize: 12 }}>{`avg finish ${avg} · ${o.dnf} DNF · ${Math.round(o.tot)} pts`}</Text></View>
              <View style={{ flexDirection: 'row', gap: 4 }}>{last5.map((x, k) => { const p = x ? x.pos : undefined; const c = p == null ? colors.muted : p === 1 ? colors.gold : p <= 3 ? colors.good : p <= 10 ? colors.fg : colors.muted; return (<View key={k} style={{ minWidth: 26, height: 26, borderRadius: 8, paddingHorizontal: 3, alignItems: 'center', justifyContent: 'center', backgroundColor: alpha(c, 0.16), borderWidth: 1, borderColor: alpha(c, 0.5) }}><Text style={{ color: c, fontWeight: '800', fontSize: 11 }}>{x ? (p == null ? 'DNF' : p) : '–'}</Text></View>); })}</View>
            </Pressable>
          </Reveal>); })}
      </>) : null}
      {L && L.rounds.length && tab === 'h2h' && pickA && pickB ? (<>
        <Eyebrow>First rider</Eyebrow>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>{L.riders.map((o) => <Chip key={o.r.riderId} o={o} on={pickA.r.riderId === o.r.riderId} onPress={() => setA(o.r.riderId)} />)}</ScrollView>
        <Eyebrow>Second rider</Eyebrow>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>{L.riders.map((o) => <Chip key={o.r.riderId} o={o} on={pickB.r.riderId === o.r.riderId} onPress={() => setB(o.r.riderId)} />)}</ScrollView>
        {pickA.r.riderId === pickB.r.riderId ? <Card><Note>Pick two different riders.</Note></Card> : h2h ? (
          <Card>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}><Text style={{ width: 70, textAlign: 'center', color: colorOf(pickA.r), fontWeight: '900' }} numberOfLines={1}>{pickA.r.last}</Text><View style={{ flex: 1 }} /><Text style={{ width: 70, textAlign: 'center', color: colorOf(pickB.r), fontWeight: '900' }} numberOfLines={1}>{pickB.r.last}</Text></View>
            <Pair k="POINTS" x={Math.round(pickA.tot)} y={Math.round(pickB.tot)} hi={pickA.tot > pickB.tot ? 'a' : pickB.tot > pickA.tot ? 'b' : ''} />
            <Pair k="AHEAD IN RACES" x={h2h.qa} y={h2h.qb} hi={h2h.qa > h2h.qb ? 'a' : h2h.qb > h2h.qa ? 'b' : ''} />
            <Pair k="AHEAD IN SPRINTS" x={h2h.sa} y={h2h.sb} hi={h2h.sa > h2h.sb ? 'a' : h2h.sb > h2h.sa ? 'b' : ''} />
            <Pair k="AVERAGE FINISH" x={h2h.avgA} y={h2h.avgB} hi={Number(h2h.avgA) < Number(h2h.avgB) ? 'a' : Number(h2h.avgB) < Number(h2h.avgA) ? 'b' : ''} />
            <Pair k="DNF" x={pickA.dnf} y={pickB.dnf} hi={pickA.dnf < pickB.dnf ? 'a' : pickB.dnf < pickA.dnf ? 'b' : ''} />
            <Note>{`Counted over the ${h2h.both} races both started. A rider who did not finish counts as behind everyone who did.`}</Note>
          </Card>) : null}
      </>) : null}
    </Screen>);
}
