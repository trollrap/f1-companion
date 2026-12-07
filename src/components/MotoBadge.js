import React from 'react';
import { View, Image } from 'react-native';
import { Text } from './Text';
import { teamLogo, teamLogoWide, logoTint } from '../lib/media';
import { teamKey, bikeKey } from '../lib/motoKey';
import { colors, alpha } from '../theme';
// Logo of a MotoGP team or manufacturer when one is downloaded (same look as the F1 TeamBadge), otherwise a round badge in its colour.
// kind 'team': name is a team (falls back to the bike's logo); kind 'bike': name is a manufacturer.
const MotoBadge = ({ name, color, size = 40, kind = 'team', bike }) => {
  const ids = kind === 'bike' ? [bikeKey(name)] : [teamKey(name), ...(bike ? [bikeKey(bike)] : [])];
  let id = null, logo = null; for (const k of ids) { const l = teamLogo(k); if (l) { id = k; logo = l; break; } }
  const wide = logo ? teamLogoWide(id) : false;
  if (logo && !(wide && size < 30)) return wide
    ? <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}><Image source={logo} resizeMode="contain" resizeMethod="resize" style={[{ width: size * 1.6, height: size }, logoTint(id)]} /></View>
    : <Image source={logo} resizeMode="contain" resizeMethod="resize" style={[{ width: size, height: size }, logoTint(id)]} />;
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: alpha(color || colors.accent, 0.3), borderWidth: 1, borderColor: alpha(color || colors.accent, 0.7), alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: colors.fg, fontFamily: 'label', fontWeight: '700', fontSize: size * 0.38 }}>{String(name || '?').replace(/^(pro|team)\s+/i, '').slice(0, 2).toUpperCase()}</Text>
    </View>);
};
export default MotoBadge;
