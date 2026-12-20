import { useSyncExternalStore } from 'react';

/** Matches the phone breakpoint in styles.css. */
const QUERY = '(max-width: 820px)';

const subscribe = (onChange: () => void) => {
  const mq = window.matchMedia(QUERY);
  mq.addEventListener('change', onChange);
  return () => mq.removeEventListener('change', onChange);
};

/** Whether the phone layout is showing: bottom tabs and a guide sheet instead of side columns. */
export function usePhone(): boolean {
  return useSyncExternalStore(subscribe, () => window.matchMedia(QUERY).matches, () => false);
}
