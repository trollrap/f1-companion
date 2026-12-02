import React from 'react';
import { View, Image, Pressable } from 'react-native';
import { Text } from './Text';
import { driverPhoto } from '../lib/media';
import { riderKey } from '../lib/motoKey';
import { bikeColor } from '../api/motogp';
import MotoBadge from './MotoBadge';
import RiderPic from './RiderPic';
import { colors, alpha, teamColor } from '../theme';

// The last-race card of the F1 Home, for MotoGP: winner (big) and P2 / P3 (small). Same sizes and layout as LastSession.
const parts = (r) => { const first = r.first || (r.name || '').split(' ')[0] || '', last = r.last || (r.name || '').split(' ').slice(1).join(' ') || r.name || ''; return { first, last }; };
const Badge = ({ r, size }) => <MotoBadge name={r.team} bike={r.bike} color={bikeColor(r.bike, r.team, teamColor(r.team))} size={size} />;
const Pic = ({ r, style }) => <RiderPic name={r.name} style={style} />;

export default function MotoPodium({ rows, onOpen }) {
  const go = (r) => (onOpen && r.riderId ? () => onOpen(r) : undefined);
  if (!rows || rows.length < 3) return null; const w = rows[0], wn = parts(w);
  return (
    <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
      <Pressable onPress={go(w)} style={({ pressed }) => [{ flex: 1.6, borderRadius: 22, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, overflow: 'hidden', minHeight: 170 }, pressed && go(w) && { opacity: 0.85 }]}>
        <Pic r={w} style={{ position: 'absolute', left: -6, bottom: -4, width: 118, height: 150 }} />
        <View style={{ flex: 1, paddingLeft: 112, paddingRight: 12, paddingTop: 14, paddingBottom: 12, justifyContent: 'space-between' }}>
          <View style={{ alignItems: 'flex-start' }}>
            <Text style={{ color: colors.gold, fontSize: 11, letterSpacing: 2.2, fontWeight: '800' }}>WINNER</Text>
            {w.number != null ? <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '700', marginTop: 2 }}>{`#${w.number}`}</Text> : null}
          </View>
          <View>
            {wn.first ? <Text style={{ color: alpha(colors.fg, 0.6), fontSize: 14, fontWeight: '300', letterSpacing: 1 }} numberOfLines={1}>{wn.first.toUpperCase()}</Text> : null}
            <Text style={{ color: colors.fg, fontSize: 22, fontWeight: '900', lineHeight: 25 }} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>{wn.last.toUpperCase()}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 }}>
              <Badge r={w} size={22} />
              <Text style={{ color: colors.muted, fontSize: 12, fontWeight: '700', flexShrink: 1 }} numberOfLines={1}>{w.team || w.bike}</Text>
            </View>
          </View>
        </View>
      </Pressable>
      <View style={{ flex: 1.15, gap: 10 }}>
        {rows.slice(1, 3).map((r) => { const n = parts(r); return (
          <Pressable key={r.position} onPress={go(r)} style={({ pressed }) => [{ flex: 1, borderRadius: 20, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, overflow: 'hidden', minHeight: 80 }, pressed && go(r) && { opacity: 0.85 }]}>
            <Pic r={r} style={{ position: 'absolute', right: -6, bottom: -6, width: 62, height: 72 }} />
            <View style={{ flex: 1, padding: 10, paddingRight: 58, justifyContent: 'space-between' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Text style={{ color: colors.fg, fontSize: 13, fontWeight: '800' }}>{`P${r.position}`}</Text>
                {r.gap ? <Text style={{ color: colors.muted, fontSize: 11 }} numberOfLines={1}>{`+${String(r.gap).replace(/^\+/, '')}`}</Text> : null}
              </View>
              <View>
                {n.first ? <Text style={{ color: alpha(colors.fg, 0.6), fontSize: 11, fontWeight: '300', letterSpacing: 0.8 }} numberOfLines={1}>{n.first.toUpperCase()}</Text> : null}
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Text style={{ color: colors.fg, fontSize: 15, fontWeight: '900', flexShrink: 1 }} numberOfLines={1}>{n.last.toUpperCase()}</Text>
                  <Badge r={r} size={16} />
                </View>
              </View>
            </View>
          </Pressable>); })}
      </View>
    </View>
  );
}
