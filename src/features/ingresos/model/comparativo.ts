import { difference, monthsInPeriod, na, sumCalcs, toCents, ok, variationPct } from './calc';
import type {
  Calc, Comparativo, ComparativoQuery, ComparisonRow, Dataset, EstimateFact, ReportLine, RevenueFact,
} from './types';

/** Medidas base del comparativo (columnas B, C y D del Excel). */
export type Measure = 'priorYear' | 'estimated' | 'actual';

const belongs = (classificationId: string, prefix: string) =>
  classificationId === prefix || classificationId.startsWith(`${prefix}.`);

const trees = new WeakMap<Dataset, ReportLine>();

/**
 * Jerarquía del reporte EXTENDIDA: cada clase de la jerarquía ejecutiva lleva debajo sus conceptos y
 * subconceptos del clasificador (ids `c-…` y `s-…`). La clase pasa a ser Σ conceptos = Σ movimientos.
 */
export function reportTree(ds: Dataset): ReportLine {
  const cached = trees.get(ds);
  if (cached) return cached;
  const children = (parentId: string) => ds.classification.filter((n) => n.parentId === parentId);
  const extend = (line: ReportLine): ReportLine => {
    if (line.children?.length) return { ...line, children: line.children.map(extend) };
    if (line.kind !== 'clase' || !line.classificationPrefix) return line;
    return {
      ...line,
      children: children(line.classificationPrefix).map((c) => ({
        id: `c-${c.id}`, label: c.label, kind: 'concepto' as const, classificationPrefix: c.id, sinMunicipio: line.sinMunicipio,
        children: children(c.id).map((s) => ({ id: `s-${s.id}`, label: s.label, kind: 'subconcepto' as const, classificationPrefix: s.id, sinMunicipio: line.sinMunicipio })),
      })),
    };
  };
  const tree = extend(ds.structure);
  trees.set(ds, tree);
  return tree;
}

/** Hay filtro de municipio (uno o varios). */
export const hasGeographyFilter = (q: Pick<ComparativoQuery, 'geographyIds'>) => Boolean(q.geographyIds?.length);

export function findLine(root: ReportLine, id: string): ReportLine | undefined {
  if (root.id === id) return root;
  for (const c of root.children ?? []) {
    const found = findLine(c, id);
    if (found) return found;
  }
  return undefined;
}

/** Contexto resuelto de una consulta: qué meses y qué cobertura aplican a cada medida. */
export interface QueryScope {
  months: number[];
  priorYear: number;
  /** Meses del rango con recaudación registrada en el ejercicio consultado. */
  revenueMonths: number[];
  priorRevenueMonths: number[];
  estimateMonths: number[];
  isPartial: boolean;
}

export function resolveScope(ds: Dataset, q: ComparativoQuery): QueryScope {
  const months = monthsInPeriod(q.month, q.viewMode);
  const cov = (y: number) => ds.coverage.find((c) => c.fiscalYear === y);
  const inRange = (list: number[] | undefined) => (list ?? []).filter((m) => months.includes(m));
  const revenueMonths = inRange(cov(q.fiscalYear)?.revenueMonths);
  return {
    months,
    priorYear: q.fiscalYear - 1,
    revenueMonths,
    priorRevenueMonths: inRange(cov(q.fiscalYear - 1)?.revenueMonths),
    estimateMonths: inRange(cov(q.fiscalYear)?.estimateMonths),
    isPartial: revenueMonths.length > 0 && revenueMonths.length < months.length,
  };
}

/** Hechos que alimentan una medida de una hoja (clase), con filtros. Base de agregados y de la procedencia. */
export function factsFor(ds: Dataset, line: ReportLine, measure: Measure, q: ComparativoQuery, scope = resolveScope(ds, q)) {
  const prefix = line.classificationPrefix!;
  if (measure === 'estimated') {
    return ds.estimates.filter((f) => f.fiscalYear === q.fiscalYear && scope.estimateMonths.includes(f.month) && belongs(f.classificationId, prefix));
  }
  const year = measure === 'actual' ? q.fiscalYear : scope.priorYear;
  const months = measure === 'actual' ? scope.revenueMonths : scope.priorRevenueMonths;
  return ds.revenue.filter((f) =>
    f.fiscalYear === year && months.includes(f.month) && belongs(f.classificationId, prefix)
    && (!hasGeographyFilter(q) || (f.geographyId !== undefined && q.geographyIds!.includes(f.geographyId))));
}

/** Valor de una medida en una hoja. Sin hechos → "sin información" (o "no aplica por municipio"), nunca 0. */
export function leafMeasure(ds: Dataset, line: ReportLine, measure: Measure, q: ComparativoQuery, scope: QueryScope): Calc {
  if (hasGeographyFilter(q) && (measure === 'estimated' || line.sinMunicipio)) return na('no-aplica-municipio');
  const months = measure === 'actual' ? scope.revenueMonths : measure === 'priorYear' ? scope.priorRevenueMonths : scope.estimateMonths;
  if (months.length === 0) return na('sin-informacion');
  const facts: Array<RevenueFact | EstimateFact> = factsFor(ds, line, measure, q, scope);
  if (facts.length === 0) return na('sin-informacion');
  return ok(toCents(facts.reduce((acc, f) => acc + f.amount, 0)));
}

