/** What another app shared to this one, until the import screen has taken it. */
let waiting = null;
const listeners = new Set();
export function receiveShare(text, images = []) { waiting = { text: text ?? '', images }; listeners.forEach((f) => f()); }
export const takeShare = () => { const s = waiting; waiting = null; return s; };
export const onShare = (f) => { listeners.add(f); return () => listeners.delete(f); };
