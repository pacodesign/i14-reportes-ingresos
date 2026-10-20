import { monthName } from '../../filters/model/filters';
import { toCents } from './calc';
import type { Dataset, RevenueFact } from './types';

/**
 * SIMULACIÓN de preparación de información (Fase 5). No lee ni modifica SIAF y no define el
 * mecanismo de integración: incorpora al dataset de demostración movimientos sintéticos que ya
 * estaban en una "fuente simulada". Las comprobaciones replican la ESTRUCTURA observada del PIVOT
 * (docs/F2 §4) y son ilustrativas (S-23 a S-26).
 */

export type ProcessingScenario = 'correcto' | 'clave-no-reconocida';
export type PeriodAvailability = 'disponible' | 'pendiente' | 'sin-origen';
export type RunStatus = 'disponible' | 'error';

export interface ProcessingCheck {
  id: 'fuente' | 'periodo' | 'secuencia' | 'clasificador' | 'conciliacion';
  label: string;
  detail: string;
  ok: boolean;
}

export interface ProcessingRun {
  id: string;
  fiscalYear: number;
  month: number;
  sourceLabel: string;
  scenario: ProcessingScenario;
  status: RunStatus;
  startedAt: string;
  checks: ProcessingCheck[];
  warnings: string[];
  movementCount: number;
  total: number | null;
}

export const SOURCE_LABEL = 'SIAF · PIVOT de Movimientos de Ingresos (simulado)';

export interface ProcessedPeriod { fiscalYear: number; month: number }

/** Disponibilidad de la recaudación de un mes en el dataset y en la fuente simulada. */
export function periodAvailability(ds: Dataset, pool: RevenueFact[], fiscalYear: number, month: number): PeriodAvailability {
  if (ds.coverage.find((c) => c.fiscalYear === fiscalYear)?.revenueMonths.includes(month)) return 'disponible';
  return pool.some((f) => f.fiscalYear === fiscalYear && f.month === month) ? 'pendiente' : 'sin-origen';
}

/** Siguiente mes procesable del ejercicio (sin dejar huecos): el primero pendiente. */
export function nextProcessableMonth(ds: Dataset, pool: RevenueFact[], fiscalYear: number): number | null {
  for (let m = 1; m <= 12; m++) {
    const a = periodAvailability(ds, pool, fiscalYear, m);
    if (a === 'pendiente') return m;
    if (a === 'sin-origen') return null;
  }
  return null;
}

export type CanProcess = { ok: true } | { ok: false; reason: string };

export function canProcess(ds: Dataset, pool: RevenueFact[], fiscalYear: number, month: number): CanProcess {
  const a = periodAvailability(ds, pool, fiscalYear, month);
  const label = `${monthName(month).toLowerCase()} ${fiscalYear}`;
  if (a === 'disponible') return { ok: false, reason: `La información de ${label} ya está disponible para consulta.` };
  if (a === 'sin-origen') return { ok: false, reason: `La fuente simulada no tiene movimientos de ${label}.` };
  const next = nextProcessableMonth(ds, pool, fiscalYear);
  if (next !== month) {
    return { ok: false, reason: `Primero procesa ${monthName(next!).toLowerCase()} ${fiscalYear}: los periodos se preparan en orden para no dejar meses sin información.` };
  }
  return { ok: true };
}

/** Incorpora al dataset los movimientos de un periodo (sin mutar el original). */
function incorporate(ds: Dataset, facts: RevenueFact[], fiscalYear: number, month: number): Dataset {
  return {
    ...ds,
    revenue: [...ds.revenue, ...facts],
    coverage: ds.coverage.map((c) =>
      c.fiscalYear === fiscalYear ? { ...c, revenueMonths: [...c.revenueMonths, month].sort((a, b) => a - b) } : c),
  };
}

/** Clave sintética que NO existe en el clasificador de ejemplo (escenario de error). */
export const UNRECOGNIZED_KEY = '1.1.1.1.1.9.99.01.00';

/**
 * Procesa un periodo. Correcto → nuevo dataset con el mes disponible. Error simulado → mismo
 * dataset (nada se incorpora parcialmente) y la comprobación que falló, con qué hacer.
 */
export function processPeriod(
  ds: Dataset, pool: RevenueFact[], fiscalYear: number, month: number, scenario: ProcessingScenario, now = new Date(),
): { run: ProcessingRun; dataset: Dataset } {
  const allowed = canProcess(ds, pool, fiscalYear, month);
  if (!allowed.ok) throw new Error(allowed.reason);

  const facts = pool.filter((f) => f.fiscalYear === fiscalYear && f.month === month);
  const known = new Set(ds.classification.map((n) => n.id));
  const label = `${monthName(month).toLowerCase()} ${fiscalYear}`;
  const total = toCents(facts.reduce((a, f) => a + f.amount, 0));
  const unrecognized = scenario === 'clave-no-reconocida' ? 3 : facts.filter((f) => !known.has(f.classificationId)).length;

  const checks: ProcessingCheck[] = [
    { id: 'fuente', label: 'Fuente y momento contable', ok: true, detail: 'Movimientos de "5 Ley de Ingresos Recaudada", tipo ABONO.' },
    { id: 'periodo', label: 'Reconocimiento del periodo', ok: true, detail: `Todas las fechas de afectación corresponden a ${label}.` },
    { id: 'secuencia', label: 'Secuencia de periodos', ok: true, detail: month === 1 ? 'Primer mes del ejercicio.' : `${monthName(month - 1)} ${fiscalYear} ya está disponible.` },
    {
      id: 'clasificador', label: 'Reconocimiento del clasificador', ok: unrecognized === 0,
      detail: unrecognized === 0
        ? `Las ${facts.length} claves de 9 segmentos existen en el clasificador de ejemplo.`
        : `${unrecognized} movimientos con clave no reconocida (p. ej. ${UNRECOGNIZED_KEY}).`,
    },
    {
      id: 'conciliacion', label: 'Conciliación del periodo', ok: unrecognized === 0,
      detail: unrecognized === 0 ? `${facts.length} movimientos suman el total del periodo.` : 'No se concilia mientras haya claves sin reconocer.',
    },
  ];
  const ok = checks.every((c) => c.ok);
  const run: ProcessingRun = {
    id: `RUN-${fiscalYear}-${String(month).padStart(2, '0')}-${now.getTime()}`,
    fiscalYear,
    month,
    sourceLabel: SOURCE_LABEL,
    scenario,
    status: ok ? 'disponible' : 'error',
    startedAt: now.toISOString(),
    checks,
    warnings: ok ? [] : [
      `No se incorporó información de ${label}. En una operación real habría que revisar el catálogo de rubros (DGI_CAT_003) o la clave del movimiento; aquí basta con procesar de nuevo con el escenario "Procesamiento correcto".`,
    ],
    movementCount: facts.length,
    total: ok ? total : null,
  };
  return { run, dataset: ok ? incorporate(ds, facts, fiscalYear, month) : ds };
}

/** Reconstruye el dataset a partir de los periodos procesados en la sesión (deterministas). */
export function applyProcessed(base: Dataset, pool: RevenueFact[], processed: ProcessedPeriod[]): Dataset {
  return processed.reduce((ds, p) => {
    if (!canProcess(ds, pool, p.fiscalYear, p.month).ok) return ds;
    return incorporate(ds, pool.filter((f) => f.fiscalYear === p.fiscalYear && f.month === p.month), p.fiscalYear, p.month);
  }, base);
}
