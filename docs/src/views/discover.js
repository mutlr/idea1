import { html } from '../lib/html.js';
import { icon, logo } from '../lib/icons.js';
import { t } from '../i18n/index.js';
import { library } from '../library.js';
import { normalise } from '../data/ingredients.js';
import { FOODS, foodsIn } from '../data/foods.js';
import { foodArt } from '../lib/art.js';
import { searchRecipes, emptyFilters } from '../lib/search.js';
import { CUISINES, DIETS, MEAL_TYPES } from '../lib/recipe.js';
import { $, set, card, choices, picked, empty, sheet } from '../ui.js';

// Kept outside mount so coming back from a recipe restores the search.
const state = { query: '', filters: emptyFilters(), sort: 'protein' };

const labels = {
  minProtein: (v) => t('chip.minProtein', { v }), maxCalories: (v) => t('chip.maxCalories', { v }), minCalories: (v) => t('chip.minCalories', { v }), maxCarbs: (v) => t('chip.maxCarbs', { v }), maxTime: (v) => t('chip.maxTime', { v }),
  exclude: (v) => t('chip.exclude', { v }), ingredients: (v) => t('chip.ingredient', { v }), word: (v) => t('chip.word', { v }), sort: (v) => t('chip.sort', { v: t(`sort.${v}`).toLowerCase() }),
  meal: (v) => t(`meal.${v}`), meals: (v) => t(`meal.${v}`), cuisine: (v) => t(`cuisine.${v}`), cuisines: (v) => t(`cuisine.${v}`), diet: (v) => t(`diet.${v}`), diets: (v) => t(`diet.${v}`),
};
// Meals and foods show their own state in the browse rows, so they need no chip.
const filterChips = (f) => Object.entries(f).filter(([key]) => key !== 'meals' && key !== 'foods').flatMap(([key, v]) => (Array.isArray(v) ? v.map((x) => ({ key, value: x })) : v == null ? [] : [{ key, value: v }]));

