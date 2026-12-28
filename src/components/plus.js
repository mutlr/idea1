/** What the Plus screens share: who may use the AI, asking it, and what to say when that isn't possible. */
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'expo-router';
import * as cloud from '../cloud.js';
import { readTextWithAi } from '../draft.js';
import { t } from '../i18n/index.js';
import { Button, ErrorText, Hint, Notice, T } from './ui';

/** `run(work)` returns the work's result, or undefined when it failed; then `error` holds the text to show. */
export function useAi() {
  const [busy, setBusy] = useState(false), [error, setError] = useState(null), going = useRef(false), alive = useRef(true);
  const signedIn = Boolean(cloud.session());
  // A plan bought or ended elsewhere shows up without signing in again.
  useEffect(() => { if (cloud.ready() && signedIn) cloud.refreshMember().catch(() => {}); }, [signedIn]);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const run = async (work) => {
    if (going.current) return undefined;
    going.current = true; setBusy(true); setError(null);
    try { const result = await work(); return alive.current ? result : undefined; } catch (e) {
      if (e.reason === 'plan') await cloud.refreshMember().catch(() => {});
      else if (e.reason !== 'signin') { console.warn(e); if (alive.current) setError(t(`cloud.err.${['offline', 'limit', 'setup'].includes(e.reason) ? e.reason : 'ai'}`)); }
      return undefined;
    } finally { going.current = false; if (alive.current) setBusy(false); }
  };
  return { open: cloud.ready() && cloud.isPlus(), busy, error, setError, run };
}

export function PlusNotice() {
  const router = useRouter(), signedIn = Boolean(cloud.session());
  return (
    <Notice><T size={16}>{t(!cloud.ready() ? 'plus.off' : signedIn ? 'plus.free' : 'plus.signedOut')}</T>
      {cloud.ready() && !signedIn ? <Button small title={t('account.signIn')} onPress={() => router.push('/account')} style={{ marginTop: 10, alignSelf: 'flex-start' }} /> : null}</Notice>
  );
}

/** Reads pasted text with AI. `about` goes to readTextWithAi; `onRead` gets an error key, or null when the draft is ready. */
export function SmartRead({ about, onRead }) {
  const router = useRouter(), ai = useAi();
  const go = async () => {
    if (!ai.open) return router.push('/plus');
    const bad = await ai.run(() => readTextWithAi(...about));
    return bad === undefined ? undefined : onRead(bad);
  };
  return <><Button wide icon="spark" title={t(ai.busy ? 'read.working' : 'read.go')} busy={ai.busy} onPress={go} style={{ marginTop: 10 }} /><ErrorText>{ai.error}</ErrorText><Hint>{t('read.hint')}</Hint></>;
}
