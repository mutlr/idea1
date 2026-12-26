/** To add Finnish: create fi.js with the same keys as en.js, add it here, and offer a language switch. */
import en from './en.js';
const LANGUAGES = { en };
let lang = 'en';
export const setLanguage = (l) => { if (LANGUAGES[l]) { lang = l; document.documentElement.lang = l; } };
export const language = () => lang;
/** t('n.recipes', { n: 3 }) uses the plural forms { one, other }. */
export function t(key, vars = {}) {
  let s = LANGUAGES[lang][key] ?? en[key];
  if (s == null) { console.error(`Missing text: ${key}`); return key; }
  if (typeof s === 'object') s = s[new Intl.PluralRules(lang).select(vars.n)] ?? s.other;
  return s.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
}
/** Ingredient names: main language first, the other one second. */
export const ingredientNames = (i) => (lang === 'fi' && i.nameFi ? [i.nameFi, i.name] : [i.name, i.nameFi]);
