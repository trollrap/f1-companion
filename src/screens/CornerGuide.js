import React, { useMemo, useState, useEffect } from 'react';
import { View, Pressable, useWindowDimensions } from 'react-native';
import Svg, { Path, Circle, Text as SvgText, Line } from 'react-native-svg';
import { Text } from '../components/Text';
import Screen, { Card, Eyebrow, Note, ErrorNote } from '../components/Screen';
import Skeleton from '../components/Skeleton';
import Dropdown from '../components/Dropdown';
import { StatHeader } from '../components/StatRows';
import { useAsync } from '../hooks/useAsync';
import { openf1Season, fetchOutline, circuitKeyOf } from '../api/openf1';
import { circuitFor } from '../data/circuits';
import { fitOutline, analyseCorners } from '../lib/corners';
import { colors, alpha } from '../theme';

const KIND = { slow: colors.red, medium: colors.gold, fast: colors.good };
export const circuitFacts = (c) => {
  const get = (k) => { const e = c && c.stats.find((x) => x[0] === k); return e ? e[1] : null; };
  const len = parseFloat(String(get('Lap length') || '').replace(',', '.')); const turns = parseInt(get('Turns'), 10);
  return { lengthM: Number.isFinite(len) ? Math.round(len * 1000) : null, turns: Number.isFinite(turns) ? turns : null };
};
// Corner-by-corner guide drawn on the circuit's real outline.
export function CornerGuide({ pts, circuit }) {
  const { width } = useWindowDimensions(); const W = Math.min(width - 32, 520), H = Math.round(W * 0.72);
  const facts = circuitFacts(circuit);
  const A = useMemo(() => { try { const f = fitOutline(pts, W, H, 22); const a = analyseCorners(f.P, facts.lengthM, facts.turns); return a ? { ...a, d: f.d, start: f.P[0] } : null; } catch { return null; } }, [pts, W, H, facts.lengthM, facts.turns]);
  const [sel, setSel] = useState(null); useEffect(() => setSel(null), [pts]);
  if (!A) return <Card><Note>The corners could not be worked out from this outline.</Note></Card>;
  const c = A.corners.find((x) => x.n === sel); const match = facts.turns != null && facts.turns === A.corners.length;
  const longest = A.straights[0];
  return (
    <View style={{ gap: 12 }}>
      <View style={{ borderRadius: 22, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, padding: 12 }}>
        <Svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
          <Path d={A.d} stroke={alpha(colors.fg, 0.1)} strokeWidth={12} fill="none" strokeLinejoin="round" />
          <Path d={A.d} stroke={alpha(colors.fg, 0.35)} strokeWidth={3} fill="none" strokeLinejoin="round" />
          <Line x1={A.start[0] - 6} y1={A.start[1]} x2={A.start[0] + 6} y2={A.start[1]} stroke={colors.fg} strokeWidth={3} strokeLinecap="round" />
          {A.corners.map((k) => (<React.Fragment key={k.n}>
            <Circle cx={k.x} cy={k.y} r={sel === k.n ? 12 : 9.5} fill={alpha(KIND[k.kind], sel === k.n ? 1 : 0.85)} stroke={sel === k.n ? colors.fg : 'rgba(0,0,0,0.45)'} strokeWidth={sel === k.n ? 2 : 1} onPress={() => setSel(sel === k.n ? null : k.n)} />
            <SvgText x={k.x} y={k.y + 3.6} fill="#0D0F13" fontSize={k.n > 9 ? 9.5 : 11} fontWeight="bold" textAnchor="middle" onPress={() => setSel(sel === k.n ? null : k.n)}>{k.n}</SvgText>
          </React.Fragment>))}
        </Svg>
        <View style={{ flexDirection: 'row', gap: 14, justifyContent: 'center', marginTop: 4 }}>
          {[['slow', 'Slow'], ['medium', 'Medium'], ['fast', 'Fast']].map(([k, l]) => (<View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: KIND[k] }} /><Text style={{ color: colors.muted, fontSize: 12 }}>{l}</Text></View>))}
        </View>
      </View>
      {c ? (
        <Card>
          <Text style={{ color: colors.fg, fontSize: 22, fontWeight: '900' }}>{`Turn ${c.n}`}</Text>
          <Text style={{ color: KIND[c.kind], fontSize: 15, fontWeight: '800', marginTop: 2 }}>{`${c.kind.toUpperCase()} ${c.dir.toUpperCase()}-HANDER`}</Text>
          <Text style={{ color: colors.fg, fontSize: 15, marginTop: 8, lineHeight: 22 }}>{`Turns the car about ${Math.round(c.a)} degrees to the ${c.dir}, over roughly ${Math.round(c.lenM)} m, with an average radius near ${Math.round(c.radius)} m. It starts about ${c.atM} m after the start line${A.known ? '' : ' (estimated lap length)'}.`}</Text>
        </Card>) : <Note>Tap a numbered corner on the map for its details.</Note>}
      <Card>
        <Eyebrow>{`${A.corners.length} corners found`}</Eyebrow>
        {match ? <Text style={{ color: colors.good, fontSize: 13, fontWeight: '700', marginTop: 6 }}>{`Matches the official count of ${facts.turns} turns, so the numbers should be the official ones.`}</Text>
          : facts.turns != null ? <Text style={{ color: colors.gold, fontSize: 13, fontWeight: '700', marginTop: 6 }}>{`The official count is ${facts.turns} turns, so the numbers here can differ from the official ones (linked or flat-out bends are counted differently).`}</Text> : null}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
          {A.corners.map((k) => (<Pressable key={k.n} accessibilityRole="button" accessibilityLabel={`Turn ${k.n}, ${k.kind} ${k.dir}`} onPress={() => setSel(sel === k.n ? null : k.n)} style={{ width: 46, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: alpha(KIND[k.kind], sel === k.n ? 0.4 : 0.15), borderWidth: 1, borderColor: alpha(KIND[k.kind], 0.6) }}>
            <Text style={{ color: colors.fg, fontWeight: '800', fontSize: 15 }}>{k.n}</Text></Pressable>))}
        </View>
      </Card>
      {longest ? (
        <Card>
          <Eyebrow>Longest straights</Eyebrow>
          {A.straights.slice(0, 3).map((s, i) => (<View key={`${s.from}-${s.to}`} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderTopWidth: i ? 1 : 0, borderTopColor: colors.line }}>
            <Text style={{ flex: 1, color: colors.fg, fontSize: 15, fontWeight: '700' }}>{s.from > s.to ? `Start line straight (Turn ${s.from} to Turn ${s.to})` : `Turn ${s.from} to Turn ${s.to}`}</Text>
            <Text style={{ color: colors.accentText, fontSize: 16, fontWeight: '800' }}>{`${s.lenM} m`}</Text></View>))}
        </Card>) : null}
      <Note>Found from the shape of one real lap of the circuit, so the bends are real. Speeds, gears and DRS zones are not shown because they are not part of that data. Slow is a radius under 70 m, medium under 170 m, fast above.</Note>
    </View>);
}
// The same guide as a page of its own with a circuit picker (this season's calendar).
export default function CornerGuideScreen({ route }) {
  const rp = route?.params || {}; const [key, setKey] = useState(rp.meeting_key || null);
  const season = useAsync(() => openf1Season(), []); const races = season.v || [];
  useEffect(() => { if (races.length && !key) setKey(races[0].meeting_key); }, [races.length]);
  const m = races.find((x) => x.meeting_key === key); const c = m ? circuitFor(m) : null;
  const out = useAsync(() => (m ? fetchOutline(circuitKeyOf(m)) : Promise.resolve(null)), [key, races.length]);
  return (
    <Screen header={false}>
      <StatHeader title="Corner guide" icon="trail-sign" color={colors.good} note="Every bend of a circuit on its real outline: numbered from the start line, left or right, slow, medium or fast." />
      {season.error && <ErrorNote error={season.error} onRetry={season.reload} />}
      {races.length ? <Dropdown value={key || races[0].meeting_key} options={races.map((r) => [r.meeting_key, `${r.circuit_short_name} · ${r.meeting_name.replace(' Grand Prix', '')}`])} onChange={(v) => setKey(Number(v))} prefix="Circuit" /> : season.loading ? <Skeleton rows={2} /> : null}
      {out.loading && m ? <Skeleton rows={3} /> : null}
      {out.v && out.v.length > 20 ? <CornerGuide pts={out.v} circuit={c} /> : !out.loading && m ? <Card><Note>The track outline is not available for this circuit yet.</Note></Card> : null}
    </Screen>);
}
