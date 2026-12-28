import { Linking, View } from 'react-native';
import { WebView } from 'react-native-webview';
import Constants from 'expo-constants';

/** YouTube asks an app to say who it is with its app ID as a web address, or it refuses to play (error 153). */
const app = Constants.expoConfig?.android?.package ?? Constants.expoConfig?.ios?.bundleIdentifier ?? 'com.munchlore.app';
export function VideoPlayer({ src, height, title, onFail }) {
  // Taps that lead out of the player open in YouTube or the browser, so the player can't turn into one.
  const stay = (r) => {
    if (r.isTopFrame === false || r.url === src || /^about:/.test(r.url)) return true;
    if (/^https:/.test(r.url)) Linking.openURL(r.url).catch(() => {});
    return false;
  };
  return (
    <View style={{ height, backgroundColor: '#000' }}>
      <WebView source={{ uri: src, headers: { Referer: `https://${app}` } }} accessibilityLabel={title} onShouldStartLoadWithRequest={stay} onError={onFail} onHttpError={(e) => { if (e.nativeEvent.url === src) onFail(); }}
        originWhitelist={['https://*', 'about:*']} setSupportMultipleWindows={false} allowsFullscreenVideo allowsInlineMediaPlayback mediaPlaybackRequiresUserAction={false} scrollEnabled={false} style={{ flex: 1, backgroundColor: '#000' }} />
    </View>
  );
}
