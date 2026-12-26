export const go = (hash, opts = {}) => window.dispatchEvent(new CustomEvent('app:go', { detail: { hash, ...opts } }));
export const back = (fallback) => window.dispatchEvent(new CustomEvent('app:back', { detail: fallback }));
export const listChanged = () => window.dispatchEvent(new Event('app:list'));
