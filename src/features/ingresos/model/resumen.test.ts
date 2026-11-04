import { describe, expect, it } from 'vitest';
import { dataset as ds } from '../data/dataset';
import { CRI_RUBROS, geographies, rubroLines } from '../data/structure';
import { toCents } from './calc';
import { buildComparativo } from './comparativo';
import { buildExploration } from './explorar';
import { buildResumen } from './resumen';
import { buildResumenCharts } from './resumenCharts';
import type { ComparativoQuery } from './types';

const q = (over: Partial<ComparativoQuery> = {}): ComparativoQuery => ({ fiscalYear: 2026, month: 7, viewMode: 'cumulative', ...over });

describe('resumen ejecutivo = mismas cifras que el comparativo', () => {
  for (const query of [q(), q({ viewMode: 'monthly', month: 3 }), q({ month: 9 }), q({ rubroId: 'r-4' }), q({ geographyIds: [geographies[0].id] })]) {
    it(`KPI y desglose coinciden con las filas del comparativo (${JSON.stringify(query)})`, () => {
      const r = buildResumen(ds, query);
      const rows = new Map(buildComparativo(ds, query).rows.map((x) => [x.lineId, x]));
      expect(r.total.row).toEqual(rows.get(r.total.row.lineId));
      // La etiqueta del resumen lleva la clave CRI ("1 · Impuestos"); las cifras son las de la fila del comparativo.
      for (const b of r.breakdown.filter((x) => x.hasDetail)) expect({ ...b.row, label: '' }).toEqual({ ...rows.get(b.row.lineId)!, label: '' });
    });
  }

  it('sin filtro, el desglose son los 10 rubros presupuestarios del CRI en orden institucional (1–9 y 0 al final) y suma el total', () => {
    const r = buildResumen(ds, q());
    expect(r.breakdown.map((b) => b.code)).toEqual(['1', '2', '3', '4', '5', '6', '7', '8', '9', '0']);
    const sum = toCents(r.breakdown.reduce((a, b) => a + (b.row.actual.value ?? 0), 0));
    expect(sum).toBeCloseTo(r.total.row.actual.value!, 2);
  });

  it('rubros sin línea en el comparativo (2, 3, 7, 9) → sin información y sin detalle', () => {
    const r = buildResumen(ds, q());
    for (const code of ['2', '3', '7', '9']) {
      const l = r.breakdown.find((b) => b.code === code)!;
      expect(l.row.actual).toEqual({ value: null, reason: 'sin-informacion' });
      expect(l.hasDetail).toBe(false);
    }
  });

  it('rubro 8 = grupo de participaciones y aportaciones del comparativo; 0 y 5 con datos de ejemplo', () => {
    const r = buildResumen(ds, q());
    const rows = new Map(buildComparativo(ds, q()).rows.map((x) => [x.lineId, x]));
    expect(r.breakdown.find((b) => b.code === '8')!.row.actual).toEqual(rows.get('g-federales')!.actual);
    for (const code of ['0', '5']) expect(r.breakdown.find((b) => b.code === code)!.row.actual.value).toBeGreaterThan(0);
  });

  it('con filtro de rubro, el desglose baja un nivel', () => {
    const r = buildResumen(ds, q({ rubroId: 'r-1' }));
    expect(r.total.row.lineId).toBe('r-1');
    expect(r.breakdown.every((b) => b.row.kind === 'tipo')).toBe(true);
  });
});

describe('ingresos no presupuestarios (S-28)', () => {
  it('cuatro rubros A–D, fuera del total presupuestario', () => {
    const r = buildResumen(ds, q());
    expect(r.nonBudget!.lines.map((l) => l.code)).toEqual(['A', 'B', 'C', 'D']);
    const presup = toCents(r.breakdown.reduce((a, b) => a + (b.row.actual.value ?? 0), 0));
    expect(presup).toBeCloseTo(r.total.row.actual.value!, 2); // el bloque no presupuestario no entra
    const nb = toCents(r.nonBudget!.lines.reduce((a, l) => a + l.row.actual.value!, 0));
    expect(nb).toBeCloseTo(r.nonBudget!.total.row.actual.value!, 2);
  });

  it('sin Ley estimada ni avance; sí comparación contra el año anterior', () => {
    const l = buildResumen(ds, q()).nonBudget!.lines[0];
    expect(l.row.estimated).toEqual({ value: null, reason: 'sin-ley-estimada' });
    expect(l.progressPeriod.value).toBeNull();
    expect(l.row.pctPrior.value).not.toBeNull();
  });

  it('respeta el periodo: mes sin captura → sin información; con filtro de municipio → N/D; con filtro de rubro no aparece', () => {
    expect(buildResumen(ds, q({ month: 9, viewMode: 'monthly' })).nonBudget!.total.row.actual.value).toBeNull();
    expect(buildResumen(ds, q({ geographyIds: [geographies[0].id] })).nonBudget!.lines[0].row.actual).toEqual({ value: null, reason: 'no-aplica-municipio' });
    expect(buildResumen(ds, q({ rubroId: 'r-1' })).nonBudget).toBeNull();
  });
});

