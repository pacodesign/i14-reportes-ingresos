import { sharePct } from './calc';
import type { ResumenLine } from './resumen';
import type { Calc, NaReason } from './types';

/**
 * Datos de las gráficas del Resumen (S-33), DERIVADOS de `buildResumen`: no recalculan importes.
 * Una comparación solo se grafica cuando el comparativo la puede determinar para el total (mismo criterio que
 * las columnas «% vs. LI» y «% vs. año anterior»: periodo parcial, momento pendiente o sin Ley por municipio
 * → no se grafica y se explica). Las filas sin cifras se listan aparte, no se pintan como cero.
 */

/** Gráfica disponible, o el motivo por el que no se muestra (nunca una gráfica vacía como resultado). */
export type ChartState = { available: true } | { available: false; reason: NaReason };

export interface ChartLine {
  line: ResumenLine;
  /** Valores en el orden de las series de la gráfica. */
  values: Calc[];
  /** Avance, % vs. año anterior o participación, según la gráfica. */
  ratio: Calc;
}

export interface ChartData {
  state: ChartState;
  lines: ChartLine[];
  /** Filas sin cifras en el periodo (no se grafican). */
  omitted: ResumenLine[];
}

const stateOf = (c: Calc): ChartState =>
  c.value !== null || c.reason === 'division-entre-cero' ? { available: true } : { available: false, reason: c.reason };

function split(lines: ResumenLine[], values: (l: ResumenLine) => Calc[], ratio: (l: ResumenLine) => Calc) {
  const out: ChartLine[] = [];
  const omitted: ResumenLine[] = [];
  for (const line of lines) {
    const vs = values(line);
    if (vs.every((v) => v.value === null)) omitted.push(line);
    else out.push({ line, values: vs, ratio: ratio(line) });
  }
  return { lines: out, omitted };
}

export interface ResumenCharts {
  /** Ley estimada contra la cifra del momento, por rubro (la misma base que «Avance del periodo»). */
  estimateVsActual: ChartData;
  /** Ejercicio anterior contra el seleccionado, por rubro (la misma base que «% vs. año anterior»). */
  priorVsActual: ChartData;
  /** Distribución de la cifra del momento entre rubros, con su participación en el total. */
  distribution: ChartData & { total: Calc };
}

export function buildResumenCharts(total: ResumenLine, breakdown: ResumenLine[]): ResumenCharts {
  const t = total.row;
  const distributionState: ChartState = t.actual.value !== null && t.actual.value > 0
    ? { available: true }
    : { available: false, reason: t.actual.value === null ? t.actual.reason : 'division-entre-cero' };
  const shares = split(breakdown, (l) => [l.row.actual], (l) => sharePct(l.row.actual, t.actual));
  return {
    estimateVsActual: { state: stateOf(t.pctEstimate), ...split(breakdown, (l) => [l.row.estimated, l.row.actual], (l) => l.progressPeriod) },
    priorVsActual: { state: stateOf(t.pctPrior), ...split(breakdown, (l) => [l.row.priorYear, l.row.actual], (l) => l.row.pctPrior) },
    distribution: { state: distributionState, total: t.actual, ...shares },
  };
}
