import { monthName } from '../../filters/model/filters';
import type { Calc, ComparativoQuery, NaReason } from './types';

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
};

export const NA_EXPLANATION: Record<NaReason, string> = {
  'sin-informacion': 'No hay registros para este concepto en el periodo consultado.',
  'division-entre-cero': 'No determinable: la base de comparación es cero.',
  'periodo-parcial': 'No determinable: la recaudación del periodo está incompleta y no es comparable con bases completas.',
  'no-aplica-municipio': 'No determinable por municipio: este dato no se registra por municipio en el dataset de ejemplo.',
  'sin-ley-estimada': 'No aplica: los ingresos no presupuestarios no tienen Ley de Ingresos estimada.',
};

export function formatCalc(c: Calc, kind: 'amount' | 'pct'): string {
  if (c.value === null) return NA_SHORT[c.reason];
  return kind === 'amount' ? formatAmount(c.value) : formatPct(c.value);
}

/** "julio 2026" o "enero a julio 2026". */
export function describeScope(q: Pick<ComparativoQuery, 'fiscalYear' | 'month' | 'viewMode'>) {
  const m = monthName(q.month).toLowerCase();
  return q.viewMode === 'monthly' || q.month === 1 ? `${m} ${q.fiscalYear}` : `enero a ${m} ${q.fiscalYear}`;
}

/** Encabezados con el texto literal del comparativo y años dinámicos. */
export function columnLabels(fiscalYear: number) {
  const prev = fiscalYear - 1;
  return {
    priorYear: `Ingresos recaudados ${prev}`,
    estimated: `Ingresos estimados ${fiscalYear}`,
    actual: `Ingresos recaudados ${fiscalYear}`,
    diffPrior: `Ampliaciones / reducciones REC ${fiscalYear}/REC ${prev}`,
    pctPrior: `% REC ${fiscalYear}/REC ${prev}`,
    diffEstimate: `Ampliaciones / reducciones REC ${fiscalYear}/LI ${fiscalYear}`,
    pctEstimate: `% REC ${fiscalYear}/LI ${fiscalYear}`,
  };
}

export const FORMULAS = {
  diffPrior: 'Recaudado del ejercicio − recaudado del ejercicio anterior',
  pctPrior: 'Recaudado del ejercicio ÷ recaudado del ejercicio anterior × 100 − 100',
  diffEstimate: 'Recaudado del ejercicio − Ley de Ingresos estimada',
  pctEstimate: 'Recaudado del ejercicio ÷ Ley de Ingresos estimada × 100 − 100',
} as const;
