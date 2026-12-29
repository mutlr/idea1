import { useCallback, useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, TextInput, View, useWindowDimensions } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { useRouter } from '../../components/nav';
import { BehindClock } from '../../components/screen';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { library } from '../../library.js';
import { normalise } from '../../data/ingredients.js';
import { FOODS, foodsIn } from '../../data/foods.js';
import { foodArt } from '../../lib/art.js';
import { emptyFilters, searchRecipes } from '../../lib/search.js';
import { MEAL_TYPES } from '../../lib/recipe.js';
import { t } from '../../i18n/index.js';
import * as store from '../../store.js';
import * as cloud from '../../cloud.js';
import { Badge, Button, C, Chip, Empty, font, H1, Hint, Icon, IconButton, Logo, PAD, RecipeCard, s, Select, T } from '../../components/ui';
import { FilterSheet } from '../../components/filter-sheet';

const LABELS = {
  minProtein: 'chip.minProtein', maxCalories: 'chip.maxCalories', minCalories: 'chip.minCalories', maxCarbs: 'chip.maxCarbs', maxTime: 'chip.maxTime', exclude: 'chip.exclude', ingredients: 'chip.ingredient', word: 'chip.word',
};
const label = ({ key, value }) => (LABELS[key] ? t(LABELS[key], { v: value }) : t(`${key.replace(/s$/, '')}.${value}`));
// Meals and foods show their own state in the browse rows, so they need no chip.
const filterChips = (f) => Object.entries(f).filter(([key]) => key !== 'meals' && key !== 'foods').flatMap(([key, v]) => (Array.isArray(v) ? v.map((value) => ({ key, value })) : v == null ? [] : [{ key, value: v }]));

