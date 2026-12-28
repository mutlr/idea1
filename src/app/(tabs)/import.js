import { useCallback, useEffect, useRef, useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { checkLink, importFromLink } from '../../importer.js';
import { joinWrapped } from '../../lib/text-lines.js';
import { readImage } from '../../text-reader';
import { readText } from '../../draft.js';
import { onShare, takeShare } from '../../share.js';
import { t } from '../../i18n/index.js';
import * as store from '../../store.js';
import { Button, C, Field, H1, H2, Hint, Icon, Notice, T } from '../../components/ui';
import { Page, toast } from '../../components/screen';
import { SmartRead } from '../../components/plus';

export default function Import() {
  store.useStore();
  const router = useRouter(), scroll = useRef(null), textTop = useRef(0);
  const [link, setLink] = useState(''), [linkError, setLinkError] = useState(null), [busy, setBusy] = useState(false);
  const [text, setText] = useState(''), [textLink, setTextLink] = useState(''), [textError, setTextError] = useState(null);
  const [asked, setAsked] = useState(null); // the link was understood, but its text has to come from the user
  const [reading, setReading] = useState(null);
  const [setup, setSetup] = useState(false), [key, setKey] = useState(store.settings().youtubeKey);
  const pending = store.draft(), known = asked?.known;
  const toText = () => setTimeout(() => scroll.current?.scrollTo({ y: textTop.current - 20, animated: true }), 60);

  const read = useCallback(async (value) => {
    const found = checkLink(value);
    setLinkError(found.ok ? null : found.reason);
    if (!found.ok) return;
    setBusy(true);
    try {
      const r = await importFromLink(found.url, store.settings());
      if (r.recipe) { store.setDraft({ recipe: r.recipe, mode: 'review' }); setLink(''); router.push('/edit/draft'); } else if (r.reason === 'unreachable') setLinkError(r.reason); else { setAsked(r); setTextLink(r.known.url); toText(); }
    } catch (e) { console.warn(e); setLinkError('failed'); }
    setBusy(false);
  }, [router]);
  const readShots = useCallback(async (uris) => {
    setReading('reading');
    try {
      const parts = [];
      for (const uri of uris) parts.push(joinWrapped(await readImage(uri)));
      const found = parts.filter(Boolean).join('\n');
      if (found) { setText((old) => [old.trim(), found].filter(Boolean).join('\n')); setTextError(null); }
      setReading(found ? 'readDone' : 'readNone');
    } catch (e) { console.warn(e); setReading('readFailed'); }
  }, []);
  const choose = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, selectionLimit: 6, orderedSelection: true });
    if (!r.canceled) readShots(r.assets.map((a) => a.uri));
  };
  useEffect(() => {
    const receive = () => {
      const share = takeShare();
      if (!share) return;
      const found = checkLink(share.text), rest = share.text.replace(/https?:\/\/\S+/g, '').trim();
      setAsked(null); setLinkError(null); setTextError(null); setReading(null);
      setLink(found.ok ? found.url : ''); setTextLink(found.ok ? found.url : '');
      // Some apps share the caption along with the link.
      const caption = rest.length > 60 || (!found.ok && rest) ? rest : '';
      setText(caption);
      if (share.images.length) { toText(); readShots(share.images); } else if (caption) toText(); else if (found.ok) read(found.url);
    };
    receive();
    return onShare(receive);
  }, [read, readShots]);
  const about = [text, textLink, null, textLink === known?.url ? known : {}];
  const finish = (bad) => {
    setTextError(bad);
    if (!bad) { setText(''); setTextLink(''); setLink(''); setAsked(null); setReading(null); router.push('/edit/draft'); }
  };
  const url = { keyboardType: 'url', autoCapitalize: 'none', autoCorrect: false, placeholder: t('import.linkPlaceholder') };
  return (
    <Page tab scrollRef={scroll}>
      <H1>{t('import.title')}</H1>
      {pending ? <Notice><T size={16}>{t('import.resume')}: <T size={16} weight={700}>{pending.recipe.title || t('edit.titleNew')}</T></T>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}><Button small title={t('import.resumeGo')} onPress={() => router.push('/edit/draft')} /><Button small kind="quiet" title={t('import.discard')} onPress={() => { store.setDraft(null); toast(t('edit.discarded'), { label: t('common.undo'), run: () => store.setDraft(pending) }); }} /></View></Notice> : null}
      <T style={{ marginTop: 18 }}>{t('import.lead')}</T>
      <Field label={t('import.linkLabel')} value={link} onChangeText={(v) => { setLink(v); setLinkError(null); }} error={linkError && t(`import.err.${linkError}`)} returnKeyType="go" onSubmitEditing={() => read(link)} {...url} />
      <Button kind="primary" wide title={t(busy ? 'import.working' : 'import.go')} busy={busy} onPress={() => read(link)} style={{ marginTop: 14 }} />

      <View onLayout={(e) => { textTop.current = e.nativeEvent.layout.y; }} style={{ marginTop: 32, paddingTop: 24, borderTopWidth: 2, borderTopColor: C.navy }}>
        <H2>{t(asked ? 'import.addText' : 'import.or')}</H2>
        {asked ? <Notice>
          {known.title || known.creator ? <T size={16} style={{ marginBottom: 6 }}>{known.title ? <T size={16} weight={700}>{known.title} </T> : null}{known.creator ? t('recipe.by', { name: known.creator }) : ''}</T> : null}
          <T size={16}>{t(`import.why.${asked.reason === 'noText' ? known.platform : asked.reason}`)}</T>
          <Button small icon="open" title={t('recipe.open')} onPress={() => Linking.openURL(known.url).catch(() => {})} style={{ marginTop: 10, alignSelf: 'flex-start' }} />
        </Notice> : <T color={C.soft} style={{ marginTop: 4 }}>{t('import.captionLead')}</T>}
        <Button wide icon="image" title={t('import.shots')} busy={reading === 'reading'} onPress={choose} style={{ marginTop: 14 }} />
        {reading ? <Hint accessibilityLiveRegion="polite">{t(`import.${reading}`)}</Hint> : null}
        <Field label={t('import.captionLabel')} multiline value={text} onChangeText={(v) => { setText(v); setTextError(null); }} placeholder={t('import.captionPlaceholder')} inputStyle={{ minHeight: 210 }} error={textError && t(`import.err.${textError}`)} />
        <Field label={t('import.captionLink')} value={textLink} onChangeText={setTextLink} {...url} />
        <Button wide title={t('import.captionGo')} onPress={() => finish(readText(...about))} style={{ marginTop: 14 }} />
        <SmartRead about={about} onRead={finish} />
      </View>

      <View style={{ marginTop: 32, borderTopWidth: 1, borderTopColor: C.line }}>
        <Pressable accessibilityRole="button" accessibilityLabel={t('import.setup')} accessibilityState={{ expanded: setup }} onPress={() => setSetup(!setup)} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 52 }}><T weight={600} color={C.navy}>{t('import.setup')}</T><Icon name="down" size={18} /></Pressable>
        {setup ? <><Field label={t('import.key')} value={key} onChangeText={setKey} autoCapitalize="none" autoCorrect={false} hint={t('import.keyHint')} style={{ marginTop: 0 }} /><Button title={t('common.save')} onPress={() => { store.setSetting('youtubeKey', key.trim()); toast(t('import.setupSaved')); }} style={{ marginTop: 14, alignSelf: 'flex-start' }} /></> : null}
      </View>
    </Page>
  );
}
