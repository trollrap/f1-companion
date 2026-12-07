// MotoGP screens built as copies of the F1 ones: Calendar, Standings, Paddock and News.
// Same layout, same animations, same colours; only the data comes from the MotoGP service.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Pressable, StyleSheet, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Skeleton from '../components/Skeleton';
import { Text } from '../components/Text';
import Screen, { ErrorNote, Card, Eyebrow, Note } from '../components/Screen';
import Press from '../components/Press';
import Grad, { Scrim } from '../components/Grad';
import SeasonSwitch from '../components/SeasonSwitch';
import SpoilerGuard from '../components/SpoilerGuard';
import CountUp from '../components/CountUp';
import Reveal from '../components/Reveal';
import CalendarPicker from '../components/CalendarPicker';
import { Pill } from '../components/Badge';
import { Segmented, StarButton, DriverName } from '../components/Shared';
import Dropdown from '../components/Dropdown';
import { Alert } from '../lib/dialog';
import { buildIcs } from '../lib/ics';
import { useSpoilerHidden, reveal } from '../lib/spoiler';
import { driverPhoto, photoIsDownloaded } from '../lib/media';
import { riderKey } from '../lib/motoKey';
import { useAsync } from '../hooks/useAsync';
import { useNow } from '../hooks/useSeason';
import { usePrefs } from '../hooks/usePrefs';
import { useMotoFavs } from '../hooks/useMotoFavs';
import { SearchBox } from './CompareScreen';
import { matches } from '../lib/search';
import { events, categories, sessions, standings, winnersByEvent, groupStandings, constructorStandings, mainRiders, flagOf, mgDate, bikeColor } from '../api/motogp';
import { MOTO_SOURCES, fetchNews } from '../api/news';
import { Story } from './NewsScreen';
import { useSaved } from '../lib/saved';
import { useMoto } from './MotoScreens';
import MotoBadge from '../components/MotoBadge';
import RiderPic from '../components/RiderPic';
import { colors, alpha, teamColor } from '../theme';

