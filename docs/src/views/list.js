import { html, trusted } from '../lib/html.js';
import { icon } from '../lib/icons.js';
import { t, ingredientNames } from '../i18n/index.js';
import { CATEGORIES } from '../data/ingredients.js';
import { display, UNITS } from '../lib/units.js';
import { parseIngredientLine, parseNumber } from '../lib/parse.js';
import { addItem, editItem, toggle } from '../lib/shopping.js';
import { addPrice, CHAINS, cheapest, cost, isOld, packsNeeded, pricesFor, storeTotals } from '../lib/prices.js';
import * as store from '../store.js';
import { listChanged } from '../nav.js';
import { $, set, choices, empty, euros, picked, quantity, sheet, toast } from '../ui.js';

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
  const storeName = (p) => p.store || CHAINS[p.chain]?.name || t('price.other');
  const priceButton = (i, name) => {
    const best = cheapest(store.prices(), i);
    return html`<button type="button" class="price-btn" data-price="${i.id}" aria-label="${t('list.priceOf', { name })}">${best ? html`<b>${euros(best.buy)}</b><small>${storeName(best.p)}</small>` : t('list.addPrice')}</button>`;
  };
  const line = (i) => {
    const [name, second] = ingredientNames(i);
    const q = display(i.amount, i.unit, store.settings().system, { roundUp: true });
    return html`<li class="item ${i.checked ? 'done' : ''}"><label><input type="checkbox" data-id="${i.id}" ${i.checked ? trusted('checked') : ''}><span class="box">${icon('check')}</span>
      <span class="what"><span>${name}</span>${(second || i.recipes.length > 0) && html`<small>${second && html`<span lang="fi">${second}</span>`}</small>`}</span>
      <span class="qty">${quantity(q)}</span></label>
      ${i.checked ? '' : priceButton(i, name)}<button type="button" class="icon-btn" data-edit="${i.id}" aria-label="${t('list.editItem', { name })}">${icon('edit')}</button></li>`;
  };
  const totals = (items) => {
    const rows = storeTotals(store.prices(), items);
    return rows.length > 0 && html`<section class="totals"><h2>${t('price.totals')}</h2><ul>${rows.map((s) => html`<li><span>${storeName(s)}<small>${t('price.covers', { n: s.count, of: s.of })}${s.old && html`, ${t('price.recipeOld')}`}</small></span><b>${euros(s.total)}</b></li>`)}</ul><p class="hint">${t('price.totalsHint')}</p></section>`;
  };
  const draw = () => {
    const list = store.shopping(), left = list.filter((i) => !i.checked), done = list.filter((i) => i.checked);
    $('#left', root).textContent = list.length ? (left.length ? t('list.left', { n: left.length }) : t('list.done')) : '';
    set($('#items', root), list.length ? html`${CATEGORIES.map((c) => [c, left.filter((i) => i.category === c)]).filter(([, l]) => l.length).map(([c, l]) => html`<section class="aisle"><h2>${t(`cat.${c}`)}</h2><ul>${l.map(line)}</ul></section>`)}
      ${totals(left)}${done.length > 0 && html`<section class="aisle"><h2>${t('list.ticked')}</h2><ul>${done.map(line)}</ul></section>`}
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
    if (b?.dataset.price) openPrices(store.shopping().find((i) => i.id === b.dataset.price));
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
  const openPrices = (item) => {
    const [name] = ingredientNames(item), query = item.nameFi || item.name;
    const last = store.prices().at(-1);
    const own = () => {
      const rows = pricesFor(store.prices(), item);
      return rows.length ? html`<ul class="prices">${rows.map((p) => {
        const c = cost(item, p), packs = packsNeeded(item, p);
        return html`<li><span>${storeName(p)}<small>${t('price.pack', { price: euros(p.price), size: quantity(display(p.amount, p.unit)) })}</small>
          <small>${c ? packs != null && t('price.buy', { n: t('price.packs', { n: Math.round(c.buy / p.price) || 1 }), total: euros(c.buy) }) : t('price.unknown')}</small>
          ${isOld(p) && html`<small>${t('price.old', { date: new Date(p.date).toLocaleDateString('en-GB') })}</small>`}</span>
          <button type="button" class="icon-btn" data-del="${p.id}" aria-label="${t('price.delete', { store: storeName(p) })}">${icon('trash')}</button></li>`;
      })}</ul>` : html`<p class="hint">${t('price.none')}</p>`;
    };
    const unit = ['pcs', 'clove', 'slice', 'can', 'pack'].includes(item.unit) ? (item.unit === 'can' ? 'can' : 'pcs') : ['ml', 'dl', 'l', 'floz'].includes(item.unit) ? 'l' : 'g';
    sheet(t('list.priceOf', { name }), html`<form class="sheet-body" id="pf" novalidate><h3>${t('price.find')}</h3>
      <div class="stores">${Object.values(CHAINS).filter((c) => c.search).map((c) => html`<a class="btn small" href="${c.search(query)}" target="_blank" rel="noopener noreferrer">${c.name}</a>`)}</div><p class="hint">${t('price.findHint', { name: query })}</p>
      <h3>${t('price.yours')}</h3><div id="own">${own()}</div>
      <h3>${t('price.add')}</h3>${choices('chain', Object.entries(CHAINS).map(([k, c]) => [k, c.name ?? t('price.other')]), last?.chain ?? 'k', { label: t('price.chain') })}
      <label class="field"><span>${t('price.store')}</span><input name="store" autocomplete="off" placeholder="${t('price.storeHint')}" value="${last?.store ?? ''}"></label>
      <div class="two"><label class="field"><span>${t('price.price')}</span><input name="price" inputmode="decimal" autocomplete="off"></label>
      <div class="field"><span>${t('price.size')}</span><div class="two"><input name="amount" inputmode="decimal" autocomplete="off" aria-label="${t('price.size')}" value="${unit === 'pcs' || unit === 'can' || unit === 'l' ? 1 : ''}"><select name="unit" aria-label="${t('edit.unit')}">${['g', 'kg', 'ml', 'dl', 'l', 'pcs', 'can', 'pack'].map((u) => html`<option value="${u}" ${u === unit ? trusted('selected') : ''}>${t(`unit.${u}`, { n: 1 })}</option>`)}</select></div></div></div>
      <p class="error" role="alert"></p></form>
      <div class="sheet-foot"><button class="btn primary" form="pf">${t('price.save')}</button></div>`, (d) => {
      const f = $('#pf', d), number = (v) => { const n = Number(String(v).trim().replace(/€/g, '').replace(',', '.')); return n > 0 ? n : null; };
      // Prices belong to a store, so a store name typed for one chain must not follow to another.
      f.onchange = (e) => { if (e.target.name === 'chain') f.elements.store.value = store.prices().findLast((p) => p.chain === e.target.value)?.store ?? ''; };
      f.oninput = () => { $('.error', d).textContent = ''; };
      $('#own', d).onclick = (e) => {
        const b = e.target.closest('[data-del]');
        if (!b) return;
        store.setPrices(store.prices().filter((p) => p.id !== b.dataset.del));
        set($('#own', d), own()); draw();
      };
      f.onsubmit = (e) => {
        e.preventDefault();
        const x = f.elements, price = number(x.price.value), amount = number(x.amount.value);
        const bad = !price ? 'price' : !amount ? 'size' : null;
        $('.error', d).textContent = bad ? t(`price.err.${bad}`) : '';
        if (bad) return (bad === 'price' ? x.price : x.amount).focus();
        store.setPrices(addPrice(store.prices(), item, { chain: picked(f, 'chain')[0] ?? 'other', store: x.store.value.trim(), price, amount, unit: x.unit.value }));
        d.close(); draw(); toast(t('price.saved'));
      };
    });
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
