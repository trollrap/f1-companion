import React from 'react';
import { View } from 'react-native';
import { Text } from '../components/Text';
import Screen, { Card, Eyebrow, Note, ErrorNote } from '../components/Screen';
import ShareCard from '../components/ShareCard';
import Skeleton from '../components/Skeleton';
import { useRemoteData, asOf } from '../lib/remoteData';
import { colors } from '../theme';

const ok = (d) => d && Array.isArray(d.top20) && d.top20.length >= 10;
// Fastest pit stops of the season, scraped by a GitHub job from formula1dashboard.com.
export default function PitStops() {
  const r = useRemoteData('pitstops', ok); const d = r.data;
  return (
    <Screen header={false}>
      <Card hero>
        <Eyebrow>Fastest pit stops</Eyebrow>
        <Note>{`This season's quickest stops and team averages, from formula1dashboard.com${d ? ` (checked ${asOf(d.updated)})` : ''}. Times are the time the car is stationary.`}</Note>
      </Card>
      {r.loading && !d ? <Skeleton rows={6} /> : null}
      {r.error && !d ? <ErrorNote error={r.error} onRetry={r.reload} /> : null}
      {d && d.cards.length ? (
        <Card>{d.cards.map((c, i) => (
          <View key={c.label} style={{ paddingVertical: 8, borderTopWidth: i ? 1 : 0, borderTopColor: colors.line }}>
            <Text style={{ color: colors.muted, fontSize: 12 }}>{c.label}</Text>
            <Text style={{ color: colors.fg, fontWeight: '800', fontSize: 16 }}>{c.value}</Text>
          </View>))}</Card>) : null}
      {d ? (
        <ShareCard title="Fastest pit stops"><Card><Eyebrow>Top 20 fastest stops</Eyebrow>
          {d.top20.map((x, i) => (
            <View key={`${x.pos}${x.driver}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 7, borderTopWidth: i ? 1 : 0, borderTopColor: colors.line }}>
              <Text style={{ width: 24, color: colors.muted, fontWeight: '800' }}>{x.pos}</Text>
              <View style={{ flex: 1 }}><Text style={{ color: colors.fg, fontWeight: '800', fontSize: 15 }} numberOfLines={1}>{x.driver}</Text>{x.gp ? <Text style={{ color: colors.muted, fontSize: 12 }}>{x.gp}</Text> : null}</View>
              <Text style={{ color: colors.gold, fontWeight: '900', fontSize: 16 }}>{`${x.time.toFixed(2)}s`}</Text>
            </View>))}
        </Card></ShareCard>) : null}
    </Screen>
  );
}
