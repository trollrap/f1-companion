import React from 'react';
import { registerRootComponent } from 'expo';
import { Platform } from 'react-native';

if (Platform.OS === 'android') {
  try {
    const W = require('react-native-android-widget');
    let handler = null, why = '';
    try { handler = require('./src/widgets/handler').widgetTaskHandler; } catch (e) { why = String((e && e.message) || e).slice(0, 180); }
    W.registerWidgetTaskHandler(handler || (async (props) => {
      try {
        props.renderWidget(React.createElement(W.FlexWidget, { style: { width: 'match_parent', height: 'match_parent', backgroundColor: '#14171D', borderRadius: 24, padding: 14, justifyContent: 'center' } },
          React.createElement(W.TextWidget, { text: `Widget error: ${why || 'unknown'}`, maxLines: 6, style: { fontSize: 12, color: '#F4F6F8' } })));
      } catch {}
    }));
  } catch {}
}
registerRootComponent(require('./App').default);
