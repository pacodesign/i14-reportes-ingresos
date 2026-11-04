import { describe, expect, it } from 'vitest';
import { dataset as ds } from '../data/dataset';
import { sharePct, ok, na } from './calc';
import { buildResumen } from './resumen';
import { buildResumenCharts } from './resumenCharts';
import type { ComparativoQuery } from './types';

const q = (over: Partial<ComparativoQuery> = {}): ComparativoQuery => ({ fiscalYear: 2026, month: 7, viewMode: 'cumulative', ...over });
const charts = (over: Partial<ComparativoQuery> = {}) => {
  const r = buildResumen(ds, q(over));
  return { r, c: buildResumenCharts(r.total, r.breakdown) };
};

describe('gráficas del Resumen: mismas cifras que las tablas', () => {
  it('cada barra usa exactamente las cifras del desglose (no recalcula)', () => {
    const { r, c } = charts();
    for (const l of c.estimateVsActual.lines) {
      const row = r.breakdown.find((b) => b.row.lineId === l.line.row.lineId)!;
      expect(l.values).toEqual([row.row.estimated, row.row.actual]);
      expect(l.ratio).toBe(row.progressPeriod);
    }
    for (const l of c.priorVsActual.lines) expect(l.ratio).toBe(l.line.row.pctPrior);
  });
  it('rubros sin cifras no se pintan como cero: se listan aparte', () => {
    const { c } = charts();
    expect(c.distribution.omitted.map((l) => l.code)).toEqual(['2', '3', '7', '9']);
    expect(c.distribution.lines.every((l) => l.values[0].value !== null)).toBe(true);
  });
  it('participación = rubro ÷ total × 100 y las participaciones suman 100 %', () => {
    const { r, c } = charts();
    const sum = c.distribution.lines.reduce((a, l) => a + l.ratio.value!, 0);
    expect(sum).toBeCloseTo(100, 6);
    const first = c.distribution.lines[0];
    expect(first.ratio.value).toBeCloseTo((first.values[0].value! / r.total.row.actual.value!) * 100, 10);
    expect(sharePct(ok(5), ok(0))).toEqual(na('division-entre-cero'));
  });
  it('responden a los filtros: el rubro cambia el desglose', () => {
    const { c } = charts({ rubroId: 'r-1' });
    expect(c.distribution.lines.map((l) => l.line.row.label)).toContain('Impuestos sobre nóminas y asimilables');
  });
});

describe('solo comparaciones compatibles (mismo criterio que el comparativo)', () => {
  it('Recaudado, periodo completo: las tres disponibles', () => {
    const { c } = charts();
    expect([c.estimateVsActual.state, c.priorVsActual.state, c.distribution.state].every((s) => s.available)).toBe(true);
  });
  it('periodo parcial (junio–septiembre): comparaciones no disponibles; distribución sí', () => {
    const { c } = charts({ viewMode: 'range', startMonth: 6, month: 9 });
    expect(c.estimateVsActual.state).toEqual({ available: false, reason: 'periodo-parcial' });
    expect(c.priorVsActual.state).toEqual({ available: false, reason: 'periodo-parcial' });
    expect(c.distribution.state.available).toBe(true);
  });
  it('Devengado: comparaciones pendientes de validación; distribución de sus propias cifras', () => {
    const { r, c } = charts({ moment: 'devengado' });
    expect(c.estimateVsActual.state).toEqual({ available: false, reason: 'pendiente-validacion' });
    expect(c.priorVsActual.state).toEqual({ available: false, reason: 'pendiente-validacion' });
    expect(c.distribution.total).toBe(r.total.row.actual);
  });
  it('Estimado: no se compara contra sí mismo', () => {
    expect(charts({ moment: 'estimado' }).c.estimateVsActual.state).toEqual({ available: false, reason: 'no-aplica-momento' });
  });
  it('con municipio: sin Ley por municipio no hay comparación contra la Ley; contra el año anterior sí', () => {
    const { c } = charts({ geographyIds: ['mun-carmen'] });
    expect(c.estimateVsActual.state).toEqual({ available: false, reason: 'no-aplica-municipio' });
    expect(c.priorVsActual.state.available).toBe(true);
  });
  it('mes sin captura: nada se grafica como resultado', () => {
    const { c } = charts({ month: 9, viewMode: 'monthly' });
    expect(c.estimateVsActual.state).toEqual({ available: false, reason: 'sin-informacion' });
    expect(c.distribution.state).toEqual({ available: false, reason: 'sin-informacion' });
  });
  it('momento pendiente: sin gráfica de distribución', () => {
    expect(charts({ moment: 'ampliacion' }).c.distribution.state).toEqual({ available: false, reason: 'pendiente-validacion' });
  });
});