export default function Discover() {
  store.useStore();
  const router = useRouter(), inset = useSafeAreaInsets(), { width } = useWindowDimensions();
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState(emptyFilters);
  const [sort, setSort] = useState('protein');
  const [filtering, setFiltering] = useState(false);
  const shared = store.shared();
  const all = useMemo(() => library(), [shared]); // eslint-disable-line react-hooks/exhaustive-deps
  const foods = useMemo(() => FOODS.filter((x) => all.some((r) => foodsIn(r).includes(x.id))), [all]);
  const { results, constraints, words, sort: by } = useMemo(() => searchRecipes(all, query, filters, sort), [all, query, filters, sort]);

  const chips = [...constraints.filter((c) => c.key !== 'sort').map((c) => ({ ...c, typed: true })), ...words.map((w) => ({ key: 'word', value: w, typed: true })), ...filterChips(filters)];
  const count = filterChips(filters).length;
  const removeText = (c) => setQuery((q) => q.replace(c.text, ' ').replace(/\s+/g, ' ').trim());
  const remove = (c) => {
    if (!c.typed) setFilters((f) => ({ ...f, [c.key]: Array.isArray(f[c.key]) ? f[c.key].filter((v) => v !== c.value) : null }));
    // Words were normalised ("tomatoes" -> "tomato"), so compare them the same way.
    else if (c.key === 'word') setQuery((q) => q.split(/\s+/).filter((w) => !normalise(w).split(' ').includes(c.value)).join(' '));
    else removeText(c);
  };
  const flip = (key, value) => setFilters((f) => ({ ...f, [key]: !value ? [] : f[key].includes(value) ? f[key].filter((v) => v !== value) : [...f[key], value] }));
  const chooseSort = (v) => {
    constraints.filter((c) => c.key === 'sort').forEach(removeText); // a choice by hand overrides one written in the search
    setSort(v);
  };
  const reset = () => { setQuery(''); setFilters(emptyFilters()); };
  const columns = width >= 600 ? 3 : 2;
  const renderItem = useCallback(({ item }) => <View style={{ width: `${100 / columns}%`, paddingHorizontal: 7, marginBottom: 24 }}><RecipeCard r={item} /></View>, [columns]);

  const meal = (value, text) => {
    const on = value ? filters.meals.includes(value) : !filters.meals.length;
    return <Pressable key={value} accessibilityRole="button" accessibilityLabel={text} accessibilityState={{ selected: on }} aria-pressed={on} onPress={() => flip('meals', value)} style={[s.choice, on && s.choiceOn]}><T size={16} weight={600} color={on ? C.white : C.navy}>{text}</T></Pressable>;
  };
  const head = (
    <View style={{ paddingHorizontal: 7 }}>
      <View style={x.brand}><Logo /><IconButton icon="user" label={t('account.title')} onPress={() => router.push('/account')} style={{ marginRight: -10 }} /></View>
      <H1>{t('discover.title')}</H1>
      <View style={{ marginTop: 16 }}>
        <TextInput value={query} onChangeText={setQuery} accessibilityLabel={t('discover.search')} placeholder={t('discover.placeholder')} placeholderTextColor={C.hint} selectionColor={C.navy} returnKeyType="search" autoCorrect={false} style={[x.search, font(400, 17, 1.3)]} />
        <View style={x.searchIcon}>{query ? <IconButton icon="close" label={t('discover.clear')} onPress={() => setQuery('')} /> : <View pointerEvents="none" style={s.iconBtn}><Icon name="discover" /></View>}</View>
      </View>
      <View style={x.tools}>{[['/ai', 'spark', 'ai.entry'], ['/plan', 'calendar', 'plan.entry']].map(([to, icon, name]) => (
        <Pressable key={to} accessibilityRole="link" accessibilityLabel={cloud.isPlus() ? t(name) : `${t(name)}, ${t('ai.plus')}`} onPress={() => router.push(to)} style={({ pressed }) => [x.tool, pressed && { opacity: 0.6 }]}>
          <Icon name={icon} /><T weight={600} color={C.navy} lines={1.2} style={{ flexShrink: 1 }}>{t(name)}</T>{cloud.isPlus() ? null : <Badge style={{ backgroundColor: C.cloud, alignSelf: 'center' }}>{t('ai.plus')}</Badge>}
        </Pressable>
      ))}</View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={x.row} contentContainerStyle={x.rowIn} accessibilityLabel={t('browse.meals')}>
        {meal('', t('browse.all'))}{MEAL_TYPES.map((m) => meal(m, t(`meal.${m}`)))}
      </ScrollView>
      <T accessibilityRole="header" aria-level={2} weight={700} style={{ marginTop: 10 }}>{t('browse.foods')}</T>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={x.row} contentContainerStyle={[x.rowIn, { gap: 6, paddingTop: 8 }]} accessibilityLabel={t('browse.foods')}>
        {foods.map((f) => {
          const on = filters.foods.includes(f.id);
          return (
            <Pressable key={f.id} testID={`food-${f.id}`} accessibilityRole="button" accessibilityLabel={t(`food.${f.id}`)} accessibilityState={{ selected: on }} aria-pressed={on} onPress={() => flip('foods', f.id)} style={x.food}>
              <View style={[x.ring, on && { borderColor: C.navy }]}><SvgXml xml={foodArt(f.art, f.colour)} width={62} height={62} />{on ? <View style={x.tick}><Icon name="check" size={14} color={C.white} /></View> : null}</View>
              <T size={14} weight={on ? 700 : 500} color={on ? C.navy : C.ink} lines={1.15} style={{ textAlign: 'center' }}>{t(`food.${f.id}`)}</T>
            </Pressable>
          );
        })}
      </ScrollView>
      <View style={x.bar}>
        <Button small icon="filter" title={count ? `${t('discover.filters')} (${count})` : t('discover.filters')} onPress={() => setFiltering(true)} />
        <Select compact label={t('discover.sort')} value={by} onChange={chooseSort} options={['protein', 'calories', 'time'].map((v) => [v, t(`sort.${v}`)])} />
      </View>
      {chips.length ? <View style={[s.wrap, { marginTop: 12 }]}>{chips.map((c, i) => <Chip key={`${c.key}${c.value}${i}`} label={label(c)} onRemove={() => remove(c)} />)}</View> : null}
      <T testID="count" accessibilityLiveRegion="polite" size={15} color={C.soft} style={{ marginTop: 14, marginBottom: 10 }}>{t('n.recipes', { n: results.length })}</T>
    </View>
  );
  return (
    <View style={{ flex: 1, backgroundColor: C.enamel }}>
      <FlatList key={columns} data={results} numColumns={columns} keyExtractor={(r) => r.id} renderItem={renderItem} ListHeaderComponent={head} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" initialNumToRender={6} windowSize={7}
        contentContainerStyle={{ width: '100%', maxWidth: 640, alignSelf: 'center', paddingTop: inset.top + PAD, paddingHorizontal: PAD - 7, paddingBottom: 24 }}
        ListEmptyComponent={<Empty title={t('discover.none')} hint={t('discover.noneHint')}><Button title={t('discover.reset')} onPress={reset} /></Empty>}
        ListFooterComponent={results.some((r) => r.source.type === 'sample') ? <Hint style={{ paddingHorizontal: 7 }}>{t('discover.sampleNote')}</Hint> : null} />
      <BehindClock />
      {filtering ? <FilterSheet filters={filters} count={(f) => searchRecipes(all, query, f, sort).results.length} library={all} onClose={() => setFiltering(false)} onDone={(f) => { setFilters(f); setFiltering(false); }} /> : null}
    </View>
  );
}
const x = StyleSheet.create({
  brand: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44, marginBottom: 14 },
  search: { minHeight: 54, paddingLeft: 18, paddingRight: 52, borderWidth: 2, borderColor: C.navy, borderRadius: 27, backgroundColor: C.white, color: C.ink },
  searchIcon: { position: 'absolute', right: 5, top: 5 },
  tools: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12, marginBottom: 4 },
  tool: { flexGrow: 1, flexBasis: 150, minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, paddingHorizontal: 8, paddingVertical: 6, borderRadius: 14, backgroundColor: C.white },
  row: { flexGrow: 0, marginTop: 8, marginHorizontal: -PAD }, rowIn: { gap: 8, paddingHorizontal: PAD, paddingVertical: 4 },
  food: { width: 78, alignItems: 'center' },
  ring: { width: 72, height: 72, marginBottom: 5, borderRadius: 36, borderWidth: 3, borderColor: 'transparent', alignItems: 'center', justifyContent: 'center' },
  tick: { position: 'absolute', right: -3, bottom: -2, width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: C.enamel, backgroundColor: C.navy, alignItems: 'center', justifyContent: 'center' },
  bar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginTop: 14 },
});
