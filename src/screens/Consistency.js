import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { Text } from '../components/Text';
import Screen, { Card, Eyebrow, Note, ErrorNote } from '../components/Screen';
import ShareCard from '../components/ShareCard';
import Skeleton from '../components/Skeleton';
import Dropdown from '../components/Dropdown';
import { Segmented } from '../components/Shared';
import { useAsync } from '../hooks/useAsync';
import { gridData } from '../api/jolpica';
import { YEAR } from '../api/openf1';
import { consistency } from '../lib/consistency';
import { colors, teamColor } from '../theme';

// Consistency rankings: computed from the season's race results, nothing scraped.
export default function Consistency() {
  const years = useMemo(() => { const a = []; for (let y = YEAR; y >= 2018; y--) a.push(y); return a; }, []);
  const [year, setYear] = useState(YEAR); const [tab, setTab] = useState('steady');
  const q = useAsync(() => gridData(year), [year]);
  const rows = useMemo(() => (q.v ? consistency(q.v.results) : []), [q.v]);
  const minRaces = Math.max(3, Math.ceil(Math.max(0, ...rows.map((r) => r.races)) / 3));
  const list = useMemo(() => {
    const ok = rows.filter((r) => r.races >= minRaces);
    if (tab === 'steady') return ok.filter((r) => r.sd != null).sort((a, b) => a.sd - b.sd).map((r) => ({ r, big: r.sd.toFixed(1), small: `avg P${r.avg.toFixed(1)} · P${r.best} to P${r.worst}` }));
    if (tab === 'points') return ok.sort((a, b) => b.pointsRate - a.pointsRate || b.points - a.points).map((r) => ({ r, big: `${Math.round(r.pointsRate * 100)}%`, small: `${r.points} of ${r.races} races in the points` }));
    return ok.sort((a, b) => b.finishRate - a.finishRate || a.races - b.races).map((r) => ({ r, big: `${Math.round(r.finishRate * 100)}%`, small: `${r.fins.length} of ${r.races} races classified` }));
  }, [rows, tab, minRaces]);
  return (
    <Screen header={false}>
      <Card hero>
        <Eyebrow>Consistency rankings</Eyebrow>
        <View style={{ marginTop: 10 }}><Dropdown value={year} options={years.map((y) => [y, String(y)])} onChange={(v) => setYear(Number(v))} prefix="Season" /></View>
        <View style={{ marginTop: 10 }}><Segmented value={tab} onChange={setTab} items={[['steady', 'Steadiest'], ['points', 'Points rate'], ['finish', 'Finish rate']]} /></View>
        <Note>{tab === 'steady' ? 'Spread of finishing positions (standard deviation): lower means the driver ends up in nearly the same place every race. Only classified finishes count.' : tab === 'points' ? 'Share of races ending in the points.' : 'Share of races where the driver was classified at the flag.'} {`Drivers with at least ${minRaces} races. Sprints are not included.`}</Note>
      </Card>
      {q.loading ? <Skeleton rows={6} /> : null}
      {q.error ? <ErrorNote error={q.error} onRetry={q.reload} /> : null}
      {q.v && !list.length ? <Note>Not enough races in this season yet.</Note> : null}
      {list.length ? (
        <ShareCard title={`Consistency rankings ${year}`}><Card>
          {list.map(({ r, big, small }, i) => (
            <View key={r.driverId} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 7, borderTopWidth: i ? 1 : 0, borderTopColor: colors.line }}>
              <Text style={{ width: 24, color: colors.muted, fontWeight: '800' }}>{i + 1}</Text>
              <View style={{ width: 4, alignSelf: 'stretch', borderRadius: 2, backgroundColor: teamColor(r.teamId) }} />
              <View style={{ flex: 1 }}><Text style={{ color: colors.fg, fontWeight: '800', fontSize: 15 }} numberOfLines={1}>{r.name}</Text><Text style={{ color: colors.muted, fontSize: 12 }} numberOfLines={1}>{small}</Text></View>
              <Text style={{ color: colors.gold, fontWeight: '900', fontSize: 17 }}>{big}</Text>
            </View>))}
        </Card></ShareCard>) : null}
    </Screen>
  );
}
