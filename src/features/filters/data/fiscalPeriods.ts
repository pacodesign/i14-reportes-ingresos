import type { Dataset } from '../../ingresos/model/types';

/**
 * Ejercicios y meses consultables, derivados de la cobertura del dataset de demostración
 * (`mock: true`). Cambian al procesar un periodo en la simulación de la Fase 5.
 */
export interface FiscalYearAvailability {
  fiscalYear: number;
  /** Meses (1–12) con algún dato (estimado o recaudado). */
  availableMonths: number[];
  /** Último mes con recaudación registrada; null si no hay. */
  lastRecordedMonth: number | null;
  mock: true;
}

export const periodsFrom = (dataset: Dataset): FiscalYearAvailability[] => dataset.coverage
  .map((c) => ({
    fiscalYear: c.fiscalYear,
    availableMonths: [...new Set([...c.estimateMonths, ...c.revenueMonths])].sort((a, b) => a - b),
    lastRecordedMonth: c.revenueMonths.length ? Math.max(...c.revenueMonths) : null,
    mock: true as const,
  }))
  .sort((a, b) => b.fiscalYear - a.fiscalYear);
