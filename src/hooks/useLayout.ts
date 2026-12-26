import { useEffect, useState } from 'react';
import { Platform, useWindowDimensions } from 'react-native';

import { useDevStore } from '@/store/devStore';
import { sizes, spacing } from '@/theme/tokens';

/** Width of the app column (the app is centred and capped on tablets / web). */
export function useContentWidth(): number {
  const { width } = useWindowDimensions();
  return Math.min(width, sizes.maxContentWidth);
}

/** Column width for a product grid with screen padding and a gutter. */
export function useGridItemWidth(columns = 2): number {
  const width = useContentWidth();
  return Math.floor((width - spacing.lg * 2 - spacing.md * (columns - 1)) / columns);
}

export function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(t);
  }, [value, delayMs]);
  return debounced;
}

/** True when the device (or the dev menu's "simulate offline" switch) has no connection. */
export function useIsOffline(): boolean {
  const simulated = useDevStore((s) => s.offline);
  const [browserOffline, setBrowserOffline] = useState(false);
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return undefined;
    const update = () => setBrowserOffline(!window.navigator.onLine);
    update();
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);
  return simulated || browserOffline;
}

/** Ticks every second; used by countdowns. */
export function useNow(intervalMs = 1000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}
