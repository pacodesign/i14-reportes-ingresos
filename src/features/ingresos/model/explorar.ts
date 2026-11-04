import { na, sumCalcs, toCents, ok } from './calc';
import { compareMeasures, factsFor, findLine, hasGeographyFilter, leafMeasure, reportTree, resolveScope, type Measure, type Measures, type QueryScope } from './comparativo';
import { byInstitutionalOrder, leafConfigs } from '../data/structure';
import { momentOf } from './momentos';
import type { Calc, ClassificationLevel, ClassificationNode, ComparativoQuery, Dataset, ReportLine, RevenueFact } from './types';

/**
 * Exploración por el CLASIFICADOR (S-19): rubro › tipo › clase › concepto › subconcepto,
 * con municipio como filtro o como desglose. Usa las MISMAS funciones de medida del comparativo.
 */
export type ExploreBreakdown = 'clasificacion' | 'municipio';

export interface ExploreQuery extends ComparativoQuery {
  /** null = raíz (todos los rubros). */
  nodeId: string | null;
  breakdown: ExploreBreakdown;
}

export type ExploreRowKind = 'nodo' | 'municipio' | 'sin-municipio';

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

/** Un nodo no se registra por municipio si todas las clases que agrupa están marcadas así (transferencias, financiamientos). */
const LEAVES = leafConfigs();
const isSinMunicipio = (prefix: string) => {
  const under = LEAVES.filter((l) => l.prefix === prefix || l.prefix.startsWith(`${prefix}.`) || prefix.startsWith(`${l.prefix}.`));
  return under.length > 0 && under.every((l) => l.sinMunicipio);
};
const pseudoLine = (prefix: string): ReportLine => ({ id: `n-${prefix}`, label: prefix, kind: 'clase', classificationPrefix: prefix, sinMunicipio: isSinMunicipio(prefix) });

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

/** Movimientos sin municipio (transferencias federales y financiamientos del dataset). Estimado: no aplica por municipio. */
function noGeographyMeasures(ds: Dataset, prefixes: string[], q: ComparativoQuery, scope: QueryScope): Measures | null {
  const base = { ...q, geographyIds: undefined };
  const sum = (measure: 'priorYear' | 'actual', months: number[]): Calc => {
    if (months.length === 0) return na('sin-informacion');
    const facts = prefixes.flatMap((p) => (factsFor(ds, pseudoLine(p), measure, base, scope) as RevenueFact[]).filter((f) => !f.geographyId));
    return facts.length ? ok(toCents(facts.reduce((a, f) => a + f.amount, 0))) : na('sin-informacion');
  };
  const m = { priorYear: sum('priorYear', scope.priorRevenueMonths), estimated: na('no-aplica-municipio'), actual: sum('actual', scope.revenueMonths) };
  return m.priorYear.value === null && m.actual.value === null ? null : m;
}

/** Hijos de un nodo; en la raíz, los rubros en orden institucional (S-34: 1 → 9 y el 0 al final). */
export const childrenOf = (ds: Dataset, nodeId: string | null) =>
  nodeId === null
    ? ds.classification.filter((n) => n.level === 'rubro').sort(byInstitutionalOrder((n) => n.id))
    : ds.classification.filter((n) => n.parentId === nodeId);

export function pathTo(ds: Dataset, nodeId: string | null): ClassificationNode[] {
  const byId = new Map(ds.classification.map((n) => [n.id, n]));
  const path: ClassificationNode[] = [];
  for (let n = nodeId ? byId.get(nodeId) : undefined; n; n = n.parentId ? byId.get(n.parentId) : undefined) path.unshift(n);
  return path;
}

/** Línea del comparativo equivalente a un nodo (conceptos y subconceptos tienen la suya). Rubro 8 → grupo federal (inferido). */
export function comparativoLineFor(ds: Dataset, node: ClassificationNode | null): string | null {
  if (!node) return 'total';
  const clase = node.id.split('.').slice(0, 3).join('.');
  const candidates = node.level === 'concepto' ? [`c-${node.id}`, `l-${clase}`] : node.level === 'subconcepto' ? [`s-${node.id}`, `l-${clase}`] : [`l-${node.id}`, `t-${node.id}`, `r-${node.id}`];
  if (node.id === '8') candidates.push('g-federales');
  return candidates.find((id) => findLine(reportTree(ds), id)) ?? null;
}

/** Nodo del clasificador equivalente a una línea del comparativo (grupos y total → raíz). */
export function nodeForLine(ds: Dataset, lineId: string): string | null {
  const id = lineId.replace(/^[ltrcs]-/, '');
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
    id, label, kind, drillable: false, ...compareMeasures(m, scope.isPartial, q.moment), ...extra,
  });

  let rows: ExploreRow[];
  if (q.breakdown === 'municipio') {
    const geos = ds.geographies.filter((g) => !hasGeographyFilter(q) || q.geographyIds!.includes(g.id));
    // Sin recaudación en el municipio para este nodo (p. ej. transferencias) → la fila se omite, no se pinta en ceros.
    rows = geos
      .map((g) => row(g.id, g.label, 'municipio', measuresFor(ds, ownPrefixes, { ...q, geographyIds: [g.id] }, scope)))
      .filter((r) => !(r.actual.value === null && r.priorYear.value === null && r.actual.reason === 'no-aplica-municipio'));
    const none = hasGeographyFilter(q) ? null : noGeographyMeasures(ds, ownPrefixes, q, scope);
    if (none) rows.push(row('sin-municipio', 'Sin municipio asignado', 'sin-municipio', none));
    // Con desglose por municipio, el total recaudado es Σ municipios (incluido "sin municipio"); el estimado no se reparte.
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
  items: Array<RevenueFact & { geographyLabel: string }>; // municipio del movimiento
}

/** Movimientos sintéticos de recaudación del ejercicio que forman la cifra de un nodo (S-22). */
export function movementsFor(ds: Dataset, q: ExploreQuery, measure: Extract<Measure, 'actual' | 'priorYear'> = 'actual', limit = 25): MovementList {
  // Solo los momentos con movimientos de ejemplo (Recaudado, Devengado); Estimado y Modificado son montos de la Ley.
  if (!q.nodeId || momentOf(q.moment).coverage !== 'recaudacion' || momentOf(q.moment).status !== 'disponible') return { count: 0, total: na('sin-informacion'), items: [] };
  const scope = resolveScope(ds, q);
  const facts = (factsFor(ds, pseudoLine(q.nodeId), measure, q, scope) as RevenueFact[])
    .slice()
    .sort((a, b) => a.month - b.month || (a.geographyId ?? '').localeCompare(b.geographyId ?? ''));
  const geo = new Map(ds.geographies.map((g) => [g.id, g.label]));
  return {
    count: facts.length,
    total: facts.length ? ok(toCents(facts.reduce((a, f) => a + f.amount, 0))) : na('sin-informacion'),
    items: facts.slice(0, limit).map((f) => ({ ...f, geographyLabel: f.geographyId ? geo.get(f.geographyId) ?? f.geographyId : 'Sin municipio asignado' })),
  };
}

export const LEVEL_LABEL: Record<ClassificationLevel, { one: string; many: string }> = {
  rubro: { one: 'rubro', many: 'rubros' },
  tipo: { one: 'tipo', many: 'tipos' },
  clase: { one: 'clase', many: 'clases' },
  concepto: { one: 'concepto', many: 'conceptos' },
  subconcepto: { one: 'subconcepto', many: 'subconceptos' },
};
