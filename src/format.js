import { language, t } from './i18n/index.js';
const locale = () => (language() === 'fi' ? 'fi-FI' : 'en-IE');
export const euros = (n) => new Intl.NumberFormat(locale(), { style: 'currency', currency: 'EUR' }).format(n);
export const date = (d, options) => new Date(d).toLocaleDateString(language() === 'fi' ? 'fi-FI' : 'en-GB', options);
/** "2 cloves", "400 g", or just "3" for things counted one by one. */
export const quantity = (q) => (q.unit && q.unit !== 'pcs' ? `${q.amount} ${t(`unit.${q.unit}`, { n: /^(1|[¼½¾⅓⅔])$/.test(q.amount) ? 1 : 2 })}` : q.amount);