const CARD = 72, LABEL = 18, INNER = 12, OUTER = 12, PAD = 16;
const monthOf = (e) => new Date(e.start).toLocaleString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }).toUpperCase();
const daysTo = (iso) => Math.ceil((Date.parse(iso) - Date.now()) / 86400000);
const nameParts = (r) => ({ first: r.first || (r.name || '').split(' ')[0] || '', last: r.last || (r.name || '').split(' ').slice(1).join(' ') || r.name || '' });
// ---------------------------------------------------------------- Calendar
export function MotoCalendar({ navigation }) {
  const spoil = useSpoilerHidden('calendar'); const [pickCal, setPickCal] = useState(false);
  const m = useMoto(); const now = useNow(60000); const scroller = useRef(null);
  const evs = useAsync(() => (m.season ? events(m.season.id, m.season.year) : Promise.resolve(null)), [m.season?.id]);
  const races = evs.v || null;
  const cur = m.isCur || (!!races?.length && Date.parse(races[0].start) > now); // a season that has not started yet is shown like the running one
  const finished = (races || []).filter((e) => Date.parse(e.end) < now).length;
  const win = useAsync(() => (m.season ? winnersByEvent(m.season.id, m.season.year) : Promise.resolve({})), [m.season?.id, finished]);
  const months = useMemo(() => { const out = []; (races || []).forEach((e) => { const k = monthOf(e); let g = out.find((x) => x.k === k); if (!g) out.push((g = { k, items: [] })); g.items.push(e); }); return out; }, [races]);
  const anyLive = cur && (races || []).some((e) => Date.parse(e.end) >= now && Date.parse(e.start) <= now);
  const upKey = cur && !anyLive ? (races || []).find((e) => Date.parse(e.end) >= now && Date.parse(e.start) > now)?.id : null;
  const nextKey = cur ? ((races || []).find((e) => Date.parse(e.end) >= now)?.id || null) : null;
  const target = useMemo(() => {
    if (!cur || !nextKey) return 0; let y = PAD, hit = null;
    for (const g of months) { const n = g.items.length; const i = g.items.findIndex((e) => e.id === nextKey); if (i >= 0) { hit = i === 0 ? y - OUTER - CARD : y + LABEL + INNER + (i - 1) * (CARD + INNER); break; } y += LABEL + INNER + n * CARD + (n - 1) * INNER + OUTER; }
    return hit == null ? 0 : Math.max(0, hit - 20);
  }, [months, nextKey, cur]);
  const did = useRef(null);
  useEffect(() => { if (cur && races?.length && did.current !== nextKey) { did.current = nextKey; const t = setTimeout(() => scroller.current?.scrollTo({ y: target, animated: false }), 60); return () => clearTimeout(t); } }, [races, target, cur, nextKey]);
  // Calendar file: the sessions of the MotoGP class for the weekends still to come.
  const share = async (kind) => {
    try {
      const up = (races || []).filter((e) => Date.parse(e.end) > Date.now()); const top = (await categories(m.season.id))[0]; const list = [];
      for (const e of up) {
        const ss = await sessions(e.id, top.id).catch(() => []);
        ss.filter((x) => x.date && !Number.isNaN(Date.parse(x.date))).forEach((x) => {
          const nm = x.type === 'RAC' ? 'Race' : x.type === 'SPR' ? 'Sprint' : /^Q|NQ/.test(x.type) ? 'Qualifying' : x.type === 'FP1' ? 'Practice 1' : x.type === 'FP2' ? 'Practice 2' : x.type === 'PR' ? 'Practice 1' : x.name;
          const a = Date.parse(x.date); list.push({ session_name: nm, date_start: new Date(a).toISOString(), date_end: new Date(a + 45 * 60000).toISOString(), meeting_key: e.id, meeting_name: e.name, session_key: x.id, circuit_short_name: e.circuit, country_name: e.country });
        });
      }
      const { text, count } = buildIcs(list, kind, 30);
      if (!count) throw new Error('There are no upcoming sessions left this season.');
      const FS = require('expo-file-system/legacy'); const Sharing = require('expo-sharing');
      const path = `${FS.documentDirectory}motogp-${m.season.year}.ics`; await FS.writeAsStringAsync(path, text.replace(/SUMMARY:F1 /g, 'SUMMARY:MotoGP ').replace('X-WR-CALNAME:F1', 'X-WR-CALNAME:MotoGP'));
      if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing is not available on this phone.');
      await Sharing.shareAsync(path, { mimeType: 'text/calendar', dialogTitle: 'Add to your calendar', UTI: 'public.calendar-event' });
    } catch (e) { Alert.alert('Could not make the calendar', String(e?.message || e)); }
  };
  const w = spoil ? {} : (win.v || {});
  return (
    <Screen scrollRef={scroller}>
      {spoil ? <Pressable accessibilityRole="button" accessibilityLabel="Winners hidden. Tap to reveal." onPress={() => reveal('calendar')} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: 14, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.line, marginBottom: 8 }}><Ionicons name="eye-off-outline" size={20} color={colors.muted} /><Text style={{ color: colors.muted, fontWeight: '700', flex: 1 }}>Winners hidden. Tap to reveal.</Text></Pressable> : null}
      <CalendarPicker visible={pickCal} onClose={() => setPickCal(false)} onDone={(k) => { setPickCal(false); share(k); }} />
      {m.years.length > 0 && <SeasonSwitch year={m.season?.year} years={m.years} max={m.years[0]} onChange={m.setYear} />}
      {cur ? (<Pressable accessibilityRole="button" accessibilityLabel="Add upcoming sessions to your calendar" onPress={() => setPickCal(true)} style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start', paddingVertical: 8, paddingHorizontal: 12, borderRadius: 18, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line }, pressed && { opacity: 0.8 }]}><Ionicons name="calendar-outline" size={16} color={colors.accentText} /><Text style={{ color: colors.fg, fontWeight: '700', fontSize: 13 }}>Add to my calendar</Text></Pressable>) : null}
      {(m.ss.loading || evs.loading) && <Skeleton rows={5} />}
      {m.ss.error && <ErrorNote error={m.ss.error} onRetry={m.ss.reload} />}
      {evs.error && m.season?.year > new Date().getFullYear() ? <Note>{`The ${m.season.year} calendar is not published yet. It appears here as soon as it is.`}</Note> : evs.error ? <ErrorNote error={evs.error} onRetry={evs.reload} /> : null}
      {evs.v && !evs.v.length && <Note>No races are published for this season yet.</Note>}
      {months.map((g) => (
        <View key={g.k} style={{ gap: INNER }}>
          <Text style={s.month}>{g.k}</Text>
          {g.items.map((e) => {
            const done = Date.parse(e.end) < now, live = !done && Date.parse(e.start) <= now && cur; const isNext = cur && !live && !done && e.id === upKey;
            const wn = w[e.id], wcol = done && wn ? bikeColor(wn.bike, wn.team, colors.accent) : null;
            const body = (<>
              <View style={[s.rn, (isNext || live) && { backgroundColor: alpha(colors.accent, 0.3) }, wcol && { backgroundColor: alpha(wcol, 0.34) }]}><Text style={[s.rb, (isNext || live) && { color: colors.fg }]}>{`R${e.round}`}</Text></View>
              <View style={{ flex: 1, gap: 1 }}>
                <Text style={s.nm} numberOfLines={1}>{`${flagOf(e.iso)} ${e.short || e.name}`}</Text>
                <Text style={s.sub} numberOfLines={1}>{`${mgDate(e)} · ${e.circuit}`}</Text>
              </View>
              <View style={{ alignItems: 'flex-end', minWidth: 64 }}>
                {!cur ? (wn ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><Ionicons name="trophy" size={13} color={colors.gold} /><Text style={[s.sub, { color: colors.gold, fontWeight: '700' }]}>{wn.last}</Text></View> : null)
                  : done ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>{wn?.code ? <View style={s.code}><Text style={s.codeT}>{wn.code}</Text></View> : null}<Ionicons name="checkmark-circle" size={20} color={colors.good} /></View> : live ? <Pill color={colors.accentText}>In progress</Pill> : isNext ? <Pill color={colors.accentText}>Next</Pill> : <Text style={s.sub}>{`In ${Math.max(daysTo(e.end), 0)} d`}</Text>}
              </View>
            </>);
            const card = wcol
              ? <Grad color={wcol} from={0.42} to={0.05} dir="h" radius={22} border={0.4} style={s.card}>{body}</Grad>
              : <View style={[s.card, s.plain, isNext && { borderColor: colors.accent, backgroundColor: colors.accentSoft }, live && { borderColor: colors.accent, backgroundColor: alpha(colors.accent, 0.14) }]}>{body}</View>;
            return <Press key={e.id} scale={0.98} onPress={() => navigation.navigate('MotoEvent', { event: e, season: m.season })}>{card}</Press>;
          })}
        </View>))}
    </Screen>
  );
}

