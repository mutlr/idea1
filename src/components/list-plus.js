/** The parts of the shopping list that belong to Plus: sharing it, and the cheapest store. */
import { Pressable, View } from 'react-native';
import * as cloud from '../cloud.js';
import * as store from '../store.js';
import * as sync from '../sync.js';
import { compareStores, storeName } from '../lib/prices.js';
import { t } from '../i18n/index.js';
import { euros } from '../format.js';
import { Badge, C, Icon, T } from './ui';

const PlusBadge = () => <Badge style={{ backgroundColor: C.cloud, alignSelf: 'center' }}>{t('ai.plus')}</Badge>;

export function ShareRow({ onPress }) {
  if (!cloud.ready()) return null;
  const h = sync.household(), others = h?.members.filter((m) => !m.me).map((m) => m.name) ?? [];
  const text = !h ? t('family.open') : others.length ? t('family.with', { names: others.join(', ') }) : t('family.alone');
  return (
    <Pressable testID="share-row" accessibilityRole="link" accessibilityLabel={text} onPress={onPress} style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: 9, minHeight: 44, marginTop: -10, marginBottom: 8 }, pressed && { opacity: 0.6 }]}>
      <Icon name="people" /><T weight={600} color={C.navy} numberOfLines={2} style={{ flexShrink: 1, textDecorationLine: 'underline' }}>{text}</T>{h || cloud.isPlus() ? null : <PlusBadge />}
    </Pressable>
  );
}

export const best = (c) => (c.saving < 0.005 ? t('stores.same', { a: storeName(c.ranked[0]), b: storeName(c.ranked[1]) }) : t('stores.best', { store: storeName(c.ranked[0]) }));
export function CheapestCard({ items, onPress }) {
  const plus = cloud.isPlus(), c = plus ? compareStores(store.prices(), items) : null, first = c?.ranked[0];
  return (
    <Pressable testID="cheapest" accessibilityRole="link" accessibilityLabel={first ? best(c) : t('stores.title')} onPress={onPress} style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 20, padding: 14, borderRadius: 14, backgroundColor: C.white }, pressed && { opacity: 0.7 }]}>
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}><T weight={700} style={{ flexShrink: 1 }}>{first ? best(c) : t('stores.title')}</T>{plus ? null : <PlusBadge />}</View>
        <T size={15} color={C.soft} lines={1.3} style={{ marginTop: 2 }}>{first ? t('stores.for', { total: euros(first.total), n: c.common }) : t(plus ? 'stores.need' : 'stores.lead')}</T>
        {first && c.saving >= 0.005 ? <T size={15} weight={600} color={C.lingon} style={{ marginTop: 2 }}>{t('stores.saves', { saving: euros(c.saving), store: storeName(c.ranked[1]) })}</T> : null}
        <T size={16} weight={600} color={C.navy} style={{ marginTop: 6, textDecorationLine: 'underline' }}>{t(plus ? 'stores.compare' : 'family.seePlus')}</T>
      </View>
    </Pressable>
  );
}
