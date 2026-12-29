import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import * as Linking from 'expo-linking';
import { useRouter } from '../components/nav';
import * as cloud from '../cloud.js';
import * as store from '../store.js';
import * as sync from '../sync.js';
import { BackupCard } from '../components/backup-card';
import { t } from '../i18n/index.js';
import { date } from '../format.js';
import { Button, C, ErrorText, Field, H1, H2, Hint, Notice, T } from '../components/ui';
import { Page, Sheet, toast } from '../components/screen';

const KEYS = { offline: 'offline', over_email_send_rate_limit: 'wait', over_request_rate_limit: 'wait', otp_expired: 'code', validation_failed: 'email', email_address_invalid: 'email', email_address_not_authorized: 'notAllowed' };
const text = (e, other) => t(`cloud.err.${KEYS[e.reason] ?? other}`);

export default function Account() {
  store.useStore();
  const url = Linking.useLinkingURL(), used = useRef(null);
  const session = cloud.session(), waiting = store.settings().signingIn;
  // The link in the sign-in email opens this screen.
  useEffect(() => {
    if (!cloud.ready() || !url || used.current === url) return;
    used.current = url;
    cloud.takeSignInLink(url).then((ok) => { if (ok !== null && !(ok === false && cloud.session())) toast(t(ok ? 'account.welcome' : 'cloud.err.link')); });
  }, [url]);
  return (
    <Page back="/">
      <H1>{t('account.title')}</H1>
      {!cloud.ready() ? <Notice>{t('account.off')}</Notice> : session ? <SignedIn email={session.email} /> : waiting
        ? <Ask key="code" lead={t('account.sent', { email: waiting })} label={t('account.code')} go={t('account.useCode')} bad="code" other="code" valid={(v) => /^\d{6,10}$/.test(v)} run={async (v) => { await cloud.useCode(v); toast(t('account.welcome')); }}
          input={{ keyboardType: 'number-pad', autoComplete: 'one-time-code', textContentType: 'oneTimeCode', maxLength: 10 }}><Again email={waiting} /><Button kind="quiet" wide title={t('account.other')} onPress={() => store.setSetting('signingIn', '')} style={{ marginTop: 6 }} /></Ask>
        : <Ask key="email" lead={t('account.lead')} label={t('account.email')} go={t('account.send')} bad="email" other="failed" valid={(v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)} run={cloud.sendCode} input={{ keyboardType: 'email-address', autoComplete: 'email', textContentType: 'emailAddress', autoCapitalize: 'none', autoCorrect: false }} />}
    </Page>
  );
}
function Ask({ lead, label, go, bad, other, valid, run, input, children }) {
  const [value, setValue] = useState(''), [error, setError] = useState(null), [busy, setBusy] = useState(false);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const submit = async () => {
    const v = value.trim();
    if (!valid(v)) { setError(t(`cloud.err.${bad}`)); return; }
    setBusy(true); setError(null);
    try { await run(v); } catch (e) { console.warn(e); if (alive.current) setError(text(e, other)); }
    if (alive.current) setBusy(false);
  };
  return <><T color={C.soft} style={{ marginTop: 8 }}>{lead}</T><Field label={label} value={value} onChangeText={(v) => { setValue(v); setError(null); }} error={error} returnKeyType="done" onSubmitEditing={submit} {...input} /><Button kind="primary" wide title={go} busy={busy} onPress={submit} style={{ marginTop: 14 }} />{children}</>;
}
function Again({ email }) {
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    try { await cloud.sendCode(email); toast(t('account.sentAgain')); } catch (e) { toast(text(e, 'failed')); }
    setBusy(false);
  };
  return <Button wide title={t('account.again')} busy={busy} onPress={go} style={{ marginTop: 14 }} />;
}
function SignedIn({ email }) {
  const router = useRouter();
  const [deleting, setDeleting] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState(null), [creator, setCreator] = useState(false);
  // Shown only to invited creators. The answer also fails while the server doesn't have this part yet.
  useEffect(() => { let on = true; cloud.creator('start').then((v) => { if (on) setCreator(v.invited || v.submissions.length > 0); }).catch(() => {}); return () => { on = false; }; }, []);
  useEffect(() => { cloud.refreshMember().catch(() => {}); sync.syncNow(); }, []);
  const m = cloud.member(), plus = cloud.isPlus(m);
  const until = plus && m.ends_at && date(m.ends_at, { day: 'numeric', month: 'long', year: 'numeric' });
  const remove = async () => {
    setBusy(true); setError(null);
    try { await cloud.deleteAccount(); sync.forget(); toast(t('account.deleted')); } catch (e) { setError(text(e, 'failed')); setBusy(false); }
  };
  return <>
    <T color={C.soft} style={{ marginTop: 8 }}>{t('account.as', { email })}</T>
    <View testID="plan" style={{ marginTop: 18, marginBottom: 6, padding: 16, borderRadius: 14, backgroundColor: C.white }}><H2>{t(plus ? 'account.plus' : 'account.free')}</H2><T style={{ marginTop: 3 }}>{until ? t('account.until', { date: until }) : t(plus ? 'account.plusHint' : 'account.freeHint')}</T>{plus ? <Button kind="primary" title={t('ai.open')} onPress={() => router.push('/ai')} style={{ marginTop: 14, alignSelf: 'flex-start' }} /> : null}</View>
    <Button wide title={t('plus.see')} onPress={() => router.push('/plus')} style={{ marginTop: 10 }} />
    {creator ? <Button wide title={t('creator.title')} onPress={() => router.push('/creator')} style={{ marginTop: 10 }} /> : null}
    {m?.editor ? <Button wide title={t('review.title')} onPress={() => router.push('/review')} style={{ marginTop: 10 }} /> : null}
    <BackupCard email={email} plus={plus} />
    <Hint>{t(plus ? 'account.localPlus' : 'account.local')}</Hint>
    <Button wide title={t('account.signOut')} onPress={async () => { await cloud.signOut(); toast(t('account.signedOut')); }} style={{ marginTop: 22 }} />
    <Button wide kind="danger" title={t('account.delete')} onPress={() => setDeleting(true)} style={{ marginTop: 10 }} />
    {deleting ? <Sheet title={t('account.delete')} onClose={() => setDeleting(false)} footer={<><Button kind="quiet" title={t('common.cancel')} onPress={() => setDeleting(false)} /><Button kind="danger" testID="delete-yes" title={t('account.deleteYes')} busy={busy} onPress={remove} style={{ flex: 1 }} /></>}><T>{t('account.deleteHint')}</T><ErrorText>{error}</ErrorText></Sheet> : null}
  </>;
}
