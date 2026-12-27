export const get = (key) => localStorage.getItem(key);
export const set = (key, value) => localStorage.setItem(key, value);
export const remove = (key) => localStorage.removeItem(key);
export const keys = () => Object.keys(localStorage);
export const secret = { get, set: (key, value) => (value == null ? remove(key) : set(key, value)) };
