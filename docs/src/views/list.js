import { html, trusted } from '../lib/html.js';
import { icon } from '../lib/icons.js';
import { t, ingredientNames } from '../i18n/index.js';
import { CATEGORIES } from '../data/ingredients.js';
import { display, UNITS } from '../lib/units.js';
import { parseIngredientLine, parseNumber } from '../lib/parse.js';
import { addItem, editItem, toggle } from '../lib/shopping.js';
import * as store from '../store.js';
import { listChanged } from '../nav.js';
import { $, set, empty, quantity, sheet, toast } from '../ui.js';

export function mount(root) {
  set(root, html`<header class="title-row"><h1>${t('list.title')}</h1><p id="left" role="status"></p></header>
    <form class="inline" id="add"><input autocomplete="off" enterkeyhint="done" aria-label="${t('list.addLabel')}" placeholder="${t('list.placeholder')}"><button class="btn primary">${t('list.add')}</button></form>
    <div id="items"></div>`);
  const change = (next) => { store.setShopping(next); listChanged(); draw(); };
  const undoable = (next, message) => {
    const before = store.shopping();
    change(next);
    toast(message, { label: t('common.undo'), run: () => { store.setShopping(before); listChanged(); if (root.isConnected) draw(); else if (location.hash === '#/list') window.dispatchEvent(new Event('hashchange')); } });
  };
  const line = (i) => {
    const [name, second] = ingredientNames(i);
    const q = display(i.amount, i.unit, store.settings().system, { roundUp: true });
    return html`<li class="item ${i.checked ? 'done' : ''}"><label><input type="checkbox" data-id="${i.id}" ${i.checked ? trusted('checked') : ''}><span class="box">${icon('check')}</span>
      <span class="what"><span>${name}</span>${(second || i.recipes.length > 0) && html`<small>${second && html`<span lang="fi">${second}</span>`}</small>`}</span>
      <span class="qty">${quantity(q)}</span></label>
      <button type="button" class="icon-btn" data-edit="${i.id}" aria-label="${t('list.editItem', { name })}">${icon('edit')}</button></li>`;
  };
  const draw = () => {
    const list = store.shopping(), left = list.filter((i) => !i.checked), done = list.filter((i) => i.checked);
    $('#left', root).textContent = list.length ? (left.length ? t('list.left', { n: left.length }) : t('list.done')) : '';
    set($('#items', root), list.length ? html`${CATEGORIES.map((c) => [c, left.filter((i) => i.category === c)]).filter(([, l]) => l.length).map(([c, l]) => html`<section class="aisle"><h2>${t(`cat.${c}`)}</h2><ul>${l.map(line)}</ul></section>`)}
      ${done.length > 0 && html`<section class="aisle"><h2>${t('list.ticked')}</h2><ul>${done.map(line)}</ul></section>`}
      <div class="actions">${done.length > 0 && html`<button type="button" class="btn small" id="clearDone">${t('list.clearTicked')}</button>`}<button type="button" class="btn small quiet" id="clearAll">${t('list.clearAll')}</button></div>`
      : empty(t('list.empty'), t('list.emptyHint')));
  };
  root.addEventListener('change', (e) => {
    const { id } = e.target.dataset;
    if (!id) return;
    change(toggle(store.shopping(), id));
    root.querySelector(`[data-id="${id}"]`)?.focus();
  });
  root.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b?.dataset.edit) openEdit(store.shopping().find((i) => i.id === b.dataset.edit));
    if (b?.id === 'clearDone') undoable(store.shopping().filter((i) => !i.checked), t('list.cleared'));
    if (b?.id === 'clearAll') undoable([], t('list.cleared'));
  });
  $('#add', root).onsubmit = (e) => {
    e.preventDefault();
    const input = $('#add input', root);
    if (!input.value.trim()) return input.focus();
    const { catalogueId, name, nameFi, amount, unit, category } = parseIngredientLine(input.value);
    const before = store.shopping().length;
    change(addItem(store.shopping(), { catalogueId, name: name || input.value.trim(), nameFi, amount, unit, category }));
    if (store.shopping().length === before) toast(t('list.combined'));
    input.value = '';
  };
  const openEdit = (item) => {
    const opt = (l, sel, label) => l.map((o) => html`<option value="${o}" ${o === sel ? trusted('selected') : ''}>${label(o)}</option>`);
    const start = item.amount == null ? '' : String(Math.round(item.amount * 100) / 100);
    sheet(t('list.editTitle'), html`<form class="sheet-body" id="ef"><label class="field"><span>${t('edit.ingredient')}</span><input name="name" autocomplete="off" value="${item.name}"></label>
      <div class="two"><label class="field"><span>${t('edit.amount')}</span><input name="amount" inputmode="decimal" autocomplete="off" value="${start}"></label>
      <label class="field"><span>${t('edit.unit')}</span><select name="unit">${opt(Object.keys(UNITS), item.unit, (u) => t(`unit.${u}`, { n: 1 }))}</select></label></div>
      <label class="field"><span>${t('edit.category')}</span><select name="category">${opt(CATEGORIES, item.category, (c) => t(`cat.${c}`))}</select></label><p class="error" role="alert"></p></form>
      <div class="sheet-foot"><button type="button" class="btn danger" id="del">${t('common.delete')}</button><button class="btn primary" form="ef">${t('common.save')}</button></div>`, (d) => {
      $('#del', d).onclick = () => { d.close(); undoable(store.shopping().filter((i) => i.id !== item.id), t('list.deleted', { name: item.name })); };
      $('#ef', d).onsubmit = (e) => {
        e.preventDefault();
        const f = e.target.elements, raw = f.amount.value.trim();
        const amount = raw === start ? item.amount : parseNumber(raw);
        if (raw && amount == null) { $('.error', d).textContent = t('edit.err.amount'); return f.amount.focus(); }
        const before = store.shopping().length;
        const name = f.name.value.trim() || item.name;
        change(editItem(store.shopping(), item.id, { name, amount, unit: f.unit.value, category: f.category.value }));
        d.close();
        if (store.shopping().length < before) toast(t('list.combined'));
      };
    });
  };
  draw();
}
