import { byInstitutionalOrder, CRI_RUBROS, CRI_TO_LINE } from '../data/structure';
import { na, ok, progressPct, sumCalcs, toCents } from './calc';
import { buildComparativo, compareMeasures, findLine, hasGeographyFilter, resolveScope, type Measures } from './comparativo';
import { momentOf } from './momentos';
import type { Calc, Comparativo, ComparativoQuery, ComparisonRow, Dataset, ReportLine } from './types';

/**
 * Resumen ejecutivo DERIVADO del comparativo: no recalcula importes presupuestarios, toma las filas de
 * `buildComparativo` (mismo dataset, mismas funciones) y solo agrega el avance (S-16). Sin filtro de
 * rubro, el desglose sigue los 10 rubros presupuestarios del CRI (S-27) y suma un bloque aparte de
 * rubros NO presupuestarios que no entra al total (S-28).
 */
export interface ResumenLine {
  row: ComparisonRow;
  /** Clave CRI del rubro (desglose sin filtro). */
  code?: string;
  /** La fila tiene línea en el comparativo: sus cifras abren el panel de detalle. */
  hasDetail: boolean;
  /** Recaudado ÷ estimado del MISMO periodo × 100 (= "% vs. LI" + 100). Parcial → N/D (S-11). */
  progressPeriod: Calc;
  /** Ley estimada del ejercicio completo (enero–diciembre). */
  annualEstimate: Calc;
  /** Recaudado acumulado enero → mes (meses con captura), sin importar la vista. */
  yearToDateActual: Calc;
  /** Recaudado acumulado ÷ Ley estimada anual × 100. */
  progressAnnual: Calc;
}

export interface Resumen {
  comparativo: Comparativo;
  total: ResumenLine;
  /** Desglose: los 10 rubros presupuestarios del CRI, o el nivel siguiente si hay filtro de rubro. */
  breakdown: ResumenLine[];
  /** Rubros no presupuestarios A–D y su total, FUERA del total presupuestario (solo sin filtro de rubro). */
  nonBudget: { lines: ResumenLine[]; total: ResumenLine } | null;
  /** Último mes con recaudación incluido en el acumulado anual (null si no hay). */
  yearToDateThroughMonth: number | null;
}

const emptyRow = (lineId: string, label: string, reason: Calc & { value: null }): ComparisonRow => ({
  lineId, label, kind: 'rubro', depth: 0,
  ...compareMeasures({ priorYear: reason, estimated: reason, actual: reason }, false),
});

