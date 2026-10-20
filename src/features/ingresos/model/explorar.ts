import { na, sumCalcs, toCents, ok } from './calc';
import { compareMeasures, factsFor, findLine, leafMeasure, resolveScope, type Measure, type Measures, type QueryScope } from './comparativo';
import type { Calc, ClassificationLevel, ClassificationNode, ComparativoQuery, Dataset, ReportLine, RevenueFact } from './types';

/**
 * Exploración por el CLASIFICADOR (S-19): rubro › tipo › clase › concepto › subconcepto,
 * con delegación como filtro o como desglose. Usa las MISMAS funciones de medida del comparativo.
 */
export type ExploreBreakdown = 'clasificacion' | 'delegacion';

export interface ExploreQuery extends ComparativoQuery {
  /** null = raíz (todos los rubros). */
  nodeId: string | null;
  breakdown: ExploreBreakdown;
}

export type ExploreRowKind = 'nodo' | 'delegacion' | 'sin-delegacion';

export interface ExploreRow extends ReturnType<typeof compareMeasures> {
  id: string;
  label: string;
  kind: ExploreRowKind;
  level?: ClassificationLevel;
  /** Clave sintética de 9 segmentos (solo nodos). */
  key?: string;
  /** Se puede bajar un nivel desde esta fila. */
  drillable: boolean;
}

export interface Exploration {
  query: ExploreQuery;
  node: ClassificationNode | null;
  /** Ancestros desde el rubro hasta el nodo (para breadcrumbs). */
  path: ClassificationNode[];
  rows: ExploreRow[];
  /** El propio nodo (Σ rows = total). */
  total: ExploreRow;
  isLeaf: boolean;
  /** Línea equivalente del comparativo, si existe. */
  comparativoLineId: string | null;
  childLevel: ClassificationLevel | null;
  isPartial: boolean;
  revenueThroughMonth: number | null;
  priorYearAvailable: boolean;
}

const NEXT_LEVEL: Record<ClassificationLevel, ClassificationLevel | null> = {
  rubro: 'tipo', tipo: 'clase', clase: 'concepto', concepto: 'subconcepto', subconcepto: null,
};

const isFederal = (prefix: string) => prefix === '8' || prefix.startsWith('8.');
const pseudoLine = (prefix: string): ReportLine => ({ id: `n-${prefix}`, label: prefix, kind: 'clase', classificationPrefix: prefix, federal: isFederal(prefix) });

function measuresFor(ds: Dataset, prefixes: string[], q: ComparativoQuery, scope: QueryScope): Measures {
  const per = prefixes.map((p) => ({
    priorYear: leafMeasure(ds, pseudoLine(p), 'priorYear', q, scope),
    estimated: leafMeasure(ds, pseudoLine(p), 'estimated', q, scope),
    actual: leafMeasure(ds, pseudoLine(p), 'actual', q, scope),
  }));
  if (per.length === 1) return per[0];
  return {
    priorYear: sumCalcs(per.map((m) => m.priorYear)),
    estimated: sumCalcs(per.map((m) => m.estimated)),
    actual: sumCalcs(per.map((m) => m.actual)),
  };
}

/** Movimientos sin delegación (transferencias federales del dataset). Estimado: no aplica por delegación. */
function noGeographyMeasures(ds: Dataset, prefixes: string[], q: ComparativoQuery, scope: QueryScope): Measures | null {
  const base = { ...q, geographyId: undefined };
  const sum = (measure: 'priorYear' | 'actual', months: number[]): Calc => {
    if (months.length === 0) return na('sin-informacion');
    const facts = prefixes.flatMap((p) => (factsFor(ds, pseudoLine(p), measure, base, scope) as RevenueFact[]).filter((f) => !f.geographyId));
    return facts.length ? ok(toCents(facts.reduce((a, f) => a + f.amount, 0))) : na('sin-informacion');
  };
  const m = { priorYear: sum('priorYear', scope.priorRevenueMonths), estimated: na('no-aplica-delegacion'), actual: sum('actual', scope.revenueMonths) };
  return m.priorYear.value === null && m.actual.value === null ? null : m;
}

export const childrenOf = (ds: Dataset, nodeId: string | null) =>
  ds.classification.filter((n) => (nodeId === null ? n.level === 'rubro' : n.parentId === nodeId));

export function pathTo(ds: Dataset, nodeId: string | null): ClassificationNode[] {
  const byId = new Map(ds.classification.map((n) => [n.id, n]));
  const path: ClassificationNode[] = [];
  for (let n = nodeId ? byId.get(nodeId) : undefined; n; n = n.parentId ? byId.get(n.parentId) : undefined) path.unshift(n);
  return path;
}

