import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, usePreventRemove } from 'expo-router';
import { useRouter } from '../../components/nav';
import { UNITS } from '../../lib/units.js';
import { parseNumber } from '../../lib/parse.js';
import { CATEGORIES, matchIngredient } from '../../data/ingredients.js';
import { CUISINES, DIETS, estimateNutrition, ingredient, MEAL_TYPES, safeUrl, suggestDiets, uid } from '../../lib/recipe.js';
import { t } from '../../i18n/index.js';
import * as store from '../../store.js';
import { Button, C, Choices, Empty, ErrorText, Field, H1, H2, H3, Hint, IconButton, Notice, RecipeBadge, Select, T } from '../../components/ui';
import { Page, Sheet, toast } from '../../components/screen';

const MACROS = ['calories', 'protein', 'carbs', 'fat'];
const num = (v) => { const n = Number(String(v).trim().replace(',', '.')); return String(v).trim() === '' || !Number.isFinite(n) || n < 0 ? null : n; };
const shown = (n) => (n == null ? '' : String(Math.round(n * 100) / 100));
const unitOptions = Object.keys(UNITS).map((u) => [u, t(`unit.${u}`, { n: 1 })]);

/** The recipe as text fields. `text` keeps what was typed for an amount, so 1/3 isn't rounded to 0.33. */
const open = (r) => ({
  title: r.title, creator: r.creator.name, url: r.source.url, servings: shown(r.servings), time: shown(r.timeMinutes), cuisine: r.cuisine, meals: r.mealTypes, diets: r.diets, estimated: r.nutrition.estimated,
  ...Object.fromEntries(MACROS.map((k) => [k, shown(r.nutrition[k])])),
  ingredients: r.ingredients.map((i) => ({ ...i, text: i.raw ?? shown(i.amount) })), steps: r.steps.map((text) => ({ id: uid(), text })),
});
const servingsOf = (f) => Math.min(50, Math.max(1, Math.round(num(f.servings) ?? 1)));
const filled = (f) => f.ingredients.filter((i) => i.name.trim());
const close = (r, f) => ({
  ...r, title: f.title.trim(), creator: { ...r.creator, name: f.creator.trim() }, source: { ...r.source, url: f.url.trim() }, servings: servingsOf(f), timeMinutes: num(f.time) ? Math.round(num(f.time)) : null,
  cuisine: f.cuisine, mealTypes: f.meals, diets: f.diets, nutrition: { ...r.nutrition, ...Object.fromEntries(MACROS.map((k) => [k, num(f[k]) == null ? null : Math.round(num(f[k]))])), estimated: f.estimated },
  ingredients: f.ingredients.map(({ text, raw, ...i }) => (text.trim() && i.amount == null ? { ...i, raw: text } : i)), steps: f.steps.map((x) => x.text),
});

