/**
 * Draws a picture for any recipe from its own ingredients: food on a white enamel
 * plate or bowl. No photos to license, and imported recipes get one too.
 */
import { byId } from '../data/ingredients.js';

export const COLOURS = { cloudberry: '#F3B43F', sky: '#9CCBE0', lingon: '#D4455A', spruce: '#2F7463', lilac: '#B9A9DC' };
const names = Object.keys(COLOURS);

function seeded(str) {
  let h = 2166136261;
  for (const ch of str) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; };
}
const o = (cx, cy, r, f, x = '') => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${f}" ${x}/>`;
const e = (cx, cy, rx, ry, f, x = '') => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${f}" ${x}/>`;
const p = (d, f, x = '') => `<path d="${d}" fill="${f}" ${x}/>`;
const line = (d, c, w) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const berry = (r, a, b) => o(0, 0, r, a) + o(-r * 0.3, -r * 0.3, r * 0.35, b);

/** Each piece is drawn around 0,0. n: how many, s: how far they spread. */
const PIECES = {
  salmon: { n: 1, big: 1, d: () => p('M-34-13Q-6-24 30-15Q39-10 36 2Q32 15 12 16Q-18 19-33 12Q-41 0-34-13Z', '#F08A5D') + line('M-22-15Q-15 0-23 13M-6-18Q2-1-7 15M11-17Q19-1 9 14', '#FBC3A3', 3.2) },
  chicken: { n: 4, s: 17, d: () => `<rect x="-19" y="-8" width="38" height="16" rx="8" fill="#DDA15C"/>` + line('M-10-6L-6 6M0-6L4 6M10-6L13 4', '#A66A2C', 2.6) },
  beef: { n: 6, s: 19, d: () => p('M-15-4Q-4-13 10-8Q19-4 15 5Q4 12-10 8Q-19 4-15-4Z', '#7B4030') + line('M-8-2Q2-6 9-1', '#A8604A', 2.4) },
  meatball: { n: 5, s: 21, d: () => o(0, 0, 12.5, '#94582F') + e(-3, -4, 5.5, 3.6, '#B87B4B') },
  tuna: { n: 5, s: 15, d: () => p('M-12-5L2-10L13-3L9 8L-7 9Z', '#D9A58F') + line('M-6-3L5 5', '#F0CDBD', 2.2) },
  egg: { n: 2, s: 18, d: () => e(0, 0, 17, 14, '#FFFFFF') + e(0, 1, 17, 13.5, 'none', 'stroke="#E3E7E4" stroke-width="1.4"') + o(1, 0, 7.6, '#F6A81C') + o(-1.5, -2.5, 2.2, '#FFD36B') },
  tofu: { n: 6, s: 20, d: () => `<rect x="-10" y="-10" width="20" height="20" rx="4" fill="#E9B872"/><rect x="-7.5" y="-8.5" width="15" height="13" rx="3" fill="#F8E3BC"/>` },
  cube: { n: 5, s: 17, d: () => `<rect x="-9" y="-8" width="18" height="16" rx="3" fill="#E8DDC2"/><rect x="-9" y="-8" width="18" height="12" rx="3" fill="#FFFBEF"/>` },
  potato: { n: 5, s: 21, d: () => e(0, 0, 14, 11, '#EFCB68') + e(-3, -3, 7, 4, '#F9E3A0') },
  cucumber: { n: 5, s: 19, d: () => o(0, 0, 12, '#3E8A4A') + o(0, 0, 10, '#DCF0C2') + [0, 72, 144, 216, 288].map((a) => `<ellipse cx="0" cy="-5" rx="1.3" ry="2.6" fill="#A8CF8A" transform="rotate(${a})"/>`).join('') },
  tomato: { n: 4, s: 17, d: () => o(0, 0, 11.5, '#D8342B') + o(0, 0, 8.6, '#EE6352') + e(-3.6, 0, 2, 4, '#F9B4A0') + e(3.6, 0, 2, 4, '#F9B4A0') },
  onion: { n: 3, s: 14, d: () => line('M-12 5A13 13 0 0 1 12 5', '#9C3E84', 3.2) + line('M-7 6A8 8 0 0 1 7 6', '#D9A2CB', 2.6) },
  carrot: { n: 4, s: 15, d: () => o(0, 0, 9, '#EE7D22') + o(0, 0, 5, '#F7A75B') },
  broccoli: { n: 4, s: 21, d: () => p('M-4 2L-6 15Q0 18 6 15L4 2Z', '#A9CC7A') + o(-8, -1, 8, '#3F8F45') + o(8, -1, 8, '#3F8F45') + o(0, -8, 9.5, '#4FA351') + o(-3, -10, 3, '#79C06E') + o(7, -4, 2.4, '#79C06E') },
  pepper: { n: 5, s: 17, d: () => line('M-11 4Q-3-8 11-3', '#D9291F', 6) + line('M-8 1Q-2-6 7-4', '#F47B68', 1.8) },
  leaf: { n: 5, s: 20, d: () => p('M0-17Q14-7 8 10Q0 20-8 10Q-14-7 0-17Z', '#5DAA4E') + line('M0-11V12M0-2L5-6M0 5L-5 1', '#A5D58D', 1.8) },
  herb: { n: 4, s: 26, d: () => line('M0 11V-10M0-7L-6-11M0-7L6-11M0 0L-7-4M0 0L7-4M0 6L-6 3M0 6L6 3', '#3C8C43', 2.3) },
  avocado: { n: 3, s: 12, d: () => p('M-15 6Q-9-13 9-10Q17-6 12 1Q-1-3-7 10Q-13 13-15 6Z', '#4F8A3C') + p('M-12 5Q-7-9 8-7Q13-5 10-2Q-3-4-9 8Z', '#DDE98F') },
  mushroom: { n: 4, s: 17, d: () => p('M-4 0H4L5 11Q0 14-5 11Z', '#E9DAC1') + p('M-13 1Q-12-12 0-12Q12-12 13 1Q0 6-13 1Z', '#C39B77') + e(-4, -6, 4, 2.4, '#DEC1A4') },
  lemon: { n: 2, s: 16, d: () => citrus('#F2C218', '#FCE88A') },
  lime: { n: 2, s: 15, d: () => citrus('#6FAE2E', '#DBF0A0') },
  bilberry: { n: 13, s: 24, d: () => berry(6.6, '#39457F', '#7C89C4') },
  raspberry: { n: 7, s: 22, d: () => o(0, 0, 8.5, '#C92A52') + [[-3, -3], [3, -3], [0, 2.4], [-4.6, 2], [4.6, 2]].map(([x, y]) => o(x, y, 2.3, '#EC7492')).join('') },
  lingonberry: { n: 12, s: 17, d: () => berry(4.8, '#C31B35', '#F07C8B') },
  corn: { n: 14, s: 17, d: () => `<rect x="-3.6" y="-4" width="7.2" height="8" rx="3" fill="#F9CB38"/>` },
  pea: { n: 11, s: 20, d: () => berry(4, '#5FA23F', '#A6D480') },
  blackbean: { n: 12, s: 17, d: () => e(0, 0, 6.2, 4.2, '#2B2233') + e(-1.6, -1.3, 2.2, 1, '#75678A') },
  whitebean: { n: 9, s: 21, d: () => e(0, 0, 8, 5.4, '#F2E2BE') + e(-2, -1.6, 3.4, 1.5, '#FFF8E6') },
  bread: { n: 2, s: 19, d: () => `<rect x="-24" y="-19" width="48" height="38" rx="9" fill="#5B3823"/><rect x="-20.5" y="-15.5" width="41" height="31" rx="6.5" fill="#8A5B3C"/>` + [[-10, -6], [6, -8], [12, 5], [-4, 7], [-14, 4]].map(([x, y]) => o(x, y, 1.6, '#C39670')).join('') },
  flatbread: { n: 2, s: 19, d: () => o(0, 0, 25, '#D9B277') + o(0, 0, 23, '#EBCB96') + [[-9, -8], [8, -4], [-2, 9], [12, 9]].map(([x, y]) => e(x, y, 3.6, 2.4, '#C08D4E')).join('') },
  crumb: { n: 12, s: 22, d: () => p('M-4-2L1-5L5 0L1 4L-4 3Z', '#A8713F') },
  banana: { n: 6, s: 21, d: () => o(0, 0, 10.5, '#F3D76B') + o(0, 0, 8.8, '#FFF3C4') + [0, 120, 240].map((a) => `<ellipse cx="0" cy="-3.2" rx="1" ry="1.9" fill="#C9A24A" transform="rotate(${a})"/>`).join('') },
  apple: { n: 4, s: 18, d: () => p('M-15 6Q-13-12 0-13Q13-12 15 6Q0 13-15 6Z', '#C93B33') + p('M-12.5 5.5Q-10.5-9 0-10Q10.5-9 12.5 5.5Q0 10.5-12.5 5.5Z', '#FBF0CF') + e(-2.4, 1, 1.4, 2.6, '#7A4A2A') + e(2.4, 1, 1.4, 2.6, '#7A4A2A') },
  prawn: { n: 5, s: 20, d: () => line('M-9 8A11 11 0 1 1 9 6', '#EF8A6A', 8.5) + line('M-9 8A11 11 0 1 1 9 6', '#F9BCA4', 3) + p('M8 4L17 5L12 13Z', '#D9603F') },
  strawberry: { n: 5, s: 20, d: () => p('M0 13Q-13 3-9-6Q0-11 9-6Q13 3 0 13Z', '#D8283A') + p('M-7-7Q0-13 7-7Q0-3-7-7Z', '#4F9A45') + [[-4, 0], [4, 0], [0, 5], [0, -2]].map(([x, y]) => o(x, y, 0.9, '#F9D98A')).join('') },
  beetroot: { n: 4, s: 17, d: () => o(0, 0, 11, '#7C1F4B') + o(0, 0, 7.6, '#A33468') + o(0, 0, 4, '#8C2656') },
  mango: { n: 6, s: 19, d: () => `<rect x="-9" y="-8" width="18" height="16" rx="4.5" fill="#F0941F"/><rect x="-7.5" y="-7.5" width="15" height="11" rx="3.5" fill="#FBC04D"/>` },
  edamame: { n: 7, s: 23, d: () => p('M-20 0Q-13-9-7-6Q0-9 7-6Q13-9 20 0Q13 9 7 6Q0 9-7 6Q-13 9-20 0Z', '#6FAF45') + [-10, 0, 10].map((x) => o(x, 0, 4.6, '#A9D67C')).join('') },
  burger: { n: 1, big: 1, d: () => `<rect x="-35" y="9" width="70" height="15" rx="7.5" fill="#D9964A"/><rect x="-37" y="-1" width="74" height="12" rx="6" fill="#6B3A28"/>` + p('M-38-2Q-30-10-20-4Q-10-11 0-4Q10-11 20-4Q30-10 38-2Q30 4 20 0Q10 5 0 0Q-10 5-20 0Q-30 4-38-2Z', '#67B04F') + p('M-35-6Q-33-33 0-33Q33-33 35-6Z', '#E5A557') + [[-16, -19], [-3, -26], [11, -21], [2, -15], [21, -13]].map(([x, y]) => e(x, y, 2.6, 1.6, '#FCEBC4')).join('') },
  pancake: { n: 1, big: 1, d: () => [16, 8, 0].map((y) => e(0, y + 3, 38, 24, '#B9732F') + e(0, y, 38, 24, '#EDBE74')).join('') + e(0, -1, 30, 18, '#D9984C') },
  brownie: { n: 4, s: 21, d: () => `<rect x="-15" y="-13" width="30" height="28" rx="3" fill="#3B2118"/><rect x="-15" y="-14" width="30" height="22" rx="3" fill="#6A402B"/>` + line('M-9-6L-3-2M3-8L9-4M-2 3L5 1', '#8F6147', 2) },
  ball: { n: 6, s: 25, d: () => o(0, 0, 12, '#5A3524') + e(-3, -4, 5, 3.4, '#83543B') + [[5, 3], [-5, 5], [2, -7], [7, -3], [-8, -1], [0, 6]].map(([x, y]) => e(x, y, 1.8, 0.9, '#F7EFE0')).join('') },
  pizza: { n: 1, big: 1, d: () => o(0, 0, 45, '#D9984C') + o(0, 0, 39, '#CB4630') + o(0, 0, 36, '#F6D27A') },
  nut: { n: 5, s: 20, d: () => p('M-8 0Q-2-7 8 0Q-2 7-8 0Z', '#B4763C') + line('M-4 0H4', '#E0B07C', 1.3) },
};
function citrus(rind, flesh) {
  return o(0, 0, 13, rind) + o(0, 0, 10.6, '#FFFDEB') + [0, 60, 120, 180, 240, 300].map((a) => `<path d="M0-1.6L-3.9-8.4Q0-10.6 3.9-8.4Z" fill="${flesh}" transform="rotate(${a})"/>`).join('');
}
const SAUCES = [ // what fills the bowl, first match wins
  [['red-lentils'], '#E8982F'], [['crushed-tomatoes', 'salsa'], '#C9432B'], [['raspberries'], '#F3AEC0'],
  [['quark', 'skyr', 'greek-yogurt'], '#FBFAF4'], [['cream', 'coconut-milk'], '#F7E9C9'], [['gochujang'], '#C4482E'],
];

