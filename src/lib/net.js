/** Stops a request that takes too long. AbortSignal.timeout isn't in every phone's JavaScript engine. */
export function timeLimit(ms) {
  const c = new AbortController();
  setTimeout(() => c.abort(), ms);
  return c.signal;
}
