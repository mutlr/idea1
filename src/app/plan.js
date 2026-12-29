import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { useRouter } from '../components/nav';
import * as cloud from '../cloud.js';
import * as store from '../store.js';
import { everyRecipe, findRecipe } from '../library.js';
import { SAMPLES } from '../data/samples.js';
import { recipeArt } from '../lib/art.js';
import { DIETS } from '../lib/recipe.js';
import { takeBack } from '../lib/shopping.js';
import { allowed, buildPlan, changeMeal, choices, dayAt, dayKey, dayTotals, PLAN_MEALS, planToList, removeMeal, setPortions, unlisted } from '../lib/plan.js';
import { t } from '../i18n/index.js';
import { date } from '../format.js';
import { Button, C, Choices, ErrorText, Field, H1, H2, H3, Hint, IconButton, Notice, T } from '../components/ui';
import { Page, Sheet, toast } from '../components/screen';
import { PlusNotice, useAi } from '../components/plus';

const PORTIONS = [[0.5, '½'], [1, '1'], [1.5, '1½'], [2, '2']];
const portions = (n) => t('plan.portions', { n: n > 1 ? 2 : 1, x: PORTIONS.find(([v]) => v === n)[1] });
const dock = { width: '100%', maxWidth: 604, alignSelf: 'center' };

export default function Plan() {
  store.useStore();
  const [making, setMaking] = useState(false), plan = store.plan();
  return plan && !making ? <Week plan={plan} onNew={() => setMaking(true)} /> : <Setup old={plan} onDone={() => setMaking(false)} />;
}

function Setup({ old, onDone }) {
  const ai = useAi(), last = store.settings().planLast ?? {};
  const [f, setF] = useState({ kcal: '', protein: '', meals: ['breakfast', 'lunch', 'dinner'], diets: [], people: 1, wishes: '', ...last, start: 'tomorrow' }), [errors, setErrors] = useState({});
  const put = (k) => (v) => { setF((o) => ({ ...o, [k]: v })); setErrors({}); ai.setError(null); };
  const today = new Date(), toMonday = (8 - today.getDay()) % 7 || 7;
  const starts = { today: 0, tomorrow: 1, monday: toMonday };
  const goal = (v, low, high) => { const s = v.trim(); if (!s) return null; const n = Number(s); return Number.isInteger(n) && n >= low && n <= high ? n : NaN; };
  const make = async () => {
    const kcal = goal(f.kcal, 1000, 6000), protein = goal(f.protein, 10, 400);
    const bad = { kcal: Number.isNaN(kcal) && 'kcal', protein: Number.isNaN(protein) && 'protein', meals: !f.meals.length && 'meals', diets: !allowed(everyRecipe(), f.diets).length && 'none' };
    setErrors(bad);
    if (Object.values(bad).some(Boolean)) return;
    const request = { start: dayKey(dayAt(dayKey(new Date()), starts[f.start])), days: 7, meals: PLAN_MEALS.filter((m) => f.meals.includes(m)), goal: { kcal, protein }, people: f.people, diets: f.diets, wishes: f.wishes.trim() };
    const picks = await ai.run(() => cloud.aiPlan(request, everyRecipe()));
    if (!picks) return;
    const { start, ...keep } = f;
    store.setSetting('planLast', keep);
    store.setPlan(buildPlan(picks, everyRecipe(), request));
    onDone();
  };
  const err = (k) => errors[k] && t(`plan.err.${errors[k]}`);
  return (
    <Page back="/" key="setup">
      <H1>{t('plan.title')}</H1><T color={C.soft} style={{ marginTop: 8 }}>{t('plan.lead')}</T>
      {old ? <Button small kind="quiet" icon="back" title={t('plan.keep')} onPress={onDone} style={{ alignSelf: 'flex-start', marginTop: 8, marginLeft: -15 }} /> : null}
      {!ai.open ? <><PlusNotice /><Example /></> : <>
        <View style={{ flexDirection: 'row', gap: 12, alignItems: errors.kcal || errors.protein ? 'flex-start' : 'flex-end' }}>
          <Field label={t('plan.kcal')} value={f.kcal} onChangeText={put('kcal')} keyboardType="number-pad" placeholder="2000" maxLength={5} error={err('kcal')} style={{ flex: 1 }} />
          <Field label={t('plan.protein')} value={f.protein} onChangeText={put('protein')} keyboardType="number-pad" placeholder="120" maxLength={4} error={err('protein')} style={{ flex: 1 }} />
        </View>
        <Hint>{t('plan.goalHint')}</Hint>
        <H3>{t('plan.meals')}</H3><Choices multi label={t('plan.meals')} selected={f.meals} onChange={put('meals')} options={PLAN_MEALS.map((m) => [m, t(`meal.${m}`)])} /><ErrorText>{err('meals')}</ErrorText>
        <H3>{t('plan.people')}</H3>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <IconButton icon="minus" label={t('plan.fewer')} disabled={f.people <= 1} onPress={() => put('people')(f.people - 1)} style={x.round} />
          <T testID="people" accessibilityLiveRegion="polite" weight={600} style={{ minWidth: 100, textAlign: 'center' }}>{t('plan.peopleN', { n: f.people })}</T>
          <IconButton icon="plus" label={t('plan.more')} disabled={f.people >= 12} onPress={() => put('people')(f.people + 1)} style={x.round} />
        </View>
        <H3>{t('plan.start')}</H3><Choices label={t('plan.start')} selected={f.start} onChange={put('start')} options={Object.keys(starts).filter((k) => k !== 'monday' || toMonday > 1).map((k) => [k, t(`plan.${k}`)])} />
        <H3>{t('plan.diets')}</H3><Choices multi label={t('plan.diets')} selected={f.diets} onChange={put('diets')} options={DIETS.map((d) => [d, t(`diet.${d}`)])} /><ErrorText>{err('diets')}</ErrorText>
        <Field label={t('plan.wishes')} multiline maxLength={400} value={f.wishes} onChangeText={put('wishes')} placeholder={t('plan.wishesHint')} style={{ marginTop: 20 }} />
        <Button kind="primary" wide title={t(ai.busy ? 'plan.working' : 'plan.go')} busy={ai.busy} onPress={make} style={{ marginTop: 16 }} />
        <ErrorText>{ai.error}</ErrorText>
      </>}
    </Page>
  );
}