/** Dishes with a shape of their own, known by their title. The foods in `hide` are baked in, so they are not drawn. */
const BAKED = ['egg', 'crumb', 'flatbread', 'bread', 'meatball', 'beef', 'rice', 'pasta', 'cube'];
const DISHES = [
  [/burger(?! bowl)/i, 'burger', BAKED], [/pancake|pannukak|lettu|crêpe|crepe/i, 'pancake', BAKED], [/pizza/i, 'pizza', ['flatbread', 'bread', 'cube']],
  [/brownie|traybake bar|blondie/i, 'brownie', [...BAKED, 'blackbean', 'whitebean', 'nut']], [/\b(?:bites|energy balls?|protein balls?|truffles)\b/i, 'ball', [...BAKED, 'nut']],
];
const isBread = (a) => a === 'bread' || a === 'flatbread';

/** A small round picture of one food, for browsing. */
export function foodArt(piece, colour) {
  let inside = '';
  if (piece === 'rice') {
    const rnd = seeded('rice');
    for (let k = 0; k < 60; k++) inside += `<ellipse cx="0" cy="0" rx="4.6" ry="1.9" fill="${k % 3 ? '#FFFDF4' : '#EDE4C8'}" transform="translate(${(rnd() * 56 - 28).toFixed(1)} ${(rnd() * 40 - 18).toFixed(1)}) rotate(${(rnd() * 180) | 0})"/>`;
  } else if (piece === 'pasta') {
    for (let k = 0; k < 8; k++) inside += `<circle r="${6 + k * 3.4}" fill="none" stroke="${k % 2 ? '#FBE0A2' : '#EDC36F'}" stroke-width="3.8" stroke-linecap="round" stroke-dasharray="${20 + k * 14} ${5 + k * 2}" transform="rotate(${k * 67})"/>`;
  } else {
    const { n, s = 0, d } = PIECES[piece];
    const count = Math.min(n, 9), spread = count === 1 ? 0 : Math.max(s, 15);
    for (let j = 0; j < count; j++) {
      const r = spread * Math.sqrt((j + 0.5) / count), a = j * 2.4 + 0.6;
      inside += `<g transform="translate(${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}) rotate(${piece === 'bread' ? -12 + j * 20 : (j * 47) % 70 - 30})">${d()}</g>`;
    }
  }
  return `<svg viewBox="-42 -42 84 84"><circle r="42" fill="${COLOURS[colour]}"/>${inside}</svg>`;
}

