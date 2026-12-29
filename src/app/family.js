import { useEffect, useState } from 'react';
import { Share, View } from 'react-native';
import { useRouter } from '../components/nav';
import * as cloud from '../cloud.js';
import * as store from '../store.js';
import * as sync from '../sync.js';
import { t } from '../i18n/index.js';
import { date } from '../format.js';
import { Button, C, ErrorText, Field, H1, H2, Hint, IconButton, Notice, T } from '../components/ui';
import { Page, Sheet, toast } from '../components/screen';

const OWN = ['name', 'invite', 'tries', 'house_full', 'paused', 'already', 'plan'];
const text = (reason) => t(OWN.includes(reason) ? `family.err.${reason}` : reason === 'offline' ? 'cloud.err.offline' : 'cloud.err.failed');
const pretty = (code) => `${code.slice(0, 4)}-${code.slice(4)}`;

export default function Family() {
  store.useStore();
  const router = useRouter(), signedIn = Boolean(cloud.session()), h = sync.household();
  useEffect(() => { if (!cloud.ready() || !signedIn) return undefined; cloud.refreshMember().catch(() => {}); return sync.follow(); }, [signedIn]);
  return (
    <Page back="/list">
      <H1>{t('family.title')}</H1><T color={C.soft} style={{ marginTop: 8 }}>{t('family.lead')}</T>
      {!cloud.ready() ? <Notice>{t('account.off')}</Notice> : !signedIn ? <Notice><T size={16}>{t('family.signIn')}</T><Button small title={t('account.signIn')} onPress={() => router.push('/account')} style={{ marginTop: 10, alignSelf: 'flex-start' }} /></Notice> : h ? <Members h={h} /> : <Begin plus={cloud.isPlus()} />}
    </Page>
  );
}

/** Runs one action at a time and keeps its error. */
function useAction() {
  const [busy, setBusy] = useState(null), [error, setError] = useState({});
  const act = async (action, args, done) => {
    if (busy) return;
    setBusy(action); setError({});
    try { await sync.family(action, args); done?.(); } catch (e) { if (!e.reason) console.warn(e); setError({ [action]: e.reason ?? 'failed' }); }
    setBusy(null);
  };
  return { busy, error, setError, act };
}

function Begin({ plus }) {
  const router = useRouter(), { busy, error, setError, act } = useAction();
  const [name, setName] = useState(''), [code, setCode] = useState('');
  const nameError = [error.create, error.join].includes('name') ? t('family.err.name') : null;
  const go = (action, args, done) => { if (!name.trim() || name.trim().length > 40) return setError({ [action]: 'name' }); return act(action, { p_name: name.trim(), ...args }, done); };
  const join = () => { const c = code.replace(/[^a-z0-9]/gi, ''); if (name.trim() && c.length !== 8) return setError({ join: 'code' }); return go('join', { p_code: c }, () => toast(t('family.joined'))); };
  const other = (e) => (e && e !== 'name' ? (e === 'code' ? t('family.err.code') : text(e)) : null);
  return <>
    <Field label={t('family.name')} value={name} onChangeText={(v) => { setName(v); setError({}); }} hint={t('family.nameHint')} error={nameError} maxLength={40} autoComplete="given-name" textContentType="givenName" />
    <H2 style={{ marginTop: 28 }}>{t('family.join')}</H2>
    <Field label={t('family.code')} value={code} onChangeText={(v) => { setCode(v); setError({}); }} hint={t('family.joinHint')} error={other(error.join)} autoCapitalize="characters" autoCorrect={false} maxLength={12} returnKeyType="done" onSubmitEditing={join} />
    <Button kind={plus ? 'plain' : 'primary'} wide title={t('family.joinGo')} busy={busy === 'join'} disabled={Boolean(busy)} onPress={join} style={{ marginTop: 14 }} />
    <H2 style={{ marginTop: 32 }}>{t('family.start')}</H2>
    {plus ? <><Hint>{t('family.startHint')}</Hint><ErrorText>{other(error.create)}</ErrorText><Button kind="primary" wide title={t('family.startGo')} busy={busy === 'create'} disabled={Boolean(busy)} onPress={() => go('create', {}, () => toast(t('family.started')))} style={{ marginTop: 14 }} /></>
      : <Notice><T size={16}>{t('family.startPlus')}</T><Button small title={t('family.seePlus')} onPress={() => router.push('/plus')} style={{ marginTop: 10, alignSelf: 'flex-start' }} /></Notice>}
  </>;
}

function Members({ h }) {
  const { busy, error, act, setError } = useAction();
  const [asking, setAsking] = useState(null); // 'leave', or the member to remove
  const close = () => { setAsking(null); setError({}); };
  const leaving = asking === 'leave', title = leaving ? t(h.owner ? 'family.stop' : 'family.leave') : asking && t('family.remove', { name: asking.name });
  const yes = () => (leaving ? act('leave', {}, () => toast(t('family.left'))) : act('remove', { p_user: asking.id }, () => { close(); toast(t('family.removed', { name: asking.name })); }));
  return <>
    {h.active ? null : <Notice>{t('family.paused')}</Notice>}
    <H2 style={{ marginTop: 26, marginBottom: 6 }}>{t('family.members')}</H2>
    {h.members.map((m) => (
      <View key={m.id} testID="member" style={{ flexDirection: 'row', alignItems: 'center', minHeight: 56, paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: C.line }}>
        <View style={{ flex: 1 }}><T weight={600}>{m.me ? t('family.me', { name: m.name }) : m.name}</T>{m.owner ? <T size={14} color={C.soft}>{t('family.owner')}</T> : null}</View>
        {h.owner && !m.me ? <IconButton icon="trash" label={t('family.remove', { name: m.name })} onPress={() => setAsking(m)} /> : null}
      </View>
    ))}
    {h.owner && h.active ? <View testID="invite" style={{ marginTop: 24, padding: 16, borderRadius: 14, backgroundColor: C.white }}>
      <H2>{t('family.invite')}</H2>
      {h.code ? <><T testID="code" selectable size={30} weight={700} color={C.navy} style={{ marginTop: 8, letterSpacing: 2 }}>{pretty(h.code)}</T><Hint style={{ marginTop: 4 }}>{t('family.inviteHint', { date: date(h.code_until, { day: 'numeric', month: 'long' }) })}</Hint>
        <Button kind="primary" wide title={t('family.send')} onPress={() => Share.share({ message: t('family.message', { code: pretty(h.code) }) }).catch(() => {})} style={{ marginTop: 14 }} /></> : null}
      <Button wide kind={h.code ? 'quiet' : 'primary'} title={t('family.newCode')} busy={busy === 'invite'} onPress={() => act('invite', {})} style={{ marginTop: h.code ? 6 : 12 }} /><ErrorText>{error.invite && text(error.invite)}</ErrorText>
    </View> : null}
    <Button wide kind="danger" title={t(h.owner ? 'family.stop' : 'family.leave')} onPress={() => setAsking('leave')} style={{ marginTop: 28 }} />
    {asking ? <Sheet title={title} onClose={close} footer={<><Button kind="quiet" title={t('common.cancel')} onPress={close} /><Button kind="danger" testID="family-yes" title={title} busy={Boolean(busy)} onPress={yes} style={{ flex: 1 }} /></>}><T>{t(!leaving ? 'family.removeHint' : h.owner ? 'family.stopHint' : 'family.leaveHint')}</T><ErrorText>{(error.leave || error.remove) && text(error.leave ?? error.remove)}</ErrorText></Sheet> : null}
  </>;
}
