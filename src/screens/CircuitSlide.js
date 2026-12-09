import React, { useEffect, useMemo, useState } from 'react';
import { View, Pressable, LayoutAnimation, useWindowDimensions } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import Screen, { Note } from '../components/Screen';
import { Text } from '../components/Text';
import { Btn } from '../components/FunBits';
import ShareResult from '../components/ShareResult';
import { GameHeader, ResultPanel } from '../components/GameKit';
import { colors, alpha } from '../theme';
import * as hap from '../lib/haptics';
import { kvGet, kvSet } from '../lib/kv';
import { useGameSave, useLeaveGuard } from '../lib/gameSave';
import { useAsync } from '../hooks/useAsync';
import { openf1Season, circuitKeyOf } from '../api/openf1';
import { useOutline } from '../lib/outlines';
import { fitOutline } from '../lib/corners';
import { circuitFor } from '../data/circuits';

// Circuit Slide: a sliding puzzle. The picture is the real outline of a Formula 1 circuit cut into tiles, with one tile missing. Slide tiles into the gap to rebuild the track.
const solved = (n) => Array.from({ length: n * n }, (_, i) => i);
// A shuffle made only of legal slides, so every puzzle can be solved.
function shuffle(n) {
  const t = solved(n); let gap = n * n - 1, prev = -1;
  for (let k = 0; k < n * n * 24; k++) {
    const r = Math.floor(gap / n), c = gap % n, opts = [];
    if (r > 0) opts.push(gap - n); if (r < n - 1) opts.push(gap + n); if (c > 0) opts.push(gap - 1); if (c < n - 1) opts.push(gap + 1);
    const o = opts.filter((x) => x !== prev); const m = o[Math.floor(Math.random() * o.length)];
    t[gap] = t[m]; t[m] = n * n - 1; prev = gap; gap = m;
  }
  return gap === n * n - 1 && t.every((v, i) => v === i) ? shuffle(n) : t;
}
const SIZES = [[3, '3 x 3'], [4, '4 x 4']];
const fresh = (n = 3, key = null) => ({ n, key, tiles: shuffle(n), moves: 0, start: 0, end: 0, state: 'play', over: false });
export default function CircuitSlideScreen() {
  const [g, upd] = useGameSave('slide', () => fresh(3, null)); const { width } = useWindowDimensions();
  const [best, setBest] = useState({}); const [, tk] = useState(0);
  const season = useAsync(() => openf1Season(), []); const races = season.v || [];
  useEffect(() => { kvGet('slide:best', {}).then((b) => setBest(b || {})); }, []);
  // The track: the one saved with the game, or a random one from this season's calendar.
  const key = g && g.key; useEffect(() => { if (g && !g.key && races.length) upd({ key: circuitKeyOf(races[Math.floor(Math.random() * races.length)]) }); }, [g && g.key, races.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const pts = useOutline(key || null); const meeting = races.find((r) => circuitKeyOf(r) === key); const circuit = meeting ? circuitFor(meeting) : null;
  useEffect(() => { if (!g || g.state !== 'play' || !g.start) return undefined; const id = setInterval(() => tk((x) => x + 1), 1000); return () => clearInterval(id); }, [g && g.start, g && g.state]); // eslint-disable-line react-hooks/exhaustive-deps
  const playing = !!g && g.state === 'play' && g.moves > 0; useLeaveGuard(playing);
  const S = Math.min(width - 32, 360); const n = (g && g.n) || 3; const T = S / n;
  const art = useMemo(() => (pts && pts.length > 20 ? fitOutline(pts, S, S, 26).d : null), [pts, S]);
  if (!g || !g.tiles) return <Screen header={false}><Note>Loading…</Note></Screen>;
  const secs = g.start ? Math.floor(((g.end || Date.now()) - g.start) / 1000) : 0; const bk = `${n}`;
  const move = (i) => {
    if (g.state !== 'play') return; const gap = g.tiles.indexOf(n * n - 1); const r = Math.floor(i / n), c = i % n, gr = Math.floor(gap / n), gc = gap % n;
    if (Math.abs(r - gr) + Math.abs(c - gc) !== 1) return;
    const tiles = [...g.tiles]; tiles[gap] = tiles[i]; tiles[i] = n * n - 1; const moves = g.moves + 1; const start = g.start || Date.now(); hap.tap(); LayoutAnimation.configureNext(LayoutAnimation.create(140, 'easeInEaseOut', 'opacity'));
    const win = tiles.every((v, k) => v === k);
    if (win) { const end = Date.now(); hap.good(); upd({ tiles, moves, start, end, state: 'won', over: true }); const b = { ...best }; if (!b[bk] || moves < b[bk]) { b[bk] = moves; setBest(b); kvSet('slide:best', b); } } else upd({ tiles, moves, start });
  };
  const again = () => { const rk = races.length ? circuitKeyOf(races[Math.floor(Math.random() * races.length)]) : null; upd(fresh(n, rk)); };
  const resize = (m) => { if (m === n) return; upd({ ...fresh(m, g.key) }); };
  const done = g.state === 'won';
  return (
    <Screen header={false}>
      <GameHeader cat="puzzle" icon="extension-puzzle" title="Circuit slide" stats={[['Moves', String(g.moves)], ['Time', `${secs}s`], ['Best', best[bk] ? `${best[bk]}` : '—']]} hint="Slide the tiles into the gap to rebuild the circuit. Tap a tile next to the gap and it moves. The track is a real Formula 1 circuit. A finished picture shows its name. Your best is the fewest moves for each size." />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {SIZES.map(([m, l]) => (<Pressable key={m} accessibilityRole="button" accessibilityState={{ selected: n === m }} onPress={() => resize(m)} style={{ flex: 1, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: n === m ? colors.accent : colors.surface2 }}><Text style={{ color: n === m ? colors.onAccent : colors.muted, fontWeight: '800' }}>{l}</Text></Pressable>))}
      </View>
      <View style={{ alignSelf: 'center', width: S, height: S, borderRadius: 18, overflow: 'hidden', backgroundColor: alpha('#000', 0.35), borderWidth: 1, borderColor: colors.line }}>
        {!art ? <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: colors.muted }}>Loading the track…</Text></View> : g.tiles.map((v, i) => {
          if (v === n * n - 1 && !done) return null; const r = Math.floor(i / n), c = i % n, sr = Math.floor(v / n), sc = v % n;
          return (<Pressable key={v} accessibilityRole="button" accessibilityLabel={`Tile ${v + 1}`} onPress={() => move(i)} style={{ position: 'absolute', left: c * T, top: r * T, width: T, height: T, padding: 1.5 }}>
            <View style={{ flex: 1, borderRadius: 12, overflow: 'hidden', backgroundColor: colors.surface, borderWidth: 1, borderColor: done ? alpha(colors.good, 0.7) : colors.line }}>
              <Svg width={T - 3} height={T - 3} viewBox={`${sc * T} ${sr * T} ${T} ${T}`}>
                <Path d={art} stroke={alpha(colors.fg, 0.12)} strokeWidth={12} fill="none" strokeLinejoin="round" />
                <Path d={art} stroke={colors.accent} strokeWidth={3.5} fill="none" strokeLinejoin="round" strokeLinecap="round" />
              </Svg>
              <Text style={{ position: 'absolute', left: 6, top: 3, color: alpha(colors.fg, 0.45), fontSize: 11, fontWeight: '800' }}>{v + 1}</Text>
            </View>
          </Pressable>); })}
      </View>
      {done ? <ShareResult text={`F1 Companion circuit slide: ${circuit ? circuit.name : 'a real circuit'} rebuilt in ${g.moves} moves (${secs}s)`}><ResultPanel cat="puzzle" win icon="checkmark-done" kicker="Track rebuilt" big={circuit ? circuit.name : 'Circuit complete'} sub={`${g.moves} moves · ${secs}s`} best={best[bk] ? `Best ${best[bk]} moves` : undefined} /></ShareResult> : null}
      {done ? <Btn tone="solid" icon="refresh" onPress={again}>New circuit</Btn> : <Btn icon="shuffle" onPress={again}>Shuffle a new track</Btn>}
      <Note>{circuit && !done ? 'Which circuit is it? You find out when it is finished.' : ''}</Note>
    </Screen>);
}
