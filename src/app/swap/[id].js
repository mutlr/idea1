import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useRouter } from '../../components/nav';
import * as cloud from '../../cloud.js';
import * as store from '../../store.js';
import { findRecipe } from '../../library.js';
import { applySwaps } from '../../lib/ai-recipe.js';
import { suggestDiets } from '../../lib/recipe.js';
import { convertTemperatures, display } from '../../lib/units.js';
import { ingredientNames, t } from '../../i18n/index.js';
import { quantity } from '../../format.js';
import { Button, C, Choices, Empty, ErrorText, H1, H2, H3, Hint, Notice, T } from '../../components/ui';
import { Page, toast } from '../../components/screen';
import { PlusNotice, useAi } from '../../components/plus';

const GOALS = ['cheaper', 'protein', 'lactose-free'];

export default function Swap() {
  store.useStore();
  const { id } = useLocalSearchParams(), router = useRouter(), ai = useAi(), [r] = useState(() => findRecipe(id)), { system } = store.settings();
  const [goal, setGoal] = useState('cheaper'), [result, setResult] = useState(null);
  if (!r) return <Page back=""><Empty title={t('recipe.missing')} hint={t('recipe.missingHint')}><Button title={t('recipe.toDiscover')} onPress={() => router.replace('/')} /></Empty></Page>;
  const already = goal === 'lactose-free' && suggestDiets(r.ingredients)?.includes('lactose-free');
  const find = async () => {
    setResult(null);
    const answer = await ai.run(() => cloud.aiSwap(goal, r));
    if (!answer) return;
    const made = applySwaps(r, answer, r.title);
    // Only a version that the food list agrees with may be called lactose-free.
    made.recipe.title = t(`swap.named.${goal === 'lactose-free' && !made.lactoseFree ? 'changed' : goal}`, { title: r.title });
    setResult({ ...made, goal });
  };
  const save = () => { store.saveRecipe(result.recipe); toast(t('recipe.savedToast')); router.replace(`/recipe/${result.recipe.id}`); };
  const amount = (i) => quantity(display(i.amount, i.unit, system));
  const named = (i) => [amount(i), ingredientNames(i)[0]].filter(Boolean).join(' ');
  const fact = (key, unit) => <View key={key} style={{ minWidth: 70 }}><T size={14} color={C.soft}>{t(`recipe.${key}`)}</T><T testID={`new-${key}`} size={21} weight={700} lines={1.2} color={key === 'protein' ? C.lingon : C.ink}>{result.nutrition[key] ?? '–'}<T size={14} weight={500}> {unit}</T></T><T size={14} color={C.soft}>{t('swap.was', { n: r.nutrition[key] ?? '–' })}</T></View>;
  return (
    <Page back={`/recipe/${id}`} dock={ai.open && result?.changes.length ? <Button kind="primary" wide title={t('swap.save')} onPress={save} style={{ width: '100%', maxWidth: 604, alignSelf: 'center' }} /> : null}>
      <H1>{t('swap.title')}</H1><T color={C.soft} style={{ marginTop: 8 }}>{t('swap.lead', { title: r.title })}</T>
      {!ai.open ? <PlusNotice /> : <>
        <Choices label={t('swap.goal')} selected={goal} onChange={(v) => { if (!ai.busy) { setGoal(v); setResult(null); ai.setError(null); } }} options={GOALS.map((g) => [g, t(`swap.${g}`)])} style={{ marginTop: 16 }} />
        {already ? <Notice>{t('swap.already')}</Notice> : <Button kind={result ? 'plain' : 'primary'} wide title={t(ai.busy ? 'swap.working' : 'swap.go')} busy={ai.busy} onPress={find} style={{ marginTop: 16 }} />}
        <ErrorText>{ai.error}</ErrorText>
        {result && !result.changes.length ? <Empty title={t('swap.none')} hint={t('swap.noneHint')} /> : null}
        {result?.changes.length ? <View accessibilityLiveRegion="polite" style={{ marginTop: 28 }}>
          <H2>{t('swap.found', { n: result.changes.length })}</H2>
          {result.changes.map((c) => (
            <View key={c.to.id} testID="swap" style={x.swap}><T weight={700}>{named(c.to)}{c.to.note ? <T color={C.soft}>, {c.to.note}</T> : null}</T><T size={15} color={C.soft}>{t('swap.insteadOf', { name: named(c.from) })}</T><T size={15} style={{ marginTop: 4 }}>{c.reason}</T></View>
          ))}
          {result.goal === 'lactose-free' ? <Notice>{t(result.lactoseFree ? 'swap.lactoseYes' : result.lactoseFree === false ? 'swap.lactoseNo' : 'swap.lactoseUnsure')}</Notice> : null}
          {result.goal === 'cheaper' ? <Hint>{t('swap.price')}</Hint> : null}
          {result.nutrition ? <><H3>{t('swap.nutrition')}</H3><View style={x.facts}>{fact('calories', 'kcal')}{fact('protein', 'g')}{fact('carbs', 'g')}{fact('fat', 'g')}</View></> : <Hint>{t('swap.noNutrition')}</Hint>}
          {result.goal === 'protein' && result.nutrition && result.nutrition.protein <= r.nutrition.protein ? <Notice>{t('swap.noGain')}</Notice> : null}
          {result.changedSteps.length ? <><H3>{t('swap.steps')}</H3>{result.changedSteps.map((n) => <T key={n} style={{ marginBottom: 10 }}><T weight={700}>{n + 1}. </T>{convertTemperatures(result.recipe.steps[n], system)}</T>)}</> : null}
          <Hint>{t('swap.keeps')} {t('plan.allergy')}</Hint>
        </View> : null}
      </>}
    </Page>
  );
}
const x = StyleSheet.create({
  swap: { paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: C.line },
  facts: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 10 },
});
