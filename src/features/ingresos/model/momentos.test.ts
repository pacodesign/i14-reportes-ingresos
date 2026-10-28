import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';
import { dataset as ds } from '../data/dataset';
import { buildWorkbook, toExportTable } from '../export/exportXlsx';
import { normalizeFilters, parseFilters, writeFilters, type GlobalFilters } from '../../filters/model/filters';
import { toCents } from './calc';
import { buildComparativo } from './comparativo';
import { buildExploration, movementsFor } from './explorar';
import { columnLabels, reportTitle } from './format';
import { DEFAULT_MOMENT, INCOME_MOMENTS, isMomentId, momentOf, type MomentId } from './momentos';
import { buildResumen } from './resumen';
import type { ComparativoQuery } from './types';

const q = (over: Partial<ComparativoQuery> = {}): ComparativoQuery => ({ fiscalYear: 2026, month: 7, viewMode: 'cumulative', ...over });
const total = (over: Partial<ComparativoQuery> = {}) => buildComparativo(ds, q(over)).rows[0];
const sum = (facts: { fiscalYear: number; month: number; amount: number }[], year: number, months: number[]) =>
  toCents(facts.filter((f) => f.fiscalYear === year && months.includes(f.month)).reduce((a, f) => a + f.amount, 0));
const JAN_JUL = [1, 2, 3, 4, 5, 6, 7];

describe('catálogo de momentos', () => {
  it('Recaudado es el predeterminado; Estimado, Modificado y Devengado disponibles; los demás pendientes', () => {
    expect(DEFAULT_MOMENT).toBe('recaudado');
    expect(momentOf(undefined).id).toBe('recaudado');
    const available = INCOME_MOMENTS.filter((m) => m.status === 'disponible').map((m) => m.id);
    expect(available).toEqual(['estimado', 'modificado', 'devengado', 'recaudado']);
    expect(INCOME_MOMENTS.filter((m) => m.status === 'pendiente').map((m) => m.id)).toEqual(['ampliacion-reduccion', 'ampliacion', 'reduccion']);
    expect(isMomentId('devengado')).toBe(true);
    expect(isMomentId('pagado')).toBe(false);
  });
  it('solo Recaudado tiene comparaciones y avance validados', () => {
    for (const m of INCOME_MOMENTS) {
      const valid = [m.compare.priorYear, m.compare.estimate, m.progress].every((r) => r === 'valida');
      expect(valid).toBe(m.id === 'recaudado');
    }
  });
});

describe('Recaudado: la experiencia previa no cambia', () => {
  it('sin momento = Recaudado, con las mismas cifras, rótulos y título', () => {
    expect(buildComparativo(ds, q()).rows).toEqual(buildComparativo(ds, q({ moment: 'recaudado' })).rows);
    expect(total().actual.value).toBe(sum(ds.revenue, 2026, JAN_JUL));
    expect(total().label).toBe('Total de ingresos presupuestarios recaudados');
    expect(reportTitle('Enero–julio de 2026')).toBe('Ingresos presupuestarios recaudados Enero–julio de 2026');
    expect(columnLabels(2026).actual).toMatch(/2026/);
  });
});

