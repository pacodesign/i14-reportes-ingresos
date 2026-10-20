import { describe, expect, it } from 'vitest';
import { dataset as base, sourcePool as pool } from '../data/dataset';
import { applyProcessed, canProcess, nextProcessableMonth, periodAvailability, processPeriod } from './actualizacion';
import { toCents } from './calc';
import { buildComparativo } from './comparativo';
import { buildExploration } from './explorar';
import { buildResumen } from './resumen';

const sumPool = (m: number) => toCents(pool.filter((f) => f.fiscalYear === 2026 && f.month === m).reduce((a, f) => a + f.amount, 0));

describe('disponibilidad y orden de procesamiento', () => {
  it('2026: ene–jul disponibles, ago–dic pendientes en la fuente simulada; 2025 completo', () => {
    expect(periodAvailability(base, pool, 2026, 7)).toBe('disponible');
    expect(periodAvailability(base, pool, 2026, 8)).toBe('pendiente');
    expect(periodAvailability(base, pool, 2026, 12)).toBe('pendiente');
    expect(nextProcessableMonth(base, pool, 2026)).toBe(8);
    expect(nextProcessableMonth(base, pool, 2025)).toBeNull();
  });

  it('no se procesa un mes disponible ni se salta un pendiente', () => {
    expect(canProcess(base, pool, 2026, 7).ok).toBe(false);
    const skip = canProcess(base, pool, 2026, 9);
    expect(skip.ok).toBe(false);
    expect(!skip.ok && skip.reason).toMatch(/Primero procesa agosto 2026/);
    expect(() => processPeriod(base, pool, 2026, 9, 'correcto')).toThrow();
  });

  it('la fuente simulada no altera las cifras publicadas (sin solaparse)', () => {
    const published = new Set(base.revenue.map((f) => f.sourceRecordId));
    expect(pool.every((f) => !published.has(f.sourceRecordId) && f.month >= 8)).toBe(true);
  });
});

describe('procesamiento correcto', () => {
  const { run, dataset } = processPeriod(base, pool, 2026, 8, 'correcto', new Date(2026, 9, 19));

  it('queda disponible, con comprobaciones en verde y total = Σ movimientos', () => {
    expect(run.status).toBe('disponible');
    expect(run.checks.every((c) => c.ok)).toBe(true);
    expect(run.total).toBeCloseTo(sumPool(8), 2);
    expect(periodAvailability(dataset, pool, 2026, 8)).toBe('disponible');
    expect(nextProcessableMonth(dataset, pool, 2026)).toBe(9);
  });

  it('no muta el dataset base', () => {
    expect(periodAvailability(base, pool, 2026, 8)).toBe('pendiente');
  });

  it('las consultas ven el mes nuevo con las mismas funciones', () => {
    const monthly = buildComparativo(dataset, { fiscalYear: 2026, month: 8, viewMode: 'monthly' }).rows[0];
    expect(monthly.actual.value).toBeCloseTo(sumPool(8), 2);
    const cum = buildComparativo(dataset, { fiscalYear: 2026, month: 8, viewMode: 'cumulative' });
    expect(cum.isPartial).toBe(false);
    expect(buildResumen(dataset, { fiscalYear: 2026, month: 8, viewMode: 'cumulative' }).total.progressPeriod.value).not.toBeNull();
    expect(buildExploration(dataset, { fiscalYear: 2026, month: 8, viewMode: 'monthly', nodeId: null, breakdown: 'clasificacion' }).total.actual.value).toBeCloseTo(sumPool(8), 2);
  });

  it('a septiembre acumulado sigue parcial (hasta agosto)', () => {
    const c = buildComparativo(dataset, { fiscalYear: 2026, month: 9, viewMode: 'cumulative' });
    expect(c.isPartial).toBe(true);
    expect(c.revenueThroughMonth).toBe(8);
  });
});

describe('error simulado', () => {
  const { run, dataset } = processPeriod(base, pool, 2026, 8, 'clave-no-reconocida');

  it('falla el reconocimiento del clasificador y no incorpora nada', () => {
    expect(run.status).toBe('error');
    expect(run.checks.find((c) => c.id === 'clasificador')!.ok).toBe(false);
    expect(run.total).toBeNull();
    expect(run.warnings[0]).toMatch(/No se incorporó información/);
    expect(dataset).toBe(base);
  });
});

describe('sesión', () => {
  it('reconstruir con los periodos procesados = procesar en orden', () => {
    const a = processPeriod(base, pool, 2026, 8, 'correcto').dataset;
    const b = processPeriod(a, pool, 2026, 9, 'correcto').dataset;
    const rebuilt = applyProcessed(base, pool, [{ fiscalYear: 2026, month: 8 }, { fiscalYear: 2026, month: 9 }]);
    expect(rebuilt.revenue).toEqual(b.revenue);
    expect(rebuilt.coverage).toEqual(b.coverage);
  });

  it('ignora periodos inválidos guardados (p. ej. fuera de orden)', () => {
    expect(applyProcessed(base, pool, [{ fiscalYear: 2026, month: 10 }])).toEqual(base);
  });
});
