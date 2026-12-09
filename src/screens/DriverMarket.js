import React, { useMemo } from 'react';
import { View, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text } from '../components/Text';
import Skeleton from '../components/Skeleton';
import Screen, { Card, Eyebrow, Note, ErrorNote } from '../components/Screen';
import Reveal from '../components/Reveal';
import { HeadShot } from '../components/Shared';
import { StatHeader } from '../components/StatRows';
import { useAsync } from '../hooks/useAsync';
import { entryList, lineups } from '../api/jolpica';
import { YEAR, NEXT_YEAR } from '../api/openf1';
import { colors, alpha, teamColor } from '../theme';

const ID_FIX = { arvid_lindblad: 'lindblad' };
const norm = (id) => ID_FIX[id] || id;
// Who changes seat between this season and the next. Built from the real current line-ups and the next season's entry list, so it follows the data by itself.
export default function DriverMarketScreen({ navigation }) {
  const now = useAsync(() => lineups(YEAR), []); const next = useAsync(() => entryList(NEXT_YEAR), []);
  const M = useMemo(() => {
    if (!now.v || !next.v) return null;
    const cur = {}; Object.entries(now.v).forEach(([t, l]) => l.forEach((d) => { cur[norm(d.driverId)] = { ...d, driverId: norm(d.driverId), from: t, fromName: d.team || t }; }));
    const nxt = {}; next.v.forEach((t) => t.drivers.forEach((d) => { nxt[norm(d.driverId)] = { ...d, driverId: norm(d.driverId), to: t.teamId, toName: t.name }; }));
    const moves = [], stay = [], fresh = [], out = [];
    Object.keys(nxt).forEach((id) => { const a = cur[id], b = nxt[id]; if (!a) fresh.push(b); else if (a.from !== b.to) moves.push({ ...b, from: a.from, fromName: a.fromName }); else stay.push(b); });
    Object.keys(cur).forEach((id) => { if (!nxt[id]) out.push(cur[id]); });
    return { moves, stay, fresh, out, teams: next.v.length, full: next.v.every((t) => t.drivers.length >= 2) };
  }, [now.v, next.v]);
  const open = (d, tid) => navigation.navigate('Driver', { driverId: d.driverId, name: d.name, first: d.first, last: d.last, teamId: tid });
  const Row = ({ d, tid, left, right, color, i }) => (
    <Reveal index={Math.min(i, 6)}>
      <Pressable accessibilityRole="button" onPress={() => open(d, tid)} style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 16, backgroundColor: colors.card, borderWidth: 1, borderColor: alpha(color, 0.45), opacity: pressed ? 0.85 : 1 }]}>
        <HeadShot id={d.driverId} size={42} color={color} round />
        <View style={{ flex: 1 }}>
          <Text style={{ color: colors.fg, fontSize: 17, fontWeight: '800' }} numberOfLines={1}>{d.name}</Text>
          <Text style={{ color: colors.muted, fontSize: 13 }} numberOfLines={1}>{left}</Text>
        </View>
        <Text style={{ color, fontSize: 14, fontWeight: '800', maxWidth: 130 }} numberOfLines={1}>{right}</Text>
        <Ionicons name="chevron-forward" size={16} color={colors.muted} />
      </Pressable>
    </Reveal>);
  return (
    <Screen header={false}>
      <StatHeader title={`Driver market ${NEXT_YEAR}`} icon="swap-horizontal" color={colors.good} note={`Who moves, who arrives and who leaves between ${YEAR} and ${NEXT_YEAR}. It reads this season's real line-ups and the ${NEXT_YEAR} entry list, so it updates by itself as seats are confirmed.`} />
      {(now.loading || next.loading) && <Skeleton rows={4} />}
      {now.error && <ErrorNote error={now.error} onRetry={now.reload} />}
      {next.error && <ErrorNote error={next.error} onRetry={next.reload} />}
      {M ? (<>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {[['MOVING', M.moves.length, colors.gold], ['NEW', M.fresh.length, colors.good], ['LEAVING', M.out.length, colors.red]].map(([k, v, c]) => (
            <View key={k} style={{ flex: 1, borderRadius: 18, padding: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line }}><Text style={{ color: c, fontSize: 26, fontWeight: '900' }}>{v}</Text><Text style={{ color: colors.muted, fontSize: 10, letterSpacing: 1.5, fontWeight: '700' }}>{k}</Text></View>))}
        </View>
        {M.moves.length ? <><Eyebrow>Changing team</Eyebrow>{M.moves.map((d, i) => <Row key={d.driverId} i={i} d={d} tid={d.to} color={teamColor(d.to)} left={`from ${d.fromName}`} right={`to ${d.toName}`} />)}</> : null}
        {M.fresh.length ? <><Eyebrow>New to the grid</Eyebrow>{M.fresh.map((d, i) => <Row key={d.driverId} i={i} d={d} tid={d.to} color={teamColor(d.to)} left="not in this season's race line-ups" right={d.toName} />)}</> : null}
        {M.out.length ? <><Eyebrow>Not on the next grid</Eyebrow>{M.out.map((d, i) => <Row key={d.driverId} i={i} d={d} tid={d.from} color={colors.muted} left={`raced for ${d.fromName}`} right="no seat listed" />)}</> : null}
        <Eyebrow>Staying put</Eyebrow>
        {M.stay.map((d, i) => <Row key={d.driverId} i={i} d={d} tid={d.to} color={teamColor(d.to)} left="same team" right={d.toName} />)}
        {!M.full ? <Card><Note>Some teams have not named both drivers yet, so people may show as leaving only because a seat is still open.</Note></Card> : null}
        <Note>Contract lengths are not published by the teams in any data feed, so none are shown rather than guessed. A driver "leaving" only means they are not on the next entry list yet.</Note>
      </>) : null}
    </Screen>);
}
