import { useState } from 'react';
import { Linking, StyleSheet, View, useWindowDimensions } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { recipeArt } from '../../lib/art.js';
import { convertTemperatures, display } from '../../lib/units.js';
import { recipeCost } from '../../lib/prices.js';
import { addRecipe } from '../../lib/shopping.js';
import { safeUrl } from '../../lib/recipe.js';
import { library } from '../../library.js';
import { ingredientNames, t } from '../../i18n/index.js';
import { euros, quantity } from '../../format.js';
import * as store from '../../store.js';
import * as cloud from '../../cloud.js';
import { Button, C, Empty, H1, H2, IconButton, PAD, RecipeBadge, Segment, T } from '../../components/ui';
import { BackButton, Page, toast } from '../../components/screen';

export default function Recipe() {
  store.useStore();
  const { id } = useLocalSearchParams(), router = useRouter(), inset = useSafeAreaInsets(), { width } = useWindowDimensions();
  // Keep showing a recipe that is unsaved or deleted while this screen is open.
  const [first] = useState(() => store.getSaved(id) ?? library().find((x) => x.id === id));
  const saved = store.getSaved(id), r = saved ?? first;
  const [servings, setServings] = useState(r?.servings ?? 1);
  const [busy, setBusy] = useState(false);
  if (!r) return <Page back=""><Empty title={t('recipe.missing')} hint={t('recipe.missingHint')}><Button title={t('recipe.toDiscover')} onPress={() => router.replace('/')} /></Empty></Page>;

  const n = r.nutrition, url = safeUrl(r.source.url), { system } = store.settings();
  const own = Boolean(saved) && r.source.type !== 'sample';
  const price = recipeCost(store.prices(), r);
  const tags = [...(r.cuisine !== 'other' ? [t(`cuisine.${r.cuisine}`)] : []), ...r.mealTypes.map((m) => t(`meal.${m}`)), ...r.diets.map((d) => t(`diet.${d}`))];
  const save = () => {
    if (!saved) { store.saveRecipe(r); return toast(t('recipe.savedToast')); }
    store.removeRecipe(r.id);
    return toast(t('recipe.removedToast'), { label: t('common.undo'), run: () => store.saveRecipe(saved) });
  };
  const open = () => (url ? Linking.openURL(url).catch(() => toast(t('cloud.err.failed'))) : toast(t(r.source.type === 'sample' ? 'recipe.noOriginalSample' : 'recipe.noOriginal')));
  const add = () => {
    store.setShopping(addRecipe(store.shopping(), r, servings));
    toast(t('recipe.addedToast', { n: t('recipe.servings', { n: servings }) }), { label: t('recipe.viewList'), run: () => router.navigate('/list') });
  };
  const publish = async () => {
    setBusy(true);
    try { await cloud.addToLibrary(r); toast(t('library.added')); } catch (e) { console.warn(e); toast(t(`cloud.err.${e.reason === 'offline' ? 'offline' : 'failed'}`)); }
    setBusy(false);
  };
  const fact = (key, v, unit) => <View key={key}><T size={14} color={C.soft}>{t(`recipe.${key}`)}</T><T testID={`fact-${key}`} size={24} weight={700} lines={1.15} color={key === 'protein' ? C.lingon : C.ink}>{v ?? '–'}{v != null && unit ? <T size={14} weight={500}> {unit}</T> : null}</T></View>;
  const height = Math.min(width * 0.76, 360);
  return (
    <Page dock={<Button kind="primary" wide icon="list" title={t('recipe.add')} disabled={!r.ingredients.length} onPress={add} style={x.dockBtn} />}>
      <View style={{ height, marginHorizontal: -PAD, marginTop: -(inset.top + PAD), overflow: 'hidden' }}>
        <SvgXml xml={recipeArt(r)} width="100%" height="100%" preserveAspectRatio="xMidYMid slice" />
        <BackButton style={[x.float, { left: 12, top: inset.top + 12 }]} />
        {own ? <IconButton icon="edit" label={t('common.edit')} onPress={() => router.push(`/edit/${r.id}`)} style={[x.float, { right: 12, top: inset.top + 12 }]} /> : null}
      </View>
      <View style={x.eyebrow}><RecipeBadge r={r} style={{ backgroundColor: C.wash }} />{r.timeMinutes ? <T weight={500} color={C.soft}>{t('n.min', { n: r.timeMinutes })}</T> : null}</View>
      <H1>{r.title}</H1>
      {r.creator.name ? <T color={C.soft} style={{ marginTop: 6 }}>{t('recipe.by', { name: r.creator.name })}{r.source.platform ? ` ${t('recipe.on', { platform: t(`platform.${r.source.platform}`) })}` : ''}</T> : null}
      <View style={x.facts}>{fact('calories', n.calories, 'kcal')}{fact('protein', n.protein, 'g')}{fact('carbs', n.carbs, 'g')}{fact('fat', n.fat, 'g')}</View>
      <T size={14} color={C.soft} style={{ marginTop: 6, marginBottom: 16 }}>{t(n.estimated ? 'recipe.estimated' : 'recipe.perServing')}</T>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Button icon={saved ? 'saved' : 'mine'} kind={saved ? 'saved' : 'plain'} title={t(saved ? 'recipe.saved' : 'recipe.save')} onPress={save} style={{ flex: 1, paddingHorizontal: 10 }} />
        <Button icon="open" title={t('recipe.open')} onPress={open} style={{ flex: 1, paddingHorizontal: 10 }} />
      </View>
      {own && cloud.member()?.editor ? <Button wide icon="plus" title={t('library.add')} busy={busy} onPress={publish} style={{ marginTop: 10 }} /> : null}
      {tags.length ? <View style={x.tags}>{tags.map((v) => <T key={v} size={15} weight={500} color={C.navy}>{v}</T>)}</View> : null}

      <H2 style={{ marginTop: 32 }}>{t('recipe.ingredients')}</H2>
      <View style={x.tools}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <IconButton icon="minus" label={t('recipe.fewer')} disabled={servings <= 1} onPress={() => setServings(servings - 1)} style={x.round} />
          <T testID="servings" accessibilityLiveRegion="polite" weight={600} style={{ minWidth: 92, textAlign: 'center' }}>{t('recipe.servings', { n: servings })}</T>
          <IconButton icon="plus" label={t('recipe.more')} disabled={servings >= 50} onPress={() => setServings(servings + 1)} style={x.round} />
        </View>
        <Segment label={t('recipe.units')} value={system} onChange={(v) => store.setSetting('system', v)} options={[['metric', t('recipe.metric')], ['us', t('recipe.us')]]} />
      </View>
      <View testID="ingredients">
        {r.ingredients.length ? r.ingredients.map((i) => {
          const q = display(i.amount == null ? null : (i.amount * servings) / r.servings, i.unit, system);
          const [name, second] = ingredientNames(i);
          return (
            <View key={i.id} style={x.ing}><T weight={700} style={{ width: 82 }}>{quantity(q)}</T>
              <View style={{ flex: 1 }}><T>{name}{i.note ? <T color={C.soft}>, {i.note}</T> : null}</T>{second ? <T size={14} color={C.soft} accessibilityLanguage="fi">{second}</T> : null}</View></View>
          );
        }) : <T style={{ marginTop: 10 }}>{t('recipe.noIngredients')}</T>}
      </View>
      {price.count > 0 ? <View style={{ marginTop: 14 }}><T weight={700}>{t('price.recipe', { price: euros(price.perServing) })}</T><T size={14} color={C.soft}>{t('price.recipeCovers', { n: price.count, of: price.of })}{price.old ? `, ${t('price.recipeOld')}` : ''}</T></View> : null}

      <H2 style={{ marginTop: 32, marginBottom: 10 }}>{t('recipe.steps')}</H2>
      {r.steps.length ? r.steps.map((step, i) => (
        <View key={i} style={{ flexDirection: 'row', gap: 14, marginBottom: 18 }}><View style={x.num}><T size={15} weight={700} color={C.navy} lines={1.3}>{i + 1}</T></View><T style={{ flex: 1 }}>{convertTemperatures(step, system)}</T></View>
      )) : <T>{t('recipe.noSteps')}</T>}
    </Page>
  );
}
const x = StyleSheet.create({
  float: { position: 'absolute', backgroundColor: C.white },
  dockBtn: { width: '100%', maxWidth: 604, alignSelf: 'center' },
  eyebrow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 18, marginBottom: 8 },
  facts: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 18, paddingVertical: 12, borderTopWidth: 2, borderBottomWidth: 2, borderColor: C.navy },
  tags: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 4, marginTop: 16 },
  tools: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginTop: 12, marginBottom: 6 },
  round: { borderWidth: 1.5, borderColor: C.line, backgroundColor: C.white },
  ing: { flexDirection: 'row', gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.line },
  num: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, borderColor: C.navy, backgroundColor: C.white, alignItems: 'center', justifyContent: 'center' },
});
