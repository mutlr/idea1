/** The router for screens. A fast double tap must not open the same page twice, or go back two pages. */
import { useMemo } from 'react';
import { useRouter as useExpoRouter } from 'expo-router';

const WAIT_MS = 300; // the longest gap Android counts as a double tap
let last = { what: '', at: 0 };
const once = (what, run) => { const at = Date.now(); if (last.what === what && at - last.at < WAIT_MS) return; last = { what, at }; run(); };

export function useRouter() {
  const router = useExpoRouter();
  return useMemo(() => ({ ...router, push: (to) => once(to, () => router.push(to)), back: () => once('back', () => router.back()) }), [router]);
}
