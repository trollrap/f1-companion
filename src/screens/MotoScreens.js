import React, { useMemo, useState } from 'react';
import { View, Pressable, StyleSheet, ScrollView, Image } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TintCtx } from '../lib/tint';
import CountUp from '../components/CountUp';
import HomeBtn from '../components/HomeBtn';
import { usePrefs } from '../hooks/usePrefs';
import { Ionicons } from '@expo/vector-icons';
import Skeleton from '../components/Skeleton';
import { Text } from '../components/Text';
import Screen, { Card, Eyebrow, Note, ErrorNote } from '../components/Screen';
import Dropdown from '../components/Dropdown';
import SeasonSwitch from '../components/SeasonSwitch';
import Grad from '../components/Grad';
import Press from '../components/Press';
import MotoBadge from '../components/MotoBadge';
import RiderPic from '../components/RiderPic';
import { useRiderWebPhoto } from '../lib/riderWeb';
import { Pill } from '../components/Badge';
import { Segmented, Countdown, ResultLine, HeadShot } from '../components/Shared';
import MotoPodium from '../components/MotoPodium';
import SeasonEnd from '../components/SeasonEnd';
import { driverPhoto } from '../lib/media';
import { riderKey } from '../lib/motoKey';
import { targetOf } from './HomeScreen';
import { hm, dayName } from '../lib/time';
import { useAsync } from '../hooks/useAsync';
import { useNow } from '../hooks/useSeason';
import { seasons, events, categories, sessions, classification, standings, lastRace, flagOf, mgDate, groupStandings, winnersByEvent, alertName, alertSessions, riderSeason, riderIndex, teamSeason, bikeColor, mainRiders } from '../api/motogp';
import { up } from '../lib/i18n';
import { useMotoFavs } from '../hooks/useMotoFavs';
import { StarButton } from '../components/Shared';
import { SearchBox } from './CompareScreen';
import { matches } from '../lib/search';
import { colors, alpha, teamColor } from '../theme';

// Picks the season (default: the one the service marks as current) and the class (MotoGP, Moto2, Moto3) used by every MotoGP screen.
export function useMoto(initialYear) {
  const ss = useAsync(() => seasons(), []);
  const [pick, setPick] = useState(initialYear || null);
  const cur = ss.v?.find((s) => s.current) || ss.v?.[0];
  const season = ss.v?.find((s) => s.year === pick) || cur || null;
  return { ss, season, years: (ss.v || []).map((s) => s.year), setYear: setPick, isCur: !!season && season.id === cur?.id };
}
const Row = ({ r, index, onPress, fav }) => (
  <Pressable onPress={onPress} disabled={!onPress} style={({ pressed }) => [s.row, fav && { borderLeftWidth: 3, borderLeftColor: colors.gold, paddingLeft: 8 }, pressed && { opacity: 0.7 }]}>
    <View style={[s.pos, r.position === 1 && { backgroundColor: alpha(colors.gold, 0.2), borderColor: colors.gold }]}><Text style={s.posT}>{r.position ?? '–'}</Text></View>
    {r.riderId && r.name ? (driverPhoto(riderKey(r.name)) ? <HeadShot id={riderKey(r.name)} size={36} color={bikeColor(r.bike, r.team, colors.muted)} /> : <View style={{ width: 36, height: 36, borderRadius: 18, overflow: 'hidden', backgroundColor: alpha(bikeColor(r.bike, r.team, colors.muted), 0.3) }}><RiderPic name={r.name} style={{ width: 36, height: 36 }} /></View>) : null}
    <View style={{ flex: 1 }}>
      <Text style={s.name} numberOfLines={1}>{r.name || '—'}</Text>
      <Text style={s.sub} numberOfLines={1}>{[r.number != null ? `#${r.number}` : null, r.team, r.bike].filter(Boolean).join(' · ')}</Text>
    </View>
    <View style={{ alignItems: 'flex-end' }}>{r.right ? <Text style={s.right}>{r.right}</Text> : null}{r.rightSub ? <Text style={s.sub}>{r.rightSub}</Text> : null}</View>
  </Pressable>
);
const raceRight = (r) => ({ right: r.position === 1 ? r.time || '' : r.gap ? `+${String(r.gap).replace(/^\+/, '')}` : r.status || '', rightSub: r.points != null && r.points !== '' ? `${r.points} pts` : '' });

