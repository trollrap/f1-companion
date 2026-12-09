import React, { useMemo, useState, useCallback } from 'react';
import { View, Switch } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { Text } from '../components/Text';
import Screen, { Card, Note } from '../components/Screen';
import Grad from '../components/Grad';
import ShareCard from '../components/ShareCard';
import Dropdown from '../components/Dropdown';
import Press from '../components/Press';
import { HeadShot } from '../components/Shared';
import { StatHeader, SectionLabel } from '../components/StatRows';
import { usePrefs } from '../hooks/usePrefs';
import { colors, alpha, teamColor } from '../theme';
import { kvGet } from '../lib/kv';
import { loadCards } from '../lib/cards';
import { localAllDrivers } from '../api/history';
import { GRID_2027 } from '../data/season2027';
import { pickImage } from '../fun/store';
import { TROPHIES, BESTS } from './TrophyRoom';
import { currentVersion } from '../lib/update';
import * as hap from '../lib/haptics';
import { Avatar, useProfile, profDrivers, ProfileBg } from '../components/Avatar';
import ProfileFields, { DRIVERS, TEAMS } from '../components/ProfileFields';

// Your own profile: name, photo, favourite driver and team, race number, and what the card shows. Kept on this phone (and in backups).
const SHOW = [['photo', 'Photo'], ['driver', 'Favourite driver'], ['team', 'Favourite team'], ['number', 'Race number'], ['stats', 'Trophies and cards'], ['bests', 'Best scores']];
export default function ProfileScreen() {
  const [p, set] = useProfile(); const [d, setD] = useState(null);
  useFocusEffect(useCallback(() => { let off = false; (async () => { const m = await loadCards().catch(() => ({ owned: {}, keys: {} })); const keys = m.keys || {}; const bests = []; for (const [k, l] of BESTS) { const v = await kvGet(k, 0); if (typeof v === 'number' && v > 0) bests.push([l, v]); } if (!off) setD({ trophies: TROPHIES.filter((t) => keys[t[0]]).length, cards: Object.keys(m.owned || {}).length, bests: bests.sort((a, b) => b[1] - a[1]).slice(0, 3) }); })(); return () => { off = true; }; }, []));
  const drvs = useMemo(() => profDrivers(p).map((id) => DRIVERS.find((x) => x.driverId === id)).filter(Boolean), [p.drivers, p.driverId]); const drv = drvs[0]; const team = TEAMS.find(([v]) => v === p.teamId);
  const tc = p.teamId ? teamColor(p.teamId) : colors.accent;
  return (
    <Screen header={false}>
      <StatHeader title="My profile" icon="person-circle" note="Create yourself: a name, a photo, your favourite driver and team and your race number. Choose below what shows on your card." />
      <ShareCard title={`${p.name || 'My F1 profile'}${drv ? ` · ${drv.name}` : ''}${team ? ` · ${team[1]}` : ''}`}>
        <Grad color={tc} from={0.55} to={0.06} radius={22} border={0.4} style={{ padding: 18, gap: 12, overflow: 'hidden' }}>
          <ProfileBg p={p} />
          <Text style={{ color: colors.onSoft, fontSize: 11, fontWeight: '800', letterSpacing: 2 }}>F1 COMPANION PROFILE</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            {p.show.photo ? <Avatar p={p} size={72} /> : null}
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.fg, fontSize: 26, fontWeight: '900' }} numberOfLines={1}>{p.name || 'Your name'}</Text>
              {p.show.team && team ? <Text style={{ color: colors.onSoft, fontSize: 14 }}>{team[1]} fan</Text> : null}
            </View>
            {p.show.number && p.number ? <Text style={{ color: alpha(colors.fg, 0.9), fontSize: 44, fontWeight: '900', fontStyle: 'italic' }}>{p.number}</Text> : null}
          </View>
          {p.show.driver && drvs.length ? drvs.slice(0, 4).map((x, i) => <View key={x.driverId} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><HeadShot id={x.driverId} size={44} color={tc} /><View><Text style={{ color: colors.muted, fontSize: 11 }}>{i ? 'Also a favourite' : 'Favourite driver'}</Text><Text style={{ color: colors.fg, fontSize: 18, fontWeight: '800' }}>{x.name}</Text></View></View>) : null}
          {p.show.stats && d ? <View style={{ flexDirection: 'row', gap: 22 }}><View><Text style={{ color: colors.gold, fontSize: 22, fontWeight: '800' }}>{`${d.trophies}/${TROPHIES.length}`}</Text><Text style={{ color: colors.muted, fontSize: 12 }}>Trophies</Text></View><View><Text style={{ color: colors.fg, fontSize: 22, fontWeight: '800' }}>{d.cards}</Text><Text style={{ color: colors.muted, fontSize: 12 }}>Cards</Text></View></View> : null}
          {p.show.bests && d && d.bests.length ? <View style={{ gap: 2 }}>{d.bests.map(([l, v]) => <View key={l} style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Text style={{ color: colors.onSoft, fontSize: 13 }}>{l}</Text><Text style={{ color: colors.fg, fontWeight: '800', fontSize: 13 }}>{v}</Text></View>)}</View> : null}
          <Text style={{ color: colors.muted, fontSize: 11 }}>{`F1 Companion ${currentVersion()}`}</Text>
        </Grad>
      </ShareCard>
      <ProfileFields />
      <SectionLabel>Show on my card</SectionLabel>
      <Card>{SHOW.map(([k, l], i) => (
        <View key={k} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderTopWidth: i ? 1 : 0, borderTopColor: colors.line }}>
          <Text style={{ flex: 1, color: colors.fg, fontWeight: '600', fontSize: 16 }}>{l}</Text>
          <Switch value={!!p.show[k]} onValueChange={(v) => { hap.tap(); set({ show: { [k]: v } }); }} trackColor={{ true: colors.accent, false: colors.line }} thumbColor="#fff" />
        </View>))}</Card>
    </Screen>);
}
