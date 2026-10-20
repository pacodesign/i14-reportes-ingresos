import { describe, expect, it } from 'vitest';
import { difference, monthsInPeriod, na, ok, progressPct, sumCalcs, variationPct } from './calc';

describe('fórmulas demostrativas', () => {
  it('diferencia = a − b', () => {
    expect(difference(ok(150), ok(100))).toEqual(ok(50));
    expect(difference(ok(0.1 + 0.2), ok(0.3))).toEqual(ok(0)); // sin arrastre de punto flotante
  });

  it('variación % = a / b × 100 − 100 (como el comparativo)', () => {
    expect(variationPct(ok(110), ok(100)).value).toBeCloseTo(10);
    expect(variationPct(ok(50), ok(100)).value).toBeCloseTo(-50);
  });

  it('división entre cero → N/D, nunca 0 %', () => {
    expect(variationPct(ok(100), ok(0))).toEqual(na('division-entre-cero'));
    expect(progressPct(ok(100), ok(0))).toEqual(na('division-entre-cero'));
  });

  it('avance = a / b × 100 (S-16)', () => {
    expect(progressPct(ok(73), ok(100)).value).toBeCloseTo(73);
    expect(progressPct(na('periodo-parcial'), ok(1))).toEqual(na('periodo-parcial'));
  });

  it('una base sin información se propaga con su motivo', () => {
    expect(difference(ok(1), na('sin-informacion'))).toEqual(na('sin-informacion'));
    expect(variationPct(na('no-aplica-delegacion'), ok(1))).toEqual(na('no-aplica-delegacion'));
  });

  it('suma ignora ausencias, pero si todo falta no devuelve 0', () => {
    expect(sumCalcs([ok(1.1), na('sin-informacion'), ok(2.2)])).toEqual(ok(3.3));
    expect(sumCalcs([na('sin-informacion'), na('sin-informacion')])).toEqual(na('sin-informacion'));
    expect(sumCalcs([])).toEqual(na('sin-informacion'));
  });

  it('periodo: mensual = el mes; acumulado = enero..mes', () => {
    expect(monthsInPeriod(7, 'monthly')).toEqual([7]);
    expect(monthsInPeriod(3, 'cumulative')).toEqual([1, 2, 3]);
  });
});
