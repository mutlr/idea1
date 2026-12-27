import { useState } from 'react';
import { View } from 'react-native';
import { CUISINES, DIETS, MEAL_TYPES } from '../lib/recipe.js';
import { emptyFilters } from '../lib/search.js';
import { t } from '../i18n/index.js';
import { Button, Chip, Choices, Field, H3, s } from './ui';
import { Sheet } from './screen';

export function FilterSheet({ filters, count, library, onClose, onDone }) {
  const [f, setF] = useState(filters);
  const [text, setText] = useState('');
  const put = (key) => (v) => setF((old) => ({ ...old, [key]: v }));
  const add = (old) => { const name = text.trim().toLowerCase(); return name && !old.ingredients.includes(name) ? { ...old, ingredients: [...old.ingredients, name] } : old; };
  const number = (key, title, values, label) => (
    <><H3>{t(title)}</H3><Choices label={t(title)} selected={f[key]} onChange={put(key)} options={[[null, t('common.any')], ...values.map((v) => [v, label(v)])]} /></>
  );
  const many = (key, title, values, name) => (
    <><H3>{t(title)}</H3><Choices multi label={t(title)} selected={f[key]} onChange={put(key)} options={values.map((v) => [v, t(`${name}.${v}`)])} /></>
  );
  return (
    <Sheet title={t('filter.title')} onClose={onClose} footer={<>
      <Button kind="quiet" title={t('filter.clear')} onPress={() => { setF({ ...emptyFilters(), foods: f.foods }); setText(''); }} />
      <Button kind="primary" testID="show" style={{ flex: 1 }} title={t('filter.show', { n: count(add(f)) })} onPress={() => onDone(add(f))} />
    </>}>
      {number('minProtein', 'filter.protein', [20, 30, 40, 50], (v) => `${v} g`)}
      {number('maxCalories', 'filter.calories', [300, 400, 500, 600], (v) => t('n.kcal', { n: v }))}
      {number('maxTime', 'filter.time', [10, 20, 30, 45], (v) => t('n.min', { n: v }))}
      {many('meals', 'filter.meal', MEAL_TYPES, 'meal')}
      {many('diets', 'filter.diet', DIETS, 'diet')}
      {many('cuisines', 'filter.cuisine', CUISINES.filter((c) => library.some((r) => r.cuisine === c)), 'cuisine')}
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8, marginTop: 6 }}>
        <Field label={t('filter.ingredient')} placeholder={t('filter.ingredientPlaceholder')} value={text} onChangeText={setText} onSubmitEditing={() => { setF(add); setText(''); }} submitBehavior="submit" returnKeyType="done" autoCapitalize="none" style={{ flex: 1 }} />
        <Button title={t('filter.add')} onPress={() => { setF(add); setText(''); }} style={{ borderRadius: 10 }} />
      </View>
      {f.ingredients.length ? <View style={[s.wrap, { marginTop: 12 }]}>{f.ingredients.map((v) => <Chip key={v} label={v} onRemove={() => setF({ ...f, ingredients: f.ingredients.filter((o) => o !== v) })} />)}</View> : null}
    </Sheet>
  );
}
