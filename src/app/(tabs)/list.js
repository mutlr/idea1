import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { CATEGORIES } from '../../data/ingredients.js';
import { display } from '../../lib/units.js';
import { parseIngredientLine } from '../../lib/parse.js';
import { addItem, toggle } from '../../lib/shopping.js';
import { cheapest, storeName, storeTotals } from '../../lib/prices.js';
import { ingredientNames, t } from '../../i18n/index.js';
import { euros, quantity } from '../../format.js';
import * as store from '../../store.js';
import { Button, C, Empty, font, H1, H2, Hint, Icon, IconButton, s, T } from '../../components/ui';
import { Page, toast } from '../../components/screen';
import { ItemSheet, PriceSheet } from '../../components/list-sheets';

export default function List() {
  store.useStore();
  const { width, fontScale } = useWindowDimensions(), narrow = width / fontScale < 340; // a small phone or large text
  const [text, setText] = useState(''), [editing, setEditing] = useState(null), [pricing, setPricing] = useState(null);
  const list = store.shopping(), left = list.filter((i) => !i.checked), done = list.filter((i) => i.checked), { system } = store.settings();
  const totals = storeTotals(store.prices(), left);
  const undoable = (next, message) => { const before = store.shopping(); store.setShopping(next); toast(message, { label: t('common.undo'), run: () => store.setShopping(before) }); };
  const add = () => {
    if (!text.trim()) return;
    const { catalogueId, name, nameFi, amount, unit, category } = parseIngredientLine(text), before = list.length;
    const next = addItem(list, { catalogueId, name: name || text.trim(), nameFi, amount, unit, category });
    store.setShopping(next); setText('');
    if (next.length === before) toast(t('list.combined'));
  };
  const line = (i) => {
    const [name, second] = ingredientNames(i), q = display(i.amount, i.unit, system, { roundUp: true }), size = quantity(q), best = i.checked ? null : cheapest(store.prices(), i);
    return (
      <View key={i.id} testID="item" style={x.item}>
        <Pressable accessibilityRole="checkbox" accessibilityLabel={[name, size].filter(Boolean).join(', ')} accessibilityState={{ checked: i.checked }} aria-checked={i.checked} onPress={() => store.setShopping(toggle(store.shopping(), i.id))} style={x.tick}>
          <View style={[x.box, i.checked && { backgroundColor: C.navy }]}>{i.checked ? <Icon name="check" size={18} color={C.white} /> : null}</View>
          <View style={{ flex: 1 }}><T lines={1.25} color={i.checked ? C.soft : C.ink} style={i.checked && x.struck}>{name}</T>{narrow && size ? <T weight={i.checked ? 400 : 700} color={i.checked ? C.soft : C.ink} style={i.checked && x.struck}>{size}</T> : null}{second ? <T size={14} color={C.soft} accessibilityLanguage="fi">{second}</T> : null}</View>
          {narrow ? null : <T weight={i.checked ? 400 : 700} color={i.checked ? C.soft : C.ink} style={i.checked && x.struck}>{size}</T>}
        </Pressable>
        {i.checked ? null : <Pressable accessibilityRole="button" accessibilityLabel={t('list.priceOf', { name })} onPress={() => setPricing(i)} style={x.price}>
          {best ? <><T size={16} weight={700} color={C.navy} lines={1.2}>{euros(best.buy)}</T><T size={14} color={C.soft} lines={1.2} numberOfLines={2} style={{ textAlign: 'right' }}>{storeName(best.p)}</T></> : <T size={14} weight={600} color={C.navy} lines={1.2} style={{ textAlign: 'right' }}>{t('list.addPrice')}</T>}
        </Pressable>}
        <IconButton icon="edit" label={t('list.editItem', { name })} onPress={() => setEditing(i)} />
      </View>
    );
  };
  const aisle = (key, title, items) => (items.length ? <View key={key} style={{ marginTop: 22 }}><T accessibilityRole="header" aria-level={2} size={16} weight={700} color={C.soft} style={{ marginBottom: 2 }}>{title}</T>{items.map(line)}</View> : null);
  return (
    <Page tab>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 44, marginBottom: 16 }}><H1 style={{ flex: 1 }}>{t('list.title')}</H1><T color={C.soft}>{list.length ? (left.length ? t('list.left', { n: left.length }) : t('list.done')) : ''}</T></View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <TextInput value={text} onChangeText={setText} accessibilityLabel={t('list.addLabel')} placeholder={t('list.placeholder')} placeholderTextColor={C.hint} returnKeyType="done" submitBehavior="submit" onSubmitEditing={add} style={[s.input, font(400, 17, 1.3), { flex: 1, minWidth: 0 }]} />
        <Button kind="primary" title={t('list.add')} onPress={add} style={{ borderRadius: 10 }} />
      </View>
      {list.length ? <>
        {CATEGORIES.map((c) => aisle(c, t(`cat.${c}`), left.filter((i) => i.category === c)))}
        {totals.length ? <View testID="totals" style={x.totals}><H2 style={{ fontSize: 17 }}>{t('price.totals')}</H2>
          {totals.map((v) => <View key={v.chain + v.store} style={x.total}><View style={{ flex: 1 }}><T>{storeName(v)}</T><T size={14} color={C.soft}>{t('price.covers', { n: v.count, of: v.of })}{v.old ? `, ${t('price.recipeOld')}` : ''}</T></View><T size={19} weight={700}>{euros(v.total)}</T></View>)}
          <Hint>{t('price.totalsHint')}</Hint></View> : null}
        {aisle('done', t('list.ticked'), done)}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 24 }}>{done.length ? <Button small title={t('list.clearTicked')} onPress={() => undoable(left, t('list.cleared'))} /> : null}<Button small kind="quiet" title={t('list.clearAll')} onPress={() => undoable([], t('list.cleared'))} /></View>
      </> : <Empty title={t('list.empty')} hint={t('list.emptyHint')} />}
      {editing ? <ItemSheet item={editing} onClose={() => setEditing(null)} onDelete={() => { setEditing(null); undoable(store.shopping().filter((i) => i.id !== editing.id), t('list.deleted', { name: editing.name })); }} /> : null}
      {pricing ? <PriceSheet item={pricing} onClose={() => setPricing(null)} /> : null}
    </Page>
  );
}
const x = StyleSheet.create({
  item: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: C.line },
  tick: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingVertical: 7 },
  box: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, borderColor: C.navy, backgroundColor: C.white, alignItems: 'center', justifyContent: 'center' },
  struck: { textDecorationLine: 'line-through' },
  price: { minWidth: 52, maxWidth: 104, minHeight: 44, paddingLeft: 10, justifyContent: 'center', alignItems: 'flex-end' },
  totals: { marginTop: 20, padding: 14, borderRadius: 14, backgroundColor: C.white },
  total: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: C.line },
});
