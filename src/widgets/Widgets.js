import React from 'react';
import { FlexWidget, TextWidget } from 'react-native-android-widget';
import { teamColor } from '../theme';
import { until, when, dayOnly } from './data';

// The widgets use the app's own colours and rounded shapes. The whole widget opens the app when tapped.
const hex = (c) => (/^#[0-9a-fA-F]{6}$/.test(String(c)) ? c : '#8E96A4');
const BG = '#14171D', LINE = '#262B35', FG = '#F4F6F8', MUTED = '#8E96A4', ACCENT = '#F43F4B';
const root = (extra) => ({ width: 'match_parent', height: 'match_parent', backgroundColor: BG, borderRadius: 24, padding: 14, borderWidth: 1, borderColor: LINE, ...extra });
const Label = ({ text, color = MUTED }) => <TextWidget text={text} style={{ fontSize: 11, fontWeight: '700', color, letterSpacing: 1.2 }} />;
// A widget component must never return null (the widget library reads .type of every child and crashes), so a fresh copy draws a one-pixel space instead.
const Stale = ({ s }) => <TextWidget text={s && s.stale ? 'Saved copy, no connection' : ' '} style={{ fontSize: s && s.stale ? 10 : 1, color: MUTED }} />;
const empty = (title, line) => (
  <FlexWidget clickAction="OPEN_APP" style={root({ flexDirection: 'column', justifyContent: 'center' })}>
    <Label text={title} /><TextWidget text={line} style={{ fontSize: 14, color: FG, marginTop: 4 }} maxLines={3} />
  </FlexWidget>);

export function NextRaceWidget({ s }) {
  const r = s && s.v; if (!r) return empty('NEXT RACE', 'Open the app once to load the calendar.');
  const raceDay = r.next && r.next.name === 'Race';
  return (
    <FlexWidget clickAction="OPEN_APP" style={root({ flexDirection: 'column', justifyContent: 'space-between' })}>
      <FlexWidget style={{ flexDirection: 'row', width: 'match_parent', alignItems: 'center' }}>
        <FlexWidget style={{ flex: 1 }}><Label text={`NEXT RACE · ROUND ${r.round}`} /></FlexWidget>
        <TextWidget text={until(r.raceMs)} style={{ fontSize: 13, fontWeight: '800', color: ACCENT }} />
      </FlexWidget>
      <FlexWidget style={{ flexDirection: 'column', width: 'match_parent' }}>
        <TextWidget text={r.name} maxLines={1} truncate="END" style={{ fontSize: 22, fontWeight: '800', color: FG }} />
        <TextWidget text={r.place} maxLines={1} truncate="END" style={{ fontSize: 12, color: MUTED }} />
      </FlexWidget>
      <FlexWidget style={{ flexDirection: 'row', width: 'match_parent', alignItems: 'center', backgroundColor: '#1B1F27', borderRadius: 14, paddingVertical: 7, paddingHorizontal: 10 }}>
        <FlexWidget style={{ flex: 1 }}><TextWidget text={raceDay ? 'Race' : r.next ? r.next.name : ''} maxLines={1} style={{ fontSize: 13, fontWeight: '700', color: FG }} /></FlexWidget>
        <TextWidget text={r.next ? when(r.next.ms) : ''} style={{ fontSize: 12, color: MUTED }} />
      </FlexWidget>
      <Stale s={s} />
    </FlexWidget>);
}
export function LastResultWidget({ s }) {
  const r = s && s.v; if (!r) return empty('LAST RACE', 'No race result saved yet.');
  const medal = ['#F5C400', '#C9CED8', '#CD7F32'];
  return (
    <FlexWidget clickAction="OPEN_APP" style={root({ flexDirection: 'column', justifyContent: 'space-between' })}>
      <FlexWidget style={{ flexDirection: 'column', width: 'match_parent' }}>
        <Label text="LAST RACE" />
        <TextWidget text={r.name} maxLines={1} truncate="END" style={{ fontSize: 17, fontWeight: '800', color: FG }} />
      </FlexWidget>
      <FlexWidget style={{ flexDirection: 'column', width: 'match_parent' }}>
        {r.rows.map((x) => (
          <FlexWidget key={x.pos} style={{ flexDirection: 'row', width: 'match_parent', alignItems: 'center', paddingVertical: 2 }}>
            <TextWidget text={String(x.pos)} style={{ fontSize: 15, fontWeight: '900', color: medal[x.pos - 1] || FG, width: 22 }} />
            <FlexWidget style={{ width: 4, height: 16, borderRadius: 2, backgroundColor: hex(teamColor(x.teamId)), marginRight: 8 }} />
            <FlexWidget style={{ flex: 1 }}><TextWidget text={x.last} maxLines={1} truncate="END" style={{ fontSize: 14, fontWeight: '700', color: FG }} /></FlexWidget>
            <TextWidget text={x.pos === 1 ? String(x.time || '') : ''} maxLines={1} style={{ fontSize: 11, color: MUTED }} />
          </FlexWidget>))}
      </FlexWidget>
      <Stale s={s} />
    </FlexWidget>);
}
export function StandingsWidget({ s }) {
  const r = s && s.v; if (!r) return empty('DRIVER STANDINGS', 'Standings are not saved yet.');
  const top = r.rows[0] ? r.rows[0].points : 1;
  return (
    <FlexWidget clickAction="OPEN_APP" style={root({ flexDirection: 'column', justifyContent: 'space-between' })}>
      <Label text={`DRIVER STANDINGS${r.round ? ` · AFTER ROUND ${r.round}` : ''}`} />
      <FlexWidget style={{ flexDirection: 'column', width: 'match_parent' }}>
        {r.rows.map((x) => (
          <FlexWidget key={x.pos} style={{ flexDirection: 'row', width: 'match_parent', alignItems: 'center', paddingVertical: 3 }}>
            <TextWidget text={String(x.pos)} style={{ fontSize: 14, fontWeight: '900', color: x.pos === 1 ? '#F5C400' : MUTED, width: 20 }} />
            <FlexWidget style={{ width: 4, height: 16, borderRadius: 2, backgroundColor: hex(teamColor(x.teamId)), marginRight: 8 }} />
            <FlexWidget style={{ flex: 1 }}><TextWidget text={x.last} maxLines={1} truncate="END" style={{ fontSize: 14, fontWeight: '700', color: FG }} /></FlexWidget>
            <TextWidget text={String(x.points)} style={{ fontSize: 14, fontWeight: '800', color: FG }} />
          </FlexWidget>))}
      </FlexWidget>
      <Stale s={s} />
    </FlexWidget>);
}
export function MotoNextWidget({ s }) {
  const r = s && s.v; if (!r) return empty('NEXT MOTOGP', 'Open the app once to load the MotoGP calendar.');
  return (
    <FlexWidget clickAction="OPEN_APP" style={root({ flexDirection: 'column', justifyContent: 'space-between' })}>
      <FlexWidget style={{ flexDirection: 'row', width: 'match_parent', alignItems: 'center' }}>
        <FlexWidget style={{ flex: 1 }}><Label text="NEXT MOTOGP" /></FlexWidget>
        <TextWidget text={until(r.start)} style={{ fontSize: 13, fontWeight: '800', color: ACCENT }} />
      </FlexWidget>
      <FlexWidget style={{ flexDirection: 'column', width: 'match_parent' }}>
        <TextWidget text={r.name} maxLines={2} truncate="END" style={{ fontSize: 20, fontWeight: '800', color: FG }} />
        <TextWidget text={`${dayOnly(r.start)} to ${dayOnly(r.end)}`} style={{ fontSize: 12, color: MUTED }} />
      </FlexWidget>
      <Stale s={s} />
    </FlexWidget>);
}