// ---------------------------------------------------------------- Standings
const modes = (teams) => [['leader', 'Gap to leader'], ['ahead', teams ? 'Interval to team ahead' : 'Interval to rider ahead']];
export function MotoStandings({ navigation }) {
  const { prefs, setOpt } = usePrefs(); const mf = useMotoFavs(); const m = useMoto(); const cur = m.isCur;
  const [view, setView] = useState('riders'); const [cat, setCat] = useState(null); const [mode, setMode] = useState(prefs.opts?.gap === 'ahead' ? 'ahead' : 'leader');
  const cats = useAsync(() => (m.season ? categories(m.season.id) : Promise.resolve(null)), [m.season?.id]);
  const catId = cats.v?.find((c) => c.id === cat)?.id || cats.v?.[0]?.id; const isTop = !!catId && catId === cats.v?.[0]?.id;
  const st = useAsync(() => (m.season && catId ? standings(m.season.id, catId, !cur) : Promise.resolve(null)), [m.season?.id, catId]);
  const evs = useAsync(() => (m.season && cur ? events(m.season.id, m.season.year) : Promise.resolve(null)), [m.season?.id]);
  const cons = useAsync(() => (view === 'bikes' && m.season && catId && st.v ? constructorStandings(m.season.id, m.season.year, catId, st.v).catch(() => null) : Promise.resolve(null)), [view, m.season?.id, catId, st.v]);
  const rows = useMemo(() => (!st.v ? [] : view === 'riders' ? st.v : view === 'teams' ? groupStandings(st.v, 'team') : (cons.v || groupStandings(st.v, 'bike'))), [st.v, view, cons.v]);
  const teams = view !== 'riders'; const M = modes(teams), label = M.find(([k]) => k === mode)[1];
  const next = () => { const k = M[(M.findIndex(([x]) => x === mode) + 1) % M.length][0]; setMode(k); setOpt('gap', k); };
  const left = evs.v ? evs.v.filter((e) => Date.parse(e.end || e.start) > Date.now()).length : 0; const maxLeft = left * (isTop ? 37 : 25);
  // Past seasons: the final table, so the leader is the champion. This season: only once nobody can catch him.
  const decided = rows.length > 1 && ((!!evs.v && left === 0) || (maxLeft > 0 && rows[0].points - rows[1].points > maxLeft));
  const won = rows.length > 0 && (cur ? decided : true);
  const colOf = (r) => (view === 'riders' ? bikeColor(r.bike, r.team, teamColor(r.team)) : bikeColor(view === 'bikes' ? r.name : '', view === 'teams' ? r.name : '', teamColor(r.name)));
  const open = (r) => {
    if (!isTop) return;
    if (view === 'riders') r.riderId && navigation.navigate('MotoRider', { rider: r, season: m.season });
    else { const mem = (st.v || []).filter((x) => (view === 'teams' ? x.team : x.bike) === r.name); navigation.navigate('MotoTeam', { name: r.name, riders: mem, position: r.position, points: r.points, season: m.season, kind: view }); }
  };
  const lead = rows[0]; const leadName = lead ? (view === 'riders' ? nameParts(lead) : null) : null;
  const gapOf = (r, i) => (mode === 'leader' ? rows[0].points - r.points : rows[i - 1].points - r.points);
  const keys = ['riders', 'teams', 'bikes'];
  return (
    <Screen swipe={{ index: keys.indexOf(view), count: 3, onIndex: (i) => setView(keys[i]) }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text style={{ color: colors.fg, fontSize: 30, fontWeight: '800' }}>Standings</Text>
        {m.years.length > 0 && <SeasonSwitch pill year={m.season?.year} years={m.years} max={m.years[0]} onChange={(y) => { setCat(null); m.setYear(y); }} />}
      </View>
      <Segmented value={view} onChange={setView} items={[['riders', 'Riders'], ['teams', 'Teams'], ['bikes', 'Constructors']]} />
      {cats.v?.length > 1 && <Dropdown value={catId} options={cats.v.map((c) => [c.id, c.name])} onChange={setCat} />}
      {rows.length ? <Pressable onPress={next} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Showing ${label}. Tap to change.`} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-end', marginBottom: -4, opacity: pressed ? 0.6 : 1 })}>
        <Ionicons name="swap-vertical" size={14} color={colors.accentText} /><Text style={{ color: colors.accentText, fontWeight: '700', fontSize: 13 }}>{label}</Text>
      </Pressable> : null}
      <View style={{ gap: 8 }}>
        {lead ? (
          <SpoilerGuard id="standings" label="Standings hidden">
            <Press onPress={() => open(lead)} accessibilityLabel="Open the leader">
              <Grad color={colOf(lead)} from={0.28} to={0.02} radius={28} border={0.4} style={{ padding: 18, minHeight: 138 }}>
                {view === 'riders' ? <View pointerEvents="none" style={{ position: 'absolute', right: -8, bottom: 0, width: 160, height: 160, alignItems: 'center', justifyContent: 'flex-end' }}>
                  <RiderPic name={lead.name} style={{ width: 160, height: 160 }} resizeMode="contain" webStyle={{ width: 130, height: 130, borderRadius: 65, marginBottom: 14, marginRight: 14 }} fallback={<View style={{ width: 160, height: 160, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: colOf(lead), opacity: 0.9, fontFamily: 'display', fontStyle: 'italic', fontWeight: '900', fontSize: 84 }}>{lead.number ?? ''}</Text></View>} />
                </View> : <View pointerEvents="none" style={{ position: 'absolute', right: 14, top: 14, opacity: 0.95 }}><MotoBadge name={lead.name} kind={view === 'bikes' ? 'bike' : 'team'} color={colOf(lead)} size={84} /></View>}
                <View style={{ paddingRight: view === 'riders' ? 130 : 90 }}>
                  <Text style={{ color: won ? colors.gold : colors.onSoft, fontSize: 11, fontWeight: '800', letterSpacing: 1.8 }}>{won ? (cur ? 'CHAMPION' : `CHAMPION ${m.season?.year}`) : 'LEADER'}</Text>
                  <Text style={{ color: colors.fg, fontSize: 22, fontWeight: '800' }} numberOfLines={1}>{view === 'riders' ? `${leadName.first} ${leadName.last}` : lead.name}</Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>{view === 'riders' ? <MotoBadge name={lead.team} bike={lead.bike} color={colOf(lead)} size={16} /> : null}<Text style={{ color: colors.onSoft, fontSize: 13, flexShrink: 1 }} numberOfLines={1}>{view === 'riders' ? [lead.team, lead.bike].filter(Boolean).join(' · ') : (lead.riders || []).join(' · ')}</Text></View>
                  <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6, marginTop: 8 }}><CountUp value={lead.points} style={{ color: colors.fg, fontSize: 32, fontWeight: '800' }} /><Text style={{ color: alpha(colors.fg, 0.6), fontSize: 11, letterSpacing: 1.5 }}>PTS</Text></View>
                </View>
              </Grad>
            </Press>
          </SpoilerGuard>) : null}
        {(m.ss.loading || cats.loading || st.loading || (view === 'bikes' && cons.loading)) && <Skeleton />}
        {(m.ss.error || cats.error || st.error) && <ErrorNote error={m.ss.error || cats.error || st.error} onRetry={() => { m.ss.reload(); cats.reload(); st.reload(); }} />}
        {st.v && !rows.length && <Note>No standings published for this class yet.</Note>}
        <SpoilerGuard id="standings" label="Standings hidden"><View style={{ gap: 8 }}>
          {rows.map((r, i) => {
            if (i === 0) return null;
            const c = colOf(r); const fav = view === 'riders' && mf.has(r.riderId); const gap = gapOf(r, i); const nm = view === 'riders' ? nameParts(r) : null;
            return (
              <Reveal key={`${r.riderId || r.name}${i}`} index={Math.min(i, 5)}>
                <Pressable accessibilityRole="button" accessibilityLabel={`${r.position}. ${r.name}, ${r.points} points`} onPress={() => open(r)}
                  style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: teams ? 10 : 0, paddingLeft: 12, paddingRight: 14, minHeight: 76, overflow: 'hidden', borderRadius: 18, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderLeftWidth: 4, borderLeftColor: c }, fav && { borderRightWidth: 4, borderRightColor: colors.gold }, pressed && { opacity: 0.85 }]}>
                  <Text style={{ width: 24, color: colors.muted, fontWeight: '800', fontSize: 15 }}>{r.position}</Text>
                  {teams ? <MotoBadge name={r.name} kind={view === 'bikes' ? 'bike' : 'team'} color={c} size={38} /> : <View style={{ width: 74, height: 74, overflow: 'hidden', alignItems: 'center', alignSelf: 'flex-end' }}>
                    <RiderPic name={r.name} style={photoIsDownloaded(riderKey(r.name)) ? { width: 80, height: 80, marginTop: -2 } : { width: 92, height: 92, marginTop: -6 }} webStyle={{ width: 74, height: 74, marginTop: 0 }} fallback={<View style={{ flex: 1, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: c, opacity: 0.9, fontFamily: 'display', fontStyle: 'italic', fontWeight: '900', fontSize: 30 }}>{r.number ?? ''}</Text></View>} />
                  </View>}
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: colors.fg, fontWeight: '700', fontSize: 16 }} numberOfLines={1}>{view === 'riders' ? `${nm.first} ${nm.last}` : r.name}</Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>{view === 'riders' ? <MotoBadge name={r.team} bike={r.bike} color={c} size={14} /> : null}<Text style={{ color: colors.muted, fontSize: 12, flexShrink: 1 }} numberOfLines={1}>{view === 'riders' ? [r.team, r.bike].filter(Boolean).join(' · ') : (r.riders || []).join(' · ')}</Text></View>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={{ color: colors.fg, fontWeight: '800', fontSize: 17 }}>{r.points}</Text>
                    <Text style={{ color: gap <= 10 ? colors.good : colors.muted, fontSize: 11, fontWeight: '700' }}>{`−${gap} gap`}</Text>
                  </View>
                </Pressable>
              </Reveal>);
          })}
        </View></SpoilerGuard>
        {view === 'teams' && rows.length ? <Note>Both riders of a team add up.</Note> : view === 'bikes' && rows.length ? <Note>Only the best rider of each manufacturer counts in every race and sprint.</Note> : null}
      </View>
    </Screen>
  );
}

// ---------------------------------------------------------------- Paddock
const MotoBox = React.memo(function MotoBox({ r, fav, onPress, onStar, height = 150 }) {
  const color = bikeColor(r.bike, r.team, teamColor(r.team)); const photo = true; const big = height * 1.12; const nm = nameParts(r);
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [{ flex: 1 }, pressed && { transform: [{ scale: 0.98 }] }]}>
      <Grad color={color} from={0.6} to={0.08} radius={18} border={fav ? 0.9 : 0.4} style={[{ height }, fav && { borderColor: colors.gold }]}>
        <RiderPic name={r.name} style={{ position: 'absolute', right: -big * 0.08, bottom: -big * 0.07, width: big, height: big }} webStyle={{ right: -4, bottom: 0, width: big * 0.85, height: big * 0.85 }} fallback={r.number != null ? <Text style={{ position: 'absolute', right: 6, bottom: -14, opacity: 0.55, fontFamily: 'display', fontWeight: '800', fontSize: height * 0.6, color: colors.onSoft }}>{r.number}</Text> : null} />
        {photo ? <Scrim dir="v" from={0} to={0.6} style={{ top: '58%' }} /> : null}
        {photo ? <Scrim dir="h" from={0.32} to={0} style={{ right: '40%' }} /> : null}
        <View style={{ flex: 1, padding: 12, justifyContent: 'space-between' }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <Text style={{ opacity: 0.65, fontFamily: 'display', fontWeight: '800', fontSize: 26, color: colors.fg }}>{photo ? r.number ?? '' : ''}</Text>
            {onStar ? <StarButton small on={fav} onPress={onStar} label={`Favourite ${r.name}`} /> : null}
          </View>
          <DriverName first={nm.first} last={nm.last} size={20} dark={!!photo} />
        </View>
      </Grad>
    </Pressable>
  );
});
export function MotoPaddock({ navigation }) {
  const mf = useMotoFavs(); const m = useMoto(); const [seg, setSeg] = useState('riders'); const [q, setQ] = useState('');
  const cats = useAsync(() => (m.season ? categories(m.season.id) : Promise.resolve(null)), [m.season?.id]);
  const [cat, setCat] = useState(null); const catId = cats.v?.find((c) => c.id === cat)?.id || cats.v?.[0]?.id; const isTop = !!catId && catId === cats.v?.[0]?.id;
  const st = useAsync(() => (m.season && catId ? standings(m.season.id, catId) : Promise.resolve(null)), [m.season?.id, catId]);
  const main = useMemo(() => mainRiders(st.v || []), [st.v]); const rows = main.filter((r) => !q.trim() || matches(q, r.name, r.team, r.bike));
  const tms = useMemo(() => groupStandings(st.v || [], 'team').filter((tm) => rows.some((r) => r.team === tm.name)), [st.v, rows]);
  const ordered = [...tms.filter((tm) => rows.some((r) => r.team === tm.name && mf.has(r.riderId))), ...tms.filter((tm) => !rows.some((r) => r.team === tm.name && mf.has(r.riderId)))];
  const crew = (name) => rows.filter((r) => r.team === name).sort((a, b) => (mf.has(b.riderId) ? 1 : 0) - (mf.has(a.riderId) ? 1 : 0) || (a.position ?? 99) - (b.position ?? 99));
  const openR = (r) => isTop && r.riderId && navigation.navigate('MotoRider', { rider: r, season: m.season });
  const openT = (tm) => isTop && navigation.navigate('MotoTeam', { name: tm.name, riders: crew(tm.name), position: tm.position, points: tm.points, season: m.season });
  const box = (r) => <MotoBox key={r.riderId || r.name} r={r} fav={mf.has(r.riderId)} onPress={() => openR(r)} onStar={r.riderId ? () => mf.toggle(r.riderId) : undefined} />;
  return (
    <Screen swipe={{ index: seg === 'teams' ? 1 : 0, count: 2, onIndex: (i) => setSeg(i ? 'teams' : 'riders') }}>
      <Segmented value={seg} onChange={setSeg} items={[['riders', 'Riders'], ['teams', 'Teams']]} />
      <SearchBox value={q} onChange={setQ} placeholder="Search riders and teams" />
      {cats.v?.length > 1 && <Dropdown value={catId} options={cats.v.map((c) => [c.id, c.name])} onChange={setCat} />}
      {!q.trim() && seg === 'riders' && (
        <Press onPress={() => navigation.navigate('MotoRiderSearch')}>
          <View style={{ height: 48, borderRadius: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: colors.accentSoft, borderWidth: 1, borderColor: colors.accent }}>
            <Ionicons name="search" size={18} color={colors.accentText} /><Text style={{ color: colors.fg, fontWeight: '700', fontSize: 16 }}>Find any rider since 1949</Text>
          </View>
        </Press>)}
      {(m.ss.loading || cats.loading || st.loading) && <Skeleton rows={4} />}
      {(m.ss.error || cats.error || st.error) && <ErrorNote error={m.ss.error || cats.error || st.error} onRetry={() => { m.ss.reload(); cats.reload(); st.reload(); }} />}
      {st.v && !rows.length && <Note>Nothing found.</Note>}
      {seg === 'riders' && ordered.map((tm) => { const ds = crew(tm.name); if (!ds.length) return null; return (
        <View key={tm.name} style={{ gap: 8 }}>
          <Pressable onPress={() => openT(tm)} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Text style={s.team}>{tm.name.toUpperCase()}</Text><Ionicons name="chevron-forward" size={14} color={colors.muted} /></Pressable>
          <View style={{ flexDirection: 'row', gap: 10 }}>{ds.slice(0, 2).map(box)}{ds.length === 1 ? <View style={{ flex: 1 }} /> : null}</View>
        </View>); })}
      {seg === 'teams' && ordered.map((tm) => { const mem = crew(tm.name), col = bikeColor(mem[0]?.bike, tm.name, teamColor(tm.name)); const fav = mem.some((r) => mf.has(r.riderId)); return (
        <Press key={tm.name} onPress={() => openT(tm)} scale={0.985}>
          <Grad color={col} from={0.8} to={0.1} dir="h" radius={18} border={fav ? 0.9 : 0.45} style={[{ padding: 14 }, fav && { borderColor: colors.gold }]}>
            <View style={{ gap: 6 }}>
              {mem.map((r) => (
                <View key={r.riderId || r.name} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Text style={{ width: 32, textAlign: 'right', opacity: 0.55, fontFamily: 'display', fontWeight: '800', fontSize: 18, color: colors.fg, fontStyle: 'italic' }}>{r.number ?? ''}</Text>
                  <View style={{ width: 2, height: 20, borderRadius: 1, backgroundColor: alpha('#FFFFFF', 0.55) }} />
                  <Text style={{ color: colors.fg, fontSize: 14, fontWeight: '700', letterSpacing: 0.3, flexShrink: 1 }} numberOfLines={1}>{`${nameParts(r).first} ${nameParts(r).last.toUpperCase()}`.trim()}</Text>
                  {r.position ? <View style={{ backgroundColor: 'rgba(0,0,0,0.28)', borderRadius: 7, paddingHorizontal: 6, paddingVertical: 2 }}><Text style={{ color: colors.fg, fontSize: 11, fontWeight: '700' }}>{`P${r.position} · ${r.points}`}</Text></View> : null}
                </View>))}
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12 }}>
              <MotoBadge name={tm.name} bike={mem[0]?.bike} color={col} size={44} />
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.fg, fontSize: 24, fontWeight: '700' }} numberOfLines={1}>{tm.name}</Text>
                <Text style={{ color: colors.onSoft, fontSize: 16 }}>{`P${tm.position} · ${tm.points} pts`}</Text>
              </View>
            </View>
          </Grad>
        </Press>); })}
    </Screen>
  );
}

// ---------------------------------------------------------------- News
export function MotoNews({ navigation }) {
  const { prefs, setOpt } = usePrefs(); const sel = Array.isArray(prefs.opts.motoNewsSel) && prefs.opts.motoNewsSel.length ? prefs.opts.motoNewsSel : MOTO_SOURCES.map((x) => x.id);
  const [n, setN] = useState(0); const [shown, setShown] = useState(10); const mf = useMotoFavs(); const m = useMoto();
  const d = useAsync(() => fetchNews(sel, n ? { fresh: true } : undefined, MOTO_SOURCES), [sel.join(','), n]);
  const cats = useAsync(() => (m.season ? categories(m.season.id) : Promise.resolve(null)), [m.season?.id]);
  const st = useAsync(() => (m.season && cats.v?.[0] ? standings(m.season.id, cats.v[0].id) : Promise.resolve(null)), [m.season?.id, cats.v?.[0]?.id]);
  const toggle = (id) => { const next = sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id]; if (next.length) setOpt('motoNewsSel', next); };
  const plain = (x) => String(x || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const terms = useMemo(() => { const out = new Set(); (st.v || []).filter((r) => mf.has(r.riderId)).forEach((r) => { const last = plain(nameParts(r).last); if (last.length >= 4) out.add(last); out.add(plain(r.name)); }); return [...out]; }, [st.v, mf.ids.join(',')]);
  const only = !!prefs.opts.motoNewsFav;
  const isMoto = (x) => x.source !== 'mg-bbc' || /moto|ducati|aprilia|marquez|bagnaia|martin|bezzecchi|acosta|quartararo|yamaha|honda|ktm|superbike/i.test(`${x.title} ${x.summary || ''}`);
  const all = (d.v?.items || []).filter(isMoto); const items = only ? all.filter((x) => { const t = plain(`${x.title} ${x.summary || ''}`); return terms.some((w) => t.includes(w)); }) : all;
  const savedList = useSaved(); const savedIds = useMemo(() => new Set(savedList.map((z) => z.id)), [savedList]);
  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text style={{ color: colors.fg, fontSize: 24, fontWeight: '800', fontStyle: 'italic' }}>News</Text>
        <Pressable onPress={() => navigation.navigate('SavedNews')} hitSlop={10} accessibilityLabel="Saved articles" style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: 6 }, pressed && { opacity: 0.6 }]}><Ionicons name="bookmark-outline" size={20} color={colors.accentText} /><Text style={{ color: colors.accentText, fontWeight: '700' }}>Saved</Text></Pressable>
        <Pressable onPress={() => setN(n + 1)} hitSlop={10} accessibilityLabel="Reload news" style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: 6 }, pressed && { opacity: 0.6 }]}><Ionicons name="refresh" size={18} color={colors.accentText} /><Text style={{ color: colors.accentText, fontWeight: '700', fontSize: 15 }}>Reload</Text></Pressable>
      </View>
      <Pressable accessibilityRole="switch" accessibilityState={{ checked: only }} onPress={() => setOpt('motoNewsFav', !only)} style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 99, borderWidth: 1, borderColor: only ? colors.gold : colors.line, backgroundColor: only ? alpha(colors.gold, 0.18) : 'transparent' }, pressed && { opacity: 0.7 }]}>
        <Ionicons name={only ? 'star' : 'star-outline'} size={16} color={only ? colors.gold : colors.muted} /><Text style={{ color: only ? colors.fg : colors.muted, fontWeight: '700', fontSize: 14 }}>My riders only</Text>
      </Pressable>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {MOTO_SOURCES.map((x) => { const on = sel.includes(x.id); return (
          <Pressable key={x.id} onPress={() => toggle(x.id)} style={({ pressed }) => [{ paddingHorizontal: 12, paddingVertical: 7, borderRadius: 99, borderWidth: 1, borderColor: on ? colors.accent : colors.line, backgroundColor: on ? colors.accentSoft : colors.surface2 }, pressed && { opacity: 0.7 }]}>
            <Text style={{ color: on ? colors.fg : colors.muted, fontWeight: '600', fontSize: 14 }}>{x.name}</Text></Pressable>); })}
      </View>
      {d.loading && <Skeleton rows={4} />}
      {d.error && <Note>News could not be loaded: {d.error}</Note>}
      {d.v && !items.length && <Note>{only ? (terms.length ? 'No stories about your riders in these sources right now. Switch the filter off to see everything.' : 'You have no favourite riders yet. Star some in the Paddock tab, or switch the filter off.') : 'No stories right now. Check your connection, or pick more sources.'}</Note>}
      {d.v?.failed?.length ? <Note>{`Not reachable right now: ${d.v.failed.join(', ')}.`}</Note> : null}
      {items.slice(0, shown).map((x, i) => <Story key={x.id} x={x} i={i} saved={savedIds.has(x.id)} />)}
      {items.length > shown ? <Press onPress={() => setShown(shown + 8)}><View style={{ height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface2, borderWidth: 1, borderColor: colors.line }}><Text style={{ color: colors.fg, fontWeight: '700', fontSize: 16 }}>{`Show more (${items.length - shown})`}</Text></View></Press> : null}
    </Screen>
  );
}

const s = StyleSheet.create({
  month: { color: colors.onSoft, fontFamily: 'label', fontSize: 13, lineHeight: LABEL, letterSpacing: 2, fontWeight: '800', marginTop: 6 },
  card: { height: CARD, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12 },
  plain: { backgroundColor: colors.surface, borderColor: colors.line, borderWidth: 1, borderRadius: 22, overflow: 'hidden' },
  rn: { width: 46, height: 46, borderRadius: 16, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' }, rb: { color: colors.fg, fontSize: 17, fontWeight: '800' },
  code: { backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 }, codeT: { color: colors.fg, fontSize: 12, fontWeight: '800', letterSpacing: 1 },
  nm: { color: colors.fg, fontSize: 18, fontWeight: '700', flexShrink: 1 }, sub: { color: colors.muted, fontSize: 14 },
  team: { color: colors.muted, fontFamily: 'label', fontSize: 12, letterSpacing: 2.2, fontWeight: '600' },
});