// The Home is built exactly like the F1 Home: next race card, last race, your riders, statistics, rivalry, standings, explore.
const RIV = ({ r, win, wins }) => (<View style={{ flex: 1, alignItems: 'center' }}><Text style={{ color: colors.muted, fontSize: 12, fontWeight: '700' }} numberOfLines={1}>{r.last || r.name}</Text><Text style={{ color: win ? colors.gold : colors.fg, fontSize: 34, fontWeight: '800' }}>{r.points}</Text><Text style={{ color: colors.muted, fontSize: 12 }}>{`P${r.position}${wins != null ? ` · ${wins} win${wins === 1 ? '' : 's'}` : ''}`}</Text></View>);
const splitName = (r) => ({ first: r.first || (r.name || '').split(' ')[0] || '', last: r.last || (r.name || '').split(' ').slice(1).join(' ') || r.name || '' });
export function MotoHome({ navigation }) {
  const openRider = (r) => navigation.navigate('MotoRider', { rider: (stRef.current || []).find((x) => x.riderId === r.riderId) || r, season: mRef.current });
  const stRef = React.useRef(null), mRef = React.useRef(null);
  const mf = useMotoFavs(); const m = useMoto(); const now = useNow(1000);
  const cats = useAsync(() => (m.season ? categories(m.season.id) : Promise.resolve(null)), [m.season?.id]);
  const st = useAsync(() => (m.season && cats.v?.[0] ? standings(m.season.id, cats.v[0].id) : Promise.resolve(null)), [m.season?.id, cats.v?.[0]?.id]);
  const evs = useAsync(() => (m.season ? events(m.season.id, m.season.year) : Promise.resolve(null)), [m.season?.id]);
  stRef.current = st.v; mRef.current = m.season;
  const last = useAsync(() => (m.season ? lastRace(m.season.id, m.season.year) : Promise.resolve(null)), [m.season?.id]);
  const next = evs.v?.find((e) => Date.parse(e.end) >= now) || null; const live = next && now >= Date.parse(next.start);
  const sess = useAsync(() => (next && m.season ? alertSessions(next, m.season.id).catch(() => []) : Promise.resolve([])), [next?.id]);
  const over = !!evs.v && evs.v.length > 0 && !next; const rows = st.v || [];
  const favRows = mf.ids.map((id) => rows.find((r) => r.riderId === id)).filter(Boolean); const pair = favRows.length >= 2 ? [favRows[0], favRows[1]] : null;
  const wins = useAsync(() => (m.season && (over || pair) ? winnersByEvent(m.season.id, m.season.year) : Promise.resolve(null)), [m.season?.id, over, pair?.[0]?.riderId, pair?.[1]?.riderId]);
  const winCount = (r) => (wins.v ? Object.values(wins.v).filter((w) => w.name === r.name).length : null);
  const t = next ? targetOf({ date_start: next.start }, sess.v || [], now) : null; const lastRows = last.v?.rows || [];
  const countdown = (() => { if (!t) return null; let sec = Math.max(0, Math.floor((t.target - now) / 1000)); const dd = Math.floor(sec / 86400); sec %= 86400; const hh = Math.floor(sec / 3600); sec %= 3600; const mm = Math.floor(sec / 60); return [[dd, 'DAYS'], [hh, 'HOURS'], [mm, 'MIN']]; })();
  const champ = rows[0], teamC = groupStandings(rows, 'team')[0], bikeC = groupStandings(rows, 'bike')[0];
  return (
    <Screen>
      {(m.ss.loading || evs.loading) && <Skeleton rows={3} />}
      {m.ss.error && <ErrorNote error={m.ss.error} onRetry={m.ss.reload} />}
      {evs.error && <ErrorNote error={evs.error} onRetry={evs.reload} />}
      {next && (
        <Pressable onPress={() => navigation.navigate('MotoEvent', { event: next, season: m.season })} style={({ pressed }) => pressed && { transform: [{ scale: 0.99 }] }}>
          <Grad color={colors.accent} from={0.3} to={0.02} radius={28} border={0.4} style={{ padding: 20 }}>
            <Text style={{ color: colors.fg, fontSize: 14, fontWeight: '900', letterSpacing: 2, textAlign: 'center' }}>{`${live ? 'RACE WEEKEND' : 'NEXT RACE'} • ROUND ${next.round}`}</Text>
            <Text style={{ color: colors.fg, fontSize: 28, fontWeight: '800', lineHeight: 32, marginTop: 8, textAlign: 'center' }}>{next.name}</Text>
            <Text style={{ color: colors.muted, fontSize: 13, marginTop: 3, textAlign: 'center' }} numberOfLines={1}>{[next.circuit, mgDate(next)].filter(Boolean).join(' · ')}</Text>
            <Text style={{ color: colors.muted, fontSize: 10, letterSpacing: 1.6, marginTop: 14, textAlign: 'center' }}>{up(t.label)}</Text>
            <View style={{ flexDirection: 'row', gap: 12, marginTop: 8 }} accessibilityRole="timer">
              {countdown.map(([v, l]) => (
                <View key={l} style={{ flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 16, backgroundColor: 'rgba(0,0,0,0.3)' }}>
                  <Text style={{ color: colors.fg, fontSize: 30, fontWeight: '800', lineHeight: 34 }}>{String(v).padStart(2, '0')}</Text>
                  <Text style={{ color: colors.muted, fontSize: 10, letterSpacing: 1.5 }}>{l}</Text>
                </View>))}
            </View>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
              <Pressable onPress={() => navigation.navigate('MotoEvent', { event: next, season: m.season })} accessibilityRole="button" style={({ pressed }) => [{ flex: 1, alignItems: 'center', paddingVertical: 12, borderRadius: 14, backgroundColor: colors.accent }, pressed && { opacity: 0.85 }]}><Text style={{ color: colors.onAccent, fontWeight: '800', fontSize: 15 }}>Open weekend</Text></Pressable>
              <Pressable onPress={() => navigation.navigate('Calendar')} accessibilityLabel="Calendar" style={({ pressed }) => [{ paddingHorizontal: 16, justifyContent: 'center', borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.08)' }, pressed && { opacity: 0.7 }]}><Text style={{ color: colors.fg, fontWeight: '700', fontSize: 15 }}>Calendar</Text></Pressable>
              <Pressable onPress={() => navigation.navigate('AlertsInbox')} accessibilityLabel="Alerts" style={({ pressed }) => [{ width: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.08)' }, pressed && { opacity: 0.7 }]}><Ionicons name="notifications-outline" size={19} color={colors.fg} /></Pressable>
            </View>
          </Grad>
        </Pressable>)}
      {over && (
        <SeasonEnd year={m.season.year} headId={champ && champ.name ? riderKey(champ.name) : null} headColor={champ ? bikeColor(champ.bike, champ.team, colors.accent) : null} title={`${cats.v?.[0]?.name || 'MotoGP'} champion`} champion={champ ? { name: champ.name, sub: [champ.team, `${champ.points} pts`].filter(Boolean).join(' · ') } : null}
          tiles={champ ? [[evs.v.length, 'RACES'], [winCount(champ) ?? '–', 'WINS'], [rows[1] ? `+${champ.points - rows[1].points}` : '–', 'MARGIN']] : []}
          second={teamC || bikeC ? { label: bikeC ? 'MANUFACTURER' : 'TEAM', text: `${(bikeC || teamC).name} · ${(bikeC || teamC).points} pts` } : null}
          teaser="See you at the first race of next season" buttons={[{ label: 'Final standings', primary: true, onPress: () => navigation.navigate('Standings') }, { label: 'Statistics', onPress: () => navigation.navigate('MotoStats') }]} />)}
      {evs.v && !evs.v.length && <Card><Note>The calendar for this season is not published yet.</Note></Card>}
      {last.loading && <Skeleton rows={3} />}
      {last.v?.pending ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: 16, backgroundColor: colors.surface2, borderWidth: 1, borderColor: colors.line }}>
          <Ionicons name="time-outline" size={22} color={colors.gold} />
          <View style={{ flex: 1 }}><Text style={{ color: colors.fg, fontWeight: '800', fontSize: 15 }}>{`${last.v.pending.short || last.v.pending.name} pending`}</Text><Text style={{ color: colors.muted, fontSize: 13 }}>The race is over. The result appears here as soon as it is published.</Text></View>
        </View>) : null}
      {last.v && last.v.rows.length > 0 && (
        <View>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}><Text style={{ color: colors.fg, fontSize: 18, fontWeight: '800' }}>{`Last race · ${last.v.event.short || last.v.event.name}`}</Text><Pressable onPress={() => navigation.navigate('MotoEvent', { event: last.v.event, season: m.season })} hitSlop={10}><Text style={{ color: colors.accentText, fontSize: 14, fontWeight: '700' }}>Full result</Text></Pressable></View>
          {lastRows.length >= 3 ? <MotoPodium rows={lastRows} onOpen={openRider} /> : <View style={{ marginTop: 8 }}>{lastRows.map((r, i) => <Row key={i} r={{ ...r, ...raceRight(r) }} onPress={r.riderId ? () => openRider(r) : undefined} />)}</View>}
        </View>)}
      {favRows.length > 0 && (
        <View>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text style={{ color: colors.fg, fontSize: 18, fontWeight: '800' }}>Your riders</Text>
            <Pressable onPress={() => navigation.navigate('Paddock')} hitSlop={10} accessibilityRole="button" accessibilityLabel="Edit favourites"><Text style={{ color: colors.accentText, fontSize: 13, fontWeight: '700' }}>Edit</Text></Pressable>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingTop: 10 }}>
            {favRows.map((r) => { const col = bikeColor(r.bike, r.team, teamColor(r.team)), x = lastRows.find((q) => q.riderId === r.riderId), n = splitName(r); return (
              <Pressable key={r.riderId} onPress={() => navigation.navigate('MotoRider', { rider: r, season: m.season })} style={({ pressed }) => pressed && { opacity: 0.85, transform: [{ scale: 0.98 }] }}>
                <Grad color={col} from={0.6} to={0.08} radius={16} style={{ width: 176, height: 150, overflow: 'hidden' }}>
                  <RiderPic name={r.name} style={{ position: 'absolute', right: -14, bottom: -6, width: 150, height: 150 }} webStyle={{ right: 0, bottom: 0, width: 126, height: 126 }} fallback={r.number != null ? <Text style={{ position: 'absolute', right: 8, bottom: -6, opacity: 0.4, fontFamily: 'display', fontWeight: '800', fontSize: 84, color: colors.onSoft }}>{r.number}</Text> : null} />
                  <LinearGradient pointerEvents="none" colors={[alpha(col, 0.92), alpha(col, 0.45), alpha(col, 0)]} locations={[0, 0.5, 1]} start={{ x: 0, y: 0.6 }} end={{ x: 1, y: 0.2 }} style={StyleSheet.absoluteFill} />
                  <LinearGradient pointerEvents="none" colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.72)', 'rgba(0,0,0,0.85)']} locations={[0, 0.6, 1]} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 104 }} />
                  <View style={{ flex: 1, padding: 12, justifyContent: 'space-between' }}>
                    <Text style={{ fontFamily: 'display', fontWeight: '800', fontSize: 30, color: colors.fg }}>P{r.position}</Text>
                    <View>
                      <Text style={{ color: colors.muted, fontSize: 11 }} numberOfLines={1}>{n.first}</Text>
                      <Text style={{ color: colors.fg, fontSize: 17, fontWeight: '700' }} numberOfLines={1}>{n.last}</Text>
                      <Text style={{ color: colors.onSoft, fontSize: 14 }}>{r.points} pts</Text>
                      {x ? <Text style={{ color: colors.onSoft, fontSize: 11 }} numberOfLines={1}>{`Last: ${x.position != null && Number.isFinite(Number(x.position)) ? `P${x.position}` : (x.status || 'Out')}`}</Text> : null}
                    </View>
                  </View>
                </Grad>
              </Pressable>); })}
          </ScrollView>
        </View>)}
      <Pressable onPress={() => navigation.navigate('MotoStats')} accessibilityLabel="Statistics, open" style={({ pressed }) => pressed && { opacity: 0.85, transform: [{ scale: 0.985 }] }}>
        <Grad color={colors.accent} from={0.4} to={0.08} radius={22} border style={{ padding: 18, flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: colors.cardB }}>
          <View style={{ width: 54, height: 54, borderRadius: 16, backgroundColor: alpha(colors.accent, 0.3), alignItems: 'center', justifyContent: 'center' }}><Ionicons name="stats-chart" size={28} color={colors.fg} /></View>
          <View style={{ flex: 1 }}><Text style={{ color: colors.fg, fontSize: 22, fontWeight: '800' }}>Statistics</Text><Text style={{ color: colors.onSoft, fontSize: 13 }} numberOfLines={2}>Season facts, winners, manufacturers and every rider since 1949</Text></View>
          <Ionicons name="chevron-forward" size={22} color={colors.fg} />
        </Grad>
      </Pressable>
      <Pressable onPress={() => navigation.navigate(pair ? 'Standings' : 'MotoRiderSearch')} style={({ pressed }) => pressed && { opacity: 0.88 }}>
        <Card>
          <Eyebrow>Your rivalry</Eyebrow>
          {pair ? (<>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }}>
              <RIV r={{ ...pair[0], last: splitName(pair[0]).last }} win={pair[0].points > pair[1].points} wins={winCount(pair[0])} /><Text style={{ color: colors.muted, fontWeight: '800' }}>vs</Text><RIV r={{ ...pair[1], last: splitName(pair[1]).last }} win={pair[1].points > pair[0].points} wins={winCount(pair[1])} />
            </View>
            <Text style={{ color: colors.fg, fontSize: 14, textAlign: 'center', marginTop: 6 }}>{pair[0].points === pair[1].points ? 'Level on points' : `${splitName(pair[0].points > pair[1].points ? pair[0] : pair[1]).last} leads by ${Math.abs(pair[0].points - pair[1].points)} point${Math.abs(pair[0].points - pair[1].points) === 1 ? '' : 's'}`}</Text>
          </>) : <Text style={{ color: colors.muted, fontSize: 14, marginTop: 6 }}>Star two riders (the star on a rider page) and they face each other here. Tap to find a rider.</Text>}
        </Card>
      </Pressable>
      {rows.length > 0 && (
        <Card onPress={() => navigation.navigate('Standings')}>
          <Eyebrow right="Full standings">{`${cats.v?.[0]?.name || 'MotoGP'} standings`}</Eyebrow>
          <View style={{ marginTop: 6 }}>{rows.slice(0, 5).map((r, i) => { const n = splitName(r); return <ResultLine key={r.riderId || i} pos={r.position} first={n.first} last={n.last} color={bikeColor(r.bike, r.team, teamColor(r.team))} photoId={riderKey(r.name)} fav={mf.has(r.riderId)} right={String(r.points)} sub={i > 0 ? `−${rows[0].points - r.points}` : 'Leader'} />; })}</View>
        </Card>)}
      <View>
        <Text style={{ color: colors.fg, fontSize: 18, fontWeight: '800' }}>Explore</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingTop: 10 }}>
          {[['MotoRiderSearch', 'Find a rider', 'search', 'Every rider since 1949', colors.red], ['MotoStats', 'Season facts', 'stats-chart', 'Winners and manufacturers', colors.gold], ['Calendar', 'Calendar', 'calendar', 'Races and winners', colors.good], ['Paddock', 'Paddock', 'people', 'Riders and teams', colors.accent], ['Standings', 'Standings', 'trophy', 'Riders, teams, constructors', colors.red]].map(([route, title, icon, sub, c]) => (
            <Pressable key={route} onPress={() => navigation.navigate(route)} style={({ pressed }) => pressed && { opacity: 0.8, transform: [{ scale: 0.98 }] }}>
              <Grad color={c} from={0.5} to={0.06} radius={16} style={{ width: 168, height: 112, padding: 12, justifyContent: 'space-between' }}>
                <Ionicons name={icon} size={26} color={c} />
                <View><Text style={{ color: colors.fg, fontSize: 18, fontWeight: '800' }}>{title}</Text><Text style={{ color: colors.onSoft, fontSize: 12 }} numberOfLines={2}>{sub}</Text></View>
              </Grad>
            </Pressable>))}
        </ScrollView>
      </View>
    </Screen>
  );
}

