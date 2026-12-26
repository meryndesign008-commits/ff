import { useColorScheme } from 'react-native';

import { useSettingsStore } from '@/store/settingsStore';

import { darkTheme, lightTheme, type Theme } from './tokens';

export * from './tokens';

/** Resolves the active theme from the user's preference (light / dark / system). */
export function useTheme(): Theme {
  const mode = useSettingsStore((s) => s.themeMode);
  const system = useColorScheme();
  const dark = mode === 'system' ? system === 'dark' : mode === 'dark';
  return dark ? darkTheme : lightTheme;
}
