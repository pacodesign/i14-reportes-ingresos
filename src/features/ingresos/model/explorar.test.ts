import { describe, expect, it } from 'vitest';
import { dataset as ds } from '../data/dataset';
import { geographies } from '../data/structure';
import { toCents } from './calc';
import { buildComparativo, leavesOf } from './comparativo';
import { buildExploration, childrenOf, comparativoLineFor, movementsFor, nodeForLine, pathTo, type ExploreQuery } from './explorar';

const q = (over: Partial<ExploreQuery> = {}): ExploreQuery => ({ fiscalYear: 2026, month: 7, viewMode: 'cumulative', nodeId: null, breakdown: 'clasificacion', ...over });
const sum = (xs: Array<number | null>) => toCents(xs.reduce<number>((a, b) => a + (b ?? 0), 0));
const allNodes = [null, ...ds.classification.filter((n) => n.level !== 'subconcepto').map((n) => n.id)];

describe('reconciliación por nivel (Σ hijas = padre, sin doble conteo)', () => {
  for (const viewMode of ['monthly', 'cumulative'] as const) {
    it(`todas las medidas en todos los nodos (${viewMode})`, () => {
      for (const nodeId of allNodes) {
        const e = buildExploration(ds, q({ nodeId, viewMode }));
        for (const m of ['priorYear', 'estimated', 'actual'] as const) {
          const kids = e.rows.map((r) => r[m].value);
          if (kids.every((k) => k === null)) expect(e.total[m].value).toBeNull();
          else expect(sum(kids)).toBeCloseTo(e.total[m].value!, 2);
        }
      }
    });
  }

  it('la raíz = total del comparativo (mismas cifras)', () => {
    const root = buildExploration(ds, q()).total;
    const total = buildComparativo(ds, q()).rows[0];
    expect(root.actual).toEqual(total.actual);
    expect(root.estimated).toEqual(total.estimated);
    expect(root.priorYear).toEqual(total.priorYear);
    expect(root.pctPrior).toEqual(total.pctPrior);
  });

  it('cada clase explorada = su línea del comparativo', () => {
    const rows = new Map(buildComparativo(ds, q()).rows.map((r) => [r.lineId, r]));
    for (const leaf of leavesOf(ds.structure)) {
      const e = buildExploration(ds, q({ nodeId: leaf.classificationPrefix! }));
      expect(e.total.actual).toEqual(rows.get(leaf.id)!.actual);
      expect(e.total.pctEstimate).toEqual(rows.get(leaf.id)!.pctEstimate);
    }
  });
});

describe('desglose por municipio', () => {
  it('Σ municipios + "sin municipio" = recaudado total del nodo', () => {
    for (const nodeId of [null, '1', '8', '1.1.02', '8.2.01']) {
      const e = buildExploration(ds, q({ nodeId, breakdown: 'municipio' }));
      expect(sum(e.rows.map((r) => r.actual.value))).toBeCloseTo(e.total.actual.value!, 2);
      expect(sum(e.rows.map((r) => r.priorYear.value))).toBeCloseTo(e.total.priorYear.value!, 2);
    }
  });

  it('el estimado no se reparte por municipio (N/D)', () => {
    const e = buildExploration(ds, q({ nodeId: '1', breakdown: 'municipio' }));
    expect(e.rows.every((r) => r.estimated.value === null && r.estimated.reason === 'no-aplica-municipio')).toBe(true);
  });

  it('rubro 8 y financiamientos por municipio: solo la fila "Sin municipio asignado"', () => {
    for (const nodeId of ['8', '0']) {
      const e = buildExploration(ds, q({ nodeId, breakdown: 'municipio' }));
      expect(e.rows.map((r) => r.kind)).toEqual(['sin-municipio']);
    }
  });

  it('"sin municipio" solo aparece donde hay ingresos sin municipio', () => {
    expect(buildExploration(ds, q({ nodeId: '1.1.02', breakdown: 'municipio' })).rows.some((r) => r.kind === 'sin-municipio')).toBe(false);
    const fed = buildExploration(ds, q({ nodeId: '8', breakdown: 'municipio' }));
    expect(fed.rows.find((r) => r.kind === 'sin-municipio')!.actual.value).toBeCloseTo(fed.total.actual.value!, 2);
  });

  it('con filtro global de municipio, el desglose muestra solo ese municipio', () => {
    const e = buildExploration(ds, q({ nodeId: '1', breakdown: 'municipio', geographyIds: [geographies[0].id] }));
    expect(e.rows.map((r) => r.id)).toEqual([geographies[0].id]);
  });
});

describe('navegación y trazabilidad', () => {
  it('la raíz muestra los rubros del clasificador; el rubro 8 lleva su nombre CRI', () => {
    const e = buildExploration(ds, q());
    expect(e.childLevel).toBe('rubro');
    expect(e.rows.find((r) => r.id === '8')!.label).toMatch(/^Participaciones, Aportaciones, Convenios/);
    expect(childrenOf(ds, '8').map((c) => c.label)).toEqual(['Participaciones', 'Aportaciones']);
  });

  it('ruta del breadcrumb y último nivel', () => {
    const leaf = ds.classification.find((n) => n.level === 'subconcepto' && n.id.startsWith('1.1.02.'))!;
    expect(pathTo(ds, leaf.id).map((n) => n.level)).toEqual(['rubro', 'tipo', 'clase', 'concepto', 'subconcepto']);
    const e = buildExploration(ds, q({ nodeId: leaf.id }));
    expect(e.isLeaf).toBe(true);
    expect(e.rows).toHaveLength(0);
  });

  it('movimientos de una hoja suman su recaudado', () => {
    const leaf = ds.classification.find((n) => n.level === 'subconcepto' && n.id.startsWith('1.1.02.'))!;
    const e = buildExploration(ds, q({ nodeId: leaf.id }));
    const mv = movementsFor(ds, q({ nodeId: leaf.id }), 'actual', 1000);
    expect(mv.total.value).toBeCloseTo(e.total.actual.value!, 2);
    expect(mv.items.every((i) => i.sourceRecordId.startsWith('MOV-DEMO-'))).toBe(true);
    expect(movementsFor(ds, q({ nodeId: leaf.id })).items.length).toBeLessThanOrEqual(25);
  });

  it('equivalencias comparativo ⇄ clasificador', () => {
    expect(nodeForLine(ds, 'l-1.1.02')).toBe('1.1.02');
    expect(nodeForLine(ds, 'r-8.1')).toBe('8.1');
    expect(nodeForLine(ds, 'g-locales')).toBeNull();
    expect(comparativoLineFor(ds, ds.classification.find((n) => n.id === '1.1.02.01')!)).toBe('c-1.1.02.01');
    expect(nodeForLine(ds, 's-1.1.02.01.00')).toBe('1.1.02.01.00');
    expect(comparativoLineFor(ds, ds.classification.find((n) => n.id === '1')!)).toBe('r-1');
    expect(comparativoLineFor(ds, null)).toBe('total');
  });
});
