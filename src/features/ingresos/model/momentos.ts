/**
 * Catálogo de MOMENTOS DEL INGRESO (S-31). Fuente única de etiquetas, cobertura y reglas de comparación
 * por momento. Las cuentas de origen son las observadas en el PIVOT (`CuentasIngresos`, docs/F2 §4).
 * Solo Recaudado reproduce comparaciones observadas en el comparativo de la DGI; en los demás momentos las
 * comparaciones quedan "pendientes de validación" o "no aplican", nunca como porcentajes inventados.
 */

export type MomentId = 'estimado' | 'modificado' | 'devengado' | 'recaudado' | 'ampliacion-reduccion' | 'ampliacion' | 'reduccion';

/** valida = fórmula observada en el comparativo · pendiente = significado no confirmado · no-aplica = sin sentido para el momento. */
export type ComparisonRule = 'valida' | 'pendiente' | 'no-aplica';

export interface IncomeMoment {
  id: MomentId;
  /** "Devengado" */
  label: string;
  /** Para títulos: "Ingresos presupuestarios devengados", "Ingresos devengados 2026". */
  plural: string;
  /** Nombre del indicador principal del Resumen. */
  kpiLabel: string;
  /** Abreviatura de las columnas de diferencia ("REC 2026/REC 2025"). */
  abbr: string;
  /** Cuenta del origen observada (o null si no hay correspondencia observada). */
  sourceAccount: string | null;
  /** Hay datos (sintéticos) para el momento o solo se representa como pendiente. */
  status: 'disponible' | 'pendiente';
  /** Los datos se registran por municipio (como la recaudación local) o no (como la Ley estimada). */
  byMunicipio: boolean;
  /** Meses con información: los de la recaudación registrada o los de la Ley calendarizada. */
  coverage: 'recaudacion' | 'estimacion';
  compare: { priorYear: ComparisonRule; estimate: ComparisonRule };
  progress: ComparisonRule;
  /** Aviso para la persona usuaria cuando el momento no es Recaudado. */
  note?: string;
}

export const DEFAULT_MOMENT: MomentId = 'recaudado';

/** Orden del ciclo del ingreso; los pendientes al final. */
export const INCOME_MOMENTS: IncomeMoment[] = [
  {
    id: 'estimado', label: 'Estimado', plural: 'estimados', kpiLabel: 'Estimado', abbr: 'EST',
    sourceAccount: '1 Ley de Ingresos Estimada', status: 'disponible', byMunicipio: false, coverage: 'estimacion',
    compare: { priorYear: 'pendiente', estimate: 'no-aplica' }, progress: 'no-aplica',
    note: 'Es la misma Ley de Ingresos estimada de ejemplo; no se compara consigo misma. La comparación contra el año anterior está pendiente de validación.',
  },
  {
    id: 'modificado', label: 'Modificado', plural: 'modificados', kpiLabel: 'Ley de Ingresos modificada', abbr: 'MOD',
    sourceAccount: '3 Modificaciones a la Ley de Ingresos Estimada', status: 'disponible', byMunicipio: false, coverage: 'estimacion',
    compare: { priorYear: 'pendiente', estimate: 'pendiente' }, progress: 'no-aplica',
    note: 'Supuesto de ejemplo: Modificado = Ley estimada + modificaciones de ejemplo. La regla no está validada por la DGI; las comparaciones quedan pendientes.',
  },
  {
    id: 'devengado', label: 'Devengado', plural: 'devengados', kpiLabel: 'Devengado', abbr: 'DEV',
    sourceAccount: '4 Ley de Ingresos Devengada', status: 'disponible', byMunicipio: true, coverage: 'recaudacion',
    compare: { priorYear: 'pendiente', estimate: 'pendiente' }, progress: 'pendiente',
    note: 'Cifras de ejemplo generadas para este momento; no provienen de Recaudado ni de SIAF. Las comparaciones y el avance están pendientes de validación.',
  },
  {
    id: 'recaudado', label: 'Recaudado', plural: 'recaudados', kpiLabel: 'Recaudación', abbr: 'REC',
    sourceAccount: '5 Ley de Ingresos Recaudada', status: 'disponible', byMunicipio: true, coverage: 'recaudacion',
    compare: { priorYear: 'valida', estimate: 'valida' }, progress: 'valida',
  },
  ...(['ampliacion-reduccion', 'ampliacion', 'reduccion'] as const).map((id): IncomeMoment => ({
    id,
    label: { 'ampliacion-reduccion': 'Ampliación/Reducción', ampliacion: 'Ampliación', reduccion: 'Reducción' }[id],
    plural: { 'ampliacion-reduccion': 'con ampliación/reducción', ampliacion: 'con ampliación', reduccion: 'con reducción' }[id],
    kpiLabel: { 'ampliacion-reduccion': 'Ampliación/Reducción', ampliacion: 'Ampliación', reduccion: 'Reducción' }[id],
    abbr: { 'ampliacion-reduccion': 'A/R', ampliacion: 'AMP', reduccion: 'RED' }[id],
    sourceAccount: null, status: 'pendiente', byMunicipio: false, coverage: 'estimacion',
    compare: { priorYear: 'pendiente', estimate: 'pendiente' }, progress: 'pendiente',
    note: 'Momento documentado pero pendiente de validación: no hay datos de ejemplo ni reglas confirmadas.',
  })),
];

export const momentOf = (id: MomentId | undefined): IncomeMoment =>
  INCOME_MOMENTS.find((m) => m.id === (id ?? DEFAULT_MOMENT)) ?? INCOME_MOMENTS.find((m) => m.id === DEFAULT_MOMENT)!;

export const isMomentId = (v: string | null | undefined): v is MomentId => INCOME_MOMENTS.some((m) => m.id === v);