const drawn = new WeakMap();
export function recipeArt(recipe) {
  if (!drawn.has(recipe)) drawn.set(recipe, draw(recipe));
  return drawn.get(recipe);
}
function draw(recipe) {
  const rnd = seeded(recipe.title + recipe.id.slice(0, 14));
  const bg = COLOURS[recipe.colour] ?? COLOURS[names[Math.floor(seeded(recipe.title || 'x')() * names.length)]];
  const ids = recipe.ingredients.map((x) => x.catalogueId);
  const dish = DISHES.find(([title]) => title.test(recipe.title));
  const arts = [...new Set([dish?.[1], ...recipe.ingredients.map((x) => byId.get(x.catalogueId)?.art)])].filter((a) => a && !dish?.[2].includes(a));
  const grain = arts.includes('rice') ? 'rice' : arts.includes('pasta') ? 'pasta' : null;
  const sweet = recipe.mealTypes.includes('dessert') || ids.includes('bilberries') || ids.includes('raspberries');
  // An egg mixed into meatballs should not appear as a boiled one.
  const solid = arts.filter((a) => PIECES[a] && !(a === 'egg' && arts.includes('meatball')));
  const wet = ids.some((x) => ['crushed-tomatoes', 'coconut-milk', 'raspberries', 'quark'].includes(x));
  const sauce = wet ? SAUCES.find(([k]) => k.some((x) => ids.includes(x)))?.[1] : null;
  let inside = '';
  if (sauce && !(grain && !ids.includes('crushed-tomatoes'))) {
    inside += o(100, 100, 66, sauce) + line('M58 92Q78 66 106 74T146 104Q132 140 96 134', 'rgba(255,255,255,.34)', 7);
  }
  if (grain === 'rice') {
    inside += o(100, 100, 64, '#FDFAEE');
    for (let k = 0; k < 90; k++) {
      const a = rnd() * 6.28, r = Math.sqrt(rnd()) * 59, x = (100 + Math.cos(a) * r).toFixed(1), y = (100 + Math.sin(a) * r).toFixed(1);
      inside += `<ellipse cx="${x}" cy="${y}" rx="4.2" ry="1.6" fill="#E9E1C8" transform="rotate(${(rnd() * 180) | 0} ${x} ${y})"/>`;
    }
  }
  if (grain === 'pasta') for (let k = 0; k < 15; k++) {
    const r = 14 + k * 3.1, a = rnd() * 360;
    inside += `<circle cx="${100 + (rnd() * 8 - 4)}" cy="${100 + (rnd() * 8 - 4)}" r="${r}" fill="none" stroke="${k % 2 ? '#E2B667' : '#CE9A49'}" stroke-width="4.6" stroke-linecap="round" stroke-dasharray="${r * 3.6} ${r * 1.3}" transform="rotate(${a} 100 100)"/>`;
  }
  // Bread lies underneath, main pieces in the middle ring, small garnish last.
  const order = ['pizza', 'pancake', 'bread', 'flatbread', 'leaf', 'potato', 'broccoli', 'whitebean', 'blackbean', 'corn', 'cucumber', 'chicken', 'beef', 'meatball', 'tofu', 'tuna', 'cube', 'salmon', 'brownie', 'ball', 'burger'];
  const groups = solid.sort((a, b) => (order.indexOf(a) + 1 || 90) - (order.indexOf(b) + 1 || 90)).slice(0, 7);
  const start = rnd() * 6.28;
  groups.forEach((a, k) => {
    const { n, s = 0, big, d } = PIECES[a];
    const flat = sweet || isBread(a) || a === 'herb' || a === 'pancake' || a === 'pizza' || groups.length === 1;
    const ang = start + (k / groups.length) * 6.28;
    const dist = flat ? (isBread(a) ? 0 : 6) : big ? 14 : 38;
    const cx = 100 + Math.cos(ang) * dist, cy = 100 + Math.sin(ang) * dist;
    const spread = flat ? Math.max(s * 1.7, 24) : s, turn = rnd() * 6.28;
    for (let j = 0; j < n; j++) {
      const t = turn + j * 2.4, r = n === 1 ? 0 : spread * Math.sqrt((j + 0.6) / n) * 1.12;
      let x = cx + Math.cos(t) * r, y = cy + Math.sin(t) * r;
      const far = Math.hypot(x - 100, y - 100), lim = big ? 30 : isBread(a) ? 26 : 54;
      if (far > lim) { x = 100 + ((x - 100) * lim) / far; y = 100 + ((y - 100) * lim) / far; }
      const rot = isBread(a) ? -14 + j * 22 : big ? -24 + rnd() * 20 : rnd() * 360;
      const shade = `<g opacity=".16" transform="translate(1.5 3) rotate(${rot.toFixed(0)})">`;
      const body = d();
      inside += `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})">${n < 8 ? shade + body.replace(/(fill|stroke)="(?!none)[^"]+"/g, '$1="#000"') + '</g>' : ''}<g transform="rotate(${rot.toFixed(0)})">${body}</g></g>`;
    }
  });
  return `<svg viewBox="0 0 200 200" preserveAspectRatio="xMidYMid slice"><rect x="-200" y="-200" width="600" height="600" fill="${bg}"/>${e(103, 111, 86, 84, 'rgba(10,30,28,.17)')}${o(100, 100, 86, '#FFFFFF')}${o(100, 100, 84.4, 'none', 'stroke="#1D3F6E" stroke-width="3.2"')}${o(100, 100, 69, '#E9EEF0')}${o(100, 101.5, 67.5, '#F7F9F9')}${inside}</svg>`;
}