/** /edit/draft edits an unsaved recipe, /edit/<id> a saved one. */
export default function Edit() {
  const { id } = useLocalSearchParams(), router = useRouter();
  const [held] = useState(() => (id === 'draft' ? store.draft() : store.getSaved(id) && { mode: 'edit', recipe: store.getSaved(id) }));
  if (!held?.recipe) return <Page back=""><Empty title={t('recipe.missing')} hint={t('recipe.missingHint')}><Button title={t('recipe.toDiscover')} onPress={() => router.replace('/')} /></Empty></Page>;
  return <Editor held={held} id={id} />;
}
function Editor({ held: { mode, recipe }, id }) {
  const router = useRouter(), isDraft = id === 'draft', scroll = useRef(null), done = useRef(false), ingredientsTop = useRef(0);
  const [start] = useState(() => open(recipe));
  const [f, setF] = useState(start);
  const [leave, setLeave] = useState(null); // how to go on leaving, once the user says so
  // A draft is kept by itself. Changes to a saved recipe would be lost.
  const release = usePreventRemove(!isDraft && f !== start && !leave?.sure, ({ repeat }) => setLeave({ go: repeat }));
  const [errors, setErrors] = useState({});
  // Diets and nutrition follow the ingredients until the user changes them.
  const touched = useRef({ diets: mode === 'edit', nutrition: mode === 'edit' || !recipe.nutrition.estimated });
  const [note, setNote] = useState(mode !== 'new' && recipe.nutrition.estimated);

  const estimate = (next) => {
    const est = estimateNutrition(filled(next), servingsOf(next));
    return est.counted ? { ...next, ...Object.fromEntries(MACROS.map((k) => [k, shown(est[k])])), estimated: true } : next;
  };
  const follow = (next) => {
    let n = next;
    if (!touched.current.nutrition) { n = estimate(n); setNote(true); }
    if (!touched.current.diets) n = { ...n, diets: suggestDiets(filled(n)) ?? [] };
    return n;
  };
  const put = (key) => (v) => { setF((old) => ({ ...old, [key]: v })); setErrors((e) => ({ ...e, [key]: null })); };
  const ingredients = (change) => { setF((old) => follow({ ...old, ingredients: change(old.ingredients) })); setErrors((e) => ({ ...e, ingredients: null, bad: null })); };
  const change = (iid, patch) => ingredients((list) => list.map((i) => {
    if (i.id !== iid) return i;
    const next = { ...i, ...patch };
    if (patch.text !== undefined) next.amount = parseNumber(patch.text);
    if (patch.name !== undefined) { const m = matchIngredient(patch.name); Object.assign(next, { catalogueId: m?.id ?? null, nameFi: m?.nameFi ?? '', category: m?.category ?? 'other' }); }
    return next;
  }));
  const macro = (key) => (v) => { touched.current.nutrition = true; setNote(false); setF((old) => ({ ...old, [key]: v, estimated: false })); };

  const keep = useRef(() => {});
  keep.current = () => {
    if (!isDraft || done.current) return;
    // Nothing typed yet, so there is nothing to come back to.
    const blank = mode === 'new' && ![f.title, f.creator, f.url, ...f.ingredients.map((i) => i.name + i.text), ...f.steps.map((x) => x.text)].some((v) => v.trim());
    store.setDraft(blank ? null : { mode, recipe: close(recipe, f) });
  };
  useEffect(() => { const timer = setTimeout(() => keep.current(), 400); return () => clearTimeout(timer); }, [f]);
  useEffect(() => () => keep.current(), []);

  const save = () => {
    const bad = filled(f).filter((i) => i.text.trim() && i.amount == null).map((i) => i.id);
    const found = { title: !f.title.trim() && 'title', url: f.url.trim() && !safeUrl(f.url.trim()) && 'link', ingredients: !filled(f).length ? 'ingredients' : bad.length && 'amount', bad };
    setErrors(found);
    if (found.title || found.url) return scroll.current?.scrollTo({ y: 0, animated: true });
    if (found.ingredients) { scroll.current?.scrollTo({ y: ingredientsTop.current - 20, animated: true }); return toast(t(`edit.err.${found.ingredients}`)); }
    done.current = true;
    release();
    const r = close(recipe, { ...f, ingredients: filled(f) });
    r.steps = r.steps.map((x) => x.trim()).filter(Boolean);
    store.saveRecipe(r);
    toast(t('recipe.savedToast'));
    if (isDraft) { store.setDraft(null); return router.replace(`/recipe/${r.id}`); }
    return router.canGoBack() ? router.back() : router.replace(`/recipe/${id}`);
  };
  const remove = () => {
    const kept = store.getSaved(id);
    release();
    store.removeRecipe(id);
    router.dismissTo('/mine');
    toast(t('edit.deleted'), { label: t('common.undo'), run: () => store.saveRecipe(kept) });
  };
  const err = (key) => errors[key] && t(`edit.err.${errors[key]}`);
  const est = note ? estimateNutrition(filled(f), servingsOf(f)) : null;
  const macroField = (key, label) => <Field key={key} label={t(label)} value={f[key]} onChangeText={macro(key)} keyboardType="decimal-pad" style={{ flexBasis: '45%', flexGrow: 1 }} />;
  return (
    <Page back={isDraft ? '/import' : `/recipe/${id}`} right={<RecipeBadge r={recipe} />} scrollRef={scroll} dock={<Button kind="primary" wide title={t('edit.save')} onPress={save} style={{ width: '100%', maxWidth: 604, alignSelf: 'center' }} />}>
      <H1>{t({ new: 'edit.titleNew', review: 'edit.titleReview', edit: 'edit.titleEdit' }[mode])}</H1>
      {mode === 'review' ? <Notice>{recipe.source.type === 'import' ? t('edit.import', { site: recipe.source.url.replace(/^https?:\/\/(www\.)?/, '').split('/')[0] }) : t('edit.caption')}</Notice> : null}
      <Field label={t('edit.name')} value={f.title} onChangeText={put('title')} error={err('title')} />
      <Field label={t('edit.creator')} value={f.creator} onChangeText={put('creator')} placeholder={t('edit.creatorHint')} />
      <Field label={t('edit.link')} value={f.url} onChangeText={put('url')} error={err('url')} placeholder="https://" keyboardType="url" autoCapitalize="none" autoCorrect={false} />
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Field label={t('edit.servings')} value={f.servings} onChangeText={(v) => setF((old) => follow({ ...old, servings: v }))} keyboardType="number-pad" style={{ flex: 1 }} />
        <Field label={t('edit.time')} value={f.time} onChangeText={put('time')} keyboardType="number-pad" style={{ flex: 1 }} />
      </View>

      <View onLayout={(e) => { ingredientsTop.current = e.nativeEvent.layout.y; }}><H2 style={{ marginTop: 32 }}>{t('recipe.ingredients')}</H2></View>
      {f.ingredients.map((i) => (
        <View key={i.id} testID="ingredient" style={{ gap: 8, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: C.line }}>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Field accessibilityLabel={t('edit.amount')} placeholder={t('edit.amount')} value={i.text} onChangeText={(v) => change(i.id, { text: v })} style={{ flex: 1, marginTop: 0 }} inputStyle={errors.bad?.includes(i.id) && { borderColor: C.lingon }} />
            <Select label={t('edit.unit')} value={i.unit} options={unitOptions} onChange={(v) => change(i.id, { unit: v })} style={{ flex: 1 }} />
            <IconButton icon="trash" label={t('edit.removeIngredient', { name: i.name })} onPress={() => ingredients((list) => list.filter((o) => o.id !== i.id))} />
          </View>
          <Field accessibilityLabel={t('edit.ingredient')} placeholder={t('edit.ingredient')} value={i.name} onChangeText={(v) => change(i.id, { name: v })} style={{ marginTop: 0 }} />
          {!i.name.trim() ? null : i.catalogueId ? <T size={14} color={C.soft}>{i.nameFi} · {t(`cat.${i.category}`)}</T> : <>
            <T size={14} color={C.soft}>{t('edit.unknown')}</T>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Field accessibilityLabel={t('edit.nameFi')} placeholder={t('edit.nameFi')} value={i.nameFi} onChangeText={(v) => change(i.id, { nameFi: v })} style={{ flex: 1, marginTop: 0 }} />
              <Select label={t('edit.category')} value={i.category} options={CATEGORIES.map((c) => [c, t(`cat.${c}`)])} onChange={(v) => change(i.id, { category: v })} style={{ flex: 1 }} />
            </View></>}
        </View>
      ))}
      <ErrorText>{err('ingredients')}</ErrorText>
      <Button small icon="plus" title={t('edit.addIngredient')} onPress={() => setF((old) => ({ ...old, ingredients: [...old.ingredients, { ...ingredient(), text: '' }] }))} style={{ alignSelf: 'flex-start', marginTop: 12 }} />

      <H2 style={{ marginTop: 32 }}>{t('recipe.steps')}</H2>
      {f.steps.map((step, n) => (
        <View key={step.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 }}>
          <Field multiline accessibilityLabel={t('edit.step', { n: n + 1 })} placeholder={t('edit.step', { n: n + 1 })} value={step.text} onChangeText={(v) => setF((old) => ({ ...old, steps: old.steps.map((o) => (o.id === step.id ? { ...o, text: v } : o)) }))} style={{ flex: 1, marginTop: 0 }} />
          <IconButton icon="trash" label={t('edit.removeStep', { n: n + 1 })} onPress={() => setF((old) => ({ ...old, steps: old.steps.filter((o) => o.id !== step.id) }))} />
        </View>
      ))}
      <Button small icon="plus" title={t('edit.addStep')} onPress={() => setF((old) => ({ ...old, steps: [...old.steps, { id: uid(), text: '' }] }))} style={{ alignSelf: 'flex-start', marginTop: 12 }} />

      <H2 style={{ marginTop: 32 }}>{t('edit.nutrition')}</H2>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, marginBottom: 14 }}>{macroField('calories', 'edit.kcal')}{macroField('protein', 'edit.protein')}{macroField('carbs', 'edit.carbs')}{macroField('fat', 'edit.fat')}</View>
      <Button small title={t('edit.estimate')} onPress={() => { touched.current.nutrition = false; setNote(true); setF(estimate); }} style={{ alignSelf: 'flex-start' }} />
      {est?.total ? <Hint>{est.counted ? t('edit.estimated', { counted: est.counted, total: est.total }) : t('edit.noEstimate')}</Hint> : null}

      <T size={16} weight={600} style={{ marginTop: 28, marginBottom: 5 }}>{t('edit.cuisine')}</T>
      <Select label={t('edit.cuisine')} value={f.cuisine} options={CUISINES.map((c) => [c, t(`cuisine.${c}`)])} onChange={put('cuisine')} />
      <H3>{t('edit.meals')}</H3><Choices multi label={t('edit.meals')} selected={f.meals} onChange={put('meals')} options={MEAL_TYPES.map((m) => [m, t(`meal.${m}`)])} />
      <H3>{t('edit.diets')}</H3><Choices multi label={t('edit.diets')} selected={f.diets} onChange={(v) => { touched.current.diets = true; put('diets')(v); }} options={DIETS.map((d) => [d, t(`diet.${d}`)])} />
      <Hint>{t('edit.dietsHint')}</Hint>
      {mode === 'edit' ? <Button wide kind="danger" icon="trash" title={t('common.delete')} onPress={remove} style={{ marginTop: 32 }} /> : null}
      {leave && !leave.sure ? <Sheet title={t('edit.leaveTitle')} onClose={() => setLeave(null)} footer={<><Button kind="danger" title={t('edit.leaveGo')} onPress={() => { release(); setLeave({ sure: true }); leave.go(); }} /><Button kind="primary" title={t('edit.leaveStay')} onPress={() => setLeave(null)} style={{ flex: 1 }} /></>}><T style={{ marginBottom: 14 }}>{t('edit.leaveHint')}</T></Sheet> : null}
    </Page>
  );
}
