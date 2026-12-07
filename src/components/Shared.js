import { up } from '../lib/i18n';
import React, { useEffect, useRef, useState } from 'react';
import { View, Pressable, StyleSheet, Animated, Image, Easing, LayoutAnimation, PanResponder, ScrollView } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Text } from './Text';
import { Ionicons } from '@expo/vector-icons';
import { useTint } from '../lib/tint';
import { colors, alpha } from '../theme';
import { LEADS, usePrefs } from '../hooks/usePrefs';
import { codeOf } from '../api/history';
import { useTeamColor } from '../hooks/useTeams';
import { Card, Eyebrow } from './Screen';
import Grad, { Scrim } from './Grad';
import { circuitFor } from '../data/circuits';
import { flag } from '../lib/time';
import { driverPhoto, driverFace, photoIsDownloaded, teamLogo, teamLogoWide, logoTint, numberImage, principalPhoto } from '../lib/media';
import { principalsOf } from '../data/principals';
import { useNavigation } from '@react-navigation/native';
import { YEAR } from '../api/openf1';
import { useFavs } from '../hooks/useFavs';
import Reveal from './Reveal';
import Press from './Press';
import CountUp from './CountUp';

export function Countdown({ ms, large }) {
  let t = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(t / 86400); t %= 86400; const h = Math.floor(t / 3600); t %= 3600; const m = Math.floor(t / 60); t %= 60;
  return (
    <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }} accessibilityRole="timer">
      {[[d, 'DAYS'], [h, 'HRS'], [m, 'MIN'], [t, 'SEC']].map(([v, l], i) => (
        <View key={l} style={{ flex: 1, alignItems: 'center', gap: 5 }}>
          <View style={[s.tile, large && { paddingVertical: 12 }, i === 3 && { borderColor: alpha(colors.accent, 0.5) }]}><Text style={[s.tileText, large && { fontSize: 36 }, i === 3 && { color: colors.accentText }]}>{String(v).padStart(2, '0')}</Text></View>
          <Text style={s.tileLabel}>{l}</Text>
        </View>
      ))}
    </View>
  );
}
// Multi-select when `value` is an array.
export function Chips({ items, value, onChange }) {
  const on = (v) => (Array.isArray(value) ? value.includes(v) : value === v);
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
      {items.map(([v, l]) => (
        <Pressable key={String(v)} onPress={() => onChange(v)} style={({ pressed }) => [s.chip, on(v) && s.chipOn, pressed && { opacity: 0.8 }]}>
          {on(v) && Array.isArray(value) ? <Ionicons name="checkmark" size={14} color={colors.accentText} /> : null}
          <Text style={{ color: on(v) ? colors.fg : colors.muted, fontWeight: '600', fontSize: 15 }}>{l}</Text>
        </Pressable>
      ))}
    </View>
  );
}
export function NotifPrefs({ title = 'Notifications' }) {
  const { prefs, toggleLead } = usePrefs();
  return (<View><Eyebrow>{title}</Eyebrow><Text style={{ color: colors.muted, fontSize: 15, marginTop: 8 }}>Choose when to be alerted before a session. Pick as many as you like.</Text><Chips items={LEADS} value={prefs.leads} onChange={toggleLead} /></View>);
}
// Segmented control with a sliding indicator.
// Many or long options do not fit one row, so they become pills that scroll sideways (the selected one scrolls into view).
export function Segmented({ items, value, onChange }) {
  const chars = items.reduce((n, [, l]) => n + String(l).length, 0);
  if (items.length >= 5 || chars > 34 || (items.length === 4 && chars > 26)) return <PillRow items={items} value={value} onChange={onChange} />;
  return <SegmentedBar items={items} value={value} onChange={onChange} />;
}
function PillRow({ items, value, onChange }) {
  const tint = useTint();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 2, paddingRight: 8 }} style={{ flexGrow: 0 }}>
      {items.map(([v, l]) => { const on = v === value; return (
        <Pressable key={String(v)} onPress={() => onChange(v)} accessibilityRole="button" accessibilityState={{ selected: on }} style={({ pressed }) => [{ paddingHorizontal: 16, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: on ? tint : colors.line, backgroundColor: on ? alpha(tint, 0.2) : colors.surface }, pressed && { opacity: 0.8 }]}>
          <Text style={{ color: on ? colors.fg : colors.muted, fontWeight: on ? '700' : '600', fontSize: 15 }}>{l}</Text>
        </Pressable>); })}
    </ScrollView>);
}
function SegmentedBar({ items, value, onChange }) {
  const tint = useTint();
  const [w, setW] = useState(0); const x = useRef(new Animated.Value(0)).current; const idx = Math.max(0, items.findIndex(([v]) => v === value));
  const seg = w ? (w - 8) / items.length : 0; const live = useRef({}); live.current = { seg, idx, n: items.length, items, onChange };
  const drag = useRef(false);
  useEffect(() => { if (drag.current) return; Animated.timing(x, { toValue: idx * seg, duration: 200, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(); }, [idx, seg]);
  // The selected box can be dragged left or right; it settles on the segment it is released over.
  const pan = useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 8 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
    onPanResponderGrant: () => { drag.current = true; x.stopAnimation(); },
    onPanResponderMove: (_, g) => { const c = live.current; x.setValue(Math.max(0, Math.min((c.n - 1) * c.seg, c.idx * c.seg + g.dx))); },
    onPanResponderRelease: (_, g) => {
      const c = live.current; drag.current = false; const to = Math.max(0, Math.min(c.n - 1, Math.round(c.idx + g.dx / (c.seg || 1))));
      Animated.timing(x, { toValue: to * c.seg, duration: 160, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
      if (to !== c.idx) c.onChange(c.items[to][0]);
    },
    onPanResponderTerminate: () => { drag.current = false; const c = live.current; Animated.timing(x, { toValue: c.idx * c.seg, duration: 160, useNativeDriver: true }).start(); },
    onPanResponderTerminationRequest: () => false,
  })).current;
  return (
    <View style={s.seg} onLayout={(e) => setW(e.nativeEvent.layout.width)} {...pan.panHandlers}>
      {seg > 0 && <Animated.View style={[s.segInd, { width: seg, transform: [{ translateX: x }] }]} />}
      {items.map(([v, l]) => (
        <Pressable key={v} onPress={() => onChange(v)} style={s.segBtn}><Text style={{ color: value === v ? colors.onAccent : colors.muted, fontWeight: '600', fontSize: 15 }}>{l}</Text></Pressable>
      ))}
    </View>
  );
}
// Two-line driver name: small first name over a bold surname.
export function DriverName({ first, last, size = 18, align, dark }) {
  const fg = dark ? '#FFFFFF' : colors.fg, mu = dark ? 'rgba(255,255,255,0.78)' : colors.muted; // dark: sits on a photo with a dark fade, so always light text
  const { prefs } = usePrefs(); const mode = prefs.opts.nameStyle || 'full';
  if (mode !== 'full' && last) return (<Text style={{ color: fg, fontSize: size, fontWeight: '700', lineHeight: size * 1.1 }} numberOfLines={1}>{mode === 'code' ? codeOf(first, last) : last}</Text>);
  return (
    <View style={{ alignItems: align === 'right' ? 'flex-end' : 'flex-start' }}>
      {first ? <Text style={{ color: mu, fontSize: Math.max(11, size * 0.62), lineHeight: Math.max(13, size * 0.72) }} numberOfLines={1}>{first}</Text> : null}
      <Text style={{ color: fg, fontSize: size, fontWeight: '700', lineHeight: size * 1.1 }} numberOfLines={1}>{last}</Text>
    </View>
  );
}
// Head and shoulders photo cropped tight on the face. Renders nothing when the driver has no photo.
export function HeadShot({ id, size = 48, color, round }) {
  const photo = driverPhoto(id); if (!photo) return null;
  const face = driverFace(id), dl = photoIsDownloaded(id);
  return (
    <View style={{ width: size, height: size, borderRadius: round ? size / 2 : size * 0.28, overflow: 'hidden', backgroundColor: alpha(color || colors.muted, 0.2), ...(round ? { borderWidth: 2, borderColor: 'rgba(255,255,255,0.25)' } : null) }}>
      {face ? <Image source={face} resizeMode="cover" resizeMethod="resize" fadeDuration={0} style={{ position: 'absolute', width: size, height: size }} />
        : dl ? <Image source={photo} resizeMode="cover" resizeMethod="resize" fadeDuration={0} style={{ position: 'absolute', width: size * 1.45, height: size * 1.45, left: -size * 0.225, top: -size * 0.02 }} />
        : <Image source={photo} resizeMode="cover" resizeMethod="resize" fadeDuration={0} style={{ position: 'absolute', width: size * 1.8, height: size * 1.8, left: -size * 0.4, top: -size * 0.12 }} />}
    </View>
  );
}
// A dark overlay that blinks twice, used to point at the row a screen has just scrolled to.
export function Flash() {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.sequence([Animated.timing(v, { toValue: 1, duration: 260, useNativeDriver: true }), Animated.timing(v, { toValue: 0.15, duration: 300, useNativeDriver: true }), Animated.timing(v, { toValue: 1, duration: 260, useNativeDriver: true }), Animated.timing(v, { toValue: 0, duration: 700, useNativeDriver: true })]).start(); }, []);
  return <Animated.View pointerEvents="none" style={{ ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.62)', opacity: v }} />;
}
// One row of any classification: position, driver, optional head photo or team logo, then time/gap and points.
// Tinted with the team colour; `logoId` adds a faint team logo behind the right side.
// A favourite driver's photo box gets a gold stroke around it.
const FAVRING = { borderWidth: 1, borderColor: colors.gold, borderRadius: 13, overflow: 'hidden' };
export const ResultLine = React.memo(function ResultLine({ pos, first, last, color, right, sub, fav, fastest, onPress, style, photoId, logoId, midLogoId, slotLogoId, champion, index, tags, flash, rowRef, photoSrc, logoSrc }) {
  const { prefs } = usePrefs(); const photos = prefs.opts.photos !== false; const slot = slotLogoId ? teamLogo(slotLogoId) : null;
  const gold = pos === 1 || champion; const wm = logoSrc || (logoId ? teamLogo(logoId) : null), mid = midLogoId ? teamLogo(midLogoId) : null;
  const body = (
    <View ref={rowRef} collapsable={false}><Grad color={color || colors.muted} from={champion ? 0.42 : 0.26} to={0.03} dir="h" radius={14} border={gold ? 0.7 : 0.22} style={[{ marginTop: 6 }, gold && { borderColor: alpha(colors.gold, champion ? 0.95 : 0.55), borderWidth: champion ? 1.5 : 1 }, style]}>
      {wm ? <Image source={wm} resizeMode="contain" resizeMethod="resize" fadeDuration={0} style={[s.wm, logoTint(logoId)]} /> : null}
      <View style={s.line}>
        <View style={[s.posBox, { backgroundColor: alpha(gold ? colors.gold : color || colors.muted, gold ? 0.22 : 0.28) }, fav && !(photos && (photoSrc || photoId)) && { borderWidth: 2, borderColor: colors.gold }]}><Text style={[s.pos, gold && { color: colors.gold }]}>{pos ?? '–'}</Text></View>
        <View style={{ flex: 1 }}>
          <DriverName first={first} last={last} size={18} />
          {champion ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3, alignSelf: 'flex-start', marginTop: 3, backgroundColor: alpha(colors.gold, 0.18), borderRadius: 7, paddingHorizontal: 6, paddingVertical: 2 }}><Ionicons name="trophy" size={11} color={colors.gold} /><Text style={{ color: colors.gold, fontFamily: 'label', fontWeight: '700', fontSize: 10, letterSpacing: 1.2 }}>CHAMPION</Text></View> : null}
          {tags && tags.length ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 4 }}>{tags.map((g) => <View key={g.text} style={{ borderRadius: 7, paddingHorizontal: 6, paddingVertical: 2, backgroundColor: alpha(g.bad === false ? colors.good : colors.gold, 0.18), borderWidth: 1, borderColor: alpha(g.bad === false ? colors.good : colors.gold, 0.55) }}><Text style={{ color: g.bad === false ? colors.good : colors.gold, fontSize: 11, fontWeight: '700' }}>{g.text}</Text></View>)}</View> : null}
        </View>
        {photoSrc && photos ? <View style={[{ width: 46, height: 46, borderRadius: 13, overflow: 'hidden', backgroundColor: alpha(color || colors.muted, 0.2) }, fav && FAVRING]}><Image source={photoSrc} resizeMode="cover" style={{ width: 46, height: 46 }} /></View> : photoId && photos ? <View style={fav ? [FAVRING, { borderRadius: 15 }] : null}><HeadShot id={photoId} size={46} color={color} /></View> : null}
        {slot ? <Image source={slot} resizeMode="contain" resizeMethod="resize" fadeDuration={0} style={[{ width: 44, height: 44, opacity: 0.95 }, logoTint(slotLogoId)]} /> : null}
        {mid ? <Image source={mid} resizeMode="contain" resizeMethod="resize" fadeDuration={0} style={[{ width: 44, height: 44, opacity: 0.4 }, logoTint(midLogoId)]} /> : null}
        <View style={{ alignItems: 'flex-end', minWidth: 64 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>{fastest ? <Ionicons name="flash" size={14} color={colors.purple} /> : null}<Text style={s.time}>{right}</Text></View>
          {sub ? <Text style={[s.sub, { textAlign: 'right' }]}>{sub}</Text> : null}
        </View>
      </View>
      {flash ? <Flash /> : null}
    </Grad></View>
  );
  const out = onPress ? <Press onPress={onPress} scale={0.985}>{body}</Press> : body;
  return index == null ? out : <Reveal index={index} dx={14}>{out}</Reveal>;
});
export const driverParams = (r, year) => ({ driverId: r.driverId, name: r.name || `${r.first} ${r.last}`.trim(), first: r.first, last: r.last, teamId: r.teamId, team: r.team, ...(year && year < YEAR ? { year } : {}) });
// Race and sprint results from Jolpica. Tap a row to open the driver.
export function ResultRow({ r, photo = true, index, tags, flash, rowRef, year }) {
  const favs = useFavs(); const tc = useTeamColor(); const nav = useNavigation();
  const start = r.grid > 0 ? `Started P${r.grid}` : r.grid === 0 ? 'Pit lane' : '';
  const sub = [start, Number.isFinite(r.points) ? `${r.points} pts` : ''].filter(Boolean).join('\n');
  return <ResultLine pos={r.position} first={r.first} last={r.last} color={tc(r.teamId)} right={r.time} sub={sub} fav={r.driverId && favs.isDriver(r.driverId)} fastest={r.fastest} index={index} tags={tags} flash={flash} rowRef={rowRef}
    logoId={r.teamId} photoId={photo ? r.driverId : null} onPress={r.driverId ? () => nav.navigate('Driver', driverParams(r, year)) : undefined} />;
}
export function CircuitBox({ meeting }) {
  const nav = useNavigation(); const c = circuitFor(meeting); const [open, setOpen] = useState(true);
  return (
    <Card onPress={() => { LayoutAnimation.configureNext(LayoutAnimation.create(220, 'easeInEaseOut', 'opacity')); setOpen(!open); }}>
      <Eyebrow right={open ? 'Hide' : 'Show'}>Circuit</Eyebrow>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 12 }}>
        <Text style={{ fontSize: 30 }}>{flag(meeting.country_code)}</Text>
        <View style={{ flex: 1 }}>
          <Text style={{ color: colors.fg, fontSize: 20, fontWeight: '700' }}>{c ? c.name : meeting.circuit_short_name}</Text>
          <Text style={s.sub}>{c ? `${c.stats[0][1]} · ${c.stats[1][1]} turns · ${c.stats[2][1]} laps` : 'Track map and details'}</Text>
        </View>
      </View>
      {open && c ? (
        <View style={{ marginTop: 12, gap: 6 }}>
          {c.stats.map(([k, v]) => (<View key={k} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4, borderTopWidth: 1, borderTopColor: colors.line }}><Text style={{ color: colors.muted, fontSize: 14 }}>{k}</Text><Text style={{ color: colors.fg, fontSize: 14, fontWeight: '700', flexShrink: 1, textAlign: 'right', marginLeft: 12 }}>{String(v)}</Text></View>))}
        </View>) : null}
      {open ? <Pressable onPress={() => nav.navigate('Circuit', { meeting })} accessibilityRole="button" style={({ pressed }) => [{ marginTop: 12, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: alpha(colors.accent, 0.16), borderWidth: 1, borderColor: alpha(colors.accent, 0.5) }, pressed && { opacity: 0.8 }]}><Text style={{ color: colors.fg, fontWeight: '800', fontSize: 15 }}>Track map and full details</Text></Pressable> : null}
    </Card>
  );
}
export function StarButton({ on, onPress, label, small, bare }) {
  const sc = useRef(new Animated.Value(1)).current; const z = small ? 32 : 40;
  const press = () => { Animated.sequence([Animated.timing(sc, { toValue: 0.8, duration: 70, useNativeDriver: true }), Animated.spring(sc, { toValue: 1, friction: 4, useNativeDriver: true })]).start(); onPress(); };
  return (
    <Pressable onPress={press} hitSlop={8} accessibilityLabel={label} accessibilityState={{ selected: on }}>
      <Animated.View style={{ transform: [{ scale: sc }], width: z, height: z, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: bare ? 'transparent' : on ? alpha(colors.gold, 0.18) : 'rgba(0,0,0,0.28)' }}>
        <Ionicons name={on ? 'star' : 'star-outline'} size={small ? 18 : 22} color={on ? colors.gold : colors.fg} />
      </Animated.View>
    </Pressable>
  );
}
// Compact stat tiles. `cols` per row (2 or 3).
export function StatGrid({ items, cols = 2, accent }) {
  const w = cols === 3 ? '31%' : '48.5%';
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
      {items.map(([k, v], n) => (
        <View key={k} style={{ width: w }}>
          <Reveal index={n % 6}>
            <View style={{ backgroundColor: colors.surface2, borderRadius: 16, paddingVertical: 12, paddingHorizontal: 14, borderWidth: 1, borderColor: colors.line }}>
              <Text style={{ color: colors.muted, fontFamily: 'label', fontSize: 10, letterSpacing: 1.4 }} numberOfLines={1}>{up(k)}</Text>
              <CountUp value={v} style={{ color: accent && k === accent ? colors.accentText : colors.fg, fontSize: 22, fontWeight: '700', marginTop: 2, fontVariant: ['tabular-nums'] }} />
            </View>
          </Reveal>
        </View>
      ))}
    </View>
  );
}
// Shows the first two rows of boxes; a button over a deep fade below reveals the rest, and hides them again.
export function ExpandStats({ items, cols = 3, rows = 2, accent }) {
  const tint = useTint();
  const [open, setOpen] = useState(false); const n = cols * rows;
  if (items.length <= n) return <StatGrid items={items} cols={cols} accent={accent} />;
  const flip = () => { LayoutAnimation.configureNext(LayoutAnimation.create(240, 'easeInEaseOut', 'opacity')); setOpen(!open); };
  // Closed: the first row in full, the second row dimmed behind the button. No gradient panel over the card (it never matched the card's own colour).
  const first = items.slice(0, cols), rest = items.slice(cols, n);
  return (
    <View>
      <StatGrid items={open ? items : first} cols={cols} accent={accent} />
      {!open ? <View pointerEvents="none" style={{ opacity: 0.28, marginTop: -4 }}><StatGrid items={rest} cols={cols} accent={accent} /></View> : null}
      <Pressable onPress={flip} hitSlop={6} style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, alignSelf: 'center', marginTop: open ? 12 : -34, paddingHorizontal: 16, height: 34, borderRadius: 17, backgroundColor: alpha(tint, 0.18), borderWidth: 1, borderColor: tint }, pressed && { opacity: 0.8 }]}>
        <Text style={{ color: colors.fg, fontWeight: '700', fontSize: 14 }}>{open ? 'Show less' : 'Show all stats'}</Text><Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={16} color={tint} />
      </Pressable>
    </View>
  );
}
// Driver card (Paddock, compare picker, team page): team gradient, number, and the portrait with a dark fade behind the name.
// `center` puts a faded portrait in the middle of the card (team page).
export const DriverBox = React.memo(function DriverBox({ d, fav, onPress, onStar, height = 150, center }) {
  const tc = useTeamColor(); const color = tc(d.teamId); const photo = driverPhoto(d.driverId), numImg = numberImage(d.driverId); const big = height * 1.12;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [{ flex: 1 }, pressed && { transform: [{ scale: 0.98 }] }]}>
      <Grad color={color} from={0.6} to={0.08} radius={18} border={fav ? 0.9 : 0.4} style={[{ height }, fav && { borderColor: colors.gold }]}>
        {photo && center ? <Image source={photo} resizeMode="cover" resizeMethod="resize" fadeDuration={0} style={{ position: 'absolute', alignSelf: 'center', width: height * 1.0, height: height * 1.0, bottom: -height * 0.02, opacity: 1 }} />
          : photo ? <Image source={photo} resizeMode="cover" resizeMethod="resize" fadeDuration={0} style={{ position: 'absolute', right: -big * 0.08, bottom: -big * 0.07, width: big, height: big }} />
          : d.number != null ? <Text style={{ position: 'absolute', right: 6, bottom: -14, opacity: 0.55, fontFamily: 'display', fontWeight: '800', fontSize: height * 0.6, color: colors.onSoft }}>{d.number}</Text> : null}
        {photo ? <Scrim dir="v" from={0} to={0.6} style={{ top: '58%' }} /> : null}
        {photo && !center ? <Scrim dir="h" from={0.32} to={0} style={{ right: '40%' }} /> : null}
        <View style={{ flex: 1, padding: 12, justifyContent: 'space-between' }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            {numImg ? <Image source={numImg} resizeMode="contain" resizeMethod="resize" fadeDuration={0} style={{ width: 52, height: 28, opacity: 0.65 }} /> : <Text style={{ opacity: 0.65, fontFamily: 'display', fontWeight: '800', fontSize: 26, color: colors.fg }}>{photo ? d.number ?? '' : ''}</Text>}
            {onStar ? <StarButton small on={fav} onPress={onStar} label={`Favourite ${d.first} ${d.last}`} /> : null}
          </View>
          <DriverName first={d.first} last={d.last} size={20} dark={!!photo} />
        </View>
      </Grad>
    </Pressable>
  );
});
export function TeamBadge({ teamId, name, size = 40 }) {
  const tc = useTeamColor(); const logo = teamLogo(teamId), wide = logo ? teamLogoWide(teamId) : false;
  // wide wordmark logos: a wider slot that spills a little sideways when there is room, a round badge when the badge is tiny
  if (logo && !(wide && size < 30)) return wide
    ? <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}><Image source={logo} resizeMode="contain" resizeMethod="resize" style={[{ width: size * 1.6, height: size }, logoTint(teamId)]} /></View>
    : <Image source={logo} resizeMode="contain" resizeMethod="resize" style={[{ width: size, height: size }, logoTint(teamId)]} />;
  return <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: alpha(tc(teamId), 0.3), borderWidth: 1, borderColor: alpha(tc(teamId), 0.7), alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: colors.fg, fontFamily: 'label', fontWeight: '700', fontSize: size * 0.38 }}>{String(name || '?').slice(0, 2).toUpperCase()}</Text></View>;
}
// Team card for the Paddock: driver numbers and names on the left, team name and points below, big faded logo on the right.
// No photos in it, so the whole list stays light.
export const TeamRow = React.memo(function TeamRow({ t, lineup = [], fav, onPress, onStar }) {
  const tc = useTeamColor(); const color = tc(t.teamId); const { prefs } = usePrefs(); const showBoss = prefs.opts.padPrincipal !== false, showStats = prefs.opts.padStats !== false; const boss = showBoss ? principalsOf(t.teamId)[0] : null, bossPhoto = principalPhoto(t.teamId);
  return (
    <Press onPress={onPress} scale={0.985}>
      <Grad color={color} from={0.8} to={0.1} dir="h" radius={18} border={fav ? 0.9 : 0.45} style={[{ padding: 14 }, fav && { borderColor: colors.gold }]}>
        {boss ? (
          <View pointerEvents="none" style={{ position: 'absolute', right: 12, bottom: 12, width: 84, alignItems: 'center' }}>
            {bossPhoto ? <Image source={bossPhoto} resizeMode="cover" resizeMethod="resize" fadeDuration={0} style={{ width: 64, height: 64, borderRadius: 14, backgroundColor: alpha('#000000', 0.25) }} /> : null}
            <Text style={{ color: colors.onSoft, fontSize: 10, letterSpacing: 1, marginTop: 4 }}>TEAM PRINCIPAL</Text>
            <Text style={{ color: colors.fg, fontSize: 12, fontWeight: '700', textAlign: 'center' }} numberOfLines={2}>{boss.name}</Text>
          </View>) : null}
        <View style={{ gap: 6, marginRight: boss ? 92 : 0 }}>
          {lineup.map((d) => (
            <View key={d.driverId} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Text style={{ width: 32, textAlign: 'right', opacity: 0.55, fontFamily: 'display', fontWeight: '800', fontSize: 18, color: colors.fg, fontStyle: 'italic' }}>{d.number ?? ''}</Text>
              <View style={{ width: 2, height: 20, borderRadius: 1, backgroundColor: alpha('#FFFFFF', 0.55) }} />
              <Text style={{ color: colors.fg, fontSize: 14, fontWeight: '700', letterSpacing: 0.3, flexShrink: 1 }} numberOfLines={1}>{`${d.first || ''} ${String(d.last || '').toUpperCase()}`.trim()}</Text>
              {showStats && d.pos ? <View style={{ backgroundColor: 'rgba(0,0,0,0.28)', borderRadius: 7, paddingHorizontal: 6, paddingVertical: 2 }}><Text style={{ color: colors.fg, fontSize: 11, fontWeight: '700' }}>{`P${d.pos} · ${d.pts}`}</Text></View> : null}
            </View>))}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12, marginRight: boss ? 92 : 0 }}>
          <TeamBadge teamId={t.teamId} name={t.name} size={44} />
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.fg, fontSize: 24, fontWeight: '700' }} numberOfLines={1}>{t.name}</Text>
            <Text style={{ color: colors.onSoft, fontSize: 16 }}>{t.position != null ? `P${t.position} · ${t.points} pts` : t.note || ''}</Text>
          </View>
        </View>
        {onStar ? <View style={{ position: 'absolute', top: 10, right: 10 }}><StarButton small on={fav} onPress={onStar} label={`Favourite ${t.name}`} /></View> : null}
      </Grad>
    </Press>
  );
});
const s = StyleSheet.create({
  tile: { width: '100%', backgroundColor: colors.surface2, borderColor: colors.line, borderWidth: 1, borderRadius: 12, paddingVertical: 8, alignItems: 'center' },
  tileText: { fontFamily: 'display', color: colors.fg, fontSize: 28, fontWeight: '800', fontVariant: ['tabular-nums'] }, tileLabel: { fontFamily: 'label', color: colors.muted, fontSize: 10, letterSpacing: 1.8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 13, paddingVertical: 9, borderRadius: 99, backgroundColor: colors.surface2, borderWidth: 1, borderColor: colors.line }, chipOn: { borderColor: colors.accent, backgroundColor: colors.accentSoft },
  seg: { flexDirection: 'row', backgroundColor: colors.surface, borderRadius: 99, padding: 4, borderWidth: 1, borderColor: colors.line },
  segBtn: { flex: 1, paddingVertical: 10, borderRadius: 99, alignItems: 'center' }, segInd: { position: 'absolute', left: 4, top: 4, bottom: 4, borderRadius: 99, backgroundColor: colors.accent },
  line: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 10 },
  posBox: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' }, pos: { color: colors.fg, fontFamily: 'display', fontWeight: '800', fontSize: 16 },
  wm: { position: 'absolute', right: 6, top: 2, bottom: 2, width: 100, opacity: 0.17 },
  time: { color: colors.fg, fontSize: 17, fontVariant: ['tabular-nums'], fontWeight: '600' }, sub: { color: colors.muted, fontSize: 14 },
});
