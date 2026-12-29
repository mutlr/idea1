import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useRouter } from '../components/nav';
import * as cloud from '../cloud.js';
import * as store from '../store.js';
import { isBuiltIn } from '../lib/recipe.js';
import { videoOf } from '../lib/video.js';
import { t } from '../i18n/index.js';
import { date } from '../format.js';
import { Badge, Button, C, ErrorText, Field, H1, H2, Hint, Icon, Notice, Select, T } from '../components/ui';
import { Page, Sheet, toast } from '../components/screen';

const KNOWN = ['invite', 'permission', 'video', 'account', 'recipe', 'twice', 'many'];
const text = (e) => t(e.reason === 'offline' ? 'cloud.err.offline' : KNOWN.includes(e.reason) ? `creator.err.${e.reason}` : 'cloud.err.failed');

/** For invited creators: send in a recipe with its video, and take it back. The server decides who may. */
export default function Creator() {
  store.useStore();
  const router = useRouter(), signedIn = Boolean(cloud.session()), [info, setInfo] = useState(null), [error, setError] = useState(null), [taking, setTaking] = useState(null), [busy, setBusy] = useState(false);
  const load = useCallback(() => { if (!cloud.ready() || !signedIn) return; setError(null); cloud.creator('start').then(setInfo).catch((e) => setError(text(e))); }, [signedIn]);
  useEffect(load, [load]);
  const withdraw = async () => {
    setBusy(true);
    try { setInfo(await cloud.creator('withdraw', { p_id: taking.id })); cloud.refreshLibrary().catch(() => {}); toast(t('creator.withdrawn')); } catch (e) { toast(text(e)); }
    setBusy(false); setTaking(null);
  };
  return (
    <Page back="/account">
      <H1>{t('creator.title')}</H1><T color={C.soft} style={{ marginTop: 8 }}>{t('creator.lead')}</T>
      {!signedIn ? <Notice><T size={16}>{t('creator.signIn')}</T><Button small title={t('account.signIn')} onPress={() => router.push('/account')} style={{ marginTop: 10, alignSelf: 'flex-start' }} /></Notice>
        : error ? <><ErrorText>{error}</ErrorText><Button small title={t('creator.retry')} onPress={load} style={{ marginTop: 10, alignSelf: 'flex-start' }} /></>
          : !info ? <Hint>{t('creator.loading')}</Hint>
            : !info.invited ? <Notice>{t('creator.closed')}</Notice>
              : !info.permission ? <Notice>{t('creator.soon')}</Notice>
                : <Form permission={info.permission} onSent={setInfo} />}
      {signedIn && info?.submissions.length ? <View style={{ marginTop: 32 }}><H2>{t('creator.sent')}</H2>{info.submissions.map((s) => (
        <View key={s.id} testID="submission" style={x.row}><View style={{ flex: 1 }}><T weight={600}>{s.title}</T><T size={14} color={C.soft}>{t(`platform.${s.platform}`)} · {date(s.at, { day: 'numeric', month: 'long' })}</T>{s.note ? <T size={15} style={{ marginTop: 4 }}>{s.note}</T> : null}
          <Badge style={{ marginTop: 6, backgroundColor: s.status === 'added' ? C.cloud : C.wash }}>{t(`creator.status.${s.status}`)}</Badge></View>
        {['waiting', 'added'].includes(s.status) ? <Button small title={t('creator.withdraw')} onPress={() => setTaking(s)} /> : null}</View>
      ))}<Hint>{t('creator.account')}</Hint></View> : null}
      {taking ? <Sheet title={t('creator.withdraw')} onClose={() => setTaking(null)} footer={<><Button kind="quiet" title={t('common.cancel')} onPress={() => setTaking(null)} /><Button kind="danger" title={t('creator.withdrawYes')} busy={busy} onPress={withdraw} style={{ flex: 1 }} /></>}><T>{t('creator.withdrawHint', { title: taking.title })}</T></Sheet> : null}
    </Page>
  );
}

