import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useRouter } from '../components/nav';
import * as cloud from '../cloud.js';
import * as store from '../store.js';
import { compareStores, storeName } from '../lib/prices.js';
import { ingredientNames, t } from '../i18n/index.js';
import { euros } from '../format.js';
import { Button, C, Empty, H1, H2, Hint, Icon, Notice, T } from '../components/ui';
import { Page } from '../components/screen';
import { PriceSheet } from '../components/list-sheets';
import { best } from '../components/list-plus';

const names = (items) => { const all = items.map((i) => ingredientNames(i)[0]); return all.length > 4 ? `${all.slice(0, 3).join(', ')} +${all.length - 3}` : all.join(', '); };

export default function Stores() {
  store.useStore();
  const router = useRouter(), [pricing, setPricing] = useState(null);
  const items = store.shopping().filter((i) => !i.checked), plus = cloud.isPlus();
  const c = plus ? compareStores(store.prices(), items) : null;
  const row = (s, i, compared) => (
    <View key={s.key} testID="store" style={{ flexDirection: 'row', gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: C.line }}>
      <View style={{ flex: 1 }}><T weight={compared && i === 0 ? 700 : 500}>{storeName(s)}</T>
        <T size={14} color={C.soft}>{t('stores.priced', { n: s.buy.size, of: c.of })}{s.old ? `. ${t('stores.old')}` : ''}</T>
        {s.missing.length ? <T size={14} color={C.soft}>{t('stores.missing', { names: names(s.missing) })}</T> : null}</View>
      {compared ? <T size={19} weight={700} color={i === 0 ? C.lingon : C.ink}>{euros(s.total)}</T> : null}
    </View>
  );
  // Items that would make the comparison cover more, those without any price first.
  const stores = c ? [...c.ranked, ...c.few] : [];
  const missing = items.filter((i) => stores.length < 2 || stores.some((s) => !s.buy.has(i.id))).sort((a, b) => stores.filter((s) => s.buy.has(a.id)).length - stores.filter((s) => s.buy.has(b.id)).length);
  return (
    <Page back="/list">
      <H1>{t('stores.title')}</H1>
      {!plus ? <><T color={C.soft} style={{ marginTop: 8 }}>{t('stores.lead')}</T><Notice><T size={16}>{t('stores.signIn')}</T><Button small title={t('family.seePlus')} onPress={() => router.push('/plus')} style={{ marginTop: 10, alignSelf: 'flex-start' }} /></Notice></>
        : !items.length ? <Empty title={t('stores.empty')} hint={t('list.emptyHint')} /> : <>
          {c.ranked.length ? <View testID="best" style={{ marginTop: 16, padding: 16, borderRadius: 14, backgroundColor: C.white }}>
            <H2>{best(c)}</H2><T style={{ marginTop: 4 }}>{t('stores.for', { total: euros(c.ranked[0].total), n: c.common })}</T>
            {c.saving >= 0.005 ? <T weight={700} color={C.lingon} style={{ marginTop: 4 }}>{t('stores.saves', { saving: euros(c.saving), store: storeName(c.ranked[1]) })}</T> : null}
          </View> : <Notice>{t('stores.need')}</Notice>}
          {c.split && c.split.saves >= 1 ? <View testID="split" style={{ marginTop: 20 }}><H2>{t('stores.split')}</H2><T style={{ marginTop: 3 }}>{t('stores.splitHint', { saves: euros(c.split.saves), stores: c.split.stores.map(storeName).join(', ') })}</T></View> : null}
          {c.ranked.length ? <View style={{ marginTop: 24 }}><H2>{t('stores.all')}</H2>{c.ranked.map((s, i) => row(s, i, true))}<Hint>{t('stores.hint')}</Hint></View> : null}
          {c.few.length ? <View style={{ marginTop: 24 }}><H2>{t('stores.few')}</H2><Hint style={{ marginTop: 3 }}>{t('stores.fewHint')}</Hint>{c.few.map((s, i) => row(s, i, false))}</View> : null}
          {missing.length ? <View style={{ marginTop: 26 }}><H2>{t('stores.add')}</H2>{missing.map((i) => {
            const [name] = ingredientNames(i);
            return <Pressable key={i.id} accessibilityRole="button" accessibilityLabel={t('stores.addFor', { name })} onPress={() => setPricing(i)} style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52, borderBottomWidth: 1, borderBottomColor: C.line }, pressed && { opacity: 0.6 }]}><T style={{ flex: 1 }}>{name}</T><Icon name="plus" /></Pressable>;
          })}</View> : null}
        </>}
      {pricing ? <PriceSheet item={pricing} onClose={() => setPricing(null)} /> : null}
    </Page>
  );
}
