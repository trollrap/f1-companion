import React, { useMemo, useState } from 'react';
import { View, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text } from '../components/Text';
import Screen, { Card, Eyebrow, Note } from '../components/Screen';
import Press from '../components/Press';
import Grad from '../components/Grad';
import Reveal from '../components/Reveal';
import { Segmented, HeadShot } from '../components/Shared';
import { StatHeader } from '../components/StatRows';
import { POINTS, CLEAN, LICENCE_ASOF, LICENCE_SOURCE, LICENCE_LIMIT } from '../data/licence';
import { PU_ROWS, PU_KEYS, PU_ALLOW, PU, PU_LATER, PU_LATER_SRC } from '../data/puUsage';
import { usePuLive } from '../lib/puLive';
import { colors, alpha, teamColor } from '../theme';

const todayISO = () => new Date().toISOString().slice(0, 10);
const daysTo = (iso) => Math.ceil((Date.parse(`${iso}T00:00:00Z`) - Date.parse(`${todayISO()}T00:00:00Z`)) / 86400e3);
const nice = (iso) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
// Points still on a licence today: a point drops off on its expiry date.
export function licenceTable() {
  const by = {}; POINTS.forEach((p) => { if (daysTo(p[6]) > 0) { (by[p[0]] = by[p[0]] || { id: p[0], name: p[1], teamId: p[2], list: [] }).list.push({ race: p[3], why: p[4], pts: p[5], exp: p[6], days: daysTo(p[6]) }); } });
  const rows = Object.values(by).map((r) => ({ ...r, total: r.list.reduce((a, x) => a + x.pts, 0), list: r.list.sort((a, b) => a.days - b.days) })).sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));
  const names = new Set(rows.map((r) => r.id));
  // drivers whose every point has dropped off since the list was made
  const gone = []; POINTS.forEach((p) => { if (!names.has(p[0]) && !gone.some((g) => g[0] === p[0])) gone.push([p[0], p[1], p[2]]); });
  return { rows, clean: [...CLEAN, ...gone] };
}
export const licenceOf = (id) => licenceTable().rows.find((r) => r.id === id) || null;
const driverParams = (id, name, teamId) => { const [first, ...rest] = String(name).split(' '); return { driverId: id, name, first, last: rest.join(' '), teamId }; };
const riskColor = (t) => (t >= 10 ? colors.red : t >= 6 ? colors.gold : colors.good);
// 12 small rounded cells, filled to the driver's total
function Meter({ total, color }) {
  return (<View style={{ flexDirection: 'row', gap: 3 }}>{Array.from({ length: LICENCE_LIMIT }, (_, i) => <View key={i} style={{ flex: 1, height: 8, borderRadius: 4, backgroundColor: i < total ? color : alpha(colors.fg, 0.1) }} />)}</View>);
}
export function LicenceScreen({ navigation }) {
  const { rows, clean } = useMemo(licenceTable, []);
  const [open, setOpen] = useState(null);
  const top = rows[0]; const soon = rows.flatMap((r) => r.list.map((x) => ({ ...x, name: r.name, id: r.id }))).filter((x) => x.days <= 45).sort((a, b) => a.days - b.days).slice(0, 6);
  return (
    <Screen header={false}>
      <StatHeader title="Super licence points" icon="id-card" color={colors.gold} note={`Twelve penalty points inside twelve months means a one race ban. Each point drops off a year after the race it was given. Counted from today (${nice(todayISO())}).`} />
      {top ? (
        <Grad color={riskColor(top.total)} from={0.32} to={0.04} radius={22} border={0.4} style={{ padding: 16 }}>
          <Text style={{ color: colors.onSoft, fontSize: 11, letterSpacing: 1.8, fontWeight: '800' }}>CLOSEST TO A BAN</Text>
          <Text style={{ color: colors.fg, fontSize: 26, fontWeight: '900', marginTop: 4 }}>{top.name}</Text>
          <Text style={{ color: colors.fg, fontSize: 15, marginTop: 2 }}>{`${top.total} of ${LICENCE_LIMIT} points · ${LICENCE_LIMIT - top.total} to a ban`}</Text>
          <View style={{ marginTop: 10 }}><Meter total={top.total} color={riskColor(top.total)} /></View>
        </Grad>) : <Card><Text style={{ color: colors.fg, fontSize: 17, fontWeight: '700' }}>Nobody has penalty points right now.</Text></Card>}
      {soon.length ? (
        <Card>
          <Eyebrow>Dropping off soon</Eyebrow>
          {soon.map((x, i) => (
            <View key={`${x.id}${x.race}${i}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderTopWidth: i ? 1 : 0, borderTopColor: colors.line }}>
              <Ionicons name="hourglass-outline" size={18} color={colors.good} />
              <View style={{ flex: 1 }}><Text style={{ color: colors.fg, fontSize: 16, fontWeight: '700' }} numberOfLines={1}>{x.name}</Text><Text style={{ color: colors.muted, fontSize: 13 }} numberOfLines={1}>{`${x.pts} point${x.pts > 1 ? 's' : ''} · ${x.race}`}</Text></View>
              <Text style={{ color: colors.good, fontSize: 14, fontWeight: '800' }}>{x.days === 1 ? 'tomorrow' : `in ${x.days} days`}</Text>
            </View>))}
        </Card>) : null}
      <Eyebrow>All drivers</Eyebrow>
      {rows.map((r, i) => { const c = riskColor(r.total); const on = open === r.id; return (
        <Reveal key={r.id} index={Math.min(i, 6)}>
          <Pressable accessibilityRole="button" onPress={() => setOpen(on ? null : r.id)} style={({ pressed }) => [{ padding: 14, borderRadius: 18, backgroundColor: colors.card, borderWidth: 1, borderColor: alpha(teamColor(r.teamId), 0.45), opacity: pressed ? 0.85 : 1, gap: 10 }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <HeadShot id={r.id} size={40} color={teamColor(r.teamId)} round />
              <Text style={{ flex: 1, color: colors.fg, fontSize: 18, fontWeight: '800' }} numberOfLines={1}>{r.name}</Text>
              <Text style={{ color: c, fontSize: 24, fontWeight: '900' }}>{r.total}</Text><Text style={{ color: colors.muted, fontSize: 13 }}>{`/ ${LICENCE_LIMIT}`}</Text>
              <Ionicons name={on ? 'chevron-up' : 'chevron-down'} size={18} color={colors.muted} />
            </View>
            <Meter total={r.total} color={c} />
            {on ? (<View style={{ gap: 6 }}>
              {r.list.map((x, k) => (<View key={k} style={{ flexDirection: 'row', gap: 10, alignItems: 'center', paddingTop: 6, borderTopWidth: 1, borderTopColor: colors.line }}>
                <Text style={{ width: 30, color: c, fontSize: 18, fontWeight: '900' }}>{`+${x.pts}`}</Text>
                <View style={{ flex: 1 }}><Text style={{ color: colors.fg, fontSize: 15, fontWeight: '700' }}>{x.race}</Text><Text style={{ color: colors.muted, fontSize: 13 }}>{`${x.why} · drops ${nice(x.exp)} (${x.days} days)`}</Text></View>
              </View>))}
              <Press onPress={() => navigation.navigate('Driver', driverParams(r.id, r.name, r.teamId))}><Text style={{ color: colors.accentText, fontWeight: '700', marginTop: 4 }}>Open driver profile</Text></Press>
            </View>) : null}
          </Pressable>
        </Reveal>); })}
      <Card>
        <Eyebrow>Clean licence</Eyebrow>
        <Text style={{ color: colors.fg, fontSize: 15, marginTop: 8, lineHeight: 22 }}>{clean.map((c) => c[1]).join(' · ')}</Text>
      </Card>
      <Note>{`List made on ${nice(LICENCE_ASOF)} from: ${LICENCE_SOURCE}. Penalty points given at races after that date are not included yet, and the dates are taken from that list, so a driver can have more points than shown. Points that have expired since are already removed.`}</Note>
    </Screen>);
}

// ---- power units
const over = (v, cap) => v > cap;
export const puOf = (id) => PU_ROWS.find((r) => r[0] === id) || null;
function Cells({ row, allow, compact }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
      {PU_KEYS.map(([k, label], i) => { const v = row[4 + i], cap = allow[k], bad = over(v, cap), full = v === cap; const c = bad ? colors.red : full ? colors.gold : colors.good; return (
        <View key={k} style={{ width: compact ? '31.5%' : '31.8%', paddingVertical: 8, paddingHorizontal: 8, borderRadius: 12, backgroundColor: alpha(c, 0.12), borderWidth: 1, borderColor: alpha(c, 0.4) }}>
          <Text style={{ color: colors.muted, fontSize: 10, letterSpacing: 1.2, fontWeight: '800' }} numberOfLines={1}>{label.toUpperCase()}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 3 }}><Text style={{ color: c, fontSize: 22, fontWeight: '900' }}>{v}</Text><Text style={{ color: colors.muted, fontSize: 13 }}>{`/ ${cap}`}</Text></View>
        </View>); })}
    </View>);
}
const PuNote = () => <Note>{PU.live ? `Numbers from ${PU.source}, ${PU.asOf}, used / allowed per season. Red = over the allowance, gold = on the limit.` : `Snapshot of the FIA list after ${PU.asOf}, from: ${PU.source}. Races after that are not counted, so later engine changes and grid drops are not in these numbers. Red = over the allowance, gold = on the limit.`}</Note>;
export function PowerUnitScreen({ navigation }) {
  usePuLive();
  const [yr, setYr] = useState(2026); const [team, setTeam] = useState('all'); const allow = PU_ALLOW[yr];
  const score = (r) => PU_KEYS.reduce((a, [k], i) => a + Math.max(0, r[4 + i] - allow[k]) * 3 + r[4 + i] / allow[k], 0);
  const list = useMemo(() => PU_ROWS.filter((r) => team === 'all' || r[2] === team).sort((a, b) => score(b) - score(a)), [yr, team, PU.asOf, PU.live]);
  const teams = [...new Set(PU_ROWS.map((r) => r[2]).filter(Boolean))];
  const nOver = PU_ROWS.reduce((n, r) => n + PU_KEYS.filter(([k], i) => r[4 + i] > allow[k]).length, 0);
  return (
    <Screen header={false}>
      <StatHeader title="Power unit tracker" icon="hardware-chip" color={colors.accentText} note="How many engines, turbos and electronics each driver has used, against the number allowed in a season. Going over the allowance means a grid penalty." />
      <Segmented value={yr} onChange={setYr} items={[[2026, '2026 allowance'], [2027, '2027 allowance']]} />
      <Card>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {PU_KEYS.map(([k, l]) => (<View key={k} style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 99, backgroundColor: colors.surface2 }}><Text style={{ color: colors.fg, fontSize: 13, fontWeight: '700' }}>{`${l} ${allow[k]}`}</Text></View>))}
        </View>
        <Text style={{ color: colors.muted, fontSize: 13, marginTop: 10 }}>{yr === 2026 ? 'Allowed per driver in 2026 (each includes one bonus element).' : 'Allowed per driver in 2027. Several drivers already hold more than this, so they would need new rules or penalties if the same parts carried over.'}</Text>
        <Text style={{ color: nOver ? colors.red : colors.good, fontSize: 14, fontWeight: '800', marginTop: 6 }}>{nOver ? `${nOver} element counts above the ${yr} allowance in this snapshot` : `Nothing above the ${yr} allowance in this snapshot`}</Text>
      </Card>
      <Segmented value={team} onChange={setTeam} items={[['all', 'All teams'], ...teams.map((t) => [t, PU_ROWS.find((r) => r[2] === t)[3] && String(t).replace('_', ' ').replace(/\b\w/g, (m) => m.toUpperCase())])]} />
      {list.map((r, i) => (
        <Reveal key={r[0]} index={Math.min(i, 6)}>
          <Pressable accessibilityRole="button" onPress={() => navigation.navigate('Driver', driverParams(r[0], r[1], r[2]))} style={({ pressed }) => [{ padding: 14, borderRadius: 18, backgroundColor: colors.card, borderWidth: 1, borderColor: alpha(teamColor(r[2]), 0.45), gap: 10, opacity: pressed ? 0.85 : 1 }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <HeadShot id={r[0]} size={38} color={teamColor(r[2])} round />
              <View style={{ flex: 1 }}><Text style={{ color: colors.fg, fontSize: 17, fontWeight: '800' }} numberOfLines={1}>{r[1]}</Text><Text style={{ color: colors.muted, fontSize: 12 }}>{`${r[3]} power unit · ${r[10]} ancillaries`}</Text></View>
              <Ionicons name="chevron-forward" size={16} color={colors.muted} />
            </View>
            <Cells row={r} allow={allow} />
          </Pressable>
        </Reveal>))}
      <Card>
        <Eyebrow>Engine grid drops at Las Vegas</Eyebrow>
        {PU_LATER.map((x, i) => (<View key={x[0]} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderTopWidth: i ? 1 : 0, borderTopColor: colors.line }}>
          <Text style={{ width: 44, color: colors.red, fontSize: 20, fontWeight: '900' }}>{`-${x[2]}`}</Text>
          <View style={{ flex: 1 }}><Text style={{ color: colors.fg, fontSize: 15, fontWeight: '700' }}>{`${x[0]} · ${x[1]}`}</Text><Text style={{ color: colors.muted, fontSize: 13 }}>{x[3]}</Text></View></View>))}
        <Note>{`Source: ${PU_LATER_SRC}.`}</Note>
        <Press onPress={() => navigation.navigate('GridDrops')}><Text style={{ color: colors.accentText, fontWeight: '700', marginTop: 8 }}>All grid penalties this season</Text></Press>
      </Card>
      <PuNote />
    </Screen>);
}
// Compact cards for the driver and team profiles.
export function PuDriverCard({ driverId, navigation }) {
  usePuLive();
  const r = puOf(driverId); const lic = licenceOf(driverId);
  if (!r && !lic) return null;
  return (
    <Card>
      {r ? (<>
        <Eyebrow>Power unit</Eyebrow>
        <View style={{ marginTop: 10 }}><Cells row={r} allow={PU_ALLOW[2026]} compact /></View>
        <Text style={{ color: colors.muted, fontSize: 12, marginTop: 8 }}>{PU.live ? `2026 allowance · ${PU.asOf}` : `2026 allowance · after ${PU.asOf}`}</Text>
        <Press onPress={() => navigation.navigate('PowerUnits')}><Text style={{ color: colors.accentText, fontWeight: '700', marginTop: 8 }}>All power unit usage</Text></Press>
      </>) : null}
      {lic ? (<View style={{ marginTop: r ? 16 : 0, gap: 8 }}>
        <Eyebrow>Licence penalty points</Eyebrow>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}><Text style={{ color: riskColor(lic.total), fontSize: 26, fontWeight: '900' }}>{lic.total}</Text><Text style={{ color: colors.muted, fontSize: 14 }}>{`of ${LICENCE_LIMIT} · next drops in ${lic.list[0].days} days`}</Text></View>
        <Meter total={lic.total} color={riskColor(lic.total)} />
        <Press onPress={() => navigation.navigate('Licence')}><Text style={{ color: colors.accentText, fontWeight: '700' }}>See every penalty</Text></Press>
      </View>) : null}
    </Card>);
}
export function PuTeamCard({ teamId, navigation }) {
  usePuLive();
  const rows = PU_ROWS.filter((r) => r[2] === teamId); if (!rows.length) return null;
  const allow = PU_ALLOW[2026]; const sum = PU_KEYS.map(([k], i) => ({ k, used: rows.reduce((a, r) => a + r[4 + i], 0), cap: allow[k] * rows.length }));
  return (
    <Card>
      <Eyebrow>{`Power units · ${rows[0][3]}`}</Eyebrow>
      <Text style={{ color: colors.muted, fontSize: 13, marginTop: 6 }}>Both cars together against the combined 2026 allowance.</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
        {sum.map((x, i) => { const c = x.used > x.cap ? colors.red : x.used === x.cap ? colors.gold : colors.good; return (
          <View key={x.k} style={{ width: '31.8%', paddingVertical: 8, paddingHorizontal: 8, borderRadius: 12, backgroundColor: alpha(c, 0.12), borderWidth: 1, borderColor: alpha(c, 0.4) }}>
            <Text style={{ color: colors.muted, fontSize: 10, letterSpacing: 1.2, fontWeight: '800' }}>{PU_KEYS[i][1].toUpperCase()}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 3 }}><Text style={{ color: c, fontSize: 22, fontWeight: '900' }}>{x.used}</Text><Text style={{ color: colors.muted, fontSize: 13 }}>{`/ ${x.cap}`}</Text></View>
          </View>); })}
      </View>
      {rows.map((r) => (<Press key={r[0]} onPress={() => navigation.navigate('Driver', driverParams(r[0], r[1], r[2]))}><Text style={{ color: colors.fg, fontSize: 14, marginTop: 8 }}>{`${r[1]}: engine ${r[4]}, turbo ${r[5]}, MGU-K ${r[7]}, energy store ${r[8]}, electronics ${r[9]}`}</Text></Press>))}
      <Text style={{ color: colors.muted, fontSize: 12, marginTop: 8 }}>{PU.live ? `Numbers ${PU.asOf}` : `After ${PU.asOf}`}</Text>
      <Press onPress={() => navigation.navigate('PowerUnits')}><Text style={{ color: colors.accentText, fontWeight: '700', marginTop: 8 }}>All power unit usage</Text></Press>
    </Card>);
}
