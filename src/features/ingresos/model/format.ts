import { describePeriod } from '../../filters/model/filters';
import { momentOf, type MomentId } from './momentos';
import type { Calc, NaReason } from './types';

const amountFmt = new Intl.NumberFormat('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const pctFmt = new Intl.NumberFormat('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Importes en pesos con 2 decimales, como el comparativo (#,##0.00). */
export const formatAmount = (n: number) => amountFmt.format(n);
const millionsFmt = new Intl.NumberFormat('es-MX', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
/** Importe en millones de pesos para indicadores ("$16,542.6 M"). La cifra exacta está en el detalle y en el comparativo. */
export const formatMillions = (n: number) => `${n < 0 ? '-' : ''}$${millionsFmt.format(Math.abs(n) / 1_000_000)} M`;

/** Variación en puntos porcentuales ya multiplicada por 100 (como las columnas "%"). */
export const formatPct = (n: number) => pctFmt.format(n);

export const NA_SHORT: Record<NaReason, string> = {
  'sin-informacion': 'Sin información',
  'division-entre-cero': 'N/D',
  'periodo-parcial': 'N/D',
  'no-aplica-municipio': 'N/D',
  'sin-ley-estimada': 'N/D',
  'pendiente-validacion': 'Pendiente',
  'no-aplica-momento': 'No aplica',
};

export const NA_EXPLANATION: Record<NaReason, string> = {
  'sin-informacion': 'No hay registros para este concepto en el periodo consultado.',
  'division-entre-cero': 'No determinable: la base de comparación es cero.',
  'periodo-parcial': 'No determinable: la información del periodo está incompleta y no es comparable con bases completas.',
  'no-aplica-municipio': 'No determinable por municipio: este dato no se registra por municipio en el dataset de ejemplo.',
  'sin-ley-estimada': 'No aplica: los ingresos no presupuestarios no tienen Ley de Ingresos estimada.',
  'pendiente-validacion': 'Pendiente de validación: la DGI no ha confirmado esta cifra o comparación para el momento del ingreso elegido.',
  'no-aplica-momento': 'No aplica para el momento del ingreso elegido (por ejemplo, el Estimado comparado contra sí mismo).',
};

export function formatCalc(c: Calc, kind: 'amount' | 'pct'): string {
  if (c.value === null) return NA_SHORT[c.reason];
  return kind === 'amount' ? formatAmount(c.value) : formatPct(c.value);
}

/** Misma interpretación temporal que los filtros globales. */
export const describeScope = describePeriod;

/**
 * Encabezados con el texto literal del comparativo y años dinámicos, etiquetados con el momento del ingreso
 * (Recaudado = textos actuales). Nunca se rotula "recaudado" una columna de otro momento.
 */
export function columnLabels(fiscalYear: number, momentId?: MomentId) {
  const prev = fiscalYear - 1;
  const m = momentOf(momentId);
  return {
    priorYear: `Ingresos ${m.plural} ${prev}`,
    estimated: `Ingresos estimados ${fiscalYear}`,
    actual: `Ingresos ${m.plural} ${fiscalYear}`,
    diffPrior: `Ampliaciones / reducciones ${m.abbr} ${fiscalYear}/${m.abbr} ${prev}`,
    pctPrior: `% ${m.abbr} ${fiscalYear}/${m.abbr} ${prev}`,
    diffEstimate: `Ampliaciones / reducciones ${m.abbr} ${fiscalYear}/LI ${fiscalYear}`,
    pctEstimate: `% ${m.abbr} ${fiscalYear}/LI ${fiscalYear}`,
  };
}

/** Fórmulas demostrativas por momento ("Recaudado del ejercicio − …"). */
export function formulas(momentId?: MomentId) {
  const m = momentOf(momentId).label;
  return {
    diffPrior: `${m} del ejercicio − ${m.toLowerCase()} del ejercicio anterior`,
    pctPrior: `${m} del ejercicio ÷ ${m.toLowerCase()} del ejercicio anterior × 100 − 100`,
    diffEstimate: `${m} del ejercicio − Ley de Ingresos estimada`,
    pctEstimate: `${m} del ejercicio ÷ Ley de Ingresos estimada × 100 − 100`,
  } as const;
}
export const FORMULAS = formulas('recaudado');

/** Título de las tablas: "Ingresos presupuestarios devengados Marzo–junio de 2026". */
export const reportTitle = (scope: string, momentId?: MomentId) => `Ingresos presupuestarios ${momentOf(momentId).plural} ${scope}`;

/** Cómo se obtiene la medida base del momento (texto del panel de detalle). Nunca atribuye una cifra a otro momento. */
export function momentSource(momentId: MomentId | undefined, which: 'actual' | 'priorYear'): string {
  const m = momentOf(momentId);
  const year = which === 'actual' ? 'del ejercicio' : 'del ejercicio anterior';
  switch (m.id) {
    case 'recaudado': return `Suma de movimientos de recaudación ${year} (equivale a "5 Ley de Ingresos Recaudada", abonos).`;
    case 'devengado': return `Suma de movimientos de EJEMPLO del devengado ${year} (equivale a "4 Ley de Ingresos Devengada"); no provienen de la recaudación.`;
    case 'estimado': return `Suma de la Ley de Ingresos estimada calendarizada ${year} (equivale a "1 Ley de Ingresos Estimada").`;
    case 'modificado': return `Ley estimada ${year} + modificaciones de EJEMPLO (supuesto no validado; equivale a "3 Modificaciones a la Ley de Ingresos Estimada").`;
    default: return 'Pendiente de validación: no hay datos ni reglas para este momento.';
  }
}

/** Movimientos de ejemplo: a qué cuenta del origen equivalen (solo Recaudado y Devengado los tienen). */
export const movementsNote = (momentId?: MomentId) =>
  `Movimientos y claves de ejemplo: equivalen a "${momentOf(momentId).sourceAccount}"${momentOf(momentId).id === 'recaudado' ? ' (abonos)' : ''} del origen, pero no son registros reales.`;