const fin1 = (r) => (r && Number.isFinite(Number(r.position)) && r.position != null ? Number(r.position) : null);
// Rider page, laid out like the F1 driver page: tall hero with the photo, three tiles, tabs, last-five bars, team card, race cards.
export function MotoRider({ route, navigation }) {
  const { rider, season } = route.params; const mf = useMotoFavs(); const insTop = useSafeAreaInsets().top; const [tab, setTab] = useState('season'); const [all, setAll] = useState(false); const [busy, setBusy] = useState(false);
  React.useEffect(() => { navigation.setOptions({ headerTransparent: true, headerTitle: '', headerStyle: { backgroundColor: 'transparent' }, headerRight: () => <HomeBtn><StarButton bare on={mf.has(rider.riderId)} onPress={() => mf.toggle(rider.riderId)} label="Favourite" /></HomeBtn> }); }, [mf.ids]);
  const res = useAsync(() => riderSeason(season.id, season.year, rider.riderId), [rider.riderId]);
  const list = res.v || []; const races = list.filter((x) => x.race); const fin = races.map((x) => fin1(x.race)).filter((p) => p != null);
  const color = bikeColor(rider.bike, rider.team, colors.accent); const web = useRiderWebPhoto(rider.name); const photo = driverPhoto(riderKey(rider.name)) || (web ? 'web' : null); const nm = splitName(rider);
  const wins = fin.filter((p) => p === 1).length;
  const stat = [['Position', rider.position ?? '—'], ['Points', rider.points ?? '—'], ['Wins', wins], ['Podiums', fin.filter((p) => p <= 3).length], ['Best finish', fin.length ? `P${Math.min(...fin)}` : '—'], ['Races', races.length],
    ['Sprint podiums', list.filter((x) => x.sprint && Number(x.sprint.position) <= 3).length], ['Not classified', races.length - fin.length]];
  const openCareer = async () => { setBusy(true); try { const idx = await riderIndex(); const me = idx.find((x) => x.riderId === rider.riderId); if (me) navigation.navigate('MotoCareer', { rider: me }); } catch {} setBusy(false); };
  const champion = Number(rider.position) === 1 && (route.params.final || !!season.year && season.year < new Date().getFullYear());
  const asc = [...races]; const last5 = asc.slice(-5);
  const shown = all ? [...races].reverse() : [...races].reverse().slice(0, 5);
  return (
    <TintCtx.Provider value={color}><Screen header={false} bleed swipe={{ index: ['season', 'career'].indexOf(tab), count: 2, onIndex: (n) => { if (n === 1) { openCareer(); } else setTab('season'); } }}>
      <View style={{ marginHorizontal: -16, marginTop: -16, height: 345, overflow: 'hidden', backgroundColor: colors.bg }}>
        <LinearGradient pointerEvents="none" colors={[alpha(color, 0.62), alpha(color, 0.2), colors.bg]} locations={[0, 0.55, 1]} style={StyleSheet.absoluteFill} />
        {!photo && rider.number != null ? <Text pointerEvents="none" style={{ position: 'absolute', right: 14, top: insTop + 70, fontFamily: 'display', fontStyle: 'italic', fontWeight: '900', fontSize: 120, lineHeight: 124, color: alpha(colors.fg, 0.16) }}>{rider.number}</Text> : null}
        <View pointerEvents="none" style={{ position: 'absolute', left: 20, top: insTop + 66, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          {rider.number != null ? <Text style={{ fontFamily: 'display', fontStyle: 'italic', fontWeight: '800', fontSize: 34, lineHeight: 38, color: alpha(colors.fg, 0.9), includeFontPadding: false }}>{rider.number}</Text> : null}
          {rider.team ? <MotoBadge name={rider.team} bike={rider.bike} color={color} size={30} /> : null}
        </View>
        <View pointerEvents="none" style={{ position: 'absolute', right: 0, top: 0, bottom: 0, left: 0 }}><RiderPic name={rider.name} style={{ position: 'absolute', right: -20, top: 56, width: 290, height: 290 }} webStyle={{ right: 18, top: 70, width: 220, height: 220, borderRadius: 110, borderWidth: 2, borderColor: alpha(color, 0.7) }} /></View>
        <LinearGradient pointerEvents="none" colors={[alpha(colors.bg, 0), alpha(colors.bg, 0.75), colors.bg]} locations={[0, 0.6, 1]} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 150 }} />
        <View style={{ position: 'absolute', left: 20, right: 20, bottom: 14 }}>
          <Text style={{ color: '#C9CED8', fontSize: 12, letterSpacing: 1.8, fontWeight: '700' }} numberOfLines={1}>{`${[rider.team, rider.bike].filter(Boolean).join(' · ')}${season.year ? ` · ${season.year}` : ''}`.toUpperCase()}{rider.iso ? `  ${flagOf(rider.iso)}` : ''}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><Text style={{ color: alpha(colors.fg, 0.62), fontSize: 22, fontWeight: '300', lineHeight: 26, letterSpacing: 0.5, flexShrink: 1 }} numberOfLines={1}>{nm.first}</Text>{champion ? <Ionicons name="trophy" size={18} color={colors.gold} /> : null}</View>
          <Text style={{ color: colors.fg, fontSize: 40, fontWeight: '900', lineHeight: 44 }} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>{(nm.last || '').toUpperCase()}</Text>
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        {[['STANDING', rider.position != null ? `P${rider.position}` : '—'], ['POINTS', String(rider.points ?? '—')], ['WINS', res.v ? String(wins) : '—']].map(([k, v]) => (
          <View key={k} style={{ flex: 1, borderRadius: 18, padding: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line }}>
            <CountUp value={String(v).replace(/^P/, '')} style={{ color: colors.fg, fontSize: 26, fontWeight: '800' }} />
            <Text style={{ color: colors.muted, fontSize: 10, letterSpacing: 1.5, fontWeight: '700' }}>{k}</Text>
          </View>))}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
        {[['season', 'Season'], ['career', busy ? 'Career…' : 'Career']].map(([k, l]) => { const on = tab === k; return (
          <Pressable key={k} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => (k === 'career' ? openCareer() : setTab(k))}
            style={({ pressed }) => [{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 99, backgroundColor: on ? colors.accent : colors.surface, borderWidth: 1, borderColor: on ? colors.accent : colors.line }, pressed && { opacity: 0.8 }]}>
            <Text style={{ color: on ? colors.onAccent : colors.muted, fontWeight: on ? '800' : '700', fontSize: 13 }}>{l}</Text>
          </Pressable>); })}
      </ScrollView>
      {res.loading && <Note>Loading the season's races. The first time can take several seconds.</Note>}
      {res.error && <Note>{`Results unavailable: ${res.error}`}</Note>}
      {last5.length >= 2 ? (
        <View style={{ borderRadius: 22, padding: 14, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line }}>
          <Text style={{ color: colors.muted, fontSize: 11, letterSpacing: 1.8, fontWeight: '700' }}>{`LAST ${last5.length} RACES`}</Text>
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-end', height: 84, marginTop: 10 }}>
            {last5.map((x) => { const pos = fin1(x.race); const h = pos ? Math.max(14, 84 * (21 - Math.min(pos, 20)) / 20) : 14;
              return (<View key={x.event.id} style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end' }}><Text style={{ color: colors.fg, fontSize: 12, fontWeight: '800', marginBottom: 3 }}>{pos ? `P${pos}` : 'DNF'}</Text><View style={{ width: '70%', height: h - 18 > 8 ? h - 18 : 8, borderRadius: 8, backgroundColor: pos ? (pos <= 3 ? colors.gold : color) : colors.red, opacity: pos ? 1 : 0.6 }} /></View>); })}
          </View>
        </View>) : null}
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Pressable onPress={openCareer} style={({ pressed }) => [{ flex: 1, borderRadius: 18, padding: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line }, pressed && { opacity: 0.85 }]}>
          <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '700' }}>ALL SEASONS</Text>
          <Text style={{ color: colors.fg, fontSize: 15, fontWeight: '800', marginTop: 6 }}>Full career</Text>
          <Text style={{ color: colors.muted, fontSize: 12, marginTop: 2 }}>Titles, teams, points</Text>
        </Pressable>
        {rider.team ? <Pressable onPress={() => navigation.navigate('MotoTeam', { name: rider.team, riders: [rider], position: null, points: null, season })} style={({ pressed }) => [{ flex: 1 }, pressed && { opacity: 0.85 }]}>
          <Grad color={color} from={0.55} to={0.08} radius={18} border={0.4} style={{ padding: 12, minHeight: 74, justifyContent: 'center' }}>
            <Text style={{ color: colors.onSoft, fontSize: 11, fontWeight: '700' }}>TEAM</Text>
            <Text style={{ color: colors.fg, fontSize: 15, fontWeight: '800', marginTop: 4 }} numberOfLines={2}>{rider.team}</Text>
          </Grad>
        </Pressable> : null}
      </View>
      {races.length > 0 && <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>{[...races].reverse().slice(0, 5).map((x) => { const pos = fin1(x.race); return (
        <Pressable key={x.event.id} onPress={() => navigation.navigate('MotoEvent', { event: x.event, season })} style={({ pressed }) => pressed && { opacity: 0.85 }}>
          <Grad color={color} from={pos === 1 ? 0.6 : 0.3} to={0.05} radius={18} border={0.4} style={{ width: 150, padding: 12 }}>
            <Text style={{ color: colors.onSoft, fontSize: 11, fontWeight: '700' }} numberOfLines={1}>{`${flagOf(x.event.iso)} ${x.event.short || x.event.name}`.toUpperCase()}</Text>
            <Text style={{ color: colors.fg, fontSize: 30, fontWeight: '800', marginTop: 6 }}>{pos ? `P${pos}` : (x.race.status || 'DNF')}</Text>
            <Text style={{ color: colors.onSoft, fontSize: 12 }}>{`${x.race.points ?? 0} pts${x.sprint ? ` · Sprint P${x.sprint.position ?? '–'}` : ''}`}</Text>
          </Grad>
        </Pressable>); })}</ScrollView>}
      <Card>
        <Eyebrow>{`${season.year} season`}</Eyebrow>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
          {stat.map(([k, v]) => <View key={k} style={s.stat}><Text style={s.statK}>{up(k)}</Text><Text style={s.statV}>{String(v)}</Text></View>)}
        </View>
      </Card>
      {fin.length >= 3 ? (() => {
        const f5 = fin.slice(-5), p5 = fin.slice(-10, -5), av = (a) => a.reduce((x, y) => x + y, 0) / a.length; const a1 = av(f5), a0 = p5.length >= 3 ? av(p5) : null;
        const pts5 = races.slice(-5).reduce((x, r) => x + (Number(r.race.points) || 0), 0); const trend = a0 == null ? null : a0 - a1 > 1 ? 'up' : a1 - a0 > 1 ? 'down' : 'flat';
        return (<Card><View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><Eyebrow>{`Form, last ${f5.length}`}</Eyebrow>{trend ? <Text style={{ color: trend === 'up' ? colors.good : trend === 'down' ? colors.red : colors.muted, fontWeight: '800', fontSize: 13 }}>{trend === 'up' ? '▲ Improving' : trend === 'down' ? '▼ Slipping' : '● Steady'}</Text> : null}</View>
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>{[['Avg finish', a1.toFixed(1)], ['Points', String(pts5)], ['Best', `P${Math.min(...f5)}`]].map(([k, v]) => <View key={k} style={s.stat}><Text style={s.statK}>{up(k)}</Text><Text style={s.statV}>{v}</Text></View>)}</View></Card>);
      })() : null}
      {races.length > 0 && (
        <Card>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Eyebrow>Race results</Eyebrow>
            {races.length > 5 ? <Pressable onPress={() => setAll(!all)} hitSlop={8}><Text style={{ color, fontWeight: '700', fontSize: 15 }}>{all ? 'Hide' : `View all ${races.length}`}</Text></Pressable> : null}
          </View>
          <View style={{ marginTop: 8 }}>{shown.map((x) => (
            <Pressable key={x.event.id} onPress={() => navigation.navigate('MotoEvent', { event: x.event, season })} style={s.row}>
              <View style={s.pos}><Text style={s.posT}>{x.race.position ?? '–'}</Text></View>
              <View style={{ flex: 1 }}><Text style={s.name} numberOfLines={1}>{`${flagOf(x.event.iso)} ${x.event.short || x.event.name}`}</Text><Text style={s.sub}>{x.sprint ? `Sprint: P${x.sprint.position ?? '–'}` : mgDate(x.event)}</Text></View>
              <Text style={s.right}>{x.race.points != null && x.race.points !== '' ? `${x.race.points} pts` : x.race.status || ''}</Text>
            </Pressable>))}</View>
        </Card>)}
    </Screen></TintCtx.Provider>
  );
}

export function MotoTeam({ route, navigation }) {
  const { name, riders, position, points, season } = route.params; const ids = riders.map((r) => r.riderId).filter(Boolean); const col = bikeColor(riders[0]?.bike, name, colors.accent);
  const res = useAsync(() => teamSeason(season.id, season.year, ids), [name, season.id]);
  const list = res.v || []; const fin = (k) => list.flatMap((x) => x.riders.map((r) => r[k]).filter(Boolean)).map((r) => Number(r.position)).filter((p) => Number.isFinite(p));
  const rp = fin('race'), sp = fin('sprint'); const bikes = [...new Set(riders.map((r) => r.bike).filter(Boolean))];
  const stat = [['Position', position ?? '—'], ['Points', points ?? '—'], ['Wins', rp.filter((p) => p === 1).length], ['Podiums', rp.filter((p) => p <= 3).length], ['Best finish', rp.length ? `P${Math.min(...rp)}` : '—'], ['Events', list.length], ['Sprint podiums', sp.filter((p) => p <= 3).length], ['Riders', riders.length], ['Top 10s', rp.filter((p) => p <= 10).length]];
  const mf2 = useMotoFavs(); const wins = rp.filter((p) => p === 1).length; const champion = Number(position) === 1 && season.year < new Date().getFullYear();
  const isBike = route.params.kind === 'bikes';
  return (
    <Screen header={false} bleed>
      <View style={{ marginHorizontal: -16, marginTop: -16, height: 300, overflow: 'hidden', backgroundColor: colors.bg }}>
        <LinearGradient pointerEvents="none" colors={[alpha(col, 0.62), alpha(col, 0.2), colors.bg]} locations={[0, 0.55, 1]} style={StyleSheet.absoluteFill} />
        <View pointerEvents="none" style={{ position: 'absolute', top: -60, right: -40, width: 360, height: 360 }}>
          {Array.from({ length: 12 }, (_, gi) => { const k = 1 - gi * 0.075; return <View key={gi} style={{ position: 'absolute', width: 360 * k, height: 360 * k, borderRadius: 180 * k, top: 180 * (1 - k), left: 180 * (1 - k), backgroundColor: alpha(col, 0.035) }} />; })}
        </View>
        <View pointerEvents="none" style={{ position: 'absolute', left: 20, top: 72 }}><MotoBadge name={name} kind={isBike ? 'bike' : 'team'} bike={bikes[0]} color={col} size={34} /></View>
        <LinearGradient pointerEvents="none" colors={[alpha(colors.bg, 0), alpha(colors.bg, 0.75), colors.bg]} locations={[0, 0.6, 1]} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 140 }} />
        <View style={{ position: 'absolute', left: 20, right: 20, bottom: 14 }}>
          <Text style={{ color: '#C9CED8', fontSize: 12, letterSpacing: 1.8, fontWeight: '700' }} numberOfLines={1}>{`${isBike ? 'CONSTRUCTOR' : 'TEAM'} · ${season.year}${bikes.length && !isBike ? ' · ' + bikes.join(' · ').toUpperCase() : ''}`}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><Text style={{ flexShrink: 1, color: colors.fg, fontSize: 38, fontWeight: '900', lineHeight: 42 }} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>{String(name).toUpperCase()}</Text>{champion ? <Ionicons name="trophy" size={20} color={colors.gold} /> : null}</View>
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        {[['STANDING', position != null ? `P${position}` : '—'], ['POINTS', points != null ? String(points) : '—'], ['WINS', res.v ? String(wins) : '—']].map(([k, v]) => (
          <View key={k} style={{ flex: 1, borderRadius: 18, padding: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line }}>
            <Text style={{ color: colors.fg, fontSize: 26, fontWeight: '800' }}>{v}</Text>
            <Text style={{ color: colors.muted, fontSize: 10, letterSpacing: 1.5, fontWeight: '700' }}>{k}</Text>
          </View>))}
      </View>
      <View>
        <Eyebrow>{`Riders · ${season.year}`}</Eyebrow>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 10 }}>
          {riders.map((r) => { const ph = true; const nm = splitName(r); return (
            <View key={r.riderId || r.name} style={{ width: riders.length > 2 ? '48%' : undefined, flex: riders.length > 2 ? undefined : 1 }}>
              <Pressable onPress={() => r.riderId && navigation.navigate('MotoRider', { rider: r, season })} style={({ pressed }) => pressed && { transform: [{ scale: 0.98 }] }}>
                <Grad color={bikeColor(r.bike, r.team, col)} from={0.6} to={0.08} radius={18} border={mf2.has(r.riderId) ? 0.9 : 0.4} style={[{ height: 150 }, mf2.has(r.riderId) && { borderColor: colors.gold }]}>
                  <RiderPic name={r.name} style={{ position: 'absolute', alignSelf: 'center', width: 150, height: 150, bottom: -3 }} webStyle={{ right: 0, width: 120, height: 120, bottom: 0 }} fallback={r.number != null ? <Text style={{ position: 'absolute', right: 6, bottom: -14, opacity: 0.55, fontFamily: 'display', fontWeight: '800', fontSize: 90, color: colors.onSoft }}>{r.number}</Text> : null} />
                  <View style={{ flex: 1, padding: 12, justifyContent: 'space-between' }}>
                    <Text style={{ opacity: 0.65, fontFamily: 'display', fontWeight: '800', fontSize: 26, color: colors.fg }}>{ph ? r.number ?? '' : ''}</Text>
                    <View><Text style={{ color: colors.onSoft, fontSize: 12 }} numberOfLines={1}>{nm.first}</Text><Text style={{ color: colors.fg, fontSize: 20, fontWeight: '800' }} numberOfLines={1}>{nm.last.toUpperCase()}</Text></View>
                  </View>
                </Grad>
              </Pressable>
            </View>); })}
        </View>
      </View>
      <Card>
        <Eyebrow>{`${season.year} season`}</Eyebrow>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>{stat.map(([k, v]) => <View key={k} style={s.stat}><Text style={s.statK}>{up(k)}</Text><Text style={s.statV}>{String(v)}</Text></View>)}</View>
        {res.loading && <Note>Loading the season's races. The first time can take several seconds.</Note>}
        {res.error && <Note>{`Results unavailable: ${res.error}`}</Note>}
      </Card>
      {list.length > 0 && (
        <Card>
          <Eyebrow>Race by race</Eyebrow>
          <View style={{ marginTop: 8 }}>{[...list].reverse().map((x) => (
            <View key={x.event.id} style={s.row}>
              <View style={{ flex: 1 }}><Text style={s.name} numberOfLines={1}>{`${flagOf(x.event.iso)} ${x.event.short || x.event.name}`}</Text><Text style={s.sub}>{mgDate(x.event)}</Text></View>
              <View style={{ alignItems: 'flex-end', gap: 2 }}>{x.riders.map((r, i) => <Text key={i} style={{ color: colors.fg, fontSize: 14, fontWeight: '700' }}>{`${(riders[i]?.name || '').split(' ').slice(-1)[0]}  ${r.race ? (Number.isFinite(Number(r.race.position)) ? 'P' + r.race.position : r.race.status || '–') : '–'}`}</Text>)}</View>
            </View>))}</View>
        </Card>)}
    </Screen>
  );
}