function MealLine({ m }) {
  const router = useRouter(), r = findRecipe(m.recipeId);
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={m.title} onPress={() => router.push(`/recipe/${m.recipeId}`)} style={({ pressed }) => [x.open, pressed && { opacity: 0.6 }]}>
      <View style={x.art}>{r ? <SvgXml xml={recipeArt(r)} width="100%" height="100%" /> : null}</View>
      <View style={{ flex: 1 }}><T size={14} color={C.soft} lines={1.2}>{t(`meal.${m.meal}`)} · {portions(m.portions)}</T><T weight={600} lines={1.25} style={{ marginTop: 2 }}>{r?.title ?? m.title}</T>{r ? null : <T size={14} color={C.lingon}>{t('plan.gone')}</T>}</View>
    </Pressable>
  );
}

/** For people without Plus: one day of sample recipes, with portions worked out the way a real plan does it. */
const EXAMPLE = { goal: { kcal: 2000, protein: 130 }, picks: { breakfast: 'apple-oats', lunch: 'prawn-noodles', dinner: 'chicken-traybake', snack: 'bean-brownies' } };
function Example() {
  const [{ days: [meals] }] = useState(() => buildPlan(Object.entries(EXAMPLE.picks).map(([meal, id]) => ({ day: 1, meal, id: `sample-${id}` })), SAMPLES, { start: dayKey(new Date()), days: 1, meals: PLAN_MEALS, goal: EXAMPLE.goal, people: 1, diets: [] }));
  return (
    <View testID="example" style={{ marginTop: 28 }}>
      <H2>{t('plan.example')}</H2>
      <T size={15} weight={600} color={C.soft} style={{ marginTop: 2, marginBottom: 4 }}>{t('plan.dayTotal', dayTotals(meals, findRecipe))}</T>
      {meals.map((m) => <View key={m.id} style={x.meal}><MealLine m={m} /></View>)}
      <Hint style={{ marginTop: 12 }}>{t('plan.exampleHint', EXAMPLE.goal)}</Hint>
    </View>
  );
}

