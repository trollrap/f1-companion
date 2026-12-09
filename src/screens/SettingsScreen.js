import React, { useState, useRef, useEffect } from 'react';
import { View, Switch, Pressable, StyleSheet, Linking, TextInput, LayoutAnimation, Animated, Easing, Share, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Text } from '../components/Text';
import Screen, { Card, Note } from '../components/Screen';
import { Avatar, useProfile, ProfileBg } from '../components/Avatar';
import { NotifPrefs } from '../components/Shared';
import Dropdown from '../components/Dropdown';
import { usePrefs, SESSION_TYPES, OPTS } from '../hooks/usePrefs';
import { runDiagnostics } from '../lib/diagnostics';
import { sendTestNotification, notificationsAvailable } from '../lib/notifications';
import { checkResults } from '../lib/resultAlerts';
import { SOURCES } from '../api/news';
import { checkNews, readNewsLog, readBgRuns } from '../lib/newsAlerts';
import { ensurePermission } from '../lib/notifications';
import { checkOta, applyOta } from '../lib/ota';
import { checkUpdate, currentVersion, updatesConfigured, installUpdate, canInstallInApp } from '../lib/update';
import { clearCache } from '../lib/cache';
import { missingPictures } from '../lib/media';
import Reveal from '../components/Reveal';
import ColorPicker from '../components/ColorPicker';
import { restartApp } from '../lib/reload';
import { homeLayout, HOME_CARDS } from '../lib/homeLayout';
import { hideAll } from '../lib/spoiler';
import { Segmented } from '../components/Shared';
import { exportBackup, findBackups, restoreFrom } from '../lib/backup';
import { Alert } from '../lib/dialog';
import CodePrompt from '../components/CodePrompt';
import { useNavigation, useRoute } from '@react-navigation/native';
import { colors, alpha, teamColors } from '../theme';
import { CHANGELOG, LATEST } from '../data/changelog';
import { kvGet, kvSet } from '../lib/kv';
import { pinWidget, refreshWidgets } from '../widgets/handler';
import { pushToken } from '../lib/push';
import { useFavs } from '../hooks/useFavs';
import { localDriverInfo } from '../api/history';

