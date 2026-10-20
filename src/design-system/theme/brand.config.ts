/**
 * ÚNICA FUENTE DE VERDAD DEL COLOR.
 *
 * Cambiar cualquier `seed` aquí regenera todas las paletas tonales y todos los
 * roles de color M3 (claro y oscuro) que consumen los componentes del UI Kit.
 * Ningún componente debe usar un hex directo: siempre `var(--md-sys-color-*)`.
 */

export interface PaletteSeed {
  /** Color institucional de origen (hex). */
  seed: string;
  /**
   * Fidelidad de marca: en modo claro el rol principal (`primary`, `secondary`…)
   * usa el tono exacto del seed en lugar del tono 40 estándar de M3, siempre que
   * mantenga contraste ≥ 4.5:1 con blanco. Si no lo cumple, se usa T40.
   */
  fidelity?: boolean;
}

export interface NeutralConfig {
  /** De qué paleta toma el matiz el gris. `null` = gris puro (sin tinte). */
  tintFrom: 'primary' | 'secondary' | 'tertiary' | null;
  /** Croma de la paleta neutral (superficies, texto). 0 = gris puro, 2–6 = tinte sutil. */
  chroma: number;
  /** Croma de la paleta neutral-variant (outline, surface-variant). */
  variantChroma: number;
}

export interface BrandConfig {
  primary: PaletteSeed;
  secondary: PaletteSeed;
  tertiary: PaletteSeed;
  error: PaletteSeed;
  /** Colores semánticos extra (no existen en M3 base, se generan con la misma lógica). */
  success: PaletteSeed;
  warning: PaletteSeed;
  info: PaletteSeed;
  neutral: NeutralConfig;
}

export const brandConfig: BrandConfig = {
  // I-14 (2026-10-19): paleta neutra con el guinda como ÚNICO color de marca. Ver ASSUMPTIONS S-01.
  primary: { seed: '#9F2241', fidelity: true }, // Guinda: acción principal, selección, navegación activa
  secondary: { seed: '#454A52', fidelity: true }, // Pizarra neutro: anillo de foco y acentos puntuales (contraste ≈ 8.9:1 con blanco)
  tertiary: { seed: '#7A7D83' }, // Gris medio neutro: etiquetas de categoría
  // Bermellón: separado perceptualmente del guinda (ΔE 18) y del naranja de advertencia (ΔE 20). AA con blanco (5.4:1).
  error: { seed: '#C93100', fidelity: true },
  success: { seed: '#78B52F' }, // Verde institucional
  warning: { seed: '#ED8119' }, // Naranja institucional
  info: { seed: '#2B6CB0' }, // Azul informativo (neutral respecto a la marca)
  neutral: {
    // Gris puro: fondo, superficies, bordes y texto secundario sin tinte de la marca.
    tintFrom: null,
    chroma: 0,
    variantChroma: 2,
  },
};

/** Colores institucionales en crudo, para logotipos o ilustraciones. No usar en UI. */
export const brandRaw = {
  guinda: '#9F2241',
} as const;
