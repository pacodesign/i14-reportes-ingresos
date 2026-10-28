import { describe, expect, it } from 'vitest';
import { dataset as ds } from '../data/dataset';
import { toExportTable } from '../export/exportXlsx';
import { normalizeFilters, parseFilters, writeFilters, type GlobalFilters } from '../../filters/model/filters';
import { na, ok } from './calc';
import { buildComparativo, selectLevels, DETAIL_LEVELS } from './comparativo';
import { buildExploration } from './explorar';
import { buildResumen } from './resumen';
import type { ComparativoQuery, ComparisonRow } from './types';
import { isWithoutMovement, visibleRows } from './visibility';

const q = (over: Partial<ComparativoQuery> = {}): ComparativoQuery => ({ fiscalYear: 2026, month: 7, viewMode: 'monthly', ...over });
const keep = (r: ComparisonRow) => r.kind === 'total' || r.kind === 'grupo';
const hide = (rows: ComparisonRow[], moment?: ComparativoQuery['moment']) =>
  visibleRows(rows, { showWithoutMovement: false, moment, amounts: (r) => r, keep });

describe('regla «sin movimiento»', () => {
  it('cero y «Sin información» cuentan como sin movimiento; N/D, Pendiente y No aplica no', () => {
    const row = (c: ReturnType<typeof ok>) => ({ priorYear: na('sin-informacion'), estimated: ok(0), actual: c });
    expect(isWithoutMovement(row(na('sin-informacion')))).toBe(true);
    expect(isWithoutMovement(row(ok(0)))).toBe(true);
    expect(isWithoutMovement(row(ok(0.01)))).toBe(false);
    expect(isWithoutMovement(row(ok(-5)))).toBe(false);
    expect(isWithoutMovement(row(na('no-aplica-municipio')))).toBe(false);
    expect(isWithoutMovement(row(na('pendiente-validacion')))).toBe(false);
    expect(isWithoutMovement(row(na('division-entre-cero')))).toBe(false);
  });
  it('solo considera las columnas visibles (con Estimado no se muestra la Ley contra sí misma)', () => {
    const r = { priorYear: na('sin-informacion'), estimated: ok(10), actual: na('sin-informacion') };
    expect(isWithoutMovement(r, ['priorYear', 'actual'])).toBe(true);
    expect(isWithoutMovement(r)).toBe(false);
  });
});

describe('comparativo: ocultar sin cambiar cifras', () => {
  const all = selectLevels(buildComparativo(ds, q()).rows, DETAIL_LEVELS);

  it('julio mensual: se ocultan los conceptos estacionales sin movimiento, nada más', () => {
    const { rows, hidden } = hide(all);
    const gone = all.filter((r) => !rows.includes(r));
    expect(hidden).toBe(gone.length);
    expect(gone.map((r) => r.label)).toEqual(expect.arrayContaining(['Derechos de temporada (ejemplo)', 'Productos de temporada (ejemplo)', 'Aprovechamientos de temporada (ejemplo)']));
    expect(gone.every((r) => isWithoutMovement(r))).toBe(true);
    expect(gone.some((r) => r.kind === 'total' || r.kind === 'grupo')).toBe(false);
  });
  it('ocultar no cambia totales ni subtotales; mostrar restaura la jerarquía completa', () => {
    const before = JSON.stringify(all);
    const { rows } = hide(all);
    for (const r of rows) expect(r).toBe(all.find((a) => a.lineId === r.lineId)); // mismas filas, mismas cifras
    expect(rows[0].actual).toEqual(all[0].actual);
    expect(visibleRows(all, { showWithoutMovement: true, amounts: (r) => r }).rows).toBe(all);
    expect(JSON.stringify(all)).toBe(before); // no se mutan los datos
  });
  it('conserva el nivel de detalle elegido', () => {
    const levels = ['rubro', 'tipo', 'clase'] as const;
    const { rows } = hide(selectLevels(buildComparativo(ds, q()).rows, [...levels]));
    expect(rows.every((r) => ['total', 'grupo', ...levels].includes(r.kind))).toBe(true);
  });
  it('un concepto con cifras en algún mes del periodo no se oculta (Derechos de temporada, enero–julio)', () => {
    const cum = selectLevels(buildComparativo(ds, q({ viewMode: 'cumulative' })).rows, DETAIL_LEVELS);
    const gone = cum.filter((r) => !hide(cum).rows.includes(r)).map((r) => r.label);
    expect(gone).toContain('Productos de temporada (ejemplo)');
    expect(gone).not.toContain('Derechos de temporada (ejemplo)');
  });
  it('periodo sin captura (septiembre): con Ley o año anterior la fila se queda; solo salen los estacionales', () => {
    const sep = selectLevels(buildComparativo(ds, q({ month: 9 })).rows, DETAIL_LEVELS);
    const { rows } = hide(sep);
    const gone = sep.filter((r) => !rows.includes(r));
    expect(rows.map((r) => r.label)).toContain('Recargos'); // recaudación «Sin información», pero con Ley y año anterior
    expect(gone.every((r) => /temporada|ejemplo/.test(r.label))).toBe(true);
    expect(gone.filter((r) => r.kind === 'clase')).toHaveLength(3);
  });
  it('con municipio: las filas N/D (no se registran por municipio) se quedan', () => {
    const geo = selectLevels(buildComparativo(ds, q({ geographyIds: ['mun-carmen'] })).rows, DETAIL_LEVELS);
    const kept = hide(geo).rows.map((r) => r.label);
    expect(kept).toContain('Fondo General de Participaciones');
  });
});

