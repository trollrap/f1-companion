import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { notificationsModule, ensurePermission } from './notifications';

// Server push: lets a free GitHub job send alerts to this phone even when the app is closed (see PUSH_SETUP.md).
const projectId = () => (Constants.expoConfig && Constants.expoConfig.extra && Constants.expoConfig.extra.eas && Constants.expoConfig.extra.eas.projectId) || (Constants.easConfig && Constants.easConfig.projectId) || null;
export async function pushToken() {
  const n = notificationsModule(); if (!n || Platform.OS !== 'android') return { error: 'Push alerts only work in the installed Android app.' };
  if (!(await ensurePermission())) return { error: 'Notifications are not allowed for this app. Allow them in Android settings first.' };
  try {
    const t = await n.getExpoPushTokenAsync({ projectId: projectId() });
    if (t && t.data) return { token: t.data };
    return { error: 'No token came back.' };
  } catch (e) {
    const m = String((e && e.message) || e);
    if (/firebase|fcm|google-services|FirebaseApp/i.test(m)) return { error: 'This build has no Firebase file yet, so Android cannot give this phone a push token. Add google-services.json (PUSH_SETUP.md, step 1) and build the APK again.' };
    if (/network|timeout|Unable to resolve|failed/i.test(m)) return { error: 'No connection. Try again with internet.' };
    return { error: m.slice(0, 160) };
  }
}