export function buildResumen(ds: Dataset, q: ComparativoQuery): Resumen {
  const comparativo = buildComparativo(ds, q);
  const cumulative = q.viewMode === 'cumulative' ? comparativo : buildComparativo(ds, { ...q, viewMode: 'cumulative' });
  const annual = buildComparativo(ds, { ...q, viewMode: 'cumulative', month: 12 });
  const rowOf = (c: Comparativo) => new Map(c.rows.map((r) => [r.lineId, r]));
  const [period, cum, year] = [rowOf(comparativo), rowOf(cumulative), rowOf(annual)];

  // Avance según la regla del momento (S-31): solo Recaudado lo calcula; los demás, pendiente o no aplica.
  const progressRule = momentOf(q.moment).progress;
  const progress = (a: Calc, b: Calc): Calc =>
    progressRule === 'no-aplica' ? na('no-aplica-momento') : progressRule === 'pendiente' ? na('pendiente-validacion') : progressPct(a, b);

  // Sin etiqueta propia se usa la de la fila del comparativo (el total ya viene rotulado con el momento).
  const lineOf = (line: ReportLine, label?: string, code?: string): ResumenLine => {
    const row = { ...period.get(line.id)!, ...(label ? { label } : {}) };
    const yearToDateActual = cum.get(line.id)!.actual;
    const annualEstimate = year.get(line.id)!.estimated;
    return {
      row,
      code,
      hasDetail: true,
      progressPeriod: progressRule === 'valida' && comparativo.isPartial && row.actual.value !== null ? na('periodo-parcial') : progress(row.actual, row.estimated),
      annualEstimate,
      yearToDateActual,
      progressAnnual: progress(yearToDateActual, annualEstimate),
    };
  };

  const filtered = q.rubroId ? findLine(ds.structure, q.rubroId) : undefined;
  if (filtered) {
    return {
      comparativo,
      total: lineOf(filtered),
      breakdown: (filtered.children ?? []).map((c) => lineOf(c)),
      nonBudget: null,
      yearToDateThroughMonth: cumulative.revenueThroughMonth,
    };
  }

  // Sin filtro: rubros presupuestarios del CRI en orden; los que no tienen línea en el comparativo → sin información.
  // Orden institucional (S-34): 1 → 9 y el 0 al final.
  const breakdown = CRI_RUBROS.filter((r) => r.presupuestario).sort(byInstitutionalOrder((r) => r.code)).map((r): ResumenLine => {
    const label = `${r.code} · ${r.label}`;
    const line = CRI_TO_LINE[r.code] ? findLine(ds.structure, CRI_TO_LINE[r.code]) : undefined;
    if (line) return lineOf(line, label, r.code);
    const none = na('sin-informacion') as Calc & { value: null };
    return { row: emptyRow(`cri-${r.code}`, label, none), code: r.code, hasDetail: false, progressPeriod: none, annualEstimate: none, yearToDateActual: none, progressAnnual: none };
  });

  return {
    comparativo,
    total: lineOf(ds.structure),
    breakdown,
    // Los no presupuestarios son cobros (momento 7 del origen): solo acompañan a Recaudado.
    nonBudget: momentOf(q.moment).id === 'recaudado' ? buildNonBudget(ds, q) : null,
    yearToDateThroughMonth: cumulative.revenueThroughMonth,
  };
}

/** Cobros no presupuestarios por rubro A–D, con las mismas reglas de periodo y ausencias. Sin Ley estimada. */
function buildNonBudget(ds: Dataset, q: ComparativoQuery): Resumen['nonBudget'] {
  const scope = resolveScope(ds, q);
  const cumScope = resolveScope(ds, { ...q, viewMode: 'cumulative' });
  const noLi = na('sin-ley-estimada') as Calc & { value: null };
  const sum = (code: string, year: number, months: number[]): Calc => {
    if (hasGeographyFilter(q)) return na('no-aplica-municipio');
    if (months.length === 0) return na('sin-informacion');
    const facts = ds.nonBudgetRevenue.filter((f) => f.classificationId === code && f.fiscalYear === year && months.includes(f.month));
    return facts.length ? ok(toCents(facts.reduce((a, f) => a + f.amount, 0))) : na('sin-informacion');
  };
  const lineFrom = (id: string, label: string, m: Measures, ytd: Calc, code?: string): ResumenLine => ({
    row: { lineId: id, label, kind: 'rubro', depth: 0, ...compareMeasures(m, scope.isPartial) },
    code,
    hasDetail: false,
    progressPeriod: noLi,
    annualEstimate: noLi,
    yearToDateActual: ytd,
    progressAnnual: noLi,
  });

  const lines = CRI_RUBROS.filter((r) => !r.presupuestario).map((r) =>
    lineFrom(`nb-${r.code}`, `${r.code} · ${r.label}`, {
      priorYear: sum(r.code, scope.priorYear, scope.priorRevenueMonths),
      estimated: noLi,
      actual: sum(r.code, q.fiscalYear, scope.revenueMonths),
    }, sum(r.code, q.fiscalYear, cumScope.revenueMonths), r.code));

  const total = lineFrom('nb-total', 'Total de ingresos no presupuestarios', {
    priorYear: sumCalcs(lines.map((l) => l.row.priorYear)),
    estimated: noLi,
    actual: sumCalcs(lines.map((l) => l.row.actual)),
  }, sumCalcs(lines.map((l) => l.yearToDateActual)));
  return { lines, total };
}
