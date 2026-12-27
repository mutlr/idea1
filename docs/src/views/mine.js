import { html } from '../lib/html.js';
import { icon } from '../lib/icons.js';
import { t } from '../i18n/index.js';
import { matchesText } from '../lib/search.js';
import { CUISINES, DIETS, MEAL_TYPES, makeRecipe, ingredient } from '../lib/recipe.js';
import * as store from '../store.js';
import { go, back } from '../nav.js';
import { readText, showError } from './import.js';
import { $, set, card, empty } from '../ui.js';

const state = { group: 'cuisine', query: '' };
const GROUPS = {
  cuisine: [[...CUISINES], (r) => [r.cuisine]],
  meal: [[...MEAL_TYPES, 'ungrouped'], (r) => (r.mealTypes.length ? r.mealTypes : ['ungrouped'])],
  diet: [[...DIETS, 'ungrouped'], (r) => (r.diets.length ? r.diets : ['ungrouped'])],
};

export function mount(root) {
  const all = store.savedRecipes().sort((a, b) => (b.savedAt ?? '').localeCompare(a.savedAt ?? ''));
  const head = html`<header class="title-row"><h1>${t('mine.title')}</h1><a class="btn small primary" href="#/add">${icon('plus')}${t('mine.add')}</a></header>`;
  if (!all.length) {
    set(root, html`${head}${empty(t('mine.empty'), t('mine.emptyHint'), html`<a class="btn" href="#/discover">${t('recipe.toDiscover')}</a>`)}`);
    return;
  }
  set(root, html`${head}
    <form class="search" role="search"><input type="search" enterkeyhint="search" autocomplete="off" aria-label="${t('mine.search')}" placeholder="${t('mine.placeholder')}" value="${state.query}"><span class="icon-btn">${icon('discover')}</span></form>
    <div class="segment full" role="group" aria-label="${t('mine.group')}">${Object.keys(GROUPS).map((g) => html`<button type="button" data-group="${g}">${t(`mine.${g}`)}</button>`)}</div>
    <div id="groups"></div>`);
  const draw = () => {
    root.querySelectorAll('[data-group]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.group === state.group));
    const found = all.filter((r) => matchesText(r, state.query));
    const [order, of] = GROUPS[state.group];
    set($('#groups', root), found.length ? order.map((g) => [g, found.filter((r) => of(r).includes(g))]).filter(([, rs]) => rs.length).map(([g, rs]) => html`
      <section class="group"><h2>${g === 'ungrouped' ? t(`mine.ungrouped.${state.group}`) : t(`${state.group}.${g}`)} <small>${rs.length}</small></h2><ul class="grid">${rs.map((r) => card(r))}</ul></section>`).join('')
      : empty(t('mine.none', { q: state.query }), ''));
  };
  $('.segment', root).onclick = (e) => { const g = e.target.dataset.group; if (g) { state.group = g; draw(); } };
  $('.search input', root).oninput = (e) => { state.query = e.target.value; draw(); };
  $('.search', root).onsubmit = (e) => { e.preventDefault(); document.activeElement.blur(); };
  draw();
}

export function mountAdd(root) {
  set(root, html`<header class="top"><button type="button" class="icon-btn" data-back aria-label="${t('common.back')}">${icon('back')}</button></header><h1>${t('add.title')}</h1>
    <button type="button" class="option" id="type">${icon('edit')}<span><strong>${t('add.type')}</strong><small>${t('add.typeHint')}</small></span></button>
    <form id="paste" novalidate><h2>${t('add.paste')}</h2><p>${t('add.pasteHint')}</p>
      <label class="field"><span>${t('add.pasteLabel')}</span><textarea rows="10" placeholder="${t('import.captionPlaceholder')}"></textarea></label><p class="error" role="alert"></p>
      <button class="btn wide">${t('add.pasteGo')}</button></form>`);
  $('[data-back]', root).onclick = () => back('#/mine');
  $('#type', root).onclick = () => { store.setDraft({ mode: 'new', recipe: makeRecipe({ ingredients: [ingredient(), ingredient(), ingredient()], steps: [''] }) }); go('#/edit/draft'); };
  $('#paste', root).onsubmit = (e) => { e.preventDefault(); const a = $('textarea', root); showError($('.error', root), a, readText(a.value, '', 'manual')); };
}
