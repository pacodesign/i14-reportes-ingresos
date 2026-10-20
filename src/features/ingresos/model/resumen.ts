import { na, progressPct } from './calc';
import { buildComparativo, findLine } from './comparativo';
import type { Calc, Comparativo, ComparativoQuery, ComparisonRow, Dataset, ReportLine } from './types';

/**
 * Resumen ejecutivo DERIVADO del comparativo: no recalcula importes, toma las filas de
 * `buildComparativo` (mismo dataset, mismas funciones) y solo agrega el avance (S-16).
 */
export interface ResumenLine {
  row: ComparisonRow;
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
  /** Desglose: hijas de la raíz consultada (rubros, o el nivel siguiente si hay filtro de rubro). */
  breakdown: ResumenLine[];
  /** Último mes con recaudación incluido en el acumulado anual (null si no hay). */
  yearToDateThroughMonth: number | null;
}

export function buildResumen(ds: Dataset, q: ComparativoQuery): Resumen {
  const comparativo = buildComparativo(ds, q);
  const cumulative = q.viewMode === 'cumulative' ? comparativo : buildComparativo(ds, { ...q, viewMode: 'cumulative' });
  const annual = buildComparativo(ds, { ...q, viewMode: 'cumulative', month: 12 });
  const rowOf = (c: Comparativo) => new Map(c.rows.map((r) => [r.lineId, r]));
  const [period, cum, year] = [rowOf(comparativo), rowOf(cumulative), rowOf(annual)];

  const lineOf = (line: ReportLine): ResumenLine => {
    const row = period.get(line.id)!;
    const yearToDateActual = cum.get(line.id)!.actual;
    const annualEstimate = year.get(line.id)!.estimated;
    return {
      row,
      progressPeriod: comparativo.isPartial && row.actual.value !== null ? na('periodo-parcial') : progressPct(row.actual, row.estimated),
      annualEstimate,
      yearToDateActual,
      progressAnnual: progressPct(yearToDateActual, annualEstimate),
    };
  };

  const root = (q.rubroId && findLine(ds.structure, q.rubroId)) || ds.structure;
  // Sin filtro, el desglose ejecutivo es por rubro (se omite el nivel "grupo").
  const children = root === ds.structure ? rubrosUnder(root) : root.children ?? [];
  return {
    comparativo,
    total: lineOf(root),
    breakdown: children.map(lineOf),
    yearToDateThroughMonth: cumulative.revenueThroughMonth,
  };
}

function rubrosUnder(line: ReportLine): ReportLine[] {
  if (line.kind === 'rubro') return [line];
  return (line.children ?? []).flatMap(rubrosUnder);
}
