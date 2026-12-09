import React, { useState } from 'react';
import { View, TextInput, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text } from './Text';
import Dropdown from './Dropdown';
import Press from './Press';
import { Note } from './Screen';
import { SectionLabel } from './StatRows';
import { useProfile, profDrivers } from './Avatar';
import { colors, alpha } from '../theme';
import { localAllDrivers } from '../api/history';
import { GRID_2027 } from '../data/season2027';
import { pickImage } from '../fun/store';
import * as hap from '../lib/haptics';

// Defined once, outside any screen. (When a text box is created inside a screen's own function, every typed letter rebuilds it and the keyboard closes.)
export function Input(props) { return <TextInput placeholderTextColor={colors.muted} style={{ color: colors.fg, fontSize: 17, paddingHorizontal: 14, paddingVertical: 12, borderRadius: 14, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card }} {...props} />; }
export const DRIVERS = (() => { try { return localAllDrivers().filter((d) => (d.last_year || 0) >= 2025).sort((a, b) => a.name.localeCompare(b.name)); } catch { return []; } })();
export const TEAMS = GRID_2027.map((t) => [t.teamId, t.name]);
const SWATCH = ['#E10600', '#FF8000', '#F5C400', '#27C28D', '#27A7F4', '#5B5BFF', '#B24BFF', '#FF4FA3', '#2B2B30'];
const Btn = ({ icon, label, onPress, flex, accent }) => (
  <Press onPress={onPress} style={flex ? { flex: 1 } : null} accessibilityLabel={label}><View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 46, paddingHorizontal: 14, borderRadius: 14, borderWidth: 1, borderColor: accent ? colors.accent : colors.line, backgroundColor: colors.card }}><Ionicons name={icon} size={18} color={accent ? colors.accentText : colors.fg} /><Text style={{ color: accent ? colors.accentText : colors.fg, fontWeight: '700' }}>{label}</Text></View></Press>);
// Every question of "your profile". Used by the profile screen and by the first-start setup, so the two always ask the same things.
export default function ProfileFields({ compact }) {
  const [p, set] = useProfile(); const [msg, setMsg] = useState('');
  const chosen = profDrivers(p); const team = TEAMS.find(([v]) => v === p.teamId);
  const pick = async (key) => { const r = await pickImage(); if (r.uri) set({ [key]: r.uri, ...(key === 'bgPhoto' ? { bgColor: '' } : {}) }); else if (r.error) setMsg(r.error); };
  const setDrivers = (list) => set({ drivers: list, driverId: list[0] || '' });
  const first = DRIVERS.find((x) => x.driverId === chosen[0]);
  return (<>
    <SectionLabel>About you</SectionLabel>
    <Input value={p.name} onChangeText={(t) => set({ name: t.slice(0, 24) })} placeholder="Your name or nickname" accessibilityLabel="Your name" />
    <View style={{ flexDirection: 'row', gap: 10 }}>
      <Btn flex icon="image-outline" label={p.photo ? 'Change photo' : 'Choose a photo'} onPress={() => pick('photo')} />
      {p.photo ? <Btn icon="close" label="Remove" onPress={() => set({ photo: '' })} /> : null}
    </View>
    <SectionLabel>Background of your box</SectionLabel>
    <View style={{ flexDirection: 'row', gap: 10 }}>
      <Btn flex icon="images-outline" label={p.bgPhoto ? 'Change picture' : 'Use a picture'} onPress={() => pick('bgPhoto')} />
      {p.bgPhoto || p.bgColor ? <Btn icon="close" label="None" onPress={() => set({ bgPhoto: '', bgColor: '' })} /> : null}
    </View>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
      {SWATCH.map((c) => (<Pressable key={c} accessibilityRole="button" accessibilityLabel={`Colour ${c}`} onPress={() => { hap.tap(); set({ bgColor: c, bgPhoto: '' }); }} style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: c, borderWidth: p.bgColor === c ? 3 : 1, borderColor: p.bgColor === c ? colors.fg : alpha(colors.fg, 0.25) }} />))}
    </View>
    {msg ? <Note>{msg}</Note> : null}
    <SectionLabel>Favourites</SectionLabel>
    {chosen.length ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{chosen.map((id) => { const d = DRIVERS.find((x) => x.driverId === id); return (
      <Pressable key={id} accessibilityRole="button" accessibilityLabel={`Remove ${d ? d.name : id}`} onPress={() => setDrivers(chosen.filter((x) => x !== id))} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 8, paddingLeft: 14, paddingRight: 10, borderRadius: 20, backgroundColor: colors.accentSoft, borderWidth: 1, borderColor: alpha(colors.accent, 0.5) }}><Text style={{ color: colors.fg, fontWeight: '700' }}>{d ? d.name : id}</Text><Ionicons name="close-circle" size={18} color={colors.accentText} /></Pressable>); })}</View> : null}
    <Dropdown value="" options={[['', chosen.length ? 'Add another driver' : 'Add a favourite driver'], ...DRIVERS.filter((x) => !chosen.includes(x.driverId)).map((x) => [x.driverId, x.name])]} onChange={(v) => { if (!v) return; const x = DRIVERS.find((q) => q.driverId === v); setDrivers([...chosen, v]); if (x && x.number && !p.number && !chosen.length) set({ number: x.number }); }} prefix="Driver" />
    <Dropdown value={p.teamId || ''} options={[['', 'None'], ...TEAMS]} onChange={(v) => set({ teamId: v })} prefix="Team" />
    <SectionLabel>Race number</SectionLabel>
    <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
      <View style={{ flex: 1 }}><Input value={p.number} onChangeText={(t) => set({ number: t.replace(/\D/g, '').slice(0, 2) })} placeholder="1 to 99" keyboardType="number-pad" accessibilityLabel="Race number" /></View>
      {first && first.number ? <Btn accent icon="flag-outline" label={`Use ${first.number}`} onPress={() => { hap.tap(); set({ number: first.number }); }} /> : null}
    </View>
  </>);
}