// Session kinds drive the colour bar of the weekend schedule.
const KIND = { RAC: 'race', SPR: 'sprint', Q1: 'quali', Q2: 'quali', NQ: 'quali', FP1: 'practice', FP2: 'practice', PR: 'practice', WUP: 'warm' };
const KCOL = { race: colors.accent, sprint: colors.gold, quali: '#2D8CFF', practice: colors.muted, warm: colors.line };
// Weekend schedule grouped by day, so it reads as a timeline instead of one long list. The warm-up is a small line, the session in progress glows.
function Schedule({ list, now }) {
  const { prefs, toggle } = usePrefs();
  const rows = list.filter((x) => x.date && !Number.isNaN(Date.parse(x.date))).map((x) => ({ ...x, a: Date.parse(x.date), kind: KIND[x.type] || 'practice' })).sort((p, q) => p.a - q.a);
  const days = []; rows.forEach((x) => { const k = new Date(x.a).toDateString(); let d = days.find((y) => y.k === k); if (!d) days.push(d = { k, a: x.a, items: [] }); d.items.push(x); });
  const nextId = rows.find((x) => x.a + 45 * 60000 > now)?.id;
  return (
    <Card>
      <Eyebrow>Weekend schedule</Eyebrow>
      <View style={{ marginTop: 10, gap: 14 }}>{days.map((d) => (
        <View key={d.k} style={{ gap: 6 }}>
          <Text style={{ color: colors.muted, fontFamily: 'label', fontSize: 11, letterSpacing: 1.6 }}>{up(dayName(d.a, null))}</Text>
          {d.items.map((x) => { const over = x.a + 45 * 60000 <= now, live = x.a <= now && now < x.a + 45 * 60000, nxt = x.id === nextId && !live; const c = KCOL[x.kind];
            return (
              <View key={x.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 12, backgroundColor: live ? alpha(c, 0.22) : colors.surface2, borderWidth: 1, borderColor: live || nxt ? c : colors.line, paddingVertical: x.kind === 'warm' ? 6 : 10, paddingHorizontal: 12, opacity: over ? 0.55 : 1 }}>
                <View style={{ width: 4, alignSelf: 'stretch', borderRadius: 2, backgroundColor: c }} />
                <Text style={{ width: 54, color: colors.fg, fontSize: 17, fontWeight: '800' }}>{hm(x.a, null)}</Text>
                <Text style={{ flex: 1, color: colors.fg, fontSize: x.kind === 'warm' ? 14 : 17, fontWeight: x.kind === 'race' || x.kind === 'sprint' ? '800' : '600' }} numberOfLines={1}>{x.name}</Text>
                {live ? <Pill color={colors.accentText} solid>Live</Pill> : over ? <Ionicons name="checkmark-circle" size={18} color={colors.good} /> : nxt ? <Pill color={c}>Next</Pill> : null}
                {alertName(x.type) ? (() => { const an = alertName(x.type), on = !!prefs.types[an]; return (<Pressable onPress={() => toggle(an)} hitSlop={8} accessibilityLabel={`Notify for ${an}`} style={{ width: 34, height: 34, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? colors.accentSoft : 'transparent' }}><Ionicons name={on ? 'notifications' : 'notifications-outline'} size={19} color={on ? colors.accent : colors.muted} /></Pressable>); })() : null}
              </View>); })}
        </View>))}
      </View>
      <Note>Shown for the class selected below.</Note>
    </Card>
  );
}

