import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, font, Icon } from '../../components/ui';
import { t } from '../../i18n/index.js';
import * as store from '../../store.js';

export default function TabsLayout() {
  store.useStore();
  const inset = useSafeAreaInsets();
  const left = store.shopping().filter((i) => !i.checked).length;
  const tab = (name, key, extra) => <Tabs.Screen name={name} options={{ title: t(key === 'list' ? 'nav.listShort' : `nav.${key}`), tabBarAccessibilityLabel: t(`nav.${key}`), tabBarIcon: ({ color }) => <Icon name={key} color={color} />, ...extra }} />;
  return (
    <Tabs screenOptions={{
      headerShown: false, sceneStyle: { backgroundColor: C.enamel }, tabBarActiveTintColor: C.lingon, tabBarInactiveTintColor: C.soft, tabBarHideOnKeyboard: true, tabBarAllowFontScaling: false, // like other apps: the bar has a fixed height
      tabBarLabelPosition: 'below',
      tabBarStyle: { height: 68 + inset.bottom, paddingBottom: inset.bottom + 4, paddingTop: 4, backgroundColor: C.white, borderTopWidth: 2, borderTopColor: C.navy, elevation: 0 },
      tabBarLabelStyle: font(600, 13, 1.2), tabBarBadgeStyle: { transform: [{ translateX: 7 }, { translateY: -2 }], backgroundColor: C.lingon, color: C.white, ...font(700, 12, 1.4) },
    }}>
      {tab('index', 'discover')}{tab('import', 'import')}{tab('mine', 'mine')}{tab('list', 'list', { tabBarBadge: left || undefined })}
    </Tabs>
  );
}
