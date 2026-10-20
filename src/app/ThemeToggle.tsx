import { IconButton, useTheme, type ThemeMode } from '@ds/index';

const next: Record<ThemeMode, ThemeMode> = { system: 'light', light: 'dark', dark: 'system' };
const icon: Record<ThemeMode, string> = { system: 'brightness_auto', light: 'light_mode', dark: 'dark_mode' };
const label: Record<ThemeMode, string> = { system: 'Tema: sistema', light: 'Tema: claro', dark: 'Tema: oscuro' };

/** Alterna sistema → claro → oscuro. */
export function ThemeToggle() {
  const { mode, setMode } = useTheme();
  return <IconButton icon={icon[mode]} label={label[mode]} onClick={() => setMode(next[mode])} />;
}