export function mount(root) {
  set(root, html`
    <header class="top"><span class="brand">${logo}${t('app.name')}</span><span class="top-end"><button type="button" class="btn small install" data-install>${t('app.install')}</button><a class="icon-btn" href="#/account" aria-label="${t('account.title')}">${icon('user')}</a></span></header>
    <h1>${t('discover.title')}</h1>
    <form class="search" role="search"><input type="search" enterkeyhint="search" autocomplete="off" aria-label="${t('discover.search')}" placeholder="${t('discover.placeholder')}" value="${state.query}"><button class="icon-btn" aria-label="${t('discover.search')}">${icon('discover')}</button></form>
    <a class="ask" href="#/ai">${icon('spark')}<span>${t('ai.entry')}</span><b>${t('ai.plus')}</b></a>
    <div class="row meals" role="group" aria-label="${t('browse.meals')}"><button type="button" data-meal="">${t('browse.all')}</button>${MEAL_TYPES.map((m) => html`<button type="button" data-meal="${m}">${t(`meal.${m}`)}</button>`)}</div>
    <h2 class="row-title">${t('browse.foods')}</h2>
    <div class="row foods" role="group" aria-label="${t('browse.foods')}"></div>
    <div class="bar"><button type="button" class="btn small" id="filters">${icon('filter')}${t('discover.filters')}<b></b></button>
      <label class="select"><span class="sr">${t('discover.sort')}</span><select id="sort">${['protein', 'calories', 'time'].map((s) => html`<option value="${s}">${t(`sort.${s}`)}</option>`)}</select></label></div>
    <div class="active" id="active"></div>
    <p class="result-count" id="n" role="status"></p>
    <ul class="grid" id="grid"></ul>
    <p class="note" id="note">${t('discover.sampleNote')}</p>`);
  const input = $('.search input', root), sort = $('#sort', root);

  // The foods on offer follow the library, which can grow while this screen is open.
  const drawFoods = () => set($('.foods', root), FOODS.filter((x) => library().some((r) => foodsIn(r).includes(x.id))).map((x) => html`<button type="button" data-food="${x.id}"><span>${foodArt(x.art, x.colour)}<i>${icon('check')}</i></span>${t(`food.${x.id}`)}</button>`).join(''));
  const update = () => {
    const { results, constraints, words, sort: by } = searchRecipes(library(), state.query, state.filters, state.sort);
    sort.value = by;
    const chips = [...constraints.filter((c) => c.key !== 'sort').map((c) => ({ ...c, from: 'query' })), ...words.map((w) => ({ key: 'word', value: w, text: w, from: 'query' })), ...filterChips(state.filters)];
    set($('#active', root), html`${chips.map((c, i) => html`<button type="button" class="chip" data-i="${i}" aria-label="${t('discover.remove', { label: labels[c.key](c.value) })}">${labels[c.key](c.value)}${icon('close')}</button>`)}`);
    $('#active', root).onclick = (e) => { const b = e.target.closest('[data-i]'); if (b) remove(chips[b.dataset.i]); };
    const n = filterChips(state.filters).length;
    $('#filters b', root).textContent = n || '';
    const { meals, foods } = state.filters;
    root.querySelectorAll('[data-meal]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.meal ? meals.includes(b.dataset.meal) : !meals.length));
    root.querySelectorAll('[data-food]').forEach((b) => b.setAttribute('aria-pressed', foods.includes(b.dataset.food)));
    $('#n', root).textContent = t('n.recipes', { n: results.length });
    set($('#grid', root), results.map((r) => card(r)).join(''));
    $('#note', root).hidden = !results.some((r) => r.source.type === 'sample');
    $('.empty', root)?.remove();
    if (!results.length) {
      $('#grid', root).insertAdjacentHTML('afterend', empty(t('discover.none'), t('discover.noneHint'), html`<button type="button" class="btn" data-reset>${t('discover.reset')}</button>`));
      $('[data-reset]', root).onclick = () => { state.query = input.value = ''; state.filters = emptyFilters(); update(); };
    }
  };
  const remove = (c) => {
    if (c.from !== 'query') {
      const v = state.filters[c.key];
      state.filters = { ...state.filters, [c.key]: Array.isArray(v) ? v.filter((x) => x !== c.value) : null };
    } else if (c.key === 'word') {
      // Words were normalised ("tomatoes" -> "tomato"), so compare them the same way.
      state.query = state.query.split(/\s+/).filter((w) => !normalise(w).split(' ').includes(c.value)).join(' ');
    } else state.query = state.query.replace(c.text, ' ').replace(/\s+/g, ' ').trim();
    input.value = state.query;
    update();
  };

  input.oninput = () => { state.query = input.value; update(); };
  $('.search', root).onsubmit = (e) => { e.preventDefault(); input.blur(); };
  const flip = (key, value) => {
    const v = state.filters[key];
    state.filters = { ...state.filters, [key]: !value ? [] : v.includes(value) ? v.filter((x) => x !== value) : [...v, value] };
    update();
  };
  $('.meals', root).onclick = (e) => { const b = e.target.closest('[data-meal]'); if (b) flip('meals', b.dataset.meal); };
  $('.foods', root).onclick = (e) => { const b = e.target.closest('[data-food]'); if (b) flip('foods', b.dataset.food); };
  sort.onchange = () => {
    // Choosing a sort by hand overrides one written in the search.
    searchRecipes([], state.query, state.filters).constraints.filter((c) => c.key === 'sort').forEach((c) => remove({ ...c, from: 'query' }));
    state.sort = sort.value; update();
  };
  $('#filters', root).onclick = () => openFilters(update);
  root.addEventListener('library', () => { drawFoods(); update(); });
  drawFoods();
  update();
}

function openFilters(done) {
  let f = structuredClone(state.filters);
  const inLibrary = CUISINES.filter((c) => library().some((r) => r.cuisine === c));
  const any = ['', t('common.any')];
  const nums = (key, values, label) => choices(key, [any, ...values.map((v) => [v, label(v)])], f[key], { label: t(`filter.${{ minProtein: 'protein', maxCalories: 'calories', maxTime: 'time' }[key]}`) });
  const body = () => html`<form class="sheet-body">
    <h3>${t('filter.protein')}</h3>${nums('minProtein', [20, 30, 40, 50], (v) => `${v} g`)}
    <h3>${t('filter.calories')}</h3>${nums('maxCalories', [300, 400, 500, 600], (v) => t('n.kcal', { n: v }))}
    <h3>${t('filter.time')}</h3>${nums('maxTime', [10, 20, 30, 45], (v) => t('n.min', { n: v }))}
    <h3>${t('filter.meal')}</h3>${choices('meals', MEAL_TYPES.map((m) => [m, t(`meal.${m}`)]), f.meals, { multi: true, label: t('filter.meal') })}
    <h3>${t('filter.diet')}</h3>${choices('diets', DIETS.map((d) => [d, t(`diet.${d}`)]), f.diets, { multi: true, label: t('filter.diet') })}
    <h3>${t('filter.cuisine')}</h3>${choices('cuisines', inLibrary.map((c) => [c, t(`cuisine.${c}`)]), f.cuisines, { multi: true, label: t('filter.cuisine') })}
    <h3><label for="fi">${t('filter.ingredient')}</label></h3>
    <div class="inline"><input id="fi" autocomplete="off" enterkeyhint="done" placeholder="${t('filter.ingredientPlaceholder')}"><button type="button" class="btn small" id="fadd">${t('filter.add')}</button></div>
    <div class="active" id="fchips"></div>
  </form><div class="sheet-foot"><button type="button" class="btn quiet" id="fclear">${t('filter.clear')}</button><button type="button" class="btn primary" id="fshow"></button></div>`;
  sheet(t('filter.title'), body(), (d) => {
    const form = $('form', d), input = $('#fi', d);
    const read = () => {
      const num = (k) => Number(picked(form, k)[0]) || null;
      f = { ...f, minProtein: num('minProtein'), maxCalories: num('maxCalories'), maxTime: num('maxTime'), meals: picked(form, 'meals'), diets: picked(form, 'diets'), cuisines: picked(form, 'cuisines') };
    };
    const show = () => {
      const pending = input.value.trim() ? { ...f, ingredients: [...f.ingredients, input.value] } : f;
      $('#fshow', d).textContent = t('filter.show', { n: searchRecipes(library(), state.query, pending, state.sort).results.length });
      set($('#fchips', d), html`${f.ingredients.map((x, i) => html`<button type="button" class="chip" data-i="${i}" aria-label="${t('discover.remove', { label: x })}">${x}${icon('close')}</button>`)}`);
    };
    const add = () => {
      const v = input.value.trim();
      const name = v.toLowerCase();
      if (name && !f.ingredients.includes(name)) f = { ...f, ingredients: [...f.ingredients, name] };
      input.value = ''; show();
    };
    form.onchange = (e) => { if (e.target !== input) { read(); show(); } };
    input.oninput = show;
    form.onsubmit = (e) => { e.preventDefault(); add(); };
    $('#fadd', d).onclick = add;
    $('#fchips', d).onclick = (e) => { const b = e.target.closest('[data-i]'); if (b) { f = { ...f, ingredients: f.ingredients.filter((_, i) => i !== +b.dataset.i) }; show(); } };
    $('#fclear', d).onclick = () => { f = emptyFilters(); form.reset(); form.querySelectorAll('input').forEach((i) => { if (i.type !== 'text') i.checked = i.type === 'radio' && i.value === ''; }); input.value = ''; show(); };
    $('#fshow', d).onclick = () => { add(); state.filters = f; done(); d.close(); };
    show();
  });
}
