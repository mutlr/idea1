import { useCallback, useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import * as cloud from '../cloud.js';
import * as store from '../store.js';
import { videoOf } from '../lib/video.js';
import { makeRecipe } from '../lib/recipe.js';
import { display } from '../lib/units.js';
import { t } from '../i18n/index.js';
import { date, quantity } from '../format.js';
import { Button, C, Empty, ErrorText, Field, H1, H2, H3, Hint, Icon, Notice, T } from '../components/ui';
import { Page, toast } from '../components/screen';
import { Video } from '../components/video';

/** For editors: check what creators sent in, then add it to the library or decline it. */
export default function Review() {
  store.useStore();
  const [list, setList] = useState(null), [error, setError] = useState(null), editor = cloud.member()?.editor;
  const load = useCallback(() => { setError(null); cloud.review().then((v) => setList(v.waiting)).catch((e) => setError(t(e.reason === 'offline' ? 'cloud.err.offline' : 'cloud.err.failed'))); }, []);
  useEffect(() => { if (editor) load(); }, [editor, load]);
  return (
    <Page back="/account">
      <H1>{t('review.title')}</H1>
      {!editor ? <Notice>{t('review.editors')}</Notice> : error ? <><ErrorText>{error}</ErrorText><Button small title={t('creator.retry')} onPress={load} style={{ marginTop: 10, alignSelf: 'flex-start' }} /></> : !list ? <Hint>{t('creator.loading')}</Hint>
        : list.length ? <><Hint>{t('review.left', { n: list.length })}</Hint><Item key={list[0].id} s={list[0]} onDone={setList} /></> : <Empty title={t('review.none')} />}
    </Page>
  );
}
function Item({ s, onDone }) {
  const [r] = useState(() => makeRecipe({ ...s.recipe, id: s.id })), [checked, setChecked] = useState(false), [note, setNote] = useState(''), [busy, setBusy] = useState(null), [error, setError] = useState(null), video = videoOf(s.video), n = r.nutrition;
  const decide = async (add) => {
    if (add && !checked) return setError(t('review.err'));
    setBusy(add ? 'add' : 'no'); setError(null);
    try { const { waiting } = await cloud.review({ p_id: s.id, p_add: add, p_checked: checked, p_note: note }); toast(t(add ? 'review.added' : 'review.declined')); if (add) cloud.refreshLibrary().catch(() => {}); return onDone(waiting); } catch (e) { setError(t(e.reason === 'offline' ? 'cloud.err.offline' : 'cloud.err.failed')); return setBusy(null); }
  };
  return <View testID="waiting" style={{ marginTop: 18 }}>
    <H2>{r.title}</H2><T color={C.soft} style={{ marginTop: 4 }}>{s.account} · {s.email}</T><T size={14} color={C.soft}>{t('review.agreed', { date: date(s.at, { day: 'numeric', month: 'long', year: 'numeric' }), n: s.permission })}</T>
    {video ? <Video video={video} title={r.title} /> : null}
    <T style={{ marginTop: 14 }}>{[t('recipe.servings', { n: r.servings }), r.timeMinutes && t('n.min', { n: r.timeMinutes }), n.calories != null && t('n.kcal', { n: n.calories }), n.protein != null && t('n.protein', { n: n.protein })].filter(Boolean).join(' · ')}</T>
    <H3>{t('recipe.ingredients')}</H3>{r.ingredients.map((i, k) => <T key={k}>{[quantity(display(i.amount, i.unit)), i.name, i.note && `(${i.note})`].filter(Boolean).join(' ')}</T>)}
    <H3>{t('recipe.steps')}</H3>{r.steps.map((step, k) => <T key={k} style={{ marginBottom: 6 }}>{k + 1}. {step}</T>)}
    {r.diets.length ? <Notice>{t('review.diets', { diets: r.diets.map((d) => t(`diet.${d}`)).join(', ') })}</Notice> : null}
    <Pressable accessibilityRole="checkbox" accessibilityLabel={t('review.checked')} accessibilityState={{ checked }} aria-checked={checked} onPress={() => { setChecked(!checked); setError(null); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, marginTop: 14 }}>
      <View style={{ width: 28, height: 28, borderRadius: 7, borderWidth: 2, borderColor: C.navy, backgroundColor: checked ? C.navy : C.white, alignItems: 'center', justifyContent: 'center' }}>{checked ? <Icon name="check" size={18} color={C.white} /> : null}</View><T weight={600} style={{ flex: 1 }}>{t('review.checked')}</T>
    </Pressable>
    <Field label={t('review.note')} value={note} onChangeText={setNote} maxLength={300} multiline />
    <ErrorText>{error}</ErrorText>
    <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}><Button kind="danger" title={t('review.no')} busy={busy === 'no'} disabled={Boolean(busy)} onPress={() => decide(false)} /><Button kind="primary" title={t('review.yes')} busy={busy === 'add'} disabled={Boolean(busy)} onPress={() => decide(true)} style={{ flex: 1 }} /></View>
  </View>;
}
