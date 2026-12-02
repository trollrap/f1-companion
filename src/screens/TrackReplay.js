import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Pressable, useWindowDimensions } from 'react-native';
import { useRoute } from '@react-navigation/native';
import Svg, { Path, Circle, Text as SvgText, Line } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { Text } from '../components/Text';
import Screen, { Card, Note, ErrorNote } from '../components/Screen';
import Skeleton from '../components/Skeleton';
import Dropdown from '../components/Dropdown';
import Press from '../components/Press';
import { StatHeader, SectionLabel } from '../components/StatRows';
import { useAsync } from '../hooks/useAsync';
import { jolpicaSchedule, raceTiming } from '../api/jolpica';
import { YEAR, fetchOutline, raceSessionAt, raceNeutral } from '../api/openf1';
import { colors, alpha, teamColor } from '../theme';

// Race replay on the real circuit: every car runs round the track outline at the pace its official lap times give.
// The position of a car is worked out from its running time at the end of each lap, so gaps, pit stops and safety cars are the real ones.
const YEARS = Array.from({ length: YEAR - 2022 }, (_, i) => YEAR - i);
const SPEEDS = [15, 30, 60, 120, 240];
const fmtT = (t) => { const s = Math.max(0, Math.floor(t)); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return `${h}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}`; };
// Progress (laps, fractional) of a car at race time T. Before the start the car sits on the grid behind the line.
function progress(c, T) {
  const cum = c.cum, n = cum.length;
  if (T <= 0) return -(c.grid - 1) * 0.006;
  if (T >= cum[n - 1]) return n;
  let lo = 0, hi = n - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (cum[m] >= T) hi = m; else lo = m + 1; }
  const a = lo === 0 ? 0 : cum[lo - 1], b = cum[lo]; const f = (T - a) / (b - a);
  if (lo === 0) { const off = -(c.grid - 1) * 0.006; return off + (1 - off) * f; }
  return lo + f;
}
// The time a car reached a given progress (inverse of progress), used for gaps.
function timeAt(c, p) {
  const cum = c.cum, n = cum.length; if (p <= 0) return 0; if (p >= n) return cum[n - 1];
  const k = Math.min(n - 1, Math.floor(p)); const a = k === 0 ? 0 : cum[k - 1]; return a + (p - k) * (cum[k] - a);
}
function buildPath(pts, W, H, pad) {
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]); const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const sc = Math.min((W - 2 * pad) / (x1 - x0 || 1), (H - 2 * pad) / (y1 - y0 || 1)); const ox = (W - (x1 - x0) * sc) / 2, oy = (H - (y1 - y0) * sc) / 2;
  const P = pts.map((p) => [(p[0] - x0) * sc + ox, H - ((p[1] - y0) * sc + oy)]);
  const len = [0]; for (let i = 1; i < P.length; i++) len.push(len[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  len.push(len[len.length - 1] + Math.hypot(P[0][0] - P[P.length - 1][0], P[0][1] - P[P.length - 1][1]));
  const total = len[len.length - 1]; const closed = [...P, P[0]];
  const d = `M${P.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('L')}Z`;
  const at = (frac) => { // point at a fraction of the lap
    const f = ((frac % 1) + 1) % 1 * total; let lo = 0, hi = len.length - 1; while (lo < hi - 1) { const m = (lo + hi) >> 1; if (len[m] <= f) lo = m; else hi = m; }
    const seg = len[hi] - len[lo] || 1, u = (f - len[lo]) / seg; const a = closed[lo], b = closed[Math.min(hi, closed.length - 1)]; return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
  };
  return { d, at, start: P[0] };
}
export default function TrackReplayScreen() {
  const { width } = useWindowDimensions(); const rp = useRoute().params || {};
  const [year, setYear] = useState(rp.year || YEAR); const [round, setRound] = useState(rp.round || null);
  const sch = useAsync(() => jolpicaSchedule(year), [year]);
  const done = useMemo(() => (sch.v || []).filter((r) => new Date(`${r.date}T23:59:59Z`) < new Date()), [sch.v]);
  useEffect(() => { if (done.length) setRound((r) => (r && done.some((x) => x.round === r) ? r : done[done.length - 1].round)); }, [done]);
  const race = done.find((r) => r.round === round);
  const data = useAsync(async () => {
    if (!round || !race) return null;
    const timing = await raceTiming(year, round); if (!timing) return { none: true };
    let out = null, neutral = [];
    try { const s = await raceSessionAt(year, `${race.date}T13:00:00Z`); if (s) { out = await fetchOutline(s.circuitKey).catch(() => null); neutral = await raceNeutral(s.sessionKey).catch(() => []); } } catch {}
    return { timing, out: out && out.length > 20 ? out : null, neutral };
  }, [year, round, race && race.date]);
  const D = data.v && !data.v.none ? data.v : null; const T = D ? D.timing : null;
  const total = useMemo(() => (T ? Math.max(...T.cars.map((c) => c.cum[c.cum.length - 1])) : 0), [T]);
  const W = Math.min(width - 32, 520), H = Math.round(W * 0.72);
  const path = useMemo(() => (D && D.out ? buildPath(D.out, W, H, 18) : null), [D, W]);
  const [t, setT] = useState(0); const [play, setPlay] = useState(false); const [sp, setSp] = useState(60); const [pick, setPick] = useState(null); const [bw, setBw] = useState(1);
  const last = useRef(0);
  useEffect(() => { setT(0); setPlay(false); setPick(null); }, [year, round]);
  useEffect(() => {
    if (!play || !total) return undefined; last.current = Date.now();
    const id = setInterval(() => { const n = Date.now(), dt = (n - last.current) / 1000; last.current = n; setT((x) => { const v = x + dt * sp; if (v >= total) { setPlay(false); return total; } return v; }); }, 70);
    return () => clearInterval(id);
  }, [play, sp, total]);
  const state = useMemo(() => {
    if (!T) return null;
    const rows = T.cars.map((c) => ({ c, p: progress(c, t) })).sort((a, b) => b.p - a.p || a.c.grid - b.c.grid);
    const lead = rows[0]; const leadLap = Math.min(T.laps, Math.floor(Math.max(0, lead.p)) + 1);
    return { rows, lead, leadLap };
  }, [T, t]);
  const neutral = D && state ? D.neutral.find((n) => state.leadLap >= n.from && state.leadLap <= n.to) : null;
  const pitting = (c, p) => { const k = Math.floor(p), f = p - k; return (c.pit.includes(k + 1) && f > 0.88) || (c.pit.includes(k) && k >= 1 && f < 0.06); };
  const seek = (e) => { setT(Math.max(0, Math.min(total, (e.nativeEvent.locationX / bw) * total))); };
  const finished = (c) => c.cum.length >= T.laps - 12 && /^(Finished|\+\d+ Laps?|Lapped)$/i.test(String(c.status || '')) || c.cum.length === T.laps;
  return (
    <Screen header={false}>
      <StatHeader title="Race replay" icon="play-circle" color={colors.accent} note="Watch a whole race on the real circuit. Every car moves at the pace of its official lap times, so gaps, pit stops and safety cars are the real ones." />
      <View style={{ gap: 8 }}>
        <Dropdown value={year} options={YEARS.map((y) => [y, String(y)])} onChange={(v) => { setYear(Number(v)); setRound(null); }} prefix="Season" />
        {done.length ? <Dropdown value={round || done[done.length - 1].round} options={done.map((r) => [r.round, `R${r.round} · ${r.raceName.replace(' Grand Prix', '')}`])} onChange={(v) => setRound(Number(v))} prefix="Race" /> : null}
      </View>
      {(sch.loading || data.loading) && <Skeleton rows={4} />}
      {sch.error && <ErrorNote error={sch.error} onRetry={sch.reload} />}
      {data.error && <ErrorNote error={data.error} onRetry={data.reload} />}
      {data.v && data.v.none ? <Card><Note>Lap timing for this race is not available yet. It is published after the race and can take a few hours.</Note></Card> : null}
      {T && state ? (<>
        <View style={{ borderRadius: 22, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, padding: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 }}>
            <Text style={{ flex: 1, color: colors.fg, fontSize: 16, fontWeight: '800' }}>{t <= 0 ? 'Lights out · the grid' : t >= total ? 'Chequered flag' : `Lap ${state.leadLap} of ${T.laps}`}</Text>
            {neutral ? <View style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 99, backgroundColor: alpha(colors.gold, 0.2), borderWidth: 1, borderColor: alpha(colors.gold, 0.6) }}><Text style={{ color: colors.gold, fontWeight: '800', fontSize: 12 }}>{neutral.kind === 'VSC' ? 'VIRTUAL SAFETY CAR' : 'SAFETY CAR'}</Text></View> : null}
            <Text style={{ color: colors.muted, fontVariant: ['tabular-nums'], fontSize: 14 }}>{fmtT(t)}</Text>
          </View>
          {path ? (
            <Svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
              <Path d={path.d} stroke={alpha(colors.fg, 0.1)} strokeWidth={12} fill="none" strokeLinejoin="round" />
              <Path d={path.d} stroke={neutral ? colors.gold : alpha(colors.fg, 0.35)} strokeWidth={3} fill="none" strokeLinejoin="round" />
              <Line x1={path.start[0] - 6} y1={path.start[1]} x2={path.start[0] + 6} y2={path.start[1]} stroke={colors.fg} strokeWidth={3} strokeLinecap="round" />
              {[...state.rows].reverse().map(({ c, p }, i, arr) => { const [x, y] = path.at(p), pit = pitting(c, p), on = pick === c.id, out = p >= c.cum.length && !finished(c); if (out) return null;
                const rank = arr.length - 1 - i; return (<React.Fragment key={c.id}>
                  <Circle cx={x} cy={y} r={on ? 7.5 : rank < 3 ? 6 : 5} fill={pit ? 'transparent' : teamColor(c.teamId)} stroke={on ? colors.fg : pit ? teamColor(c.teamId) : 'rgba(0,0,0,0.5)'} strokeWidth={on || pit ? 2 : 1} opacity={pit ? 0.7 : 1} />
                  {rank < 3 || on ? <SvgText x={x + 9} y={y - 7} fill={colors.fg} fontSize={10} fontWeight="bold">{c.code}</SvgText> : null}
                </React.Fragment>); })}
            </Svg>) : <View style={{ height: 90, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: colors.muted, textAlign: 'center' }}>The track outline is not available for this race, so only the running order is shown.</Text></View>}
          <Pressable onLayout={(e) => setBw(e.nativeEvent.layout.width)} onPress={seek} accessibilityRole="adjustable" accessibilityLabel="Race time" style={{ paddingVertical: 10 }}>
            <View style={{ height: 8, borderRadius: 4, backgroundColor: alpha(colors.fg, 0.12), overflow: 'hidden' }}><View style={{ width: `${total ? (t / total) * 100 : 0}%`, height: 8, backgroundColor: colors.accent }} /></View>
            {D.neutral.map((n, i) => { const lapN = T.laps; return <View key={i} pointerEvents="none" style={{ position: 'absolute', top: 10, height: 8, left: `${((n.from - 1) / lapN) * 100}%`, width: `${Math.max(0.8, ((n.to - n.from + 1) / lapN) * 100)}%`, backgroundColor: alpha(colors.gold, 0.55), borderRadius: 4 }} />; })}
          </Pressable>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Press accessibilityLabel={play ? 'Pause' : 'Play'} onPress={() => { if (t >= total) setT(0); setPlay((p) => !p); }}><View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' }}><Ionicons name={play ? 'pause' : 'play'} size={22} color={colors.onAccent} /></View></Press>
            <Press accessibilityLabel="Back to the start" onPress={() => { setPlay(false); setT(0); }}><View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="play-skip-back" size={18} color={colors.fg} /></View></Press>
            <View style={{ flex: 1, flexDirection: 'row', gap: 6, justifyContent: 'flex-end' }}>
              {SPEEDS.map((s) => (<Pressable key={s} accessibilityRole="button" accessibilityState={{ selected: sp === s }} onPress={() => setSp(s)} style={{ paddingHorizontal: 9, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: sp === s ? colors.accent : colors.surface2 }}><Text style={{ color: sp === s ? colors.onAccent : colors.muted, fontWeight: '800', fontSize: 12 }}>{`${s}x`}</Text></Pressable>))}
            </View>
          </View>
        </View>
        <SectionLabel>{t <= 0 ? 'Starting grid' : 'Running order'}</SectionLabel>
        <View style={{ gap: 6 }}>
          {state.rows.map(({ c, p }, i) => { const out = p >= c.cum.length && !finished(c); const on = pick === c.id; const gap = i === 0 ? null : Math.max(0, t - timeAt(state.lead.c, Math.min(p, state.lead.c.cum.length)) ); const lapsDown = Math.floor(Math.max(0, state.lead.p - p));
            return (<Pressable key={c.id} accessibilityRole="button" accessibilityLabel={`${c.name}, position ${i + 1}`} onPress={() => setPick(on ? null : c.id)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 9, borderRadius: 14, backgroundColor: on ? alpha(teamColor(c.teamId), 0.18) : colors.card, borderWidth: 1, borderColor: on ? teamColor(c.teamId) : colors.line, opacity: out ? 0.5 : 1 }}>
              <Text style={{ width: 26, color: colors.fg, fontWeight: '800' }}>{i + 1}</Text>
              <View style={{ width: 4, height: 22, borderRadius: 2, backgroundColor: teamColor(c.teamId) }} />
              <Text style={{ flex: 1, color: colors.fg, fontWeight: '700' }} numberOfLines={1}>{c.name}</Text>
              {out ? <Text style={{ color: colors.accentText, fontWeight: '800', fontSize: 12 }}>OUT</Text> : pitting(c, p) ? <Text style={{ color: colors.gold, fontWeight: '800', fontSize: 12 }}>PIT</Text> : t > 0 && i > 0 ? <Text style={{ color: colors.muted, fontVariant: ['tabular-nums'], fontSize: 13 }}>{lapsDown >= 1 ? `+${lapsDown} lap${lapsDown > 1 ? 's' : ''}` : `+${gap.toFixed(1)}s`}</Text> : null}
            </Pressable>); })}
        </View>
        <Note>{`${race ? `${race.raceName} ${year}. ` : ''}Positions are worked out from the official lap times (Jolpica), so inside a lap a car is placed by its average pace. Hollow dots are cars in the pit lane, gold marks are safety car laps (OpenF1). Speeds are times faster than real time.`}</Note>
      </>) : null}
    </Screen>);
}
