import { registerRootComponent } from 'expo';
import { Platform } from 'react-native';
import App from './App';

registerRootComponent(App);
// Home screen widgets (Android only). The widget code is only loaded where it can run.
if (Platform.OS === 'android') {
  try { const { registerWidgetTaskHandler } = require('react-native-android-widget'); const { widgetTaskHandler } = require('./src/widgets/handler'); registerWidgetTaskHandler(widgetTaskHandler); } catch {}
}
