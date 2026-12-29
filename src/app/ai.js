import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from '../components/nav';
import * as cloud from '../cloud.js';
import * as store from '../store.js';
import { library } from '../library.js';
import { t } from '../i18n/index.js';
import { Button, C, Empty, Field, Grid, H1, H2, Hint, Notice, T } from '../components/ui';
import { Page } from '../components/screen';

const EXAMPLES = ['ex1', 'ex2', 'ex3'];
const x = StyleSheet.create({ example: { minHeight: 48, justifyContent: 'center', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: C.line } });

export default function AiSearch() {
  store.useStore();
  const router = useRouter();
  const [query, setQuery] = useState(''), [results, setResults] = useState(null), [error, setError] = useState(null), [busy, setBusy] = useState(false);
  const signedIn = Boolean(cloud.session()), open = cloud.ready() && cloud.isPlus();
  // A plan bought or ended elsewhere shows up without signing in again.
  useEffect(() => { if (cloud.ready() && signedIn) cloud.refreshMember().catch(() => {}); }, [signedIn]);
  const ask = async () => {
    if (busy) return;
    if (!query.trim()) { setError('query'); return; }
    setError(null); setBusy(true);
    try {
      const saved = store.savedRecipes(), ids = new Set(saved.map((r) => r.id));
      setResults(await cloud.aiSearch(query.trim(), [...saved, ...library().filter((r) => !ids.has(r.id))]));
    } catch (e) {
      if (e.reason === 'plan') await cloud.refreshMember().catch(() => {});
      else if (e.reason !== 'signin') setError(['offline', 'limit', 'setup'].includes(e.reason) ? e.reason : 'ai');
    }
    setBusy(false);
  };
  return (
    <Page back="/">
      <H1>{t('ai.title')}</H1><T color={C.soft} style={{ marginTop: 8 }}>{t('ai.lead')}</T>
      {open ? <>
        <Field label={t('ai.label')} multiline maxLength={400} value={query} onChangeText={(v) => { setQuery(v); setError(null); }} placeholder={t('ai.placeholder')} submitBehavior="blurAndSubmit" returnKeyType="search" onSubmitEditing={ask} error={error && t(`cloud.err.${error}`)} />
        <Button kind="primary" wide title={t(busy ? 'ai.working' : 'ai.go')} busy={busy} onPress={ask} style={{ marginTop: 14 }} />
        {!results && !query && !busy ? <View style={{ marginTop: 18 }}>{EXAMPLES.map((k) => <Pressable key={k} accessibilityRole="button" accessibilityLabel={t(`ai.${k}`)} onPress={() => setQuery(t(`ai.${k}`))} style={x.example}><T weight={500} color={C.navy}>“{t(`ai.${k}`)}”</T></Pressable>)}</View> : null}
        {results ? <View testID="answer" accessibilityLiveRegion="polite" style={{ marginTop: 28 }}>{results.length ? <><H2>{t('n.recipes', { n: results.length })}</H2><Hint style={{ marginBottom: 14 }}>{t('ai.check')}</Hint><Grid items={results.map(({ recipe, reason }) => ({ r: recipe, reason }))} /></> : <Empty title={t('ai.none')} hint={t('ai.noneHint')} />}</View> : null}
      </> : <>
        <View style={{ marginTop: 18 }}>{EXAMPLES.map((k) => <View key={k} style={x.example}><T weight={500}>“{t(`ai.${k}`)}”</T></View>)}</View>
        <Notice><T size={16}>{t(!cloud.ready() ? 'ai.off' : signedIn ? 'ai.free' : 'ai.signedOut')}</T>{cloud.ready() && !signedIn ? <Button small title={t('account.signIn')} onPress={() => router.push('/account')} style={{ marginTop: 10, alignSelf: 'flex-start' }} /> : null}</Notice>
      </>}
    </Page>
  );
}
