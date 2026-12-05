import React from 'react';
import { FlexWidget, TextWidget } from 'react-native-android-widget';
import { nextRace, lastResult, topDrivers, nextMoto } from './data';
import { NextRaceWidget, LastResultWidget, StandingsWidget, MotoNextWidget } from './Widgets';

// The task handler runs when a widget is added or refreshed, even when the app is closed.
const MAP = {
  NextRace: [nextRace, NextRaceWidget],
  LastResult: [lastResult, LastResultWidget],
  Standings: [topDrivers, StandingsWidget],
  MotoNext: [nextMoto, MotoNextWidget],
};
export async function widgetTaskHandler(props) {
  const hit = MAP[props.widgetInfo.widgetName]; if (!hit) return;
  const [load, View] = hit;
  switch (props.widgetAction) {
    case 'WIDGET_ADDED': case 'WIDGET_UPDATE': case 'WIDGET_RESIZED': {
      let s = null; try { s = await load(); } catch {}
      try { props.renderWidget(<View s={s} />); } catch (e) {
        // A drawing error must never leave a blank widget: show it, so it can be reported.
        try { props.renderWidget(<FlexWidget style={{ width: 'match_parent', height: 'match_parent', backgroundColor: '#14171D', borderRadius: 24, padding: 14, justifyContent: 'center' }}><TextWidget text={`Widget error: ${String((e && e.message) || e).slice(0, 160)}`} maxLines={6} style={{ fontSize: 12, color: '#F4F6F8' }} /></FlexWidget>); } catch {}
      }
      break;
    }
    default: break;
  }
}
// Called by the app when it opens or comes back, so widgets are fresh without waiting for Android's slow timer.
export async function refreshWidgets() {
  let W; try { W = require('react-native-android-widget'); } catch { return false; }
  try {
    await Promise.all(Object.keys(MAP).map((name) => W.requestWidgetUpdate({ widgetName: name, renderWidget: async () => { const [load, View] = MAP[name]; let s = null; try { s = await load(); } catch {} return <View s={s} />; } })));
    return true;
  } catch { return false; }
}
export async function pinWidget(name) {
  try { return await require('react-native-android-widget').requestPinWidget({ widgetName: name }); } catch { return false; }
}
