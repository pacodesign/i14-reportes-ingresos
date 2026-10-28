import { factsFor, findLine, reportTree, resolveScope, buildComparativo, type Measure } from './comparativo';
import { sumCalcs, ok, toCents } from './calc';
import { momentOf } from './momentos';
import type { Calc, ComparativoQuery, ComparisonRow, Dataset, RevenueFact } from './types';

export type ColumnId = Measure | 'diffPrior' | 'pctPrior' | 'diffEstimate' | 'pctEstimate';

export interface CompositionItem {
  id: string;
  label: string;
  /** Clave sintética (solo en hojas del clasificador). */
  key?: string;
  value: Calc;
}

export interface CellDetail {
  row: ComparisonRow;
  column: ColumnId;
  value: Calc;
  /** Desglose de una medida base; Σ items = value cuando todos son determinables. */
  composition: CompositionItem[];
  compositionLevel: 'linea' | 'concepto' | null;
  /** Operandos de una diferencia o porcentaje. */
  operands?: { actual: Calc; base: Calc; baseLabel: Measure };
  /** Procedencia sintética (movimientos de ejemplo). */
  records?: { count: number; sample: string[] };
}

const isMeasure = (c: ColumnId): c is Measure => c === 'priorYear' || c === 'estimated' || c === 'actual';

/** Detalle de una celda del comparativo, calculado con las MISMAS funciones que la tabla. */
export function cellDetail(ds: Dataset, q: ComparativoQuery, lineId: string, column: ColumnId): CellDetail {
  const comp = buildComparativo(ds, q);
  const row = comp.rows.find((r) => r.lineId === lineId)!;
  const line = findLine(reportTree(ds), lineId)!;
  const value = row[column];

  if (!isMeasure(column)) {
    const baseLabel: Measure = column === 'diffPrior' || column === 'pctPrior' ? 'priorYear' : 'estimated';
    return { row, column, value, composition: [], compositionLevel: null, operands: { actual: row.actual, base: row[baseLabel], baseLabel } };
  }

  // Procedencia sintética: movimientos bajo el prefijo de clasificación (clases, conceptos y subconceptos).
  const recordsOf = () => {
    // Solo los momentos con movimientos de ejemplo (Recaudado, Devengado) tienen procedencia por movimiento.
    if (column === 'estimated' || !line.classificationPrefix || value.value === null || momentOf(q.moment).coverage !== 'recaudacion') return undefined;
    const facts = factsFor(ds, line, column, q, resolveScope(ds, q)) as RevenueFact[];
    return { count: facts.length, sample: facts.map((f) => f.sourceRecordId).slice(0, 3) };
  };

  if (line.children?.length) {
    const byId = new Map(comp.rows.map((r) => [r.lineId, r]));
    return {
      row, column, value, compositionLevel: line.children[0].kind === 'concepto' || line.children[0].kind === 'subconcepto' ? 'concepto' : 'linea',
      composition: line.children.map((c) => ({ id: c.id, label: c.label, value: byId.get(c.id)![column] })),
      records: recordsOf(),
    };
  }

  // Hoja (clase): desglose por concepto del clasificador a partir de los hechos sintéticos.
  if (value.value === null) return { row, column, value, composition: [], compositionLevel: 'concepto' };
  const scope = resolveScope(ds, q);
  const facts = factsFor(ds, line, column, q, scope);
  const concepts = ds.classification.filter((n) => n.level === 'concepto' && n.parentId === line.classificationPrefix);
  const composition = concepts.map((c) => {
    const own = facts.filter((f) => f.classificationId.startsWith(`${c.id}.`));
    return { id: c.id, label: c.label, key: c.fullKey, value: own.length ? ok(toCents(own.reduce((a, f) => a + f.amount, 0))) : sumCalcs([]) };
  });
  const records = column === 'estimated' || momentOf(q.moment).coverage !== 'recaudacion' ? undefined : {
    count: facts.length,
    sample: (facts as Array<{ sourceRecordId?: string }>).map((f) => f.sourceRecordId!).slice(0, 3),
  };
  return { row, column, value, composition, compositionLevel: 'concepto', records };
}
