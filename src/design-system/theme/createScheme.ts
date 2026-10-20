import {
  argbFromHex,
  Contrast,
  Hct,
  hexFromArgb,
  TonalPalette,
} from '@material/material-color-utilities';
import type { BrandConfig, PaletteSeed } from './brand.config';

/** Paletas con rol de acento (generan primary/on-primary/container/fixed…). */
export const ACCENT_KEYS = [
  'primary',
  'secondary',
  'tertiary',
  'error',
  'success',
  'warning',
  'info',
] as const;
export type AccentKey = (typeof ACCENT_KEYS)[number];

export type ColorScheme = Record<string, string>;

export interface GeneratedTheme {
  light: ColorScheme;
  dark: ColorScheme;
  palettes: Record<AccentKey | 'neutral' | 'neutral-variant', TonalPalette>;
}

/** Tonos que se exponen como tokens de referencia (`--md-ref-palette-*`). */
export const PALETTE_TONES = [0, 4, 6, 10, 12, 17, 20, 22, 24, 30, 40, 50, 60, 70, 80, 87, 90, 92, 94, 95, 96, 98, 99, 100];

const kebab = (s: string) => s.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`);

/** Tono del rol principal en modo claro: exacto de marca si `fidelity` y pasa AA con blanco. */
function lightAccentTone(seed: PaletteSeed): number {
  if (!seed.fidelity) return 40;
  const tone = Hct.fromInt(argbFromHex(seed.seed)).tone;
  return Contrast.ratioOfTones(tone, 100) >= 4.5 ? tone : 40;
}

function accentRoles(name: AccentKey, p: TonalPalette, seed: PaletteSeed, dark: boolean): ColorScheme {
  const t = (tone: number) => hexFromArgb(p.tone(tone));
  const cap = name[0].toUpperCase() + name.slice(1);
  const main = dark ? 80 : lightAccentTone(seed);
  // En fidelidad exacta usamos el hex original para evitar redondeos de HCT.
  const mainHex = !dark && main !== 40 && seed.fidelity ? seed.seed.toLowerCase() : t(main);
  return {
    [name]: mainHex,
    [`on${cap}`]: t(dark ? 20 : 100),
    [`${name}Container`]: t(dark ? 30 : 90),
    [`on${cap}Container`]: t(dark ? 90 : 30),
    [`${name}Fixed`]: t(90),
    [`${name}FixedDim`]: t(80),
    [`on${cap}Fixed`]: t(10),
    [`on${cap}FixedVariant`]: t(30),
  };
}

function neutralRoles(n: TonalPalette, nv: TonalPalette, primary: TonalPalette, primarySeed: PaletteSeed, dark: boolean): ColorScheme {
  const N = (tone: number) => hexFromArgb(n.tone(tone));
  const NV = (tone: number) => hexFromArgb(nv.tone(tone));
  return dark
    ? {
        background: N(6), onBackground: N(90),
        surface: N(6), surfaceDim: N(6), surfaceBright: N(24),
        surfaceContainerLowest: N(4), surfaceContainerLow: N(10), surfaceContainer: N(12),
        surfaceContainerHigh: N(17), surfaceContainerHighest: N(22),
        onSurface: N(90), surfaceVariant: NV(30), onSurfaceVariant: NV(80),
        inverseSurface: N(90), inverseOnSurface: N(20),
        inversePrimary: hexFromArgb(primary.tone(lightAccentTone(primarySeed))),
        outline: NV(60), outlineVariant: NV(30),
        shadow: N(0), scrim: N(0), surfaceTint: hexFromArgb(primary.tone(80)),
      }
    : {
        background: N(98), onBackground: N(10),
        surface: N(98), surfaceDim: N(87), surfaceBright: N(98),
        surfaceContainerLowest: N(100), surfaceContainerLow: N(96), surfaceContainer: N(94),
        surfaceContainerHigh: N(92), surfaceContainerHighest: N(90),
        onSurface: N(10), surfaceVariant: NV(90), onSurfaceVariant: NV(30),
        inverseSurface: N(20), inverseOnSurface: N(95),
        inversePrimary: hexFromArgb(primary.tone(80)),
        outline: NV(50), outlineVariant: NV(80),
        shadow: N(0), scrim: N(0), surfaceTint: hexFromArgb(primary.tone(lightAccentTone(primarySeed))),
      };
}

export function createTheme(config: BrandConfig): GeneratedTheme {
  const accents = Object.fromEntries(
    ACCENT_KEYS.map((k) => [k, TonalPalette.fromInt(argbFromHex(config[k].seed))]),
  ) as Record<AccentKey, TonalPalette>;

  const { tintFrom, chroma, variantChroma } = config.neutral;
  const hue = tintFrom ? accents[tintFrom].hue : 0;
  const neutral = TonalPalette.fromHueAndChroma(hue, tintFrom ? chroma : 0);
  const neutralVariant = TonalPalette.fromHueAndChroma(hue, tintFrom ? variantChroma : 0);

  const build = (dark: boolean): ColorScheme => {
    const roles: ColorScheme = neutralRoles(neutral, neutralVariant, accents.primary, config.primary, dark);
    for (const k of ACCENT_KEYS) Object.assign(roles, accentRoles(k, accents[k], config[k], dark));
    return Object.fromEntries(Object.entries(roles).map(([k, v]) => [kebab(k), v]));
  };

  return {
    light: build(false),
    dark: build(true),
    palettes: { ...accents, neutral, 'neutral-variant': neutralVariant },
  };
}

/** Serializa el tema a CSS: roles como `--md-sys-color-*`, paletas como `--md-ref-palette-*`. */
export function themeToCss(theme: GeneratedTheme): string {
  const vars = (scheme: ColorScheme) =>
    Object.entries(scheme).map(([k, v]) => `  --md-sys-color-${k}: ${v};`).join('\n');
  const ref = Object.entries(theme.palettes)
    .flatMap(([name, p]) => PALETTE_TONES.map((t) => `  --md-ref-palette-${name}${t}: ${hexFromArgb(p.tone(t))};`))
    .join('\n');

  return `:root {\n${ref}\n}
:root, :root[data-theme="light"] {\n  color-scheme: light;\n${vars(theme.light)}\n}
:root[data-theme="dark"] {\n  color-scheme: dark;\n${vars(theme.dark)}\n}
@media (prefers-color-scheme: dark) {\n  :root:not([data-theme="light"]) {\n  color-scheme: dark;\n${vars(theme.dark)}\n  }\n}`;
}