describe('Devengado: cifras de ejemplo independientes', () => {
  it('suma sus propios movimientos, no los de la recaudación', () => {
    const dev = total({ moment: 'devengado' });
    expect(dev.actual.value).toBe(sum(ds.accrued, 2026, JAN_JUL));
    expect(dev.actual.value).not.toBe(total().actual.value);
    expect(dev.priorYear.value).toBe(sum(ds.accrued, 2025, JAN_JUL));
    // Los movimientos de ejemplo del devengado no son registros de recaudación.
    const revenueIds = new Set(ds.revenue.map((f) => f.sourceRecordId));
    expect(ds.accrued.every((f) => f.sourceRecordId.startsWith('DEV-DEMO') && !revenueIds.has(f.sourceRecordId))).toBe(true);
  });
  it('comparaciones y avance quedan pendientes de validación (sin porcentajes)', () => {
    const dev = total({ moment: 'devengado' });
    for (const c of [dev.diffPrior, dev.pctPrior, dev.diffEstimate, dev.pctEstimate]) expect(c).toEqual({ value: null, reason: 'pendiente-validacion' });
    const r = buildResumen(ds, q({ moment: 'devengado' })).total;
    expect(r.progressPeriod).toEqual({ value: null, reason: 'pendiente-validacion' });
    expect(r.progressAnnual).toEqual({ value: null, reason: 'pendiente-validacion' });
  });
  it('rótulos y título nunca dicen "recaudado"', () => {
    const c = buildComparativo(ds, q({ moment: 'devengado' }));
    expect(c.rows[0].label).toBe('Total de ingresos presupuestarios devengados');
    expect(reportTitle('Enero–julio de 2026', 'devengado')).toBe('Ingresos presupuestarios devengados Enero–julio de 2026');
    expect(Object.values(columnLabels(2026, 'devengado')).join(' ')).not.toMatch(/recaud|REC/i);
  });
  it('tiene movimientos propios y respeta la cobertura (julio): septiembre → sin información', () => {
    const node = ds.classification.find((n) => n.level === 'subconcepto')!.id;
    const list = movementsFor(ds, { ...q({ moment: 'devengado' }), nodeId: node, breakdown: 'clasificacion' });
    expect(list.items.every((f) => f.sourceRecordId.startsWith('DEV-DEMO'))).toBe(true);
    expect(total({ moment: 'devengado', month: 9, viewMode: 'monthly' }).actual).toEqual({ value: null, reason: 'sin-informacion' });
  });
  it('por municipio: Σ municipios elegidos = suma de cada uno', () => {
    const a = total({ moment: 'devengado', geographyIds: ['mun-campeche'] }).actual.value!;
    const b = total({ moment: 'devengado', geographyIds: ['mun-carmen'] }).actual.value!;
    expect(total({ moment: 'devengado', geographyIds: ['mun-campeche', 'mun-carmen'] }).actual.value).toBeCloseTo(a + b, 2);
  });
});

describe('Estimado: la Ley de Ingresos de ejemplo', () => {
  it('cifra = Ley estimada del periodo; no se compara consigo misma', () => {
    const est = total({ moment: 'estimado' });
    expect(est.actual.value).toBe(sum(ds.estimates, 2026, JAN_JUL));
    expect(est.actual.value).toBe(est.estimated.value);
    expect(est.diffEstimate).toEqual({ value: null, reason: 'no-aplica-momento' });
    expect(est.pctEstimate).toEqual({ value: null, reason: 'no-aplica-momento' });
    expect(est.pctPrior).toEqual({ value: null, reason: 'pendiente-validacion' });
    expect(buildResumen(ds, q({ moment: 'estimado' })).total.progressPeriod).toEqual({ value: null, reason: 'no-aplica-momento' });
  });
  it('la Ley está calendarizada: meses sin recaudación sí tienen cifra', () => {
    const c = buildComparativo(ds, q({ moment: 'estimado', month: 12 }));
    expect(c.isPartial).toBe(false);
    expect(c.rows[0].actual.value).toBe(sum(ds.estimates, 2026, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]));
  });
  it('no se registra por municipio → N/D (no aplica municipio), nunca 0', () => {
    expect(total({ moment: 'estimado', geographyIds: ['mun-campeche'] }).actual).toEqual({ value: null, reason: 'no-aplica-municipio' });
  });
  it('no tiene movimientos', () => {
    const node = ds.classification.find((n) => n.level === 'subconcepto')!.id;
    expect(movementsFor(ds, { ...q({ moment: 'estimado' }), nodeId: node, breakdown: 'clasificacion' }).count).toBe(0);
  });
});

describe('Modificado: Ley estimada + modificaciones de ejemplo', () => {
  it('cifra = Ley estimada + modificaciones del periodo; comparaciones pendientes', () => {
    const mod = total({ moment: 'modificado' });
    expect(mod.actual.value).toBe(toCents(sum(ds.estimates, 2026, JAN_JUL) + sum(ds.modifications, 2026, JAN_JUL)));
    expect(mod.actual.value).not.toBe(mod.estimated.value);
    for (const c of [mod.diffPrior, mod.pctPrior, mod.diffEstimate, mod.pctEstimate]) expect(c.reason).toBe('pendiente-validacion');
    expect(mod.label).toBe('Total de ingresos presupuestarios modificados');
  });
});

