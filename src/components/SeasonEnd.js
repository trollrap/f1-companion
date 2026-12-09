import React, { useEffect, useRef } from 'react';
import { View, Animated, Easing, Pressable, Image } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { HeadShot } from './Shared';
import { Ionicons } from '@expo/vector-icons';
import Grad from './Grad';
import { Text } from './Text';
import { up } from '../lib/i18n';
import { colors, alpha } from '../theme';

// Shown on Home instead of the countdown when the season has no race left (F1 and MotoGP).
// props: year, title ("WORLD CHAMPION"), champion { name, sub }, tiles [[value, label] x3], second { label, text } (constructors / manufacturer), teaser (a short line about next season), buttons [{ label, onPress, primary }]
export default function SeasonEnd({ year, title = 'WORLD CHAMPION', champion, tiles = [], second, teaser, buttons = [], accent = colors.gold, fullPhoto, headId, headColor }) {
  const fade = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.timing(fade, { toValue: 1, duration: 600, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(); }, [fade]);
  const rise = fade.interpolate({ inputRange: [0, 1], outputRange: [14, 0] });
  const hasPic = !!(fullPhoto || headId);
  return (
    <Animated.View style={{ opacity: fade, transform: [{ translateY: rise }], marginTop: 14 }}>
      <Grad color={accent} from={0.3} to={0.02} radius={28} border={0.45} style={{ padding: 20, overflow: 'hidden' }}>
        {/* Top part: text on the left, the champion on the right. The picture fades into the card at its left edge and at the bottom, so nothing is cut by a hard line. */}
        <View style={{ minHeight: fullPhoto ? 250 : 0 }}>
          {fullPhoto ? (<>
            <Image source={fullPhoto} resizeMode="contain" style={{ position: 'absolute', right: -14, top: -22, width: 190, height: 546 }} />
            <LinearGradient pointerEvents="none" colors={[alpha(colors.cardB, 0), alpha(colors.cardB, 0.0), colors.cardB]} locations={[0, 0.55, 1]} style={{ position: 'absolute', right: -14, top: 150, width: 190, height: 110 }} />
          </>) : headId ? (
            <View style={{ position: 'absolute', right: 0, top: 0 }}><HeadShot id={headId} size={92} color={headColor || accent} /></View>) : null}
          <Text style={{ color: accent, fontSize: 12, fontWeight: '900', letterSpacing: 2.2 }}>{`${year} SEASON COMPLETE`}</Text>
          {champion ? (<View style={{ marginTop: 18, maxWidth: hasPic ? '66%' : '100%' }}>
            <Text style={{ color: colors.muted, fontSize: 11, letterSpacing: 1.8, fontWeight: '700' }}>{up(title)}</Text>
            <Text style={{ color: colors.fg, fontSize: 30, fontWeight: '800', lineHeight: 34, marginTop: 4 }} numberOfLines={3} adjustsFontSizeToFit minimumFontScale={0.6}>{champion.name}</Text>
            {champion.sub ? <Text style={{ color: colors.muted, fontSize: 14, marginTop: 6 }} numberOfLines={2}>{champion.sub}</Text> : null}
          </View>) : <Text style={{ color: colors.fg, fontSize: 26, fontWeight: '800', marginTop: 18 }}>That is a wrap</Text>}
        </View>
        {tiles.length > 0 ? (
          <View style={{ flexDirection: 'row', gap: 12, marginTop: 14 }}>
            {tiles.map(([v, l]) => (
              <View key={l} style={{ flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 16, backgroundColor: colors.isLight ? 'rgba(255,255,255,0.7)' : 'rgba(0,0,0,0.38)' }}>
                <Text style={{ color: colors.fg, fontSize: 26, fontWeight: '800', lineHeight: 30 }} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>{String(v)}</Text>
                <Text style={{ color: colors.muted, fontSize: 10, letterSpacing: 1.5 }}>{l}</Text>
              </View>))}
          </View>) : null}
        {second ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 14, backgroundColor: colors.isLight ? 'rgba(255,255,255,0.7)' : 'rgba(0,0,0,0.3)' }}>
            <Ionicons name="ribbon" size={18} color={accent} />
            <Text style={{ color: colors.muted, fontSize: 12, fontWeight: '700' }}>{second.label}</Text>
            <Text style={{ color: colors.fg, fontSize: 14, fontWeight: '800', flex: 1, textAlign: 'right' }} numberOfLines={1}>{second.text}</Text>
          </View>) : null}
        {teaser ? <Text style={{ color: colors.onSoft, fontSize: 13, marginTop: 12, textAlign: 'center' }}>{teaser}</Text> : null}
        {buttons.length > 0 ? (
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
            {buttons.map((b) => (
              <Pressable key={b.label} onPress={b.onPress} accessibilityRole="button" style={({ pressed }) => [{ flex: b.primary ? 1 : 0, paddingHorizontal: b.primary ? 0 : 16, alignItems: 'center', justifyContent: 'center', paddingVertical: 12, borderRadius: 14, backgroundColor: b.primary ? colors.accent : 'rgba(255,255,255,0.08)' }, pressed && { opacity: 0.8 }]}>
                <Text style={{ color: b.primary ? colors.onAccent : colors.fg, fontWeight: b.primary ? '800' : '700', fontSize: 15 }}>{b.label}</Text>
              </Pressable>))}
          </View>) : null}
      </Grad>
    </Animated.View>
  );
}
