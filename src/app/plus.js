import { Pressable, View } from 'react-native';
import { useRouter } from '../components/nav';
import * as store from '../store.js';
import { t } from '../i18n/index.js';
import { C, H1, Hint, Icon, Notice, T } from '../components/ui';
import { Page } from '../components/screen';
import { PlusNotice, useAi } from '../components/plus';

/** What Plus includes. A new feature gets a line here: name, icon, and where it opens. */
const FEATURES = [['search', 'spark', '/ai'], ['plan', 'calendar', '/plan'], ['read', 'import', '/import'], ['swap', 'swap', '/'], ['backup', 'user', '/account'], ['family', 'people', '/family'], ['stores', 'list', '/stores']];

export default function Plus() {
  store.useStore();
  const router = useRouter(), { open } = useAi();
  return (
    <Page back="/">
      <H1>{t('plus.title')}</H1><T color={C.soft} style={{ marginTop: 8 }}>{t('plus.lead')}</T>
      {open ? <Notice>{t('plus.have')}</Notice> : <PlusNotice />}
      <View style={{ marginTop: 14 }}>{FEATURES.map(([key, icon, to]) => (
        <Pressable key={key} accessibilityRole="link" accessibilityLabel={t(`plus.${key}`)} onPress={() => router.navigate(to)} style={({ pressed }) => [{ flexDirection: 'row', gap: 14, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: C.line }, pressed && { opacity: 0.6 }]}>
          <Icon name={icon} /><View style={{ flex: 1 }}><T weight={700} color={C.navy}>{t(`plus.${key}`)}</T><T size={15} color={C.soft} style={{ marginTop: 2 }}>{t(`plus.${key}Hint`)}</T></View>
        </Pressable>
      ))}</View>
      <Hint>{t('plus.limit')}</Hint>
    </Page>
  );
}
