import { describe, expect, it } from 'vitest';
import { dataset as ds } from '../data/dataset';
import { geographies, rubroLines } from '../data/structure';
import { toCents } from './calc';
import { buildComparativo } from './comparativo';
import { buildResumen } from './resumen';
import type { ComparativoQuery } from './types';

const q = (over: Partial<ComparativoQuery> = {}): ComparativoQuery => ({ fiscalYear: 2026, month: 7, viewMode: 'cumulative', ...over });

describe('resumen ejecutivo = mismas cifras que el comparativo', () => {
  for (const query of [q(), q({ viewMode: 'monthly', month: 3 }), q({ month: 9 }), q({ rubroId: 'r-4' }), q({ geographyId: geographies[0].id })]) {
    it(`KPI y desglose coinciden con las filas del comparativo (${JSON.stringify(query)})`, () => {
      const r = buildResumen(ds, query);
      const rows = new Map(buildComparativo(ds, query).rows.map((x) => [x.lineId, x]));
      expect(r.total.row).toEqual(rows.get(r.total.row.lineId));
      for (const b of r.breakdown) expect(b.row).toEqual(rows.get(b.row.lineId));
    });
  }

  it('sin filtro, el desglose es por rubro y suma el total', () => {
    const r = buildResumen(ds, q());
    expect(r.breakdown.map((b) => b.row.lineId)).toEqual(rubroLines().map((l) => l.id));
    const sum = toCents(r.breakdown.reduce((a, b) => a + b.row.actual.value!, 0));
    expect(sum).toBeCloseTo(r.total.row.actual.value!, 2);
  });

  it('con filtro de rubro, el desglose baja un nivel', () => {
    const r = buildResumen(ds, q({ rubroId: 'r-1' }));
    expect(r.total.row.lineId).toBe('r-1');
    expect(r.breakdown.every((b) => b.row.kind === 'tipo')).toBe(true);
  });
});

describe('avance (S-16)', () => {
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
    const t = buildResumen(ds, q({ geographyId: geographies[1].id })).total;
    expect(t.progressPeriod.value).toBeNull();
    expect(t.progressAnnual).toEqual({ value: null, reason: 'no-aplica-delegacion' });
  });
});