function Week({ plan, onNew }) {
  const router = useRouter(), [editing, setEditing] = useState(null);
  const today = dayKey(new Date()), { kcal, protein } = plan.goal, totals = plan.days.map((d) => dayTotals(d, findRecipe));
  const fits = allowed(everyRecipe(), plan.diets).length, unknown = totals.reduce((n, d) => n + d.unknown, 0);
  // A recipe without nutrition values makes a day look short when it may not be.
  const misses = totals.some((d) => !d.unknown && ((kcal && Math.abs(d.kcal - kcal) > kcal * 0.15) || (protein && d.protein < protein * 0.85)));
  const undoable = (next, text) => { const before = store.plan(); store.setPlan(next); toast(text, { label: t('common.undo'), run: () => store.setPlan(before) }); };
  // After the list is emptied, the week can go on it again.
  const inList = store.shopping().length ? plan : { ...plan, listed: false }, { more, extra } = unlisted(inList), allListed = Boolean(inList.listed) && !Object.keys(more).length;
  const toList = () => {
    const before = store.shopping(), { list, missing, listed } = planToList(before, inList, findRecipe);
    store.setShopping(list); store.setPlan({ ...plan, listed });
    toast(missing.length ? t('plan.listedSome', { names: missing.join(', ') }) : t(extra ? 'plan.listedExtra' : 'plan.listedToast'), { label: t('common.undo'), run: () => { store.setShopping(takeBack(store.shopping(), before, list)); store.setPlan({ ...store.plan(), listed: inList.listed }); } });
  };
  const goal = [kcal && t('plan.goalKcal', { n: kcal }), protein && t('plan.goalProtein', { n: protein })].filter(Boolean).join(' · ');
  return (
    <Page back="/" key="week" right={<Button small icon="edit" title={t('plan.new')} onPress={onNew} />} dock={allListed && plan.days.flat().length ? <Button wide icon="check" title={t('plan.listed')} onPress={() => router.navigate('/list')} style={dock} /> : <Button kind="primary" wide icon="list" title={t(inList.listed ? 'plan.toListMore' : 'plan.toList')} disabled={!plan.days.flat().length} onPress={toList} style={dock} />}>
      <H1>{t('plan.title')}</H1>
      <T color={C.soft} style={{ marginTop: 6 }}>{[t('plan.peopleN', { n: plan.people }), goal && t('plan.goal', { goal })].filter(Boolean).join(' · ')}</T>
      <Hint style={{ marginTop: 2 }}>{t('plan.each')}</Hint>
      {dayKey(dayAt(plan.start, plan.days.length)) <= today ? <Notice><T size={16}>{t('plan.over')}</T><Button small title={t('plan.new')} onPress={onNew} style={{ marginTop: 10, alignSelf: 'flex-start' }} /></Notice> : null}
      {misses ? <Hint testID="off-goal">{t('plan.off')}</Hint> : null}
      {fits < 14 ? <Hint>{t('plan.few', { n: fits })}</Hint> : null}
      {unknown ? <Hint>{t('plan.unknown', { n: unknown })}</Hint> : null}
      {plan.days.map((meals, d) => (
        <View key={d} testID="day" style={{ marginTop: 26 }}>
          {dayKey(dayAt(plan.start, d)) === today ? <T size={15} weight={700} color={C.lingon}>{t('plan.today')}</T> : null}<H2>{date(dayAt(plan.start, d), { weekday: 'long', day: 'numeric', month: 'long' })}</H2>
          <T testID="day-total" size={15} weight={600} color={C.soft} style={{ marginTop: 2, marginBottom: 4 }}>{meals.length ? t('plan.dayTotal', totals[d]) : t('plan.noMeals')}</T>
          {meals.map((m) => {
            return (
              <View key={m.id} testID="meal" style={x.meal}>
                <MealLine m={m} />
                <IconButton icon="swap" label={t('plan.change', { name: m.title })} onPress={() => setEditing({ d, id: m.id })} />
              </View>
            );
          })}
        </View>
      ))}
      <Hint style={{ marginTop: 22 }}>{t('plan.allergy')}</Hint>
      {editing ? <MealSheet plan={plan} {...editing} onClose={() => setEditing(null)} onRemove={() => { setEditing(null); undoable(removeMeal(plan, editing.d, editing.id), t(inList.listed ? 'plan.removedListed' : 'plan.removed')); }} /> : null}
    </Page>
  );
}

function MealSheet({ plan, d, id, onClose, onRemove }) {
  const m = plan.days[d]?.find((o) => o.id === id);
  if (!m) return null; // another phone changed the plan
  const others = choices(everyRecipe(), m.meal, { used: plan.days.flat().map((o) => o.recipeId), diets: plan.diets }).filter((r) => r.id !== m.recipeId).slice(0, 40);
  const use = (r) => { store.setPlan(changeMeal(plan, d, id, r, findRecipe)); onClose(); };
  return (
    <Sheet title={t(`meal.${m.meal}`)} onClose={onClose} footer={<Button kind="danger" icon="trash" title={t('plan.remove')} onPress={onRemove} style={{ flex: 1 }} />}>
      <T weight={600}>{m.title}</T>
      <H3>{t('plan.portionsEach')}</H3><Choices label={t('plan.portionsEach')} selected={m.portions} onChange={(v) => store.setPlan(setPortions(plan, d, id, v))} options={PORTIONS} />
      <H3>{t('plan.replace')}</H3>
      {others.length ? others.map((r) => (
        <Pressable key={r.id} testID="other" accessibilityRole="button" accessibilityLabel={r.title} onPress={() => use(r)} style={({ pressed }) => [x.meal, x.open, pressed && { opacity: 0.6 }]}>
          <View style={x.art}><SvgXml xml={recipeArt(r)} width="100%" height="100%" /></View>
          <View style={{ flex: 1 }}><T weight={600} lines={1.25}>{r.title}</T><T size={14} color={C.soft}>{[r.nutrition.calories != null && t('n.kcal', { n: r.nutrition.calories }), r.nutrition.protein != null && t('n.protein', { n: r.nutrition.protein })].filter(Boolean).join(' · ')}</T></View>
        </Pressable>
      )) : <T color={C.soft}>{t('plan.noOthers')}</T>}
    </Sheet>
  );
}
const x = StyleSheet.create({
  round: { borderWidth: 1.5, borderColor: C.line, backgroundColor: C.white },
  meal: { flexDirection: 'row', alignItems: 'center', gap: 4, borderBottomWidth: 1, borderBottomColor: C.line },
  open: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 72, paddingVertical: 8 },
  art: { width: 56, height: 56, borderRadius: 10, overflow: 'hidden', backgroundColor: C.wash },
});
