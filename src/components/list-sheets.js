import { useState } from 'react';
import { Linking, View } from 'react-native';
import { CATEGORIES } from '../data/ingredients.js';
import { display, UNITS } from '../lib/units.js';
import { parseNumber } from '../lib/parse.js';
import { editItem } from '../lib/shopping.js';
import { addPrice, CHAINS, cost, isOld, packsNeeded, pricesFor, storeName } from '../lib/prices.js';
import { ingredientNames, t } from '../i18n/index.js';
import { date, euros, quantity } from '../format.js';
import * as store from '../store.js';
import { Button, C, Choices, ErrorText, Field, H3, Hint, IconButton, Select, T } from './ui';
import { Sheet, toast } from './screen';

export function ItemSheet({ item, onClose, onDelete }) {
  const start = item.amount == null ? '' : String(Math.round(item.amount * 100) / 100);
  const [f, setF] = useState({ name: item.name, amount: start, unit: item.unit, category: item.category }), [error, setError] = useState(null);
  const put = (k) => (v) => { setF((o) => ({ ...o, [k]: v })); setError(null); };
  const save = () => {
    const raw = f.amount.trim(), amount = raw === start ? item.amount : parseNumber(raw);
    if (raw && amount == null) return setError(t('edit.err.amount'));
    const before = store.shopping().length, next = editItem(store.shopping(), item.id, { name: f.name.trim() || item.name, amount, unit: f.unit, category: f.category });
    store.setShopping(next); onClose();
    return next.length < before && toast(t('list.combined'));
  };
  return (
    <Sheet title={t('list.editTitle')} onClose={onClose} footer={<><Button kind="danger" title={t('common.delete')} onPress={onDelete} /><Button kind="primary" title={t('common.save')} onPress={save} style={{ flex: 1 }} /></>}>
      <Field label={t('edit.ingredient')} value={f.name} onChangeText={put('name')} />
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Field label={t('edit.amount')} value={f.amount} onChangeText={put('amount')} style={{ flex: 1 }} />
        <View style={{ flex: 1, marginTop: 14 }}><T size={16} weight={600} style={{ marginBottom: 5 }}>{t('edit.unit')}</T><Select label={t('edit.unit')} value={f.unit} onChange={put('unit')} options={Object.keys(UNITS).map((u) => [u, t(`unit.${u}`, { n: 1 })])} /></View>
      </View>
      <ErrorText>{error}</ErrorText>
      <T size={16} weight={600} style={{ marginTop: 14, marginBottom: 5 }}>{t('edit.category')}</T><Select label={t('edit.category')} value={f.category} onChange={put('category')} options={CATEGORIES.map((c) => [c, t(`cat.${c}`)])} />
    </Sheet>
  );
}

const PACKS = ['g', 'kg', 'ml', 'dl', 'l', 'pcs', 'can', 'pack'];
const positive = (v) => { const n = Number(v.trim().replace(/€/g, '').replace(',', '.')); return n > 0 ? n : null; };
export function PriceSheet({ item, onClose }) {
  store.useStore();
  const [name] = ingredientNames(item), query = item.nameFi || item.name, last = store.prices().at(-1);
  const unit = item.unit === 'can' ? 'can' : ['pcs', 'clove', 'slice', 'pack'].includes(item.unit) ? 'pcs' : ['ml', 'dl', 'l', 'floz'].includes(item.unit) ? 'l' : 'g';
  const [f, setF] = useState({ chain: last?.chain ?? 'k', store: last?.store ?? '', price: '', amount: unit === 'g' ? '' : '1', unit }), [error, setError] = useState({});
  const put = (k) => (v) => { setF((o) => ({ ...o, [k]: v })); setError({}); };
  // Prices belong to a store, so a store name typed for one chain must not follow to another.
  const chain = (v) => setF((o) => ({ ...o, chain: v, store: store.prices().filter((p) => p.chain === v).at(-1)?.store ?? '' }));
  const save = () => {
    const price = positive(f.price), amount = positive(f.amount);
    if (!price || !amount) return setError(!price ? { price: t('price.err.price') } : { size: t('price.err.size') });
    store.setPrices(addPrice(store.prices(), item, { chain: f.chain, store: f.store.trim(), price, amount, unit: f.unit }));
    onClose();
    return toast(t('price.saved'));
  };
  const rows = pricesFor(store.prices(), item);
  return (
    <Sheet title={t('list.priceOf', { name })} onClose={onClose} footer={<Button kind="primary" title={t('price.save')} onPress={save} style={{ flex: 1 }} />}>
      <H3 style={{ marginTop: 6 }}>{t('price.find')}</H3>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{Object.values(CHAINS).filter((c) => c.search).map((c) => <Button key={c.name} small accessibilityRole="link" title={c.name} onPress={() => Linking.openURL(c.search(query)).catch(() => {})} style={{ flexGrow: 1 }} />)}</View>
      <Hint>{t('price.findHint', { name: query })}</Hint>
      <H3>{t('price.yours')}</H3>
      {rows.length ? rows.map((p) => {
        const c = cost(item, p), packs = packsNeeded(item, p), small = { size: 14, color: C.soft };
        return (
          <View key={p.id} testID="price" style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: C.line }}>
            <View style={{ flex: 1 }}><T>{storeName(p)}</T><T {...small}>{t('price.pack', { price: euros(p.price), size: quantity(display(p.amount, p.unit)) })}</T>
              {!c ? <T {...small}>{t('price.unknown')}</T> : packs != null ? <T {...small}>{t('price.buy', { n: t('price.packs', { n: Math.round(c.buy / p.price) || 1 }), total: euros(c.buy) })}</T> : null}
              {isOld(p) ? <T {...small}>{t('price.old', { date: date(p.date) })}</T> : null}</View>
            <IconButton icon="trash" label={t('price.delete', { store: storeName(p) })} onPress={() => { const before = store.prices(); store.setPrices(before.filter((o) => o.id !== p.id)); }} />
          </View>
        );
      }) : <Hint style={{ marginTop: 0 }}>{t('price.none')}</Hint>}
      <H3>{t('price.add')}</H3>
      <Choices label={t('price.chain')} selected={f.chain} onChange={chain} options={Object.entries(CHAINS).map(([k, c]) => [k, c.name ?? t('price.other')])} />
      <Field label={t('price.store')} value={f.store} onChangeText={put('store')} placeholder={t('price.storeHint')} />
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Field label={t('price.price')} value={f.price} onChangeText={put('price')} keyboardType="decimal-pad" style={{ flex: 1 }} />
        <Field label={t('price.size')} value={f.amount} onChangeText={put('amount')} keyboardType="decimal-pad" style={{ flex: 1 }} />
        <View style={{ flex: 1, marginTop: 14 }}><T size={16} weight={600} style={{ marginBottom: 5 }}>{t('edit.unit')}</T><Select label={t('edit.unit')} value={f.unit} onChange={put('unit')} options={PACKS.map((u) => [u, t(`unit.${u}`, { n: 1 })])} /></View>
      </View>
      <ErrorText>{error.price ?? error.size}</ErrorText>
    </Sheet>
  );
}
