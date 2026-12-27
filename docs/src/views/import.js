import { html } from '../lib/html.js';
import { icon } from '../lib/icons.js';
import { t } from '../i18n/index.js';
import { checkLink, importFromLink, importFromCaption } from '../importer.js';
import { safeUrl } from '../lib/recipe.js';
import * as store from '../store.js';
import { go } from '../nav.js';
import { $, set, toast } from '../ui.js';

let shared = null;
/** Called when another app shares text or screenshots to Kauha. */
export const receiveShare = (text, images = []) => { shared = { text, images }; };

/** Used by Import and by "Paste text" in My recipes. Returns an error key, or opens the editor. */
export function readText(text, link, type, known) {
  if (!text.trim()) return 'captionEmpty';
  const r = importFromCaption(text, link, known);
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
  const cfg = store.settings();
  set(root, html`<h1>${t('import.title')}</h1>
    ${pending && html`<div class="notice resume"><p>${t('import.resume')}: <strong>${pending.recipe.title || t('edit.titleNew')}</strong></p><div class="actions"><a class="btn small" href="#/edit/draft">${t('import.resumeGo')}</a><button type="button" class="btn small quiet" id="discard">${t('import.discard')}</button></div></div>`}
    <form id="link" novalidate><p>${t('import.lead')}</p>
      <label class="field"><span>${t('import.linkLabel')}</span><input type="url" inputmode="url" autocomplete="off" placeholder="${t('import.linkPlaceholder')}"></label>
      <p class="error" role="alert"></p>
      <button class="btn primary wide">${t('import.go')}</button></form>
    <form id="caption" novalidate><h2>${t('import.or')}</h2><div id="known" role="status"></div><p id="captionLead">${t('import.captionLead')}</p>
      <label class="btn wide file"><input type="file" accept="image/*" multiple>${icon('image')}<span>${t('import.shots')}</span></label>
      <p class="hint" id="ocr" role="status"></p>
      <label class="field"><span>${t('import.captionLabel')}</span><textarea rows="8" placeholder="${t('import.captionPlaceholder')}"></textarea></label>
      <p class="error" role="alert"></p>
      <label class="field"><span>${t('import.captionLink')}</span><input type="url" inputmode="url" autocomplete="off" placeholder="${t('import.linkPlaceholder')}"></label>
      <button class="btn wide">${t('import.captionGo')}</button></form>
    <details id="setup"><summary>${t('import.setup')}</summary><form novalidate>
      <label class="field"><span>${t('import.key')}</span><input name="key" autocomplete="off" spellcheck="false" value="${cfg.youtubeKey}"></label><p class="hint">${t('import.keyHint')}</p>
      <label class="field"><span>${t('import.server')}</span><input name="server" type="url" inputmode="url" autocomplete="off" placeholder="https://" value="${cfg.importServer}"></label><p class="error" role="alert"></p><p class="hint">${t('import.serverHint')}</p>
      <button class="btn">${t('common.save')}</button></form></details>`);
  const link = $('#link', root), input = $('input', link), btn = $('button', link), err = $('.error', link);
  const cap = $('#caption', root), area = $('textarea', cap), capLink = $('input[type=url]', cap), capErr = $('.error', cap);
  let known = {};

  if (pending) $('#discard', root).onclick = () => { store.setDraft(null); $('.resume', root).remove(); };

  /** The link was understood, but the recipe text has to come from the user. */
  const askForText = (r) => {
    known = r.known;
    capLink.value = known.url;
    set($('#known', cap), html`<div class="notice">${(known.title || known.creator) && html`<p>${known.title ? html`<strong>${known.title}</strong> ` : ''}${known.creator ? t('recipe.by', { name: known.creator }) : ''}</p>`}
      <p>${t(`import.why.${r.reason === 'noText' ? known.platform : r.reason}`)}</p>
      <div class="actions"><a class="btn small" href="${known.url}" target="_blank" rel="noopener noreferrer">${icon('open')}${t('recipe.open')}</a></div></div>`);
    $('#captionLead', cap).hidden = true;
    $('h2', cap).textContent = t('import.addText');
    cap.scrollIntoView({ block: 'start' });
  };
  link.onsubmit = async (e) => {
    e.preventDefault();
    const found = checkLink(input.value);
    if (!found.ok) return showError(err, input, found.reason);
    showError(err, input, null);
    if (!navigator.onLine && found.platform === 'website') return showError(err, input, 'offline');
    btn.disabled = true; btn.textContent = t('import.working');
    try {
      const r = await importFromLink(found.url, store.settings());
      if (!root.isConnected) return; // they moved on while it was working
      if (r.recipe) { await store.setDraft({ recipe: r.recipe, mode: 'review' }); go('#/edit/draft'); } else askForText(r);
    } catch (x) { console.warn(x); showError(err, input, 'failed'); }
    btn.disabled = false; btn.textContent = t('import.go');
  };

  const readShots = async (files) => {
    const note = $('#ocr', cap), label = $('.file', cap);
    label.classList.add('busy');
    note.textContent = t('import.reading', { n: 0 });
    try {
      const { readImages } = await import('../lib/ocr.js');
      const text = await readImages(files, (p) => { note.textContent = t('import.reading', { n: Math.round(p * 100) }); });
      if (text) area.value = [area.value.trim(), text].filter(Boolean).join('\n');
      note.textContent = t(text ? 'import.readDone' : 'import.readNone');
      if (text) showError(capErr, area, null);
    } catch (x) { console.warn(x); note.textContent = t('import.readFailed'); }
    label.classList.remove('busy');
  };
  $('.file input', cap).onchange = (e) => { const files = [...e.target.files]; e.target.value = ''; if (files.length) readShots(files); };
  cap.onsubmit = (e) => {
    e.preventDefault();
    showError(capErr, area, readText(area.value, capLink.value, null, capLink.value === known.url ? known : {}));
  };

  const setup = $('#setup form', root);
  setup.onsubmit = async (e) => {
    e.preventDefault();
    const f = setup.elements, server = f.server.value.trim();
    const bad = server && !/^https:/.test(safeUrl(server));
    showError($('.error', setup), f.server, bad ? 'notLink' : null);
    if (bad) return;
    await store.setSetting('youtubeKey', f.key.value.trim());
    await store.setSetting('importServer', server);
    toast(t('import.setupSaved'));
  };

  if (shared) {
    const found = checkLink(shared.text);
    if (found.ok) { input.value = found.url; capLink.value = found.url; }
    // Some apps share the caption along with the link.
    const rest = shared.text.replace(/https?:\/\/\S+/g, '').trim();
    if (rest.length > 60 || (!found.ok && rest)) area.value = rest;
    const { images } = shared;
    shared = null;
    if (images.length) { cap.scrollIntoView({ block: 'start' }); readShots(images); } else if (found.ok && !area.value) link.requestSubmit();
  }
}