export type Measures = Record<Measure, Calc>;

function measuresOf(ds: Dataset, line: ReportLine, q: ComparativoQuery, scope: QueryScope, out: Map<string, Measures>): Measures {
  let m: Measures;
  if (!line.children?.length) {
    m = {
      priorYear: leafMeasure(ds, line, 'priorYear', q, scope),
      estimated: leafMeasure(ds, line, 'estimated', q, scope),
      actual: leafMeasure(ds, line, 'actual', q, scope),
    };
  } else {
    // Subtotal = Σ hijas (como las filas SUM del Excel); las diferencias y % se recalculan sobre el subtotal.
    const kids = line.children.map((c) => measuresOf(ds, c, q, scope, out));
    m = {
      priorYear: sumCalcs(kids.map((k) => k.priorYear)),
      estimated: sumCalcs(kids.map((k) => k.estimated)),
      actual: sumCalcs(kids.map((k) => k.actual)),
    };
  }
  out.set(line.id, m);
  return m;
}

/** Diferencias, porcentajes y estado a partir de las tres medidas base (misma regla en comparativo y exploración). */
export function compareMeasures(m: Measures, isPartial: boolean) {
  // Rango parcial: la recaudación no cubre todos los meses → no se compara contra bases completas (S-11).
  const compare = (fn: typeof difference, base: Calc) => (isPartial && m.actual.value !== null ? na('periodo-parcial') : fn(m.actual, base));
  return {
    priorYear: m.priorYear,
    estimated: m.estimated,
    actual: m.actual,
    diffPrior: compare(difference, m.priorYear),
    pctPrior: compare(variationPct, m.priorYear),
    diffEstimate: compare(difference, m.estimated),
    pctEstimate: compare(variationPct, m.estimated),
    calculationStatus: (m.actual.value === null ? 'sin-informacion' : isPartial ? 'parcial' : 'completo') as ComparisonRow['calculationStatus'],
  };
}

function toRow(line: ReportLine, depth: number, m: Measures, isPartial: boolean): ComparisonRow {
  return { lineId: line.id, label: line.label, kind: line.kind, depth, ...compareMeasures(m, isPartial) };
}

/** Comparativo ejecutivo: filas en orden de lectura (padre antes que hijas) con subtotales y total. */
export function buildComparativo(ds: Dataset, q: ComparativoQuery): Comparativo {
  const scope = resolveScope(ds, q);
  const tree = reportTree(ds);
  const root = (q.rubroId && findLine(tree, q.rubroId)) || tree;
  const measures = new Map<string, Measures>();
  measuresOf(ds, root, q, scope, measures);

  const rows: ComparisonRow[] = [];
  const walk = (line: ReportLine, depth: number) => {
    rows.push(toRow(line, depth, measures.get(line.id)!, scope.isPartial));
    line.children?.forEach((c) => walk(c, depth + 1));
  };
  walk(root, 0);

  return {
    query: q,
    rows,
    months: scope.months,
    revenueThroughMonth: scope.revenueMonths.length ? Math.max(...scope.revenueMonths) : null,
    isPartial: scope.isPartial,
    priorYearAvailable: scope.priorRevenueMonths.length > 0,
  };
}

/** Hojas (clases) bajo una línea. */
export function leavesOf(line: ReportLine): ReportLine[] {
  return line.children?.length ? line.children.flatMap(leavesOf) : [line];
}

/** Niveles del clasificador que se pueden mostrar u ocultar en el comparativo. Total y grupos siempre se ven. */
export type DetailLevel = 'rubro' | 'tipo' | 'clase' | 'concepto' | 'subconcepto';
export const DETAIL_LEVELS: DetailLevel[] = ['rubro', 'tipo', 'clase', 'concepto', 'subconcepto'];

/**
 * Filas visibles para los niveles elegidos (selección múltiple), en el mismo orden. La sangría se
 * recalcula con los ancestros VISIBLES, para que un nivel oculto no deje huecos.
 */
export function selectLevels(rows: ComparisonRow[], levels: DetailLevel[]): ComparisonRow[] {
  const shown = new Set<string>(['total', 'grupo', ...levels]);
  const stack: number[] = [];
  const out: ComparisonRow[] = [];
  for (const r of rows) {
    while (stack.length && stack[stack.length - 1] >= r.depth) stack.pop();
    if (!shown.has(r.kind)) continue;
    out.push({ ...r, depth: stack.length });
    stack.push(r.depth);
  }
  return out;
}
