import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useRouter } from '../components/nav';
import { ingredient, makeRecipe } from '../lib/recipe.js';
import { readText } from '../draft.js';
import { t } from '../i18n/index.js';
import * as store from '../store.js';
import { Button, C, Field, H1, H2, Icon, T } from '../components/ui';
import { Page } from '../components/screen';
import { SmartRead } from '../components/plus';

export default function Add() {
  const router = useRouter();
  const [text, setText] = useState(''), [error, setError] = useState(null);
  const type = () => { store.setDraft({ mode: 'new', recipe: makeRecipe({ ingredients: [ingredient(), ingredient(), ingredient()], steps: [''] }) }); router.replace('/edit/draft'); };
  const about = [text, '', 'manual'];
  const paste = (bad) => { setError(bad); if (!bad) router.replace('/edit/draft'); };
  return (
    <Page back="/mine">
      <H1>{t('add.title')}</H1>
      <Pressable accessibilityRole="button" accessibilityLabel={t('add.type')} onPress={type} style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 18, padding: 16, borderWidth: 1.5, borderColor: C.navy, borderRadius: 14, backgroundColor: pressed ? C.wash : C.white }]}>
        <Icon name="edit" /><View style={{ flex: 1 }}><T weight={700} color={C.navy}>{t('add.type')}</T><T size={15} color={C.soft}>{t('add.typeHint')}</T></View>
      </Pressable>
      <View style={{ marginTop: 32, paddingTop: 24, borderTopWidth: 2, borderTopColor: C.navy }}>
        <H2>{t('add.paste')}</H2><T color={C.soft} style={{ marginTop: 4 }}>{t('add.pasteHint')}</T>
        <Field label={t('add.pasteLabel')} multiline value={text} onChangeText={(v) => { setText(v); setError(null); }} placeholder={t('import.captionPlaceholder')} inputStyle={{ minHeight: 230 }} error={error && t(`import.err.${error}`)} />
        <Button wide title={t('add.pasteGo')} onPress={() => paste(readText(...about))} style={{ marginTop: 14 }} />
        <SmartRead about={about} onRead={paste} />
      </View>
    </Page>
  );
}
