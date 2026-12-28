import { View } from 'react-native';
import { useRouter } from 'expo-router';
import * as sync from '../sync.js';
import { t } from '../i18n/index.js';
import { date } from '../format.js';
import { Button, C, ErrorText, H2, T } from './ui';

export function BackupCard({ email, plus }) {
  const router = useRouter(), { busy, error } = sync.status(), mode = sync.backup(), at = sync.lastBackup(), on = plus && mode === 'on';
  const problem = on && error && !busy ? t(`backup.err.${['full', 'offline'].includes(error) ? error : 'failed'}`) : null;
  return (
    <>
      <View testID="backup" style={{ marginTop: 12, padding: 16, borderRadius: 14, backgroundColor: C.white }}>
        <H2>{t('backup.title')}</H2><T style={{ marginTop: 3 }}>{t(!plus ? 'backup.free' : `backup.${mode}`, { email })}</T>
        {on ? <T size={15} color={C.soft} accessibilityLiveRegion="polite" style={{ marginTop: 6 }}>{busy ? t('backup.busy') : at ? t('backup.last', { date: date(at, { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) }) : t('backup.never')}</T> : null}
        <ErrorText>{problem}</ErrorText>
        {plus ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>{on ? <><Button small title={t('backup.now')} disabled={busy} onPress={() => sync.syncNow()} /><Button small kind="quiet" title={t('backup.turnOff')} onPress={() => sync.setBackup(false)} /></> : <Button small kind="primary" title={t('backup.turnOn')} onPress={() => sync.setBackup(true)} />}</View> : null}
      </View>
      <Button wide icon="people" title={t('family.title')} onPress={() => router.push('/family')} style={{ marginTop: 12 }} />
    </>
  );
}