const Btn = ({ children, onPress, disabled }) => (
  <Pressable onPress={onPress} disabled={disabled} style={({ pressed }) => [s.btn, (pressed || disabled) && { opacity: 0.6 }]}><Text style={s.btnText}>{children}</Text></Pressable>
);
const Sw = ({ label, hint, value, onChange }) => (
  <View style={s.row}><View style={{ flex: 1, paddingRight: 12 }}><Text style={s.label}>{label}</Text>{hint ? <Text style={s.hint}>{hint}</Text> : null}</View>
    <Switch value={!!value} onValueChange={onChange} trackColor={{ true: colors.accent, false: colors.surface2 }} thumbColor="#fff" /></View>
);
// One collapsed row per group of options; tap to unfold.
const ago = (t) => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`; };
// Which favourite drivers the result alerts watch. Empty selection = all favourites.
function FavAlertChips({ o, setOpt }) {
  const favs = useFavs(); const ids = favs && Array.isArray(favs.drivers) ? favs.drivers : []; const sel = Array.isArray(o.alertDrivers) ? o.alertDrivers : ids;
  if (!ids.length) return <Text style={s.hint}>Favourite drivers in the Paddock to choose whose results you get alerts for.</Text>;
  const flip = (id) => { const cur = sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id]; setOpt('alertDrivers', cur); };
  return (<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingVertical: 6 }}>{ids.map((id) => { const on = sel.includes(id); let n = id; try { n = localDriverInfo(id)?.name || id; } catch {}
    return (<Pressable key={id} accessibilityRole="switch" accessibilityState={{ checked: on }} onPress={() => flip(id)} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 18, borderWidth: 1, borderColor: on ? colors.accent : colors.line, backgroundColor: on ? alpha(colors.accent, 0.15) : 'transparent' }}><Ionicons name={on ? 'notifications' : 'notifications-off-outline'} size={14} color={on ? colors.accent : colors.muted} /><Text style={{ color: on ? colors.fg : colors.muted, fontWeight: on ? '700' : '500' }}>{n}</Text></Pressable>); })}</View>);
}
function NewsStatus({ tick }) {
  const [log, setLog] = useState(null); const [runs, setRuns] = useState([]);
  useEffect(() => { readNewsLog().then(setLog); readBgRuns().then(setRuns); }, [tick]);
  return (
    <View style={{ gap: 4, paddingVertical: 4 }}>
      <Text style={s.hint}>{runs.length ? `Background checks seen: ${runs.length}, last ${ago(runs[runs.length - 1])}.` : 'No background check has run yet. Android may take hours to start the first one.'}</Text>
      {log ? <Text style={s.hint}>{`Last check ${ago(log.t)}${log.force ? ' (manual)' : ''}: ${log.sent} alert${log.sent === 1 ? '' : 's'} sent.`}</Text> : <Text style={s.hint}>No check recorded yet. Tap "Check news now".</Text>}
      {(log?.src || []).map((x) => <Text key={x.name} style={s.hint}>{`${x.ok ? '✓' : '✗'} ${x.name}: ${x.ok ? `${x.count} stories, ${x.fresh} new${x.baseline ? ' (first look, no alert)' : ''}` : x.err || 'failed'}`}</Text>)}
    </View>);
}
// Settings search: the box at the top sets this; every section reads all the text inside it (titles, labels, hints) and hides itself when nothing matches.
let OPEN = ''; // a section named by the screen that opened Settings (the Alerts bell) starts expanded
let SCROLL = null; // the page's scroll view, so the opened section can be scrolled into view
let FIND = ''; // set on every render of the screen, so sections can stay direct children of it (keeps the page spacing)
const textOf = (n) => { if (n == null || typeof n === 'boolean') return ''; if (typeof n === 'string' || typeof n === 'number') return String(n); if (Array.isArray(n)) return n.map(textOf).join(' '); const p = n.props || {}; return [p.label, p.hint, p.title, p.placeholder, textOf(p.children)].filter(Boolean).join(' '); };
// Headings are folders: tapping one opens or closes the sections under it, so the page stays short. "You" is always open. A search or the Alerts bell opens everything.
let GOPEN = {}; let GTOG = () => {}; let CURG = '';
const groupShown = () => CURG === 'You' || !!FIND.trim() || !!OPEN || !!GOPEN[CURG];
const Group = ({ children }) => { CURG = children; if (FIND.trim()) return null; if (children === 'You') return <Text style={s.group}>{children}</Text>; const open = !!OPEN || !!GOPEN[children];
  return (<Pressable onPress={() => GTOG(children)} accessibilityRole="button" accessibilityState={{ expanded: open }} style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 12, paddingHorizontal: 14, borderRadius: 16, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, marginTop: 4 }, pressed && { opacity: 0.8 }]}><Text style={[s.group, { margin: 0, padding: 0 }]}>{children}</Text><Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={20} color={colors.muted} /></Pressable>); };
function Section({ icon, title, summary, children, start = false }) {
  const q = FIND.trim().toLowerCase(); if (!groupShown()) return null;
  if (q && !`${title} ${summary || ''} ${textOf(children)}`.toLowerCase().includes(q)) return null;
  return <SectionBody icon={icon} title={title} summary={summary} start={start || !!q || (!!OPEN && title === OPEN)} forceOpen={!!q}>{children}</SectionBody>;
}
function SectionBody({ icon, title, summary, children, start = false, forceOpen }) {
  const [open0, setOpen] = useState(start); React.useEffect(() => { if (start) setOpen(true); }, [start]);
  const open = open0 || forceOpen; const rot = React.useRef(new Animated.Value(start ? 1 : 0)).current;
  const box = React.useRef(null); const isTarget = !!OPEN && title === OPEN;
  React.useEffect(() => {
    if (!isTarget) return undefined;
    const t = setTimeout(() => { try { const sc = SCROLL && SCROLL.current; if (sc && box.current && sc.getInnerViewNode) box.current.measureLayout(sc.getInnerViewNode(), (x, y) => sc.scrollTo({ y: Math.max(0, y - 70), animated: true }), () => {}); } catch {} }, 450);
    return () => clearTimeout(t);
  }, [isTarget]);
  const flip = () => { LayoutAnimation.configureNext(LayoutAnimation.create(220, 'easeInEaseOut', 'opacity')); Animated.timing(rot, { toValue: open ? 0 : 1, duration: 200, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(); setOpen(!open); };
  return (
    <View ref={box} collapsable={false} style={s.sec}>
      <LinearGradient pointerEvents="none" colors={[alpha(colors.fg, 0.045), alpha(colors.fg, 0.01)]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <Pressable onPress={flip} style={({ pressed }) => [s.secHead, pressed && { opacity: 0.8 }]} accessibilityRole="button" accessibilityState={{ expanded: open }}>
        <View style={s.ico}><Ionicons name={icon} size={20} color={colors.accentText} /></View>
        <View style={{ flex: 1 }}><Text style={s.secTitle}>{title}</Text>{summary ? <Text style={s.hint} numberOfLines={1}>{summary}</Text> : null}</View>
        <Animated.View style={{ transform: [{ rotate: rot.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] }) }] }}><Ionicons name="chevron-down" size={20} color={colors.muted} /></Animated.View>
      </Pressable>
      {open ? <Reveal><View style={s.secBody}>{children}</View></Reveal> : null}
    </View>
  );
}
const SWATCHES = ['#F43F4B', '#FF6A00', '#F5C400', '#22C55E', '#14B8A6', '#2D8CFF', '#7C5CFF', '#FF2D87', '#E5E7EB'];
const GAPS = [['leader', 'To the leader'], ['ahead', 'Interval (to the car ahead)']];
const HOURS = Array.from({ length: 24 }, (_, h) => { const t = `${String(h).padStart(2, '0')}:00`; return [t, t]; });
const TEAM_NAMES = { red_bull: 'Red Bull', rb: 'Racing Bulls', aston_martin: 'Aston Martin', alpine: 'Alpine', haas: 'Haas', mclaren: 'McLaren', mercedes: 'Mercedes', ferrari: 'Ferrari', williams: 'Williams', sauber: 'Sauber', audi: 'Audi', cadillac: 'Cadillac' };
export default function SettingsScreen() {
  const { prefs, toggle, toggleResults, setOpt, setOpts } = usePrefs(); const o = prefs.opts;
  const [pushTok, setPushTok] = useState('');
  const [results, setResults] = useState([]); const [running, setRunning] = useState(false); const [msg, setMsg] = useState(''); const [upd, setUpd] = useState('');
  const [find, setFind] = useState(''); FIND = find; const [gopen, setGopen] = useState({}); GOPEN = gopen; GTOG = (g) => { LayoutAnimation.configureNext(LayoutAnimation.create(200, 'easeInEaseOut', 'opacity')); setGopen((x) => ({ ...x, [g]: !x[g] })); }; const [msgT, setMsgT] = useState(''); const [bk, setBk] = useState('');
  // Secret: five quick taps on About, then the code, open the developer menu.
  const nav = useNavigation(); const [prof] = useProfile(); const route = useRoute(); OPEN = route?.params?.open || ''; const scrollRef = useRef(null); SCROLL = scrollRef; const taps = useRef({ n: 0, t: 0 }); const [codeOpen, setCodeOpen] = useState(false);
  const aboutTap = () => { const now = Date.now(); const k = taps.current; k.n = now - k.t < 1500 ? k.n + 1 : 1; k.t = now; if (k.n >= 5) { k.n = 0; setCodeOpen(true); } };
  const check = async () => { setResults([]); setRunning(true); try { await runDiagnostics((r) => setResults((x) => [...x, r])); } finally { setRunning(false); } };
  const on = SESSION_TYPES.filter((t) => prefs.types[t]).length;
  const [pickC, setPickC] = useState(o.accent || colors.accent); const [custom, setCustom] = useState(false);
  // Lists the drivers and team logos this phone looked for but has no picture of, so they can be added by hand (tools/media-fetch/manual/...).
  const shareMissing = async () => {
    const { drivers, logos } = missingPictures();
    if (!drivers.length && !logos.length) { setMsg('Nothing missing so far. Open some old seasons (Standings, Paddock) first, then check again.'); return; }
    const nm = (id) => { try { const i = localDriverInfo(id); return i ? `${i.name}  (${id})` : id; } catch { return id; } };
    const text = `F1 Companion: pictures not found\n\nDRIVERS (${drivers.length}): save as <id>.png in tools/media-fetch/manual/drivers/\n${drivers.map(nm).join('\n') || '-'}\n\nTEAM LOGOS (${logos.length}): save as <id>.png in tools/media-fetch/manual/logos/\n${logos.join('\n') || '-'}`;
    try { await Share.share({ message: text }); } catch {}
  };
  const applyColour = async (hex) => { setMsg('Saving the colour…'); await setOpt('accent', hex).catch(() => {}); setMsg('Colour saved. The app restarts to use it everywhere. If it does not, close it completely and open it again.'); setTimeout(async () => { const r = await restartApp(); if (!r) setMsg('Colour saved. Close the app completely (swipe it away) and open it again to see it everywhere.'); }, 900); };
  return (
    <Screen header={false} scrollRef={scrollRef}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, borderRadius: 14, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line }}>
        <Ionicons name="search" size={18} color={colors.muted} />
        <TextInput value={find} onChangeText={setFind} placeholder="Search settings" placeholderTextColor={colors.muted} accessibilityLabel="Search settings" autoCorrect={false} style={{ flex: 1, color: colors.fg, fontSize: 16, paddingVertical: 12 }} />
        {find ? <Pressable accessibilityRole="button" accessibilityLabel="Clear search" hitSlop={10} onPress={() => setFind('')}><Ionicons name="close-circle" size={18} color={colors.muted} /></Pressable> : null}
      </View>
      <Group>You</Group>
      <Pressable onPress={() => nav.navigate('Profile')} accessibilityRole="button" accessibilityLabel="My profile" style={({ pressed }) => [{ marginBottom: 0, opacity: pressed ? 0.7 : 1 }]}>
        <LinearGradient colors={[colors.accent + '55', colors.accent + '0D']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, overflow: 'hidden', borderRadius: 16, borderWidth: 1, borderColor: colors.accent + '66' }}>
          <ProfileBg p={prof} />
          {prof.photo ? <Avatar p={prof} size={48} /> : <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: colors.accent + '44', alignItems: 'center', justifyContent: 'center' }}><Ionicons name="person" size={22} color={colors.fg} /></View>}
          <View style={{ flex: 1 }}><Text style={{ color: colors.fg, fontSize: 17, fontWeight: '800' }}>{(prefs.opts.profile && prefs.opts.profile.name) || 'Create your profile'}</Text><Text style={{ color: colors.onSoft, fontSize: 13 }}>Name, photo, favourites and number</Text></View>
          <Ionicons name="chevron-forward" size={18} color={colors.muted} />
        </LinearGradient>
      </Pressable>
      <Group>Look and feel</Group>
      <Section icon="contrast-outline" title="Theme" summary={o.theme === 'light' ? 'White' : o.theme === 'amoled' ? 'AMOLED black' : 'Dark'}>
        {[['dark', 'Dark', 'The default look.'], ['amoled', 'AMOLED black', 'Pure black background. Saves battery on OLED screens.'], ['light', 'White', 'A light theme. Some screens with photos are still tuned for dark.']].map(([k, label, hint]) => { const on = (o.theme || 'dark') === k; return (
          <Pressable key={k} onPress={async () => { if (on) return; setMsgT('Saving the theme…'); await setOpt('theme', k === 'dark' ? null : k).catch(() => {}); setMsgT('Theme saved. The app restarts to use it everywhere.'); setTimeout(async () => { await restartApp(); }, 900); }} style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 }, pressed && { opacity: 0.7 }]}>
            <Ionicons name={on ? 'radio-button-on' : 'radio-button-off'} size={22} color={on ? colors.accent : colors.muted} />
            <View style={{ flex: 1 }}><Text style={{ color: colors.fg, fontSize: 17, fontWeight: '700' }}>{label}</Text><Text style={{ color: colors.muted, fontSize: 14 }}>{hint}</Text></View>
          </Pressable>); })}
        {msgT ? <Note>{msgT}</Note> : null}
      </Section>
      <Section icon="color-palette-outline" title="Accent colour" summary={o.accent ? o.accent : 'Default red'}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 6 }}>
          {SWATCHES.map((c) => { const sel = (o.accent || '#F43F4B').toUpperCase() === c; return (
            <Pressable key={c} onPress={() => { setPickC(c); setCustom(false); }} accessibilityLabel={`Colour ${c}`} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: c, borderWidth: pickC.toUpperCase() === c ? 3 : 1, borderColor: pickC.toUpperCase() === c ? '#fff' : colors.line, alignItems: 'center', justifyContent: 'center' }}>{sel ? <Ionicons name="checkmark" size={20} color="#000" /> : null}</Pressable>); })}
          <Pressable onPress={() => setCustom(!custom)} accessibilityLabel="Pick any colour" style={{ height: 44, paddingHorizontal: 14, borderRadius: 22, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface2, flexDirection: 'row', alignItems: 'center', gap: 6 }}><Ionicons name="color-wand-outline" size={18} color={colors.accentText} /><Text style={{ color: colors.fg, fontWeight: '700' }}>Custom</Text></Pressable>
        </View>
        {custom ? <View style={{ marginTop: 12 }}><ColorPicker value={pickC} onChange={setPickC} /></View> : null}
        <Btn onPress={() => applyColour(pickC)}>Apply this colour</Btn>
        <Btn onPress={() => { setPickC('#F43F4B'); applyColour(null); }}>Back to the default red</Btn>
        <Note>The app restarts once so the colour is used on every screen.</Note>
        {msg ? <Note>{msg}</Note> : null}
      </Section>
      <Section icon="color-palette-outline" title="Team colours" summary={!o.teamTheme || o.teamTheme === 'off' ? 'Off' : o.teamTheme === 'fav' ? 'My favourite team' : (TEAM_NAMES[o.teamTheme] || o.teamTheme)}>
        <Note>Tints the whole app with a team's colour instead of your accent colour. Pick a team, or follow your first favourite team (star a team in the Paddock). Change it any time, for example each race weekend. The app restarts to apply it.</Note>
        <Dropdown value={o.teamTheme || 'off'} options={[['off', 'Off, use my accent colour'], ['fav', 'My first favourite team'], ...Object.keys(teamColors).map((k) => [k, TEAM_NAMES[k] || k])]} onChange={async (v) => { await setOpt('teamTheme', v); setTimeout(() => { restartApp().catch(() => {}); }, 700); }} prefix="Team" />
      </Section>
      <Section icon="text-outline" title="Font and text size" summary={`${o.font === 'system' ? 'Phone font' : o.font === 'classic' ? 'Classic font' : 'App font'} · ${Math.round((Number(o.textScale) || 0.9) * 100)}%`}>
        <Segmented value={o.font === 'system' ? 'system' : o.font === 'classic' ? 'classic' : 'default'} onChange={(v) => setOpt('font', v)} items={[['default', 'App font'], ['classic', 'Classic'], ['system', 'Phone']]} />
        <Segmented value={String(Number(o.textScale) || 0.9)} onChange={(v) => setOpt('textScale', Number(v))} items={[['0.9', 'S'], ['1', 'M'], ['1.1', 'L'], ['1.2', 'XL'], ['1.3', 'XXL']]} />
        <Text style={{ color: colors.fg, fontSize: 17 }}>This is how normal text looks with your choice. Lap 52 of 71, P4, +3.2s.</Text>
        <Note>Changes show as screens redraw. Restart the app if something still looks old.</Note>
      </Section>
      <Section icon="options-outline" title="Display" summary={`${o.clock24 ? '24-hour' : '12-hour'} clock · gaps ${GAPS.find(([k]) => k === o.gap)[1].toLowerCase()}`}>
        <Sw label="24-hour clock" value={o.clock24} onChange={(v) => setOpt('clock24', v)} />
        <Sw label="Start race pages in track time" hint="Otherwise they open in your device's time." value={o.trackTime} onChange={(v) => setOpt('trackTime', v)} />
        <Sw label="Team principal on Paddock cards" value={o.padPrincipal !== false} onChange={(v) => setOpt('padPrincipal', v)} />
        <Sw label="Driver position and points on Paddock cards" value={o.padStats !== false} onChange={(v) => setOpt('padStats', v)} />
        <Text style={[s.label, { marginTop: 12, marginBottom: 8 }]}>Home shows first</Text>
        <Dropdown value={o.homeFirst === 'teams' ? 'teams' : 'drivers'} options={[['drivers', 'Your drivers'], ['teams', 'Your teams']]} onChange={(v) => setOpt('homeFirst', v)} />
        <Text style={[s.label, { marginTop: 12, marginBottom: 8 }]}>Default gap style</Text>
        <Dropdown value={o.gap} options={GAPS} onChange={(v) => setOpt('gap', v)} />
      </Section>
      <Section icon="eye-outline" title="Colour-blind friendly" summary={o.colorblind ? 'On: blue and orange' : 'Off'}>
        <Note>Swaps the red and green used for good and bad news (gains, losses, retirements) for blue and orange, which stay distinct for red-green colour blindness. The app restarts to apply it.</Note>
        <Segmented value={o.colorblind ? 'on' : 'off'} onChange={async (v) => { await setOpt('colorblind', v === 'on'); setTimeout(() => { restartApp().catch(() => {}); }, 700); }} items={[['off', 'Off'], ['on', 'On']]} />
      </Section>
      <Group>Home and content</Group>
      <Section icon="reorder-three-outline" title="Home layout" summary="Reorder or hide the cards on Home">
        {homeLayout(o.homeLayout).map((x, i, arr) => { const label = (HOME_CARDS.find(([k]) => k === x.k) || [])[1]; const move = (d) => { const n = [...arr]; const j = i + d; if (j < 0 || j >= n.length) return; [n[i], n[j]] = [n[j], n[i]]; LayoutAnimation.configureNext(LayoutAnimation.create(200, 'easeInEaseOut', 'opacity')); setOpt('homeLayout', n); };
          return (<View key={x.k} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6 }}>
            <Switch value={x.on} onValueChange={(v) => setOpt('homeLayout', arr.map((y) => (y.k === x.k ? { ...y, on: v } : y)))} trackColor={{ true: colors.accent }} />
            <Text style={{ color: x.on ? colors.fg : colors.muted, fontSize: 17, flex: 1 }}>{label}</Text>
            <Pressable onPress={() => move(-1)} hitSlop={8} style={{ padding: 8, opacity: i === 0 ? 0.3 : 1 }}><Ionicons name="chevron-up" size={22} color={colors.fg} /></Pressable>
            <Pressable onPress={() => move(1)} hitSlop={8} style={{ padding: 8, opacity: i === arr.length - 1 ? 0.3 : 1 }}><Ionicons name="chevron-down" size={22} color={colors.fg} /></Pressable>
          </View>); })}
        <Btn onPress={() => setOpt('homeLayout', null)}>Reset the order</Btn>
      </Section>
      <Section icon="pin-outline" title="Pinned pages" summary={`${(o.pins || []).length} pinned`}>
        <Note>Pinned pages get a shortcut strip at the top of Home. Up to 8. Choose and reorder them on their own screen.</Note>
        <Btn icon="pin-outline" onPress={() => nav.navigate('PinnedPages')}>Choose pinned pages</Btn>
      </Section>
      <Section icon="person-outline" title="Driver names" summary={{ full: 'First and last', surname: 'Surname only', code: 'Three-letter code' }[o.nameStyle || 'full']}>
        <Segmented value={o.nameStyle || 'full'} onChange={(v) => setOpt('nameStyle', v)} items={[['full', 'Full'], ['surname', 'Surname'], ['code', 'Code']]} />
        <Note>Applies to the driver rows in standings, results, Home and Paddock lists. Some screens (headings, quizzes, charts) always use full names. Codes come from the history, and fall back to the first three letters of the surname for brand-new drivers.</Note>
      </Section>
      <Section icon="eye-off-outline" title="Spoiler guard" summary={o.spoiler ? 'On' : 'Off'}>
        <Sw label="Hide results until tapped" hint="For watching races on delay. Hides Home results, the race recap, standings, race results and calendar winners until you tap them. Live timing is not hidden. Taps are forgotten when the app closes." value={!!o.spoiler} onChange={(v) => { setOpt('spoiler', v); hideAll(); }} />
        {o.spoiler ? <Btn onPress={hideAll}>Hide everything again</Btn> : null}
      </Section>
      <Group>Alerts</Group>
      <Section icon="notifications-outline" title="Notifications" summary={`${on} sessions · ${prefs.results ? 'results on' : 'results off'}`}>
        {!notificationsAvailable() && <Note>Alerts only work in the installed app, not in Expo Go.</Note>}
        <Text style={s.hint}>Tap the sessions you want an alert for.</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
          {SESSION_TYPES.filter((t) => o.sport !== 'motogp' || !['Practice 3', 'Sprint Qualifying'].includes(t)).map((t) => { const sel = !!prefs.types[t]; return (
            <Pressable key={t} onPress={() => toggle(t)} accessibilityRole="switch" accessibilityState={{ checked: sel }} style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 22, borderWidth: 1, borderColor: sel ? colors.accent : colors.line, backgroundColor: sel ? colors.accentSoft : colors.surface2 }, pressed && { opacity: 0.7 }]}>
              <Ionicons name={sel ? 'notifications' : 'notifications-off-outline'} size={16} color={sel ? colors.accent : colors.muted} />
              <Text style={{ color: sel ? colors.fg : colors.muted, fontWeight: sel ? '700' : '500', fontSize: 15 }}>{t}</Text>
            </Pressable>); })}
        </View>
        <View style={{ marginTop: 10 }}><NotifPrefs title="Remind me before" /></View>
        <Sw label="Birthdays and win anniversaries" hint="At 9:00 on a favourite driver's birthday and on the anniversary of their first win." value={!!o.bdays} onChange={(v) => setOpt('bdays', v)} />
        <Sw label="Race morning reminder" hint="At 8:00 on the day of a race or sprint, with the start time." value={!!o.raceMorning} onChange={(v) => setOpt('raceMorning', v)} />
        <Sw label="Monday recap" hint="On Monday from 9:00, one notification about the latest race and your favourite drivers and teams. Runs when the app opens, and in the background when result alerts are on." value={!!o.mondayRecap} onChange={(v) => setOpt('mondayRecap', v)} />
        <Sw label="Results: only when my drivers are in it" hint="Race, sprint and qualifying result alerts are skipped unless one of the drivers below is in the results. The alert then lists their finishes." value={!!o.resultsFavOnly} onChange={(v) => setOpt('resultsFavOnly', v)} />
        <FavAlertChips o={o} setOpt={setOpt} />
        <Sw label="Quiet hours" hint="No alerts between the times below." value={!!o.quiet?.on} onChange={(v) => setOpt('quiet', { from: '23:00', to: '07:00', raceOk: true, ...(o.quiet || {}), on: v })} />
        {o.quiet?.on ? (<View style={{ gap: 12 }}>
          <Dropdown value={o.quiet.from || '23:00'} options={HOURS} onChange={(v) => setOpt('quiet', { ...o.quiet, from: v })} prefix="From" />
          <Dropdown value={o.quiet.to || '07:00'} options={HOURS} onChange={(v) => setOpt('quiet', { ...o.quiet, to: v })} prefix="Until" />
          <Sw label="Still alert me for the race" hint="Race start alerts ignore quiet hours." value={o.quiet.raceOk !== false} onChange={(v) => setOpt('quiet', { ...o.quiet, raceOk: v })} />
          <Note>Alerts already scheduled are updated the next time the app opens. Result and news alerts that arrive during quiet hours are skipped.</Note>
        </View>) : null}
        <Sw label="Session results" hint="A notification once a qualifying, sprint or race result is published. Android can be minutes late." value={prefs.results} onChange={toggleResults} />
        <Btn onPress={async () => { const n = await checkResults({ force: true }); setMsg(n ? `Sent ${n} result alert${n > 1 ? 's' : ''}.` : 'No new results to send right now.'); }}>Check for results now</Btn>
        <Btn onPress={async () => { const r = await sendTestNotification(); setMsg(r === 'ok' ? 'A test alert arrives in 5 seconds.' : r === 'denied' ? 'Notifications are not allowed for this app. Enable them in system settings.' : 'Alerts only work in the installed app.'); }}>Send a test alert</Btn>
        {msg ? <Note>{msg}</Note> : null}
      </Section>
      {Platform.OS === 'android' ? (
        <Section icon="cloud-upload-outline" title="Push alerts (app closed)" summary="free server, news and results">
          <Note>Android often stops background checks to save battery. Push alerts come from a free GitHub job instead, so new stories and finished sessions reach you even when the app is closed. Set it up once with PUSH_SETUP.md (inside the project): it needs this phone's token.</Note>
          <Btn icon="key-outline" onPress={async () => { setMsg('Getting the token…'); const r = await pushToken(); if (r.token) { setPushTok(r.token); setMsg('Token ready. Share it to yourself and save it as the GitHub secret EXPO_PUSH_TOKENS.'); } else setMsg(r.error); }}>Get this phone's push token</Btn>
          {pushTok ? (<><Note>{pushTok}</Note><Btn icon="share-outline" onPress={() => Share.share({ message: pushTok }).catch(() => {})}>Share or copy the token</Btn></>) : null}
        </Section>) : null}
      {Platform.OS === 'android' ? (
        <Section icon="apps-outline" title="Home screen widgets" summary="Next race, podium, standings, MotoGP">
          <Note>Widgets show the next race with a countdown, the last podium, the top five drivers and the next MotoGP weekend. They refresh when you open the app and about every 30 minutes by themselves. You can also add them by holding an empty spot on your home screen and choosing F1 Companion.</Note>
          {[['NextRace', 'Next race'], ['LastResult', 'Last race podium'], ['Standings', 'Driver standings'], ['MotoNext', 'Next MotoGP']].map(([k, l]) => (
            <Btn key={k} icon="add-circle-outline" onPress={async () => { const ok = await pinWidget(k); setMsg(ok ? `Confirm "${l}" on your home screen.` : 'Your launcher cannot add widgets from here. Hold an empty spot on the home screen and pick F1 Companion.'); }}>{`Add "${l}"`}</Btn>))}
          <Btn icon="refresh" onPress={async () => { const ok = await refreshWidgets(); setMsg(ok ? 'Widgets refreshed.' : 'No widget is on the home screen yet, or widgets are not in this build.'); }}>Refresh widgets now</Btn>
        </Section>) : null}
      <Section icon="newspaper-outline" title="News alerts" summary={`${SOURCES.filter((x) => (o.newsAlerts || {})[x.id]).length} sources on`}>
        <Note>Get a notification when a source you pick publishes a new story. Android decides when the background check runs, so alerts can be late, and some phones only run it when the app is allowed to use the battery freely (button below). Tapping an alert opens the story in the app. Off by default.</Note>
        {SOURCES.map((x) => <Sw key={x.id} label={x.name} value={(o.newsAlerts || {})[x.id]} onChange={async (v) => { if (v) await ensurePermission(); setOpt('newsAlerts', { ...(o.newsAlerts || {}), [x.id]: v }); }} />)}
        <Btn onPress={async () => { const n = await checkNews({ force: true }); setMsg(n ? `Sent ${n} news alert${n > 1 ? 's' : ''}.` : 'No new stories from your sources right now.'); }}>Check news now</Btn>
        <Sw label="Only my favourite drivers and teams" value={o.newsFavOnly} onChange={(v) => setOpt('newsFavOnly', v)} />
        <NewsStatus tick={msg} />
        <Note>If checks never run in the background, Android is limiting the app. Set Battery to Unrestricted for this app, then leave it a few hours.</Note>
        <Btn icon="notifications-outline" onPress={() => nav.navigate('AlertsInbox')}>Open the alerts inbox</Btn>
        <Btn icon="battery-charging-outline" onPress={async () => { try { await require('expo-intent-launcher').startActivityAsync('android.settings.IGNORE_BATTERY_OPTIMIZATION_SETTINGS'); } catch { Linking.openSettings(); } }}>Allow background use (battery)</Btn>
        <Btn icon="settings-outline" onPress={() => Linking.openSettings()}>Open app settings</Btn>
        {msg ? <Note>{msg}</Note> : null}
      </Section>
      <Section icon="phone-portrait-outline" title="Haptics" summary={o.haptics === false ? 'Off' : 'On'}>
        <Sw label="Vibration on key moments" hint="A short buzz at lights out, when a card pack opens, on right and wrong answers in games and on steward calls." value={o.haptics !== false} onChange={(v) => setOpt('haptics', v)} />
        <Note>Sound effects are not included: custom sounds need a new app build.</Note>
      </Section>
      <Group>Language and speed</Group>
      <Section icon="language-outline" title="Language" summary={o.lang === 'el' ? 'Ελληνικά · Beta' : 'English'}>
        {[['en', 'English', null], ['el', 'Ελληνικά', 'BETA']].map(([k, label, tag]) => {
          const on = (o.lang === 'el' ? 'el' : 'en') === k;
          return (
            <Pressable key={k} onPress={() => setOpt('lang', k)} style={({ pressed }) => [s.row, { paddingVertical: 12 }, pressed && { opacity: 0.7 }]} accessibilityRole="radio" accessibilityState={{ selected: on }}>
              <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Text style={[s.label, on && { color: colors.fg, fontWeight: '700' }]}>{label}</Text>
                {tag ? <View style={{ backgroundColor: colors.accentSoft, borderColor: colors.accent, borderWidth: 1, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 1 }}><Text style={{ color: colors.accentText, fontFamily: 'label', fontWeight: '700', fontSize: 10, letterSpacing: 1.2 }}>{tag}</Text></View> : null}
              </View>
              <Ionicons name={on ? 'radio-button-on' : 'radio-button-off'} size={22} color={on ? colors.accent : colors.muted} />
            </Pressable>);
        })}
        <Note>Names of drivers, teams and team principals stay as they are.</Note>
        {o.lang === 'el' ? <Note>The Greek translation is in beta. Some texts may still appear in English.</Note> : null}
      </Section>
      <Section icon="speedometer-outline" title="Performance" summary={`photos ${o.photos ? 'on' : 'off'} · motion ${o.reduceMotion ? 'reduced' : 'full'}`}>
        <Sw label="Driver photos in lists" hint="Turn off if lists feel slow on this phone." value={o.photos} onChange={(v) => setOpt('photos', v)} />
        <Sw label="Reduce motion" hint="Fewer animations." value={o.reduceMotion} onChange={(v) => setOpt('reduceMotion', v)} />
        <Btn onPress={async () => setMsg(`Cleared ${await clearCache()} cached responses.`)}>Clear cached data</Btn>
      </Section>
      <Section icon="airplane-outline" title="Offline mode" summary={o.offline ? 'On: saved data only' : 'Off'}>
        <Sw label="Use saved data only" hint="Nothing is downloaded. Screens show what the app saved earlier (the offline history always works). Good for saving data or flying. Screens with nothing saved show a message." value={!!o.offline} onChange={(v) => setOpt('offline', v)} />
      </Section>
      <Group>Data and updates</Group>
      <Section icon="save-outline" title="Backup and restore" summary="Move everything to a new phone">
        <Note>A backup holds your fantasy saves, settings, predictions, friends and favourites in one file.</Note>
        <Btn tone="solid" icon="download-outline" onPress={async () => { setBk('Making the backup…'); try { setBk(await exportBackup()); } catch (e) { setBk(''); Alert.alert('Backup failed', String(e?.message || e)); } }}>Back up now</Btn>
        <Btn icon="cloud-upload-outline" onPress={async () => { try { const l = await findBackups(); if (!l.length) { Alert.alert('No backup found', 'Choose the folder that holds your f1-companion-backup file.'); return; }
          Alert.alert('Restore which backup?', 'This replaces the data on this phone with the backup.', [{ text: 'Cancel', style: 'cancel' }, ...l.slice(0, 4).map((b) => ({ text: b.name.slice(-30), onPress: async () => { try { const r = await restoreFrom(b.uri); setBk(`Restored ${r.keys} items (${r.saves} fantasy saves). Restarting…`); setTimeout(() => restartApp(), 1200); } catch (e) { Alert.alert('Restore failed', String(e?.message || e)); } } }))]); } catch (e) { Alert.alert('Restore failed', String(e?.message || e)); } }}>Restore from a backup file</Btn>
        <Sw label="Weekly backup reminder" hint="Shows a card on Home when your last backup is more than a week old." value={o.backupNudge !== false} onChange={(v) => setOpt('backupNudge', v)} />
        {bk ? <Note>{bk}</Note> : null}
      </Section>
      <Section icon="cloud-download-outline" title="App updates" summary={`Installed ${currentVersion()}`}>
        <Note>{updatesConfigured() ? 'Checks GitHub for a newer release.' : 'Not set up: add your GitHub repository in src/config.js.'}</Note>
        {updatesConfigured() ? <Btn onPress={async () => { setUpd('Checking…'); const o = await checkOta(); if (o.status === 'ready') { setUpd('Update downloaded. Restarting…'); if (await applyOta()) return; setUpd('Update downloaded. Close the app completely and open it again to use it.'); return; } const r = await checkUpdate(true); setUpd(r.status === 'available' ? `Version ${r.version} is available.` : r.status === 'current' ? 'You have the latest version.' : r.status === 'none' ? 'No release has been published on GitHub yet, so there is nothing to update to.' : r.status === 'error' ? `Could not check: ${r.error}` : ''); if (r.status === 'available') { if (canInstallInApp() && /\.apk$/i.test(r.url)) { setUpd(`Downloading ${r.version}… 0%`); const i = await installUpdate(r, (p) => setUpd(`Downloading ${r.version}… ${Math.round(p * 100)}%`)); setUpd(i.ok ? 'Download finished. Confirm the install on the Android screen.' : `Could not install here (${i.error}). Opening the download instead.`); if (!i.ok) Linking.openURL(r.url).catch(() => {}); } else Linking.openURL(r.url).catch(() => {}); } }}>Check for updates</Btn> : null}
        {upd ? <Note>{upd}</Note> : null}
      </Section>
      <Section icon="pulse-outline" title="Data check" summary="Test every service from this phone">
        <Btn onPress={check} disabled={running}>{running ? 'Checking…' : 'Check data sources'}</Btn>
        {results.map((r) => (
          <View key={r.name} style={s.res}>
            <Text style={[s.mark, { color: r.ok ? colors.good : colors.accent }]}>{r.ok ? '✓' : '✗'}</Text>
            <View style={{ flex: 1 }}><Text style={s.label}>{r.name}</Text><Text style={s.hint}>{r.detail} · {r.ms} ms</Text></View>
          </View>))}
      </Section>
      <Section icon="refresh-outline" title="Reset" summary="Back to the default settings">
        <Btn onPress={() => { setOpts(Object.fromEntries(Object.entries(OPTS).filter(([k]) => !['lang', 'name', 'welcomed', 'accent', 'sport'].includes(k)))); setMsg('Display and performance settings were reset.'); }}>Reset display settings</Btn>
        {msg ? <Note>{msg}</Note> : null}
      </Section>
      <Group>About</Group>
      {groupShown() ? <Changelog /> : null}
      <Section icon="information-circle-outline" title="About and data" summary={`F1 Companion v${currentVersion()}`}>
        <Btn icon="server-outline" onPress={() => nav.navigate('Storage')}>Storage and data</Btn>
        <Btn icon="bug-outline" onPress={() => nav.navigate('CrashLog')}>Crash log</Btn>
        <Btn onPress={shareMissing}>Missing pictures (share list)</Btn>
        <Btn icon="mail-outline" onPress={() => nav.navigate('Report')}>Send a report</Btn>
        <Pressable onPress={aboutTap} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 6 }}>
          <View style={s.ico}><Ionicons name="information-circle-outline" size={22} color={colors.accentText} /></View>
          <View style={{ flex: 1 }}><Text style={s.secTitle}>About</Text><Text style={s.hint}>{`F1 Companion v${currentVersion()}`}</Text></View>
        </Pressable>
        <View style={s.bubble}><Text style={{ color: colors.fg, fontSize: 16, fontWeight: '600' }}>👋 Hi from trollrap!</Text><Text style={s.hint}>Every bug you find is a hidden feature. Probably.</Text></View>
      </Section>
      <CodePrompt visible={codeOpen} title="Enter the code" onClose={() => setCodeOpen(false)} onSubmit={(c) => { if (c.toLowerCase() !== 'op81') return false; setCodeOpen(false); nav.navigate('Dev'); return true; }} />
    </Screen>
  );
}
function Changelog() {
  const [seen, setSeen] = useState(LATEST);
  useEffect(() => { kvGet('changelogSeen', null).then((v) => setSeen(v)); }, []);
  return (
    <Section icon="gift-outline" title="Changelog" summary={seen !== LATEST ? `New in ${LATEST}` : `v${LATEST}`}>
      {CHANGELOG.map((c, i) => (
        <View key={c.v} style={{ gap: 3, paddingVertical: 6 }} onLayout={() => { if (seen !== LATEST) { kvSet('changelogSeen', LATEST); } }}>
          <Text style={{ color: i === 0 ? colors.accent : colors.fg, fontWeight: '800', fontSize: 16 }}>{`v${c.v}`}</Text>
          {c.items.map((t) => <Text key={t} style={s.hint}>{`· ${t}`}</Text>)}
        </View>))}
    </Section>);
}
const s = StyleSheet.create({
  sec: { borderRadius: 22, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, overflow: 'hidden' },
  secHead: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 }, secBody: { paddingHorizontal: 14, paddingBottom: 14 },
  ico: { width: 38, height: 38, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accentSoft },
  secTitle: { color: colors.fg, fontSize: 19, fontWeight: '700' },
  group: { color: colors.onSoft, fontSize: 12, fontWeight: '800', letterSpacing: 1.8, textTransform: 'uppercase', marginTop: 10, marginLeft: 6 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 8, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  label: { color: colors.fg, fontSize: 17, fontWeight: '600' }, hint: { color: colors.muted, fontSize: 14 },
  btn: { marginTop: 12, backgroundColor: colors.surface2, borderRadius: 12, padding: 12, alignItems: 'center', borderWidth: 1, borderColor: colors.line }, btnText: { color: colors.fg, fontWeight: '700', fontSize: 16 },
  res: { flexDirection: 'row', gap: 10, paddingVertical: 8, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line }, mark: { width: 20, fontSize: 18, fontWeight: '800' },
  bubble: { marginTop: 14, alignSelf: 'flex-start', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 16, borderBottomLeftRadius: 4, backgroundColor: colors.accentSoft, borderWidth: 1, borderColor: alpha(colors.accent, 0.35), gap: 2 },
});
