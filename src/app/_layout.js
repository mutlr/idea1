import { useEffect } from 'react';
import { Platform } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ShareIntentProvider, useShareIntentContext } from 'expo-share-intent';
import * as store from '../store.js';
import * as cloud from '../cloud.js';
import * as sync from '../sync.js';
import { t } from '../i18n/index.js';
import { receiveShare } from '../share.js';
import { C } from '../components/ui';
import { toast, Toasts } from '../components/screen';

SplashScreen.preventAutoHideAsync();
store.load();

export const unstable_settings = { initialRouteName: '(tabs)' };

function ShareReceiver() {
  const router = useRouter();
  const { hasShareIntent, shareIntent, resetShareIntent } = useShareIntentContext();
  useEffect(() => {
    if (!hasShareIntent) return;
    const images = (shareIntent.files ?? []).filter((f) => f.mimeType?.startsWith('image/')).slice(0, 6).map((f) => f.path);
    const text = shareIntent.text ?? '';
    receiveShare(shareIntent.webUrl && !text.includes(shareIntent.webUrl) ? `${shareIntent.webUrl}\n${text}` : text, images);
    resetShareIntent();
    router.navigate('/import');
  }, [hasShareIntent, shareIntent, resetShareIntent, router]);
  return null;
}

export default function Layout() {
  // Built into the app on phones; loaded here only by the browser version.
  const [ready] = useFonts(Platform.OS === 'web' ? {
    'FamiljenGrotesk-Regular': require('../../assets/fonts/FamiljenGrotesk-Regular.ttf'), 'FamiljenGrotesk-Medium': require('../../assets/fonts/FamiljenGrotesk-Medium.ttf'),
    'FamiljenGrotesk-SemiBold': require('../../assets/fonts/FamiljenGrotesk-SemiBold.ttf'), 'FamiljenGrotesk-Bold': require('../../assets/fonts/FamiljenGrotesk-Bold.ttf'),
  } : {});
  useEffect(() => {
    if (!ready) return;
    SplashScreen.hideAsync();
    store.onSaveError(() => toast(t('app.saveFailed')));
    if (!store.persistent) toast(t('app.noStorage'));
    if (cloud.ready()) {
      cloud.refreshLibrary().catch(() => {});
      if (cloud.session()) cloud.refreshMember().catch(() => {});
    }
  }, [ready]);
  useEffect(() => { sync.onHouseholdEnded(() => toast(t('family.ended'))); return sync.start(); }, []);
  if (!ready) return null;
  return (
    <ShareIntentProvider options={{ disabled: Platform.OS === 'web' }}>
      <SafeAreaProvider>
        <StatusBar style="dark" />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.enamel } }} />
        <ShareReceiver />
        <Toasts />
      </SafeAreaProvider>
    </ShareIntentProvider>
  );
}