describe('avance (S-16)', () => {
  it('rango: avance del periodo = recaudado ÷ estimado de marzo a junio; anual = enero → junio ÷ LI anual', () => {
    const r = buildResumen(ds, q({ viewMode: 'range', startMonth: 3, month: 6 }));
    expect(r.total.progressPeriod.value).toBeCloseTo((r.total.row.actual.value! / r.total.row.estimated.value!) * 100, 8);
    const ytd = buildComparativo(ds, q({ month: 6 })).rows[0].actual.value!;
    expect(r.total.yearToDateActual.value).toBeCloseTo(ytd, 2);
  });

  it('avance del periodo = recaudado ÷ estimado × 100 = "% vs. LI" + 100', () => {
    const t = buildResumen(ds, q()).total;
    expect(t.progressPeriod.value).toBeCloseTo((t.row.actual.value! / t.row.estimated.value!) * 100, 8);
    expect(t.progressPeriod.value).toBeCloseTo(t.row.pctEstimate.value! + 100, 8);
  });

  it('avance anual = recaudado acumulado ÷ Ley estimada de enero a diciembre', () => {
    const t = buildResumen(ds, q({ viewMode: 'monthly' })).total;
    const annualLI = buildComparativo(ds, q({ month: 12 })).rows[0].estimated.value!;
    const ytd = buildComparativo(ds, q()).rows[0].actual.value!;
    expect(t.annualEstimate.value).toBeCloseTo(annualLI, 2);
    expect(t.yearToDateActual.value).toBeCloseTo(ytd, 2);
    expect(t.progressAnnual.value).toBeCloseTo((ytd / annualLI) * 100, 8);
  });

  it('periodo parcial: avance del periodo N/D, avance anual sí se determina (hasta julio)', () => {
    const r = buildResumen(ds, q({ month: 9 }));
    expect(r.total.progressPeriod).toEqual({ value: null, reason: 'periodo-parcial' });
    expect(r.total.progressAnnual.value).not.toBeNull();
    expect(r.yearToDateThroughMonth).toBe(7);
  });

  it('estimado cero → avance N/D, nunca 0 %', () => {
    const r = buildResumen(ds, q({ rubroId: 'r-6' }));
    const otros = buildResumen(ds, q({ rubroId: 'r-6' })).breakdown; // tipos de aprovechamientos
    expect(otros.length).toBeGreaterThan(0);
    const leaf = buildResumen(ds, q({ rubroId: 't-6.1' })).breakdown.find((b) => b.row.lineId === 'l-6.1.09')!;
    expect(leaf.progressPeriod).toEqual({ value: null, reason: 'division-entre-cero' });
    expect(leaf.progressAnnual).toEqual({ value: null, reason: 'division-entre-cero' });
    expect(r.total.progressPeriod.value).not.toBeNull();
  });

  it('por delegación: sin estimado → ambos avances N/D', () => {
    const t = buildResumen(ds, q({ geographyIds: [geographies[1].id] })).total;
    expect(t.progressPeriod.value).toBeNull();
    expect(t.progressAnnual).toEqual({ value: null, reason: 'no-aplica-municipio' });
  });
});

describe('orden institucional de rubros (S-34)', () => {
  const ORDER = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];
  const rank = (code: string) => ORDER.indexOf(code);
  // Sin retrocesos (8.1 y 8.2 comparten el rubro 8).
  const ascending = (codes: string[]) => codes.every((c, i) => i === 0 || rank(codes[i - 1]) <= rank(c));
  it('el catálogo CRI no cambia; solo el orden de presentación', () => {
    expect(CRI_RUBROS.filter((r) => r.presupuestario).map((r) => r.code)).toEqual(['0', '1', '2', '3', '4', '5', '6', '7', '8', '9']);
  });
  it('comparativo, exploración, filtro de rubro y gráficas terminan en el rubro 0', () => {
    // Filas de rubro del comparativo: r-1, r-4, …, r-8.1, r-8.2, r-0 → clave del rubro.
    const comp = buildComparativo(ds, q()).rows.filter((r) => r.kind === 'rubro').map((r) => r.lineId.slice(2).split('.')[0]);
    expect(ascending(comp)).toBe(true);
    expect(comp.at(-1)).toBe('0');
    const root = buildExploration(ds, { ...q(), nodeId: null, breakdown: 'clasificacion' }).rows.map((r) => r.id);
    expect(root).toEqual(['1', '4', '5', '6', '8', '0']);
    expect(rubroLines().map((l) => l.id).at(-1)).toBe('r-0');
    const charts = buildResumenCharts(buildResumen(ds, q()).total, buildResumen(ds, q()).breakdown);
    expect(charts.distribution.lines.map((l) => l.line.code)).toEqual(['1', '4', '5', '6', '8', '0']);
  });
  it('reordenar no cambia totales ni cifras de cada rubro', () => {
    const r = buildResumen(ds, q());
    const comp = buildComparativo(ds, q());
    expect(r.total.row.actual).toEqual(comp.rows[0].actual);
    expect(r.breakdown.find((l) => l.code === '0')!.row.actual).toEqual(comp.rows.find((x) => x.lineId === 'r-0')!.actual);
  });
});