export function MotoEvent({ route, navigation }) {
  const { event, season } = route.params; const now = useNow(60000);
  const cats = useAsync(() => categories(season.id), [season.id]); const [cat, setCat] = useState(null); const [sel, setSel] = useState(null);
  const catId = cats.v?.find((c) => c.id === cat)?.id || cats.v?.[0]?.id;
  const ss = useAsync(() => (catId ? sessions(event.id, catId) : Promise.resolve(null)), [catId]);
  const withRes = useMemo(() => (ss.v || []).filter((x) => x.status !== 'NOT-STARTED' && !/not.?start|schedul|upcoming/i.test(x.status)), [ss.v]);
  const cur = withRes.find((x) => x.id === sel) || withRes.find((x) => x.type === 'RAC') || withRes.at(-1);
  const cl = useAsync(() => (cur ? classification(cur.id, season.year) : Promise.resolve(null)), [cur?.id]);
  const done = Date.parse(event.end) < now;
  const stn = useAsync(() => (catId ? standings(season.id, catId) : Promise.resolve(null)), [catId]);
  const openR = (r) => r.riderId && catId === cats.v?.[0]?.id && navigation.navigate('MotoRider', { rider: (stn.v || []).find((x) => x.riderId === r.riderId) || r, season });
  return (
    <Screen header={false}>
      <View style={{ marginHorizontal: 0, borderRadius: 28, overflow: 'hidden' }}>
        <Grad color={colors.accent} from={0.4} to={0.03} radius={28} border={0.4} style={{ padding: 18, minHeight: 170, justifyContent: 'flex-end' }}>
          <View pointerEvents="none" style={{ position: 'absolute', top: -80, right: -70, width: 300, height: 300 }}>
            {Array.from({ length: 10 }, (_, gi) => { const k = 1 - gi * 0.09; return <View key={gi} style={{ position: 'absolute', width: 300 * k, height: 300 * k, borderRadius: 150 * k, top: 150 * (1 - k), left: 150 * (1 - k), backgroundColor: alpha(colors.fg, 0.03) }} />; })}
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={{ backgroundColor: alpha(colors.accent, 0.3), borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4 }}><Text style={{ color: colors.fg, fontWeight: '800', fontSize: 14 }}>{`R${event.round ?? ''}`}</Text></View>
            <Text style={{ color: '#C9CED8', fontSize: 12, letterSpacing: 1.8, fontWeight: '700' }}>{`${season.year} · ${mgDate(event).toUpperCase()}`}</Text>
          </View>
          <Text style={{ color: colors.fg, fontSize: 30, fontWeight: '900', lineHeight: 34, marginTop: 8 }} numberOfLines={2}>{`${flagOf(event.iso)} ${event.name}`}</Text>
          <Text style={{ color: colors.onSoft, fontSize: 14, marginTop: 2 }} numberOfLines={2}>{[event.circuit, event.place, event.country].filter(Boolean).join(' · ')}</Text>
          <View style={{ marginTop: 10, alignSelf: 'flex-start' }}><Pill color={done ? colors.good : colors.accentText}>{done ? 'Completed' : Date.parse(event.start) <= now ? 'In progress' : 'Upcoming'}</Pill></View>
        </Grad>
      </View>
      {cur?.type === 'RAC' && cl.v?.length >= 3 ? <Card><Eyebrow>Podium</Eyebrow><View style={{ marginTop: 8 }}><MotoPodium rows={cl.v} onOpen={openR} /></View></Card> : null}
      {ss.v?.length > 0 && <Schedule list={ss.v} now={now} />}
      <Card>
        <Eyebrow>Results</Eyebrow>
        {cats.v?.length > 0 && <View style={{ marginTop: 12 }}><Dropdown value={catId} options={cats.v.map((c) => [c.id, c.name])} onChange={(v) => { setSel(null); setCat(v); }} /></View>}
        {withRes.length > 0 && <View style={{ marginTop: 10 }}><Segmented value={cur?.id} onChange={setSel} items={withRes.filter((x) => KIND[x.type] !== 'practice' || withRes.length <= 4).slice(-4).map((x) => [x.id, KIND[x.type] === 'race' ? 'Race' : KIND[x.type] === 'sprint' ? 'Sprint' : KIND[x.type] === 'quali' ? (x.type === 'Q1' ? 'Q1' : 'Quali') : (x.name || x.type).replace('Practice Nr. ', 'FP').replace('Practice ', 'FP').slice(0, 7)])} /></View>}
        {(cats.loading || ss.loading || cl.loading) && <Skeleton rows={5} />}
        {(cats.error || ss.error || cl.error) && <Note>{`Results unavailable: ${cats.error || ss.error || cl.error}`}</Note>}
        {ss.v && !withRes.length && <Note>No session results are published yet.</Note>}
        {cl.v && !cl.v.length && <Note>No classification published for this session.</Note>}
        <View style={{ marginTop: 6 }}>{cl.v?.map((r, i) => <Row key={i} onPress={r.riderId ? () => openR(r) : undefined} r={{ ...r, ...(cur?.type === 'RAC' || cur?.type === 'SPR' ? raceRight(r) : { right: r.lap || r.time, rightSub: r.gap ? `+${String(r.gap).replace(/^\+/, '')}` : '' }) }} />)}</View>
      </Card>
    </Screen>
  );
}
const s = StyleSheet.create({
  stat: { width: '31.5%', backgroundColor: colors.surface2, borderWidth: 1, borderColor: colors.line, borderRadius: 12, padding: 10 }, statK: { color: colors.muted, fontFamily: 'label', fontSize: 9, letterSpacing: 1.2 }, statV: { color: colors.fg, fontSize: 22, fontWeight: '800', marginTop: 2 },
  eyebrow: { color: colors.onSoft, fontFamily: 'label', fontSize: 11, letterSpacing: 2, fontWeight: '700' },
  title: { color: colors.fg, fontSize: 24, fontWeight: '800', fontStyle: 'italic' }, sub: { color: colors.muted, fontSize: 14 },
  name: { color: colors.fg, fontSize: 18, fontWeight: '700' }, right: { color: colors.fg, fontSize: 16, fontWeight: '700' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.line },
  pos: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface2, borderWidth: 1, borderColor: colors.line }, posT: { color: colors.fg, fontWeight: '800', fontSize: 16 },
  round: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: alpha(colors.accent, 0.25) }, roundT: { color: colors.fg, fontWeight: '800', fontSize: 15 },
});
