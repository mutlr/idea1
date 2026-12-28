/** Units are stored as entered and converted only for display, so nothing is lost by switching. */
export const UNITS = {
  g: { family: 'mass', base: 1 }, kg: { family: 'mass', base: 1000 },
  oz: { family: 'mass', base: 28.35 }, lb: { family: 'mass', base: 453.6 },
  ml: { family: 'volume', base: 1 }, dl: { family: 'volume', base: 100 }, l: { family: 'volume', base: 1000 },
  tsp: { family: 'volume', base: 5 }, tbsp: { family: 'volume', base: 15 },
  cup: { family: 'volume', base: 240 }, floz: { family: 'volume', base: 29.57 },
  pcs: { family: 'pcs', base: 1 }, clove: { family: 'clove', base: 1 }, slice: { family: 'slice', base: 1 },
  can: { family: 'can', base: 1 }, pack: { family: 'pack', base: 1 }, pinch: { family: 'pinch', base: 1 },
};
const ALIASES = {
  g: 'g gr gram grams gramme grammes', kg: 'kg kilo kilos kilogram kilograms', oz: 'oz ounce ounces', lb: 'lb lbs pound pounds',
  ml: 'ml millilitre millilitres milliliter milliliters', dl: 'dl decilitre decilitres deciliter deciliters', l: 'l litre litres liter liters',
  tsp: 'tsp tsps teaspoon teaspoons tl', tbsp: 'tbsp tbsps tbs tablespoon tablespoons rkl', cup: 'cup cups', floz: 'floz',
  pcs: 'pcs pc piece pieces kpl', clove: 'clove cloves kynsi kynttä', slice: 'slice slices viipale viipaletta siivu siivua',
  can: 'can cans tin tins prk tlk purkki purkkia tölkki tölkkiä', pack: 'pack packs packet packets package packages pkt block blocks bunch pot pkt pss pussi pussia paketti pakettia ruukku punt puntti nippu', pinch: 'pinch pinches ripaus',
};
const lookup = new Map(Object.entries(ALIASES).flatMap(([u, s]) => s.split(' ').map((a) => [a, u])));
export const parseUnit = (w) => lookup.get(String(w).toLowerCase().replace(/\.$/, '')) ?? null;

/** Grams for an amount, or null when it cannot be known. */
export function toGrams(amount, unit, item) {
  const u = UNITS[unit];
  if (amount == null || !u) return null;
  if (u.family === 'mass') return amount * u.base;
  if (u.family === 'volume') return item ? amount * u.base * item.density : null;
  if (unit === 'pinch') return amount * 0.4;
  const each = item?.units[unit];
  return each ? amount * each : null;
}

const GLYPH = { 0: '', 0.25: '¼', 0.33: '⅓', 0.5: '½', 0.67: '⅔', 0.75: '¾' };
/** Round to a kitchen fraction. Never rounds something down to nothing. */
function fraction(n, thirds = false) {
  const steps = thirds ? [0, 0.25, 0.33, 0.5, 0.67, 0.75, 1] : [0, 0.25, 0.5, 0.75, 1];
  let whole = Math.floor(n);
  let part = steps.reduce((a, b) => (Math.abs(b - (n - whole)) < Math.abs(a - (n - whole)) ? b : a));
  if (part === 1) { whole += 1; part = 0; }
  if (!whole && !part) part = 0.25;
  return `${whole || ''}${GLYPH[part]}`;
}
const dec = (n, d) => String(Number(n.toFixed(d)));

/** @returns {{amount: string, unit: string}} text to show for a stored amount */
export function display(amount, unit, system = 'metric', { roundUp = false } = {}) {
  if (amount == null) return { amount: '', unit: '' };
  const u = UNITS[unit] ?? UNITS.pcs;
  const base = amount * u.base;
  if (u.family === 'mass') {
    if (system === 'us') return base >= 453 ? { amount: fraction(base / 453.6), unit: 'lb' } : { amount: fraction(base / 28.35), unit: 'oz' };
    if (base >= 1000) return { amount: dec(base / 1000, 2), unit: 'kg' };
    return { amount: base >= 100 ? String(Math.round(base / 5) * 5) : base >= 10 ? dec(base, 0) : dec(Math.max(base, 0.1), 1), unit: 'g' };
  }
  if (u.family === 'volume') {
    if (base < 15 && !(unit === 'ml' && system === 'metric')) return { amount: fraction(base / 5), unit: 'tsp' };
    if (system === 'us') return base >= 59 ? { amount: fraction(base / 240, true), unit: 'cup' } : { amount: fraction(base / 15), unit: 'tbsp' };
    if (base >= 1000) return { amount: dec(base / 1000, 2), unit: 'l' };
    if ((unit === 'tbsp' || unit === 'tsp') && base < 75) return { amount: fraction(base / 15), unit: 'tbsp' };
    if (base >= 50) return { amount: dec(base / 100, 1), unit: 'dl' };
    return { amount: dec(base, 0), unit: 'ml' };
  }
  return { amount: roundUp ? String(Math.ceil(amount - 1e-6)) : fraction(amount), unit: unit in UNITS ? unit : 'pcs' };
}

/** Convert oven temperatures written in step text. */
export function convertTemperatures(text, system) {
  // "350 F" and "350 degrees" are Fahrenheit: no home oven reaches 300 °C.
  return text.replace(/\b(\d{3})\s*(?:F\b|degrees(?!\s*[CF]\b|\s*(?:celsius|fahrenheit)))/gi, (all, n) => (+n >= 300 || /f$/i.test(all) ? `${n} °F` : all)).replace(/(\d{2,3})(?:\s*[-–]\s*(\d{2,3}))?\s*(?:°|º|degrees\s*)\s*([CF])\b/gi, (_, a, b, s) => {
    const from = s.toUpperCase(), to = system === 'us' ? 'F' : 'C';
    const f = (n) => (from === to ? n : to === 'F' ? Math.round((n * 1.8 + 32) / 5) * 5 : Math.round((n - 32) / 1.8 / 5) * 5);
    return `${f(+a)}${b ? `–${f(+b)}` : ''} °${to}`;
  });
}
