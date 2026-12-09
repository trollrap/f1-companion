import React, { useRef, useState, useMemo } from 'react';
import { View, Pressable, ActivityIndicator, Linking, Share, BackHandler } from 'react-native';
import { WebView } from 'react-native-webview';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '../components/Text';
import { colors, alpha } from '../theme';

// A plain in-app browser: opens any web address. A simple blocker stops well-known ad and tracking hosts and hides common ad boxes.
// It is a best-effort list, not a promise that every ad is gone.
const BLOCK = ['doubleclick.net', 'googlesyndication.com', 'googleadservices.com', 'google-analytics.com', 'googletagmanager.com', 'googletagservices.com', 'adservice.google.com', 'adnxs.com', 'taboola.com', 'outbrain.com', 'criteo.com', 'criteo.net', 'rubiconproject.com', 'pubmatic.com', 'openx.net', 'amazon-adsystem.com', 'scorecardresearch.com', 'quantserve.com', 'moatads.com', 'adsrvr.org', 'casalemedia.com', 'smartadserver.com', 'facebook.net', 'hotjar.com', 'mixpanel.com', 'adform.net', 'teads.tv', 'zedo.com', 'yieldmo.com', 'sharethrough.com', 'connatix.com', 'ads-twitter.com', 'media.net', 'bidswitch.net', 'lijit.com', 'sovrn.com', 'chartbeat.net', 'permutive.com', 'onetrust.com', 'cookielaw.org', 'adsafeprotected.com', 'serving-sys.com', 'advertising.com', 'inmobi.com', 'applovin.com'];
const hostOf = (u) => { const m = /^[a-z][a-z0-9+.-]*:\/\/([^/:?#]+)/i.exec(u || ''); return m ? m[1].toLowerCase() : ''; };
const blocked = (u) => { const h = hostOf(u); return !!h && BLOCK.some((b) => h === b || h.endsWith(`.${b}`)); };
const HIDE = `(function(){try{var css='ins.adsbygoogle,[id^="google_ads"],[id*="div-gpt-ad"],[class*="ad-slot"],[class*="adslot"],[class*="advert"],[id*="advert"],[aria-label="Advertisement"],iframe[src*="doubleclick"],iframe[src*="googlesyndication"],.taboola,.OUTBRAIN,[id*="taboola"],[class*="sponsored-content"]{display:none !important;}';var st=document.createElement('style');st.innerHTML=css;(document.head||document.documentElement).appendChild(st);}catch(e){}})();true;`;
const fix = (t) => { const s = String(t || '').trim(); if (!s) return ''; if (/^[a-z][a-z0-9+.-]*:\/\//i.test(s)) return s; if (/^[^\s]+\.[^\s]{2,}$/.test(s)) return `https://${s}`; return `https://www.google.com/search?q=${encodeURIComponent(s)}`; };

export default function BrowserScreen({ route, navigation }) {
  const p = route?.params || {}; const start = p.url || p.item?.link || 'https://www.google.com';
  const insets = useSafeAreaInsets(); const ref = useRef(null);
  const [url, setUrl] = useState(start); const [cur, setCur] = useState(start); const [back, setBack] = useState(false); const [fwd, setFwd] = useState(false); const [load, setLoad] = useState(true); const [prog, setProg] = useState(0); const [edit, setEdit] = useState(false); const [txt, setTxt] = useState(start); const [count, setCount] = useState(0);
  React.useEffect(() => { const h = BackHandler.addEventListener('hardwareBackPress', () => { if (back && ref.current) { ref.current.goBack(); return true; } return false; }); return () => h.remove(); }, [back]);
  const TextInput = require('react-native').TextInput;
  const host = useMemo(() => hostOf(cur) || cur, [cur]);
  const Btn = ({ icon, on, off, label }) => <Pressable onPress={off ? undefined : on} accessibilityRole="button" accessibilityLabel={label} hitSlop={6} style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', opacity: off ? 0.35 : 1 }}><Ionicons name={icon} size={22} color={colors.fg} /></Pressable>;
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={{ paddingTop: insets.top + 6, paddingHorizontal: 10, paddingBottom: 8, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Btn icon="close" on={() => navigation.goBack()} label="Close browser" />
        <Pressable onPress={() => { setEdit(true); setTxt(cur); }} style={{ flex: 1, height: 40, borderRadius: 20, backgroundColor: colors.surface2, justifyContent: 'center', paddingHorizontal: 14 }}>
          {edit
            ? <TextInput autoFocus value={txt} onChangeText={setTxt} selectTextOnFocus onBlur={() => setEdit(false)} onSubmitEditing={() => { const u = fix(txt); setEdit(false); if (u) setUrl(u); }} autoCapitalize="none" autoCorrect={false} keyboardType="url" returnKeyType="go" placeholder="Search or type a web address" placeholderTextColor={colors.muted} style={{ color: colors.fg, fontSize: 14, padding: 0 }} />
            : <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Ionicons name={/^https:/i.test(cur) ? 'lock-closed' : 'lock-open-outline'} size={13} color={colors.muted} /><Text numberOfLines={1} style={{ color: colors.fg, fontSize: 14, flex: 1 }}>{host}</Text></View>}
        </Pressable>
        <Btn icon="share-outline" on={() => Share.share({ message: cur }).catch(() => {})} label="Share link" />
      </View>
      <View style={{ height: 3, backgroundColor: 'transparent' }}>{load ? <View style={{ height: 3, width: `${Math.max(6, prog * 100)}%`, backgroundColor: colors.accent, borderRadius: 2 }} /> : null}</View>
      <WebView ref={ref} source={{ uri: url }} style={{ flex: 1, backgroundColor: colors.bg }} originWhitelist={['*']} javaScriptEnabled domStorageEnabled setSupportMultipleWindows={false} allowsBackForwardNavigationGestures pullToRefreshEnabled mediaPlaybackRequiresUserAction
        injectedJavaScriptBeforeContentLoaded={HIDE} injectedJavaScript={HIDE}
        onShouldStartLoadWithRequest={(r) => { if (/^(https?|about|data|blob):/i.test(r.url)) { if (blocked(r.url)) { setCount((c) => c + 1); return false; } return true; } Linking.openURL(r.url).catch(() => {}); return false; }}
        onNavigationStateChange={(s) => { setCur(s.url || cur); setBack(!!s.canGoBack); setFwd(!!s.canGoForward); }}
        onLoadStart={() => setLoad(true)} onLoadEnd={() => setLoad(false)} onLoadProgress={(e) => setProg(e.nativeEvent.progress)}
        renderLoading={() => <ActivityIndicator color={colors.accent} style={{ position: 'absolute', top: 40, alignSelf: 'center' }} />} />
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', paddingTop: 4, paddingBottom: Math.max(insets.bottom, 8), backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.line }}>
        <Btn icon="chevron-back" off={!back} on={() => ref.current?.goBack()} label="Back" />
        <Btn icon="chevron-forward" off={!fwd} on={() => ref.current?.goForward()} label="Forward" />
        <Btn icon="refresh" on={() => ref.current?.reload()} label="Reload" />
        <Btn icon="open-outline" on={() => Linking.openURL(cur).catch(() => {})} label="Open in your phone's browser" />
      </View>
      {count > 0 ? <View pointerEvents="none" style={{ position: 'absolute', right: 14, bottom: Math.max(insets.bottom, 8) + 62, backgroundColor: alpha(colors.accent, 0.9), borderRadius: 14, paddingHorizontal: 10, paddingVertical: 4 }}><Text style={{ color: colors.onAccent, fontSize: 11, fontWeight: '800' }}>{`${count} blocked`}</Text></View> : null}
    </View>);
}
