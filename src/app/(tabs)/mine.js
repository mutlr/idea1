import { useMemo, useState } from 'react';
import { TextInput, View } from 'react-native';
import { useRouter } from '../../components/nav';
import { matchesText } from '../../lib/search.js';
import { CUISINES, DIETS, MEAL_TYPES } from '../../lib/recipe.js';
import { t } from '../../i18n/index.js';
import * as store from '../../store.js';
import { Button, C, Empty, font, gridRows, H1, H2, Icon, IconButton, s, Segment, T } from '../../components/ui';
import { Page } from '../../components/screen';

const GROUPS = {
  cuisine: [CUISINES, (r) => [r.cuisine]],
  meal: [[...MEAL_TYPES, 'ungrouped'], (r) => (r.mealTypes.length ? r.mealTypes : ['ungrouped'])],
  diet: [[...DIETS, 'ungrouped'], (r) => (r.diets.length ? r.diets : ['ungrouped'])],
};
export default function Mine() {
  const version = store.useStore(), router = useRouter();
  const [group, setGroup] = useState('cuisine'), [query, setQuery] = useState('');
  const all = useMemo(() => store.savedRecipes().sort((a, b) => (b.savedAt ?? '').localeCompare(a.savedAt ?? '')), [version]); // eslint-disable-line react-hooks/exhaustive-deps
  const [order, of] = GROUPS[group];
  const found = all.filter((r) => matchesText(r, query));
  const rows = order.flatMap((g) => {
    const rs = found.filter((r) => of(r).includes(g));
    if (!rs.length) return [];
    const heading = <H2 style={{ marginTop: 26, marginBottom: 12 }}>{g === 'ungrouped' ? t(`mine.ungrouped.${group}`) : t(`${group}.${g}`)}<T size={16} weight={500} color={C.soft}> {rs.length}</T></H2>;
    return [{ key: g, node: heading }, ...gridRows(rs.map((r) => ({ r })), g)];
  });
  return (
    <Page tab rows={rows}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 16 }}><H1>{t('mine.title')}</H1><Button small kind="primary" icon="plus" title={t('mine.add')} onPress={() => router.push('/add')} /></View>
      {!all.length ? <Empty title={t('mine.empty')} hint={t('mine.emptyHint')}><Button title={t('recipe.toDiscover')} onPress={() => router.navigate('/')} /></Empty> : <>
        <View><TextInput value={query} onChangeText={setQuery} accessibilityLabel={t('mine.search')} placeholder={t('mine.placeholder')} placeholderTextColor={C.hint} autoCorrect={false} returnKeyType="search" style={[s.input, font(400, 17, 1.3), { minHeight: 54, paddingLeft: 18, paddingRight: 52, borderWidth: 2, borderColor: C.navy, borderRadius: 27 }]} /><View style={{ position: 'absolute', right: 5, top: 5 }}>{query ? <IconButton icon="close" label={t('discover.clear')} onPress={() => setQuery('')} /> : <View pointerEvents="none" style={s.iconBtn}><Icon name="discover" /></View>}</View></View>
        <Segment full label={t('mine.group')} value={group} onChange={setGroup} options={Object.keys(GROUPS).map((g) => [g, t(`mine.${g}`)])} />
        {found.length ? null : <Empty title={t('mine.none', { q: query })} />}
      </>}
    </Page>
  );
}
