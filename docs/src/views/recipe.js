import { html } from '../lib/html.js';
import { icon } from '../lib/icons.js';
import { recipeArt } from '../lib/art.js';
import { t, ingredientNames } from '../i18n/index.js';
import { display, convertTemperatures } from '../lib/units.js';
import { recipeCost } from '../lib/prices.js';
import { addRecipe } from '../lib/shopping.js';
import { safeUrl } from '../lib/recipe.js';
import * as store from '../store.js';
import { library } from '../library.js';
import * as cloud from '../cloud.js';
import { go, back, listChanged } from '../nav.js';
import { $, set, badge, empty, euros, quantity, toast } from '../ui.js';

export function mount(root, id) {
  let r = store.getSaved(id) ?? library().find((x) => x.id === id);
  if (!r) {
    set(root, html`<header class="top"><button type="button" class="icon-btn" data-back aria-label="${t('common.back')}">${icon('back')}</button></header>${empty(t('recipe.missing'), t('recipe.missingHint'), html`<a class="btn" href="#/discover">${t('recipe.toDiscover')}</a>`)}`);
    $('[data-back]', root).onclick = () => back();
    return;
  }
  const own = r.source.type !== 'sample' && Boolean(store.getSaved(id));
  let servings = r.servings;
  const n = r.nutrition;
  const url = safeUrl(r.source.url);
  const price = recipeCost(store.prices(), r);
  const fact = (key, v, unit) => html`<div class="${key}"><dt>${t(`recipe.${key}`)}</dt><dd>${v ?? '–'}${v != null && unit && html`<small> ${unit}</small>`}</dd></div>`;
  const tags = [...(r.cuisine !== 'other' ? [t(`cuisine.${r.cuisine}`)] : []), ...r.mealTypes.map((m) => t(`meal.${m}`)), ...r.diets.map((d) => t(`diet.${d}`))];

  set(root, html`
    <div class="hero">${recipeArt(r)}<button type="button" class="icon-btn float" data-back aria-label="${t('common.back')}">${icon('back')}</button>
      ${own && html`<a class="icon-btn float right" href="#/edit/${r.id}" aria-label="${t('common.edit')}">${icon('edit')}</a>`}</div>
    <div class="body">
      <p class="eyebrow">${badge(r)}${r.timeMinutes && html`<span>${t('n.min', { n: r.timeMinutes })}</span>`}</p>
      <h1>${r.title}</h1>
      ${r.creator.name && html`<p class="by">${t('recipe.by', { name: r.creator.name })}${r.source.platform ? html` ${t('recipe.on', { platform: t(`platform.${r.source.platform}`) })}` : ''}</p>`}
      ${r.source.demo && html`<p class="notice">${t('recipe.demoNote')}</p>`}
      <dl class="facts">${fact('calories', n.calories, 'kcal')}${fact('protein', n.protein, 'g')}${fact('carbs', n.carbs, 'g')}${fact('fat', n.fat, 'g')}</dl>
      <p class="facts-note">${t(n.estimated ? 'recipe.estimated' : 'recipe.perServing')}</p>
      <div class="actions"><button type="button" class="btn" id="save"></button><button type="button" class="btn" id="open">${icon('open')}${t('recipe.open')}</button></div>
      ${own && cloud.member()?.editor && html`<button type="button" class="btn wide" id="publish">${icon('plus')}${t('library.add')}</button>`}
      ${tags.length > 0 && html`<p class="tags">${tags.map((x) => html`<span>${x}</span>`)}</p>`}
      <section><h2>${t('recipe.ingredients')}</h2>
        <div class="tools"><div class="stepper"><button type="button" class="icon-btn" id="less" aria-label="${t('recipe.fewer')}">${icon('minus')}</button><output id="serv"></output><button type="button" class="icon-btn" id="more" aria-label="${t('recipe.more')}">${icon('plus')}</button></div>
        <div class="segment" role="group" aria-label="${t('recipe.units')}"><button type="button" data-sys="metric">${t('recipe.metric')}</button><button type="button" data-sys="us">${t('recipe.us')}</button></div></div>
        <ul class="ings" id="ings"></ul>${price.count > 0 && html`<p class="cost"><strong>${t('price.recipe', { price: euros(price.perServing) })}</strong><small>${t('price.recipeCovers', { n: price.count, of: price.of })}${price.old && html`, ${t('price.recipeOld')}`}</small></p>`}</section>
      <section><h2>${t('recipe.steps')}</h2><ol class="steps" id="steps"></ol></section>
    </div>
    <div class="dock"><button type="button" class="btn primary wide" id="add" ${r.ingredients.length ? '' : html`disabled`}>${icon('list')}${t('recipe.add')}</button></div>`);

  const draw = () => {
    const system = store.settings().system;
    $('#serv', root).textContent = t('recipe.servings', { n: servings });
    $('#less', root).disabled = servings <= 1;
    $('#more', root).disabled = servings >= 50;
    root.querySelectorAll('[data-sys]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.sys === system));
    set($('#ings', root), r.ingredients.length ? r.ingredients.map((i) => {
      const q = display(i.amount == null ? null : (i.amount * servings) / r.servings, i.unit, system);
      const [name, second] = ingredientNames(i);
      return html`<li><span class="qty">${quantity(q)}</span><span>${name}${i.note && html`<span class="ing-note">, ${i.note}</span>`}${second && html`<small lang="fi">${second}</small>`}</span></li>`;
    }).join('') : html`<li>${t('recipe.noIngredients')}</li>`);
    set($('#steps', root), r.steps.length ? r.steps.map((s) => html`<li>${convertTemperatures(s, system)}</li>`).join('') : html`<li class="plain">${t('recipe.noSteps')}</li>`);
    const saved = Boolean(store.getSaved(r.id));
    set($('#save', root), html`${icon(saved ? 'saved' : 'mine')}${t(saved ? 'recipe.saved' : 'recipe.save')}`);
    $('#save', root).setAttribute('aria-pressed', saved);
  };
  $('[data-back]', root).onclick = () => back();
  $('#less', root).onclick = () => { servings--; draw(); };
  $('#more', root).onclick = () => { servings++; draw(); };
  $('.segment', root).onclick = (e) => { const s = e.target.dataset.sys; if (s) { store.setSetting('system', s); draw(); } };
  $('#save', root).onclick = () => {
    if (store.getSaved(r.id)) {
      const kept = store.getSaved(r.id);
      store.removeRecipe(r.id);
      toast(t('recipe.removedToast'), { label: t('common.undo'), run: () => { store.saveRecipe(kept); if (root.isConnected) draw(); else if (location.hash === '#/mine') window.dispatchEvent(new Event('hashchange')); } });
    } else { store.saveRecipe(r); toast(t('recipe.savedToast')); }
    draw();
  };
  $('#open', root).onclick = () => (url ? window.open(url, '_blank', 'noopener,noreferrer') : toast(t(r.source.type === 'sample' ? 'recipe.noOriginalSample' : 'recipe.noOriginal')));
  if ($('#publish', root)) $('#publish', root).onclick = async (e) => {
    const b = e.currentTarget;
    b.disabled = true;
    try { await cloud.addToLibrary(r); toast(t('library.added')); } catch (x) { console.warn(x); toast(t(`cloud.err.${x.reason === 'offline' ? 'offline' : 'failed'}`)); }
    b.disabled = false;
  };
  $('#add', root).onclick = () => {
    store.setShopping(addRecipe(store.shopping(), r, servings));
    listChanged();
    toast(t('recipe.addedToast', { n: t('recipe.servings', { n: servings }) }), { label: t('recipe.viewList'), run: () => go('#/list') });
  };
  draw();
}
