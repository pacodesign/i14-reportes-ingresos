import { periodMonths, type ViewMode } from '../../filters/model/filters';
import type { Calc, NaReason } from './types';

/**
 * Fórmulas DEMOSTRATIVAS (ASSUMPTIONS.md · "Fórmulas"). Reproducen las observadas en el
 * comparativo de ejemplo, NO son reglas aprobadas por la DGI. Reemplazables sin tocar la UI.
 */

export const ok = (value: number): Calc => ({ value });
export const na = (reason: NaReason): Calc => ({ value: null, reason });

/** Redondeo a centavos para evitar arrastre de punto flotante en sumas de importes. */
export const toCents = (n: number) => Math.round(n * 100) / 100;

/** Suma de importes. Sin ningún valor determinable → no determinable (nunca 0). */
export function sumCalcs(values: Calc[], emptyReason: NaReason = 'sin-informacion'): Calc {
  const known = values.filter((v): v is { value: number } => v.value !== null);
  if (known.length === 0) return na(values.find((v) => v.value === null)?.reason ?? emptyReason);
  return ok(toCents(known.reduce((acc, v) => acc + v.value, 0)));
}

/** Diferencia (columnas "Ampliaciones / reducciones"): a − b. */
export function difference(a: Calc, b: Calc): Calc {
  if (a.value === null) return a;
  if (b.value === null) return b;
  return ok(toCents(a.value - b.value));
}

/** Variación porcentual (columnas "%"): a / b × 100 − 100. Divisor 0 → N/D (el Excel fija 0 a mano). */
export function variationPct(a: Calc, b: Calc): Calc {
  if (a.value === null) return a;
  if (b.value === null) return b;
  if (b.value === 0) return na('division-entre-cero');
  return ok((a.value / b.value) * 100 - 100);
}

/** Avance (resumen ejecutivo): a / b × 100. Divisor 0 → N/D. Fórmula inferida (S-16), no aparece en el comparativo. */
export function progressPct(a: Calc, b: Calc): Calc {
  if (a.value === null) return a;
  if (b.value === null) return b;
  if (b.value === 0) return na('division-entre-cero');
  return ok((a.value / b.value) * 100);
}

/** Participación de una parte en el total: parte / total × 100. Total 0 → N/D (S-33, demostrativa). */
export const sharePct = (part: Calc, total: Calc): Calc => progressPct(part, total);

/**
 * Meses del periodo: mensual = el mes; acumulado = enero → mes; rango = mes inicial → mes final, del
 * mismo ejercicio. Suma simple de meses: supuesto demostrativo, no regla de acumulación de la DGI (S-30).
 */
export const monthsInPeriod = (month: number, viewMode: ViewMode, startMonth?: number) =>
  periodMonths({ month, viewMode, startMonth });
