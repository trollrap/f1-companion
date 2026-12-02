import React, { useEffect, useRef } from 'react';
import { View, Animated, Easing, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Grad from './Grad';
import { Text } from './Text';
import { up } from '../lib/i18n';
import { colors, alpha } from '../theme';

// Shown on Home instead of the countdown when the season has no race left (F1 and MotoGP).
// props: year, title ("WORLD CHAMPION"), champion { name, sub }, tiles [[value, label] x3], second { label, text } (constructors / manufacturer), teaser (a short line about next season), buttons [{ label, onPress, primary }]
export default function SeasonEnd({ year, title = 'WORLD CHAMPION', champion, tiles = [], second, teaser, buttons = [], accent = colors.gold }) {
  const fade = useRef(new Animated.Value(0)).current, float = useRef(new Animated.Value(0)).current, glow = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(fade, { toValue: 1, duration: 600, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    const l = Animated.loop(Animated.sequence([
      Animated.timing(float, { toValue: 1, duration: 2200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(float, { toValue: 0, duration: 2200, easing: Easing.inOut(Easing.sin), useNativeDriver: true })]));
    const g = Animated.loop(Animated.sequence([
      Animated.timing(glow, { toValue: 1, duration: 2600, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      Animated.timing(glow, { toValue: 0, duration: 2600, easing: Easing.inOut(Easing.quad), useNativeDriver: true })]));
    l.start(); g.start(); return () => { l.stop(); g.stop(); };
  }, [fade, float, glow]);
  const rise = fade.interpolate({ inputRange: [0, 1], outputRange: [14, 0] });
  return (
    <Animated.View style={{ opacity: fade, transform: [{ translateY: rise }] }}>
      <Grad color={accent} from={0.3} to={0.02} radius={28} border={0.45} style={{ padding: 20 }}>
        <Text style={{ color: colors.fg, fontSize: 14, fontWeight: '900', letterSpacing: 2, textAlign: 'center' }}>{`SEASON ${year} • COMPLETE`}</Text>
        <View style={{ alignItems: 'center', marginTop: 14 }}>
          <Animated.View style={{ position: 'absolute', width: 96, height: 96, borderRadius: 48, backgroundColor: alpha(accent, 0.18), opacity: glow.interpolate({ inputRange: [0, 1], outputRange: [0.35, 1] }), transform: [{ scale: glow.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1.12] }) }] }} />
          <Animated.View style={{ width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center', backgroundColor: alpha(accent, 0.22), borderWidth: 1, borderColor: alpha(accent, 0.6), transform: [{ translateY: float.interpolate({ inputRange: [0, 1], outputRange: [2, -3] }) }] }}>
            <Ionicons name="trophy" size={36} color={accent} />
          </Animated.View>
        </View>
        {champion ? (<>
          <Text style={{ color: colors.muted, fontSize: 10, letterSpacing: 1.6, marginTop: 14, textAlign: 'center' }}>{up(title)}</Text>
          <Text style={{ color: colors.fg, fontSize: 28, fontWeight: '800', lineHeight: 32, marginTop: 4, textAlign: 'center' }} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.7}>{champion.name}</Text>
          {champion.sub ? <Text style={{ color: colors.muted, fontSize: 13, marginTop: 3, textAlign: 'center' }} numberOfLines={1}>{champion.sub}</Text> : null}
        </>) : <Text style={{ color: colors.fg, fontSize: 24, fontWeight: '800', marginTop: 14, textAlign: 'center' }}>That is a wrap</Text>}
        {tiles.length > 0 ? (
          <View style={{ flexDirection: 'row', gap: 12, marginTop: 14 }}>
            {tiles.map(([v, l]) => (
              <View key={l} style={{ flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 16, backgroundColor: 'rgba(0,0,0,0.3)' }}>
                <Text style={{ color: colors.fg, fontSize: 26, fontWeight: '800', lineHeight: 30 }} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>{String(v)}</Text>
                <Text style={{ color: colors.muted, fontSize: 10, letterSpacing: 1.5 }}>{l}</Text>
              </View>))}
          </View>) : null}
        {second ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 14, backgroundColor: 'rgba(0,0,0,0.22)' }}>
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
