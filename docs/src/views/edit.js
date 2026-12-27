import { html, trusted } from '../lib/html.js';
import { icon } from '../lib/icons.js';
import { t } from '../i18n/index.js';
import { UNITS } from '../lib/units.js';
import { parseNumber } from '../lib/parse.js';
import { CATEGORIES, matchIngredient } from '../data/ingredients.js';
import { CUISINES, DIETS, MEAL_TYPES, estimateNutrition, ingredient, safeUrl, suggestDiets } from '../lib/recipe.js';
import * as store from '../store.js';
import { go, back } from '../nav.js';
import { $, $$, set, badge, choices, picked, toast } from '../ui.js';

const num = (v) => { const n = Number(String(v).replace(',', '.')); return String(v).trim() === '' || !Number.isFinite(n) || n < 0 ? null : n; };
const shown = (n) => (n == null ? '' : String(Math.round(n * 100) / 100));
const options = (list, sel, label) => list.map((o) => html`<option value="${o}" ${o === sel ? trusted('selected') : ''}>${label(o)}</option>`);

/** #/edit/draft edits an unsaved recipe, #/edit/<id> a saved one. */
export function mount(root, id) {
  const isDraft = id === 'draft';
  const held = isDraft ? store.draft() : { mode: 'edit', recipe: store.getSaved(id) };
  if (!held?.recipe) return go(isDraft ? '#/import' : '#/mine', { replace: true });
  let r = structuredClone(held.recipe);
  const { mode } = held;
  const title = { new: 'edit.titleNew', review: 'edit.titleReview', edit: 'edit.titleEdit' }[mode];

  const row = (i) => html`<li class="ing-row" data-id="${i.id}">
    <input name="amount" inputmode="decimal" autocomplete="off" aria-label="${t('edit.amount')}" placeholder="${t('edit.amount')}" value="${i.raw ?? shown(i.amount)}">
    <select name="unit" aria-label="${t('edit.unit')}">${options(Object.keys(UNITS), i.unit, (u) => t(`unit.${u}`, { n: 1 }))}</select>
    <button type="button" class="icon-btn" data-remove-ing aria-label="${t('edit.removeIngredient', { name: i.name })}">${icon('trash')}</button>
    <input name="name" autocomplete="off" aria-label="${t('edit.ingredient')}" placeholder="${t('edit.ingredient')}" value="${i.name}">
    <div class="ing-info">${info(i)}</div></li>`;
  const info = (i) => (!i.name.trim() ? '' : i.catalogueId ? html`<small><span lang="fi">${i.nameFi}</span> · ${t(`cat.${i.category}`)}</small>`
    : html`<small>${t('edit.unknown')}</small><div class="two"><input name="nameFi" autocomplete="off" lang="fi" aria-label="${t('edit.nameFi')}" placeholder="${t('edit.nameFi')}" value="${i.nameFi}"><select name="category" aria-label="${t('edit.category')}">${options(CATEGORIES, i.category, (c) => t(`cat.${c}`))}</select></div>`);
  const step = (s, n) => html`<li class="step-row"><textarea rows="2" aria-label="${t('edit.step', { n: n + 1 })}">${s}</textarea><button type="button" class="icon-btn" data-remove-step="${n}" aria-label="${t('edit.removeStep', { n: n + 1 })}">${icon('trash')}</button></li>`;
  const field = (name, label, value, attrs = '') => html`<label class="field"><span>${t(label)}</span><input name="${name}" autocomplete="off" value="${value ?? ''}" ${trusted(attrs)}></label>`;

  set(root, html`<header class="top"><button type="button" class="icon-btn" data-back aria-label="${t('common.back')}">${icon('back')}</button>${badge(r)}</header>
    <h1>${t(title)}</h1>
    ${mode === 'review' && html`<p class="notice">${r.source.type === 'import' ? t('edit.import', { site: new URL(r.source.url).hostname.replace(/^www\./, '') }) : t('edit.caption')}</p>`}
    <form id="form" novalidate>
      ${field('title', 'edit.name', r.title)}<p class="error" data-for="title" role="alert"></p>
      ${field('creator', 'edit.creator', r.creator.name, `placeholder="${t('edit.creatorHint')}"`)}
      ${field('url', 'edit.link', r.source.url, 'type="url" inputmode="url" placeholder="https://"')}<p class="error" data-for="url" role="alert"></p>
      <div class="two">${field('servings', 'edit.servings', r.servings, 'inputmode="numeric"')}${field('time', 'edit.time', r.timeMinutes, 'inputmode="numeric"')}</div>
      <section><h2>${t('recipe.ingredients')}</h2><ul id="ings"></ul><p class="error" data-for="ings" role="alert"></p><button type="button" class="btn small" id="addIng">${icon('plus')}${t('edit.addIngredient')}</button></section>
      <section><h2>${t('recipe.steps')}</h2><ol id="steps"></ol><button type="button" class="btn small" id="addStep">${icon('plus')}${t('edit.addStep')}</button></section>
      <section><h2>${t('edit.nutrition')}</h2><div class="four">${field('calories', 'edit.kcal', r.nutrition.calories, 'inputmode="decimal"')}${field('protein', 'edit.protein', r.nutrition.protein, 'inputmode="decimal"')}${field('carbs', 'edit.carbs', r.nutrition.carbs, 'inputmode="decimal"')}${field('fat', 'edit.fat', r.nutrition.fat, 'inputmode="decimal"')}</div>
        <button type="button" class="btn small" id="estimate">${t('edit.estimate')}</button><p class="hint" id="estNote" role="status"></p></section>
      <section><label class="field"><span>${t('edit.cuisine')}</span><select name="cuisine">${options(CUISINES, r.cuisine, (c) => t(`cuisine.${c}`))}</select></label>
        <h3>${t('edit.meals')}</h3>${choices('mealTypes', MEAL_TYPES.map((m) => [m, t(`meal.${m}`)]), r.mealTypes, { multi: true, label: t('edit.meals') })}
        <h3>${t('edit.diets')}</h3><div id="diets"></div><p class="hint">${t('edit.dietsHint')}</p></section>
      ${mode === 'edit' && html`<button type="button" class="btn danger wide" id="delete">${icon('trash')}${t('common.delete')}</button>`}
    </form>
    <div class="dock"><button type="submit" form="form" class="btn primary wide">${t('edit.save')}</button></div>`);
  const form = $('#form', root);
  const drawIngs = () => set($('#ings', root), r.ingredients.map(row).join(''));
  const drawSteps = () => set($('#steps', root), r.steps.map(step).join(''));
  const drawDiets = () => set($('#diets', root), choices('diets', DIETS.map((d) => [d, t(`diet.${d}`)]), r.diets, { multi: true, label: t('edit.diets') }));
  let dietsTouched = mode === 'edit', nutritionTouched = !r.nutrition.estimated || (mode === 'edit');
  // Any field may hold an estimate that no longer fits, so follow the ingredients until it is typed over.
  const estNote = (est) => { $('#estNote', root).textContent = est.counted ? t('edit.estimated', { counted: est.counted, total: est.total }) : t('edit.noEstimate'); };
  const estimate = () => {
    const est = estimateNutrition(filled(), r.servings);
    if (est.counted) for (const k of ['calories', 'protein', 'carbs', 'fat']) { form.elements[k].value = est[k]; r.nutrition[k] = est[k]; }
    r.nutrition.estimated = true;
    if (est.total) estNote(est);
  };
  const filled = () => r.ingredients.filter((i) => i.name.trim());

  /** Copy the form into `r`. */
  const read = () => {
    const f = form.elements;
    r.title = f.title.value.trim(); r.creator = { ...r.creator, name: f.creator.value.trim() };
    r.source = { ...r.source, url: f.url.value.trim() };
    r.servings = Math.min(50, Math.max(1, Math.round(num(f.servings.value) ?? 1)));
    r.timeMinutes = num(f.time.value) ? Math.round(num(f.time.value)) : null;
    r.cuisine = f.cuisine.value; r.mealTypes = picked(form, 'mealTypes'); r.diets = picked(form, 'diets');
    for (const k of ['calories', 'protein', 'carbs', 'fat']) r.nutrition[k] = num(f[k].value) == null ? null : Math.round(num(f[k].value));
    r.steps = $$('.step-row textarea', root).map((x) => x.value);
    r.ingredients = $$('.ing-row', root).map((li) => {
      const old = r.ingredients.find((i) => i.id === li.dataset.id);
      const get = (n) => $(`[name="${n}"]`, li)?.value;
      const raw = get('amount').trim();
      // Keep full precision when the text was not changed (1/3 is shown as 0.33).
      const same = raw === shown(old.amount) && !old.raw;
      const next = { ...old, amount: same ? old.amount : parseNumber(raw), unit: get('unit'), name: get('name') };
      if (!same && raw && next.amount == null) next.raw = raw; else delete next.raw;
      if (next.name !== old.name) {
        const m = matchIngredient(next.name);
        Object.assign(next, { catalogueId: m?.id ?? null, nameFi: m?.nameFi ?? '', category: m?.category ?? 'other' });
      } else if (!old.catalogueId && get('category')) { next.nameFi = get('nameFi'); next.category = get('category'); }
      return next;
    });
  };
  let saving;
  const autosave = () => { if (isDraft) { clearTimeout(saving); saving = setTimeout(() => { if (root.isConnected) store.setDraft({ mode, recipe: r }); }, 300); } };
  const follow = () => {
    if (!nutritionTouched) estimate();
    if (!dietsTouched) { r.diets = suggestDiets(filled()) ?? []; drawDiets(); }
  };

  drawIngs(); drawSteps(); drawDiets();
  if (filled().length && r.nutrition.estimated) estNote(estimateNutrition(filled(), r.servings));

  form.addEventListener('input', (e) => {
    const name = e.target.name;
    if (['calories', 'protein', 'carbs', 'fat'].includes(name)) { nutritionTouched = true; r.nutrition.estimated = false; $('#estNote', root).textContent = ''; }
    if (name === 'diets') dietsTouched = true;
    read();
    const li = e.target.closest('.ing-row');
    if (li) {
      if (name === 'name') set($('.ing-info', li), info(r.ingredients.find((i) => i.id === li.dataset.id)));
      li.classList.remove('bad');
    }
    const error = $(`.error[data-for="${li ? 'ings' : name}"]`, root);
    if (error) error.textContent = '';
    if (li || name === 'servings') follow();
    autosave();
  });
  root.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.matches('[data-back]')) return back(isDraft ? '#/import' : `#/recipe/${id}`);
    if (b.matches('[data-remove-ing]')) { read(); r.ingredients = r.ingredients.filter((i) => i.id !== b.closest('li').dataset.id); drawIngs(); follow(); autosave(); }
    if (b.matches('[data-remove-step]')) { read(); r.steps.splice(+b.dataset.removeStep, 1); drawSteps(); autosave(); }
    if (b.id === 'addIng') { read(); r.ingredients.push(ingredient()); drawIngs(); $('.ing-row:last-child [name="amount"]', root).focus(); autosave(); }
    if (b.id === 'addStep') { read(); r.steps.push(''); drawSteps(); $('.step-row:last-child textarea', root).focus(); autosave(); }
    if (b.id === 'estimate') { read(); nutritionTouched = false; estimate(); autosave(); }
    if (b.id === 'delete') {
      const kept = store.getSaved(id);
      store.removeRecipe(id);
      go('#/mine');
      toast(t('edit.deleted'), { label: t('common.undo'), run: () => { store.saveRecipe(kept); if (location.hash === '#/mine') window.dispatchEvent(new Event('hashchange')); } });
    }
  });
  form.onsubmit = async (e) => {
    e.preventDefault();
    read();
    const errors = {};
    if (!r.title) errors.title = 'title';
    if (r.source.url && !safeUrl(r.source.url)) errors.url = 'link';
    const bad = filled().filter((i) => i.raw);
    if (!filled().length) errors.ings = 'ingredients'; else if (bad.length) errors.ings = 'amount';
    $$('.error', root).forEach((el) => { const k = errors[el.dataset.for]; el.textContent = k ? t(`edit.err.${k}`) : ''; });
    $$('.ing-row', root).forEach((li) => li.classList.toggle('bad', bad.some((i) => i.id === li.dataset.id)));
    const first = Object.keys(errors)[0];
    if (first) {
      const target = form.elements[first] ?? $('.ing-row.bad input', root) ?? $('.ing-row input', root) ?? $('#addIng', root);
      target.focus(); target.scrollIntoView({ block: 'center' });
      return;
    }
    clearTimeout(saving);
    r.ingredients = filled(); r.steps = r.steps.map((s) => s.trim()).filter(Boolean);
    await store.saveRecipe(r);
    if (isDraft) await store.setDraft(null);
    toast(t('recipe.savedToast'));
    if (isDraft) go(`#/recipe/${r.id}`, { replace: true }); else back(`#/recipe/${id}`);
  };
}
