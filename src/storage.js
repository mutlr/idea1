/** Small synchronous key-value storage on the phone. storage.web.js is the browser version, used for tests. */
import Storage from 'expo-sqlite/kv-store';
import * as SecureStore from 'expo-secure-store';

export const get = (key) => Storage.getItemSync(key);
export const set = (key, value) => Storage.setItemSync(key, value);
export const remove = (key) => Storage.removeItemSync(key);
export const keys = () => Storage.getAllKeysSync();
/** The sign-in, in the phone's encrypted storage. */
export const secret = {
  get: (key) => SecureStore.getItem(key),
  set: (key, value) => (value == null ? SecureStore.deleteItemAsync(key).catch(() => {}) : SecureStore.setItem(key, value)),
};
