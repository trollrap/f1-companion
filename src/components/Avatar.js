import React from 'react';
import { View, Image } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Text } from './Text';
import { usePrefs } from '../hooks/usePrefs';
import { colors, alpha } from '../theme';

// The user's own profile (kept in prefs.opts.profile). Shared by the profile screen, the Other tab and My F1 card.
export const EMPTY = { name: '', photo: '', driverId: '', drivers: [], teamId: '', number: '', bgPhoto: '', bgColor: '', show: { photo: true, driver: true, team: true, number: true, stats: true, bests: true } };
export const useProfile = () => { const { prefs, setOpt } = usePrefs(); const p = { ...EMPTY, ...(prefs.opts.profile || {}), show: { ...EMPTY.show, ...((prefs.opts.profile || {}).show || {}) } }; return [p, (patch) => setOpt('profile', { ...p, ...patch, show: { ...p.show, ...(patch.show || {}) } })]; };
export function Avatar({ p, size = 64 }) {
  return p.photo ? <Image source={{ uri: p.photo }} style={{ width: size, height: size, borderRadius: size / 2, borderWidth: 2, borderColor: alpha(colors.fg, 0.4) }} />
    : <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: alpha(colors.accent, 0.3), alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: colors.fg, fontSize: size * 0.42, fontWeight: '800' }}>{(p.name || '?').trim().charAt(0).toUpperCase() || '?'}</Text></View>;
}

// The favourite drivers of a profile (older profiles only have the single driverId).
export const profDrivers = (p) => (p.drivers && p.drivers.length ? p.drivers : p.driverId ? [p.driverId] : []);
// Background of the profile box: the user's photo (faded, so the text stays readable) or a colour. Sits behind the content of a box that clips its corners.
export function ProfileBg({ p }) {
  if (p.bgPhoto) return (<><Image source={{ uri: p.bgPhoto }} resizeMode="cover" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, opacity: 0.38 }} /><LinearGradient pointerEvents="none" colors={['transparent', alpha(colors.card, 0.85)]} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: '70%' }} /></>);
  if (p.bgColor) return <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: alpha(p.bgColor, 0.45) }} />;
  return null;
}