function Form({ permission, onSent }) {
  const router = useRouter(), [picked, setPicked] = useState(null), [video, setVideo] = useState(''), [account, setAccount] = useState(''), [agreed, setAgreed] = useState(false), [errors, setErrors] = useState({}), [busy, setBusy] = useState(false);
  const [, redraw] = useState(0);
  useFocusEffect(useCallback(() => redraw((n) => n + 1), [])); // back from writing a recipe
  const mine = store.savedRecipes().filter((r) => !r.id.startsWith('lib-') && !isBuiltIn(r)).sort((a, b) => (b.savedAt ?? '').localeCompare(a.savedAt ?? ''));
  const recipe = mine.find((r) => r.id === picked);
  const clear = (k) => setErrors((e) => ({ ...e, [k]: null, send: null }));
  const choose = (id) => {
    const r = mine.find((o) => o.id === id), v = videoOf(r.source.url);
    setPicked(id); clear('recipe');
    if (v) { setVideo(v.url); clear('video'); const handle = v.url.match(/tiktok\.com\/(@[\w.]+)/)?.[1] ?? r.creator.handle; if (handle && !account) setAccount(handle); }
  };
  const send = async () => {
    const v = videoOf(video), bad = { recipe: !recipe?.ingredients.length || !recipe?.steps.length ? t('creator.err.recipe') : null, video: v ? null : t('creator.err.video'), account: account.trim().length < 2 ? t('creator.err.account') : null, agreed: agreed ? null : t('creator.err.agree') };
    setErrors(bad);
    if (Object.values(bad).some(Boolean)) return;
    setBusy(true);
    try {
      const { id, savedAt, ...data } = recipe;
      onSent(await cloud.creator('submit', { p_recipe: data, p_video: v.url.replace(/^http:/, 'https:'), p_account: account.trim(), p_permission: permission.version }));
      setPicked(null); setVideo(''); setAgreed(false); toast(t('creator.thanks'));
    } catch (e) { setErrors({ send: text(e) }); }
    setBusy(false);
  };
  return <>
    <H2 style={{ marginTop: 28 }}>{t('creator.recipe')}</H2>
    {mine.length ? <Select label={t('creator.choose')} value={picked} options={[...(picked ? [] : [[null, t('creator.choose')]]), ...mine.map((r) => [r.id, r.title])]} onChange={(id) => id && choose(id)} style={{ marginTop: 10 }} /> : <Hint>{t('creator.noRecipes')}</Hint>}
    <ErrorText>{errors.recipe}</ErrorText>
    <Button small icon="plus" title={t('creator.write')} onPress={() => router.push('/add')} style={{ marginTop: 10, alignSelf: 'flex-start' }} />
    <Field label={t('creator.video')} hint={t('creator.videoHint')} value={video} onChangeText={(v) => { setVideo(v); clear('video'); }} error={errors.video} placeholder="https://" keyboardType="url" autoCapitalize="none" autoCorrect={false} maxLength={500} style={{ marginTop: 22 }} />
    <Field label={t('creator.name')} hint={t('creator.nameHint')} value={account} onChangeText={(v) => { setAccount(v); clear('account'); }} error={errors.account} placeholder="@" autoCapitalize="none" autoCorrect={false} maxLength={60} />
    <H2 style={{ marginTop: 28 }}>{t('creator.permission')}</H2>
    <View testID="permission" style={{ marginTop: 8 }}>{permission.lines.map((l) => <View key={l} style={{ flexDirection: 'row', gap: 10, marginTop: 8 }}><T color={C.soft}>•</T><T style={{ flex: 1 }}>{l}</T></View>)}</View>
    <Pressable accessibilityRole="checkbox" accessibilityLabel={t('creator.agree')} accessibilityState={{ checked: agreed }} aria-checked={agreed} onPress={() => { setAgreed(!agreed); clear('agreed'); }} style={x.agree}>
      <View style={[x.box, agreed && { backgroundColor: C.navy }]}>{agreed ? <Icon name="check" size={18} color={C.white} /> : null}</View><T weight={600} style={{ flex: 1 }}>{t('creator.agree')}</T>
    </Pressable>
    <ErrorText>{errors.agreed}</ErrorText>
    <Button kind="primary" wide title={t('creator.send')} busy={busy} onPress={send} style={{ marginTop: 14 }} />
    <ErrorText>{errors.send}</ErrorText><Hint>{t('creator.after')}</Hint>
  </>;
}
const x = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: C.line },
  agree: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, marginTop: 14 },
  box: { width: 28, height: 28, borderRadius: 7, borderWidth: 2, borderColor: C.navy, backgroundColor: C.white, alignItems: 'center', justifyContent: 'center' },
});
