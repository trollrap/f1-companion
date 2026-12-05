import React, { useState } from 'react';
import { View } from 'react-native';
import { Text } from '../components/Text';
import Screen, { Card, Eyebrow, Note, ErrorNote } from '../components/Screen';
import ShareCard from '../components/ShareCard';
import Skeleton from '../components/Skeleton';
import { Segmented } from '../components/Shared';
import { useRemoteData, asOf } from '../lib/remoteData';
import { colors } from '../theme';

const usd = (n) => (n >= 1e6 ? `$${(n / 1e6).toFixed(n % 1e6 ? 2 : 0)}M` : `$${Math.round(n / 1e3)}k`);
const ok = (d) => d && Array.isArray(d.drivers) && d.drivers.length >= 15;
const Row = ({ a, b, c, i }) => (
  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 7, borderTopWidth: i ? 1 : 0, borderTopColor: colors.line }}>
    <Text style={{ width: 24, color: colors.muted, fontWeight: '800' }}>{a}</Text>
    <View style={{ flex: 1 }}><Text style={{ color: colors.fg, fontWeight: '800', fontSize: 15 }} numberOfLines={1}>{b}</Text></View>
    <Text style={{ color: colors.red, fontWeight: '900', fontSize: 15 }}>{c}</Text>
  </View>);
// Destructors Championship: the cost of crash damage, scraped by a GitHub job from formula1dashboard.com.
export default function Destructors() {
  const [tab, setTab] = useState('drivers'); const r = useRemoteData('destructors', ok); const d = r.data;
  return (
    <Screen header={false}>
      <Card hero>
        <Eyebrow>Destructors Championship</Eyebrow>
        <View style={{ marginTop: 10 }}><Segmented value={tab} onChange={setTab} items={[['drivers', 'Drivers'], ['parts', 'Parts'], ['crashes', 'Biggest']]} /></View>
        <Note>{`Estimated cost of crash damage this season, from formula1dashboard.com${d ? ` (checked ${asOf(d.updated)})` : ''}. The figures are estimates built from standard part prices, not official team numbers.`}</Note>
      </Card>
      {r.loading && !d ? <Skeleton rows={6} /> : null}
      {r.error && !d ? <ErrorNote error={r.error} onRetry={r.reload} /> : null}
      {d && tab === 'drivers' ? <ShareCard title="Destructors Championship"><Card><Eyebrow>Total crash cost per driver</Eyebrow>{d.drivers.map((x, i) => <Row key={x.name} i={i} a={x.pos} b={x.name} c={usd(x.cost)} />)}</Card></ShareCard> : null}
      {d && tab === 'parts' ? <Card><Eyebrow>{`Damaged parts${d.total ? ` · ${usd(d.total)} in total` : ''}`}</Eyebrow>{d.parts.length ? d.parts.map((x, i) => <Row key={x.name} i={i} a={`×${x.qty}`} b={x.name} c={usd(x.total)} />) : <Note>No part breakdown was found on the page.</Note>}</Card> : null}
      {d && tab === 'crashes' ? <Card><Eyebrow>Most expensive crashes</Eyebrow>{d.crashes.length ? d.crashes.map((x, i) => <Row key={`${x.driver}${i}`} i={i} a={x.rank} b={`${x.driver}${x.gp ? ` · ${x.gp}` : ''}`} c={usd(x.cost)} />) : <Note>No list was found on the page.</Note>}</Card> : null}
    </Screen>
  );
}