/** Línea del comparativo equivalente a un nodo (conceptos/subconceptos → su clase). Rubro 8 → grupo federal (inferido). */
export function comparativoLineFor(ds: Dataset, node: ClassificationNode | null): string | null {
  if (!node) return 'total';
  const clase = node.id.split('.').slice(0, 3).join('.');
  const candidates = node.level === 'concepto' || node.level === 'subconcepto' ? [`l-${clase}`] : [`l-${node.id}`, `t-${node.id}`, `r-${node.id}`];
  if (node.id === '8') candidates.push('g-federales');
  return candidates.find((id) => findLine(ds.structure, id)) ?? null;
}

/** Nodo del clasificador equivalente a una línea del comparativo (grupos y total → raíz). */
export function nodeForLine(ds: Dataset, lineId: string): string | null {
  const id = lineId.replace(/^[ltr]-/, '');
  if (lineId.startsWith('g-') || lineId === 'total') return null;
  return ds.classification.some((n) => n.id === id) ? id : null;
}

export function buildExploration(ds: Dataset, q: ExploreQuery): Exploration {
  const scope = resolveScope(ds, q);
  const node = q.nodeId ? ds.classification.find((n) => n.id === q.nodeId) ?? null : null;
  const children = childrenOf(ds, node?.id ?? null);
  const ownPrefixes = node ? [node.id] : children.map((c) => c.id);
  const totalMeasures = measuresFor(ds, ownPrefixes, q, scope);
  const row = (id: string, label: string, kind: ExploreRowKind, m: Measures, extra: Partial<ExploreRow> = {}): ExploreRow => ({
    id, label, kind, drillable: false, ...compareMeasures(m, scope.isPartial), ...extra,
  });

  let rows: ExploreRow[];
  if (q.breakdown === 'delegacion') {
    const geos = ds.geographies.filter((g) => !q.geographyId || g.id === q.geographyId);
    rows = geos.map((g) => row(g.id, g.label, 'delegacion', measuresFor(ds, ownPrefixes, { ...q, geographyId: g.id }, scope)));
    const none = q.geographyId ? null : noGeographyMeasures(ds, ownPrefixes, q, scope);
    if (none) rows.push(row('sin-delegacion', 'Sin delegación asignada', 'sin-delegacion', none));
    // Con desglose por delegación, el total recaudado es Σ delegaciones (incluida "sin delegación"); el estimado no se reparte.
  } else {
    rows = children.map((c) => row(c.id, c.label, 'nodo', measuresFor(ds, [c.id], q, scope), {
      level: c.level, key: c.fullKey, drillable: NEXT_LEVEL[c.level] !== null,
    }));
  }

  const total = row(node?.id ?? 'raiz', node?.label ?? 'Todos los rubros', 'nodo', totalMeasures, { level: node?.level, key: node?.fullKey });
  return {
    query: q,
    node,
    path: pathTo(ds, node?.id ?? null),
    rows,
    total,
    isLeaf: node?.level === 'subconcepto',
    comparativoLineId: comparativoLineFor(ds, node),
    childLevel: node ? NEXT_LEVEL[node.level] : 'rubro',
    isPartial: scope.isPartial,
    revenueThroughMonth: scope.revenueMonths.length ? Math.max(...scope.revenueMonths) : null,
    priorYearAvailable: scope.priorRevenueMonths.length > 0,
  };
}

export interface MovementList {
  count: number;
  total: Calc;
  items: Array<RevenueFact & { geographyLabel: string }>;
}

/** Movimientos sintéticos de recaudación del ejercicio que forman la cifra de un nodo (S-22). */
export function movementsFor(ds: Dataset, q: ExploreQuery, measure: Extract<Measure, 'actual' | 'priorYear'> = 'actual', limit = 25): MovementList {
  if (!q.nodeId) return { count: 0, total: na('sin-informacion'), items: [] };
  const scope = resolveScope(ds, q);
  const facts = (factsFor(ds, pseudoLine(q.nodeId), measure, q, scope) as RevenueFact[])
    .slice()
    .sort((a, b) => a.month - b.month || (a.geographyId ?? '').localeCompare(b.geographyId ?? ''));
  const geo = new Map(ds.geographies.map((g) => [g.id, g.label]));
  return {
    count: facts.length,
    total: facts.length ? ok(toCents(facts.reduce((a, f) => a + f.amount, 0))) : na('sin-informacion'),
    items: facts.slice(0, limit).map((f) => ({ ...f, geographyLabel: f.geographyId ? geo.get(f.geographyId) ?? f.geographyId : 'Sin delegación asignada' })),
  };
}

export const LEVEL_LABEL: Record<ClassificationLevel, { one: string; many: string }> = {
  rubro: { one: 'rubro', many: 'rubros' },
  tipo: { one: 'tipo', many: 'tipos' },
  clase: { one: 'clase', many: 'clases' },
  concepto: { one: 'concepto', many: 'conceptos' },
  subconcepto: { one: 'subconcepto', many: 'subconceptos' },
};