describe('momentos pendientes de validación', () => {
  it.each(['ampliacion-reduccion', 'ampliacion', 'reduccion'] as MomentId[])('%s: "Pendiente", nunca cifras de otro momento', (moment) => {
    const r = total({ moment });
    expect(r.actual).toEqual({ value: null, reason: 'pendiente-validacion' });
    expect(r.priorYear).toEqual({ value: null, reason: 'pendiente-validacion' });
    expect(r.pctPrior.value).toBeNull();
  });
});

describe('coherencia entre módulos', () => {
  it.each(['recaudado', 'devengado', 'estimado', 'modificado'] as MomentId[])('%s: resumen y exploración = comparativo', (moment) => {
    const comp = total({ moment });
    expect(buildResumen(ds, q({ moment })).total.row.actual).toEqual(comp.actual);
    const root = buildExploration(ds, { ...q({ moment }), nodeId: null, breakdown: 'clasificacion' }).total;
    expect(root.actual).toEqual(comp.actual);
  });
  it('los no presupuestarios solo acompañan a Recaudado', () => {
    expect(buildResumen(ds, q()).nonBudget).not.toBeNull();
    expect(buildResumen(ds, q({ moment: 'devengado' })).nonBudget).toBeNull();
  });
});

describe('exportación por momento', () => {
  it('Estimado: sin columnas contra la Ley, rótulos y formatos alineados', async () => {
    const c = buildComparativo(ds, q({ moment: 'estimado' }));
    const t = toExportTable({ comparativo: c, rows: c.rows, filters: [], generatedAt: new Date(2026, 9, 28) });
    expect(t.columns).not.toContain('estimated');
    expect(t.columns).not.toContain('pctEstimate');
    expect(t.title).toMatch(/estimados/);
    expect(t.meta.join(' ')).toMatch(/Momento del ingreso: Estimado/);
    const wb = await buildWorkbook(ExcelJS, t);
    const ws = wb.worksheets[0];
    const headerRow = t.meta.length + 4; // aviso, título, meta, fila en blanco
    const pctCol = t.columns.indexOf('pctPrior') + 2;
    expect(String(ws.getRow(headerRow).getCell(pctCol).value)).toBe(t.header[pctCol - 1]);
    // El formato de porcentaje sigue al id de la columna, aunque falten columnas (fila numérica de prueba).
    const probe = await buildWorkbook(ExcelJS, { ...t, body: [{ cells: ['Prueba', ...t.columns.map(() => 1)], depth: 0, emphasis: false }] });
    const row = probe.worksheets[0].getRow(headerRow + 1);
    expect(t.columns.map((id, i) => [id, row.getCell(i + 2).numFmt])).toEqual(
      t.columns.map((id) => [id, id.startsWith('pct') ? '0.00' : '#,##0.00']),
    );
  });
  it('Recaudado: misma tabla que antes (7 columnas)', () => {
    const c = buildComparativo(ds, q());
    expect(toExportTable({ comparativo: c, rows: c.rows, filters: [], generatedAt: new Date() }).columns).toHaveLength(7);
  });
});

describe('URL: momento del ingreso', () => {
  const periods = [{ fiscalYear: 2026, availableMonths: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], lastRecordedMonth: 7, mock: true as const }];
  const fallback: GlobalFilters = { fiscalYear: 2026, month: 7, viewMode: 'cumulative' };
  const fromUrl = (qs: string, fb = fallback) => normalizeFilters(parseFilters(new URLSearchParams(qs))!, periods, fb);
  it('momento=devengado ida y vuelta; los demás parámetros se conservan', () => {
    const f = fromUrl('ejercicio=2026&periodo=6&vista=rango&inicio=3&momento=devengado&geo=mun-campeche');
    expect(f).toMatchObject({ moment: 'devengado', startMonth: 3, month: 6 });
    const qs = writeFilters(new URLSearchParams(), f);
    expect(qs.get('momento')).toBe('devengado');
    expect(qs.get('inicio')).toBe('3');
  });
  it('sin momento o con un momento desconocido = Recaudado, y la URL no lo escribe', () => {
    expect(fromUrl('ejercicio=2026&periodo=6').moment).toBeUndefined();
    expect(fromUrl('ejercicio=2026&periodo=6&momento=pagado').moment).toBeUndefined();
    expect(fromUrl('ejercicio=2026&periodo=6', { ...fallback, moment: 'devengado' }).moment).toBeUndefined();
    expect(writeFilters(new URLSearchParams('momento=devengado'), { ...fallback, moment: 'recaudado' }).has('momento')).toBe(false);
  });
});
