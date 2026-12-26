import { html } from '../lib/html.js';
import { t } from '../i18n/index.js';
import { checkLink, importFromLink, importFromCaption, IS_DEMO } from '../importer.js';
import * as store from '../store.js';
import { go } from '../nav.js';
import { $, set } from '../ui.js';

let shared = '';
export const receiveShare = (text) => { shared = text; };

/** Used by Import and by "Paste text" in My recipes. Returns an error key, or opens the editor. */
export function readText(text, link, type) {
  if (!text.trim()) return 'captionEmpty';
  const r = importFromCaption(text, link);
  if (!r.ingredients.length && !r.steps.length) return 'captionNone';
  if (type) r.source.type = type;
  store.setDraft({ recipe: r, mode: 'review' });
  go('#/edit/draft');
  return null;
}
export const showError = (el, input, key) => {
  el.textContent = key ? t(`import.err.${key}`) : '';
  input.toggleAttribute('aria-invalid', Boolean(key));
  if (key) input.focus();
};

export function mount(root) {
  const pending = store.draft();
  set(root, html`<h1>${t('import.title')}</h1>
    ${pending && html`<div class="notice resume"><p>${t('import.resume')}: <strong>${pending.recipe.title || t('edit.titleNew')}</strong></p><div class="actions"><a class="btn small" href="#/edit/draft">${t('import.resumeGo')}</a><button type="button" class="btn small quiet" id="discard">${t('import.discard')}</button></div></div>`}
    <form id="link" novalidate><p>${t('import.lead')}</p>
      <label class="field"><span>${t('import.linkLabel')}</span><input type="url" inputmode="url" autocomplete="off" placeholder="${t('import.linkPlaceholder')}"></label>
      <p class="error" role="alert"></p>
      <button class="btn primary wide">${t('import.go')}</button>
      ${IS_DEMO && html`<p class="demo-line"><span class="badge demo">${t('badge.demo')}</span>${t('import.demoNote')}</p>`}</form>
    <form id="caption" novalidate><h2>${t('import.or')}</h2><p>${t('import.captionLead')}</p>
      <label class="field"><span>${t('import.captionLabel')}</span><textarea rows="8" placeholder="${t('import.captionPlaceholder')}"></textarea></label>
      <p class="error" role="alert"></p>
      <label class="field"><span>${t('import.captionLink')}</span><input type="url" inputmode="url" autocomplete="off" placeholder="${t('import.linkPlaceholder')}"></label>
      <button class="btn wide">${t('import.captionGo')}</button></form>`);
  const link = $('#link', root), input = $('input', link), btn = $('button', link), err = $('.error', link);
  if (shared) {
    const found = checkLink(shared);
    if (found.ok) input.value = found.url; else $('#caption textarea', root).value = shared;
    shared = '';
  }
  if (pending) $('#discard', root).onclick = () => { store.setDraft(null); $('.resume', root).remove(); };
  link.onsubmit = async (e) => {
    e.preventDefault();
    const found = checkLink(input.value);
    if (!found.ok) return showError(err, input, found.reason);
    showError(err, input, null);
    btn.disabled = true; btn.textContent = t('import.working');
    try {
      const r = await importFromLink(found.url);
      if (!root.isConnected) return; // they moved on while it was working
      await store.setDraft({ recipe: r, mode: 'review' });
      go('#/edit/draft');
    } catch (x) { console.error(x); showError(err, input, 'failed'); }
    btn.disabled = false; btn.textContent = t('import.go');
  };
  const cap = $('#caption', root), area = $('textarea', cap), capLink = $('input', cap);
  cap.onsubmit = (e) => { e.preventDefault(); showError($('.error', cap), area, readText(area.value, capLink.value)); };
}
