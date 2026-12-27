import { html } from '../lib/html.js';
import { icon } from '../lib/icons.js';
import { t, language } from '../i18n/index.js';
import * as cloud from '../cloud.js';
import * as store from '../store.js';
import { back } from '../nav.js';
import { $, set, sheet, toast } from '../ui.js';

const text = (e, other) => t(`cloud.err.${{ offline: 'offline', over_email_send_rate_limit: 'wait', over_request_rate_limit: 'wait', otp_expired: 'code', validation_failed: 'email', email_address_invalid: 'email', email_address_not_authorized: 'notAllowed' }[e.reason] ?? other}`);

export function mount(root) {
  const s = cloud.session(), waiting = store.settings().signingIn;
  set(root, html`<header class="top"><button type="button" class="icon-btn" data-back aria-label="${t('common.back')}">${icon('back')}</button></header><h1>${t('account.title')}</h1>
    ${!cloud.ready() ? html`<p class="notice">${t('account.off')}</p>` : s ? signedIn(s) : waiting ? html`
      <form id="code" novalidate><p class="lead">${t('account.sent', { email: waiting })}</p>
        <label class="field"><span>${t('account.code')}</span><input inputmode="numeric" autocomplete="one-time-code" maxlength="10"></label><p class="error" role="alert"></p>
        <button class="btn primary wide">${t('account.useCode')}</button><button type="button" class="btn quiet wide" id="other">${t('account.other')}</button></form>` : html`
      <form id="email" novalidate><p class="lead">${t('account.lead')}</p>
        <label class="field"><span>${t('account.email')}</span><input type="email" inputmode="email" autocomplete="email" autocapitalize="none"></label><p class="error" role="alert"></p>
        <button class="btn primary wide">${t('account.send')}</button></form>`}`);
  $('[data-back]', root).onclick = () => back();

  const submit = (id, check, run, other) => {
    const form = $(id, root);
    if (!form) return;
    const input = $('input', form), err = $('.error', form), btn = $('.primary', form);
    form.onsubmit = async (e) => {
      e.preventDefault();
      if (btn.disabled) return;
      const v = input.value.trim(), bad = !check(v);
      input.toggleAttribute('aria-invalid', bad);
      err.textContent = bad ? t(`cloud.err.${other}`) : '';
      if (bad) return input.focus();
      btn.disabled = true;
      try { await run(v); if (root.isConnected) mount(root); } catch (x) { console.warn(x); btn.disabled = false; err.textContent = text(x, other === 'email' ? 'failed' : other); }
    };
  };
  submit('#email', (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), cloud.sendCode, 'email');
  submit('#code', (v) => /^\d{6,10}$/.test(v), async (v) => { await cloud.useCode(v); toast(t('account.welcome')); }, 'code');
  if ($('#other', root)) $('#other', root).onclick = async () => { await store.setSetting('signingIn', ''); mount(root); };
  if (!s || !cloud.ready()) return;
  $('#out', root).onclick = async () => { await cloud.signOut(); mount(root); toast(t('account.signedOut')); };
  $('#delete', root).onclick = () => sheet(t('account.delete'), html`<div class="sheet-body"><p>${t('account.deleteHint')}</p><p class="error" role="alert"></p></div><div class="sheet-foot"><button type="button" class="btn quiet" data-close>${t('common.cancel')}</button><button type="button" class="btn danger" id="yes">${t('account.deleteYes')}</button></div>`, (d) => {
    $('#yes', d).onclick = async (e) => {
      e.target.disabled = true;
      try { await cloud.deleteAccount(); d.close(); mount(root); toast(t('account.deleted')); } catch (x) { e.target.disabled = false; $('.error', d).textContent = text(x, 'failed'); }
    };
  });
  const before = JSON.stringify(cloud.member());
  cloud.refreshMember().then(() => { if (root.isConnected && JSON.stringify(cloud.member()) !== before) mount(root); }).catch(() => { if (root.isConnected && !cloud.session()) mount(root); });
}

function signedIn({ email }) {
  const m = cloud.member(), plus = cloud.isPlus(m);
  const until = plus && m.ends_at && new Date(m.ends_at).toLocaleDateString(language() === 'fi' ? 'fi-FI' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  return html`<p class="lead">${t('account.as', { email })}</p>
    <div class="plan"><h2>${t(plus ? 'account.plus' : 'account.free')}</h2><p>${until ? t('account.until', { date: until }) : t(plus ? 'account.plusHint' : 'account.freeHint')}</p>${plus && html`<a class="btn primary" href="#/ai">${t('ai.open')}</a>`}</div>
    <p class="hint">${t('account.local')}</p>
    <div class="actions stack"><button type="button" class="btn" id="out">${t('account.signOut')}</button><button type="button" class="btn danger" id="delete">${t('account.delete')}</button></div>`;
}