describe('resumen y exploración', () => {
  it('resumen: los rubros CRI sin línea (2, 3, 7, 9) se ocultan; el total no cambia', () => {
    const res = buildResumen(ds, q());
    const v = visibleRows(res.breakdown, { showWithoutMovement: false, amounts: (l) => l.row });
    expect(v.hidden).toBe(4);
    expect(v.rows.map((l) => l.code)).not.toContain('2');
    expect(res.total.row.actual).toEqual(buildComparativo(ds, q()).rows[0].actual);
  });
  it('exploración: el nodo conserva su total aunque se oculten hijos', () => {
    const ex = buildExploration(ds, { ...q(), nodeId: '5.1', breakdown: 'clasificacion' });
    const v = visibleRows(ex.rows, { showWithoutMovement: false, amounts: (r) => r });
    expect(v.hidden).toBe(1);
    expect(v.rows.map((r) => r.id)).not.toContain('5.1.09');
    expect(ex.total.actual.value).toBeCloseTo(v.rows.reduce((a, r) => a + (r.actual.value ?? 0), 0), 2);
  });
});

describe('exportación y URL', () => {
  it('se exporta lo visible e informa cuántas filas se ocultaron', () => {
    const c = buildComparativo(ds, q());
    const v = hide(selectLevels(c.rows, DETAIL_LEVELS));
    const t = toExportTable({ comparativo: c, rows: v.rows, filters: [], generatedAt: new Date(2026, 9, 28), hiddenRows: v.hidden });
    expect(t.body).toHaveLength(v.rows.length);
    expect(t.meta.join(' ')).toMatch(new RegExp(`Filas ocultas: ${v.hidden} conceptos sin movimiento`));
    expect(toExportTable({ comparativo: c, rows: c.rows, filters: [], generatedAt: new Date() }).meta.join(' ')).not.toMatch(/Filas ocultas/);
  });
  it('sinmov=ocultar ida y vuelta; sin el parámetro se muestran todas', () => {
    const periods = [{ fiscalYear: 2026, availableMonths: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], lastRecordedMonth: 7, mock: true as const }];
    const fb: GlobalFilters = { fiscalYear: 2026, month: 7, viewMode: 'cumulative' };
    const f = normalizeFilters(parseFilters(new URLSearchParams('ejercicio=2026&periodo=7&sinmov=ocultar'))!, periods, fb);
    expect(f.hideWithoutMovement).toBe(true);
    expect(writeFilters(new URLSearchParams(), f).get('sinmov')).toBe('ocultar');
    expect(normalizeFilters(parseFilters(new URLSearchParams('ejercicio=2026&periodo=7'))!, periods, { ...fb, hideWithoutMovement: true }).hideWithoutMovement).toBeUndefined();
    expect(writeFilters(new URLSearchParams('sinmov=ocultar'), { ...f, hideWithoutMovement: false }).has('sinmov')).toBe(false);
  });
});
