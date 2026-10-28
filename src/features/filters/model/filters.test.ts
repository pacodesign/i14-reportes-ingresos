import { describe, expect, it } from 'vitest';
import type { FiscalYearAvailability } from '../data/fiscalPeriods';
import {
  defaultRangeStart, describePeriod, geographySum, listGeographies, normalizeFilters, parseFilters, periodMonths, viewModeLabel, writeFilters, type GlobalFilters,
} from './filters';

const periods: FiscalYearAvailability[] = [
  { fiscalYear: 2026, availableMonths: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], lastRecordedMonth: 7, mock: true },
  { fiscalYear: 2025, availableMonths: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], lastRecordedMonth: 12, mock: true },
];
const fallback: GlobalFilters = { fiscalYear: 2026, month: 7, viewMode: 'cumulative' };
const fromUrl = (qs: string) => normalizeFilters(parseFilters(new URLSearchParams(qs))!, periods, fallback);

describe('periodo: mensual, acumulado y rango', () => {
  it('meses de cada modalidad', () => {
    expect(periodMonths({ month: 9, viewMode: 'monthly' })).toEqual([9]);
    expect(periodMonths({ month: 9, viewMode: 'cumulative' })).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(periodMonths({ month: 6, viewMode: 'range', startMonth: 3 })).toEqual([3, 4, 5, 6]);
  });

  it('textos del periodo', () => {
    expect(describePeriod({ fiscalYear: 2026, month: 6, viewMode: 'range', startMonth: 3 })).toBe('Marzo–junio de 2026');
    expect(describePeriod({ fiscalYear: 2026, month: 9, viewMode: 'cumulative' })).toBe('Enero–septiembre de 2026');
    expect(describePeriod({ fiscalYear: 2026, month: 9, viewMode: 'monthly' })).toBe('Septiembre de 2026');
    expect(describePeriod({ fiscalYear: 2026, month: 4, viewMode: 'range', startMonth: 4 })).toBe('Abril de 2026');
    expect(viewModeLabel('range')).toBe('Rango');
  });

  it('rango por defecto: el trimestre que termina en el mes de corte', () => {
    expect(defaultRangeStart(6, periods[0].availableMonths)).toBe(4);
    expect(defaultRangeStart(2, periods[0].availableMonths)).toBe(1);
  });
});

describe('URL: compatibilidad y rango', () => {
  it('los enlaces existentes siguen funcionando', () => {
    expect(fromUrl('ejercicio=2026&periodo=9&vista=mensual')).toMatchObject({ month: 9, viewMode: 'monthly' });
    expect(fromUrl('ejercicio=2026&periodo=9&vista=acumulado')).toMatchObject({ month: 9, viewMode: 'cumulative' });
    expect(fromUrl('ejercicio=2026&periodo=9')).toMatchObject({ month: 9, viewMode: 'cumulative' });
    // Aunque la sesión venga de otra vista, un enlace sin `vista` abre como acumulado.
    expect(normalizeFilters(parseFilters(new URLSearchParams('ejercicio=2026&periodo=9'))!, periods, { ...fallback, viewMode: 'monthly' }).viewMode).toBe('cumulative');
    expect(fromUrl('ejercicio=2026&periodo=9&vista=acumulado').startMonth).toBeUndefined();
  });

  it('rango marzo–junio: ida y vuelta por la URL', () => {
    const f = fromUrl('ejercicio=2026&periodo=6&vista=rango&inicio=3&rubro=r-1&geo=mun-campeche');
    expect(f).toMatchObject({ fiscalYear: 2026, month: 6, startMonth: 3, viewMode: 'range' });
    const qs = writeFilters(new URLSearchParams('nodo=1.1.02'), f);
    expect(qs.get('nodo')).toBe('1.1.02'); // parámetros ajenos a los filtros intactos
    expect(qs.get('vista')).toBe('rango');
    expect(qs.get('inicio')).toBe('3');
    expect(qs.get('rubro')).toBe('r-1'); // los demás parámetros se conservan
    expect(qs.get('geo')).toBe('mun-campeche');
  });

  it('salir del rango quita el parámetro inicio', () => {
    const qs = writeFilters(new URLSearchParams('inicio=3'), { fiscalYear: 2026, month: 6, viewMode: 'monthly' });
    expect(qs.has('inicio')).toBe(false);
  });

  it('rango invertido o inválido se corrige', () => {
    expect(fromUrl('ejercicio=2026&periodo=3&vista=rango&inicio=6')).toMatchObject({ startMonth: 3, month: 6 });
    expect(fromUrl('ejercicio=2026&periodo=6&vista=rango&inicio=40')).toMatchObject({ startMonth: 4, month: 6 });
    expect(fromUrl('ejercicio=2026&periodo=6&vista=rango')).toMatchObject({ startMonth: 4, month: 6 });
  });

  it('el rango se conserva al cambiar otros filtros', () => {
    const range: GlobalFilters = { fiscalYear: 2026, month: 6, startMonth: 3, viewMode: 'range' };
    expect(normalizeFilters({ ...range, rubroId: 'r-1' }, periods, range)).toMatchObject({ startMonth: 3, month: 6, viewMode: 'range' });
    expect(normalizeFilters({ ...range, fiscalYear: 2025 }, periods, range)).toMatchObject({ fiscalYear: 2025, startMonth: 3, month: 6 });
  });
});

describe('municipios: textos de la selección', () => {
  const opts = ['Calkiní', 'Campeche', 'Carmen', 'Champotón', 'Escárcega'].map((l) => ({ value: l.toLowerCase(), label: l }));
  it('Todos = sin texto; uno; varios con «y»; más de max con «y N más»', () => {
    expect(listGeographies(undefined, opts)).toBeUndefined();
    expect(listGeographies(['carmen'], opts)).toBe('Carmen');
    expect(listGeographies(['escárcega', 'carmen'], opts)).toBe('Carmen y Escárcega'); // orden del catálogo
    expect(listGeographies(opts.map((o) => o.value), opts, 4)).toBe('Calkiní, Campeche, Carmen, Champotón y 1 más');
  });
  it('cifra agregada: «Suma de …» solo con dos o más', () => {
    expect(geographySum(['carmen'], opts)).toBe('Carmen');
    expect(geographySum(['carmen', 'escárcega'], opts)).toBe('Suma de Carmen y Escárcega');
  });
  it('URL: repetidos y desconocidos se depuran', () => {
    const f = normalizeFilters(parseFilters(new URLSearchParams('ejercicio=2026&periodo=7&geo=mun-carmen,mun-carmen,mun-x'))!, periods, fallback, { rubroIds: [], geographyIds: ['mun-carmen', 'mun-escarcega'] });
    expect(f.geographyIds).toEqual(['mun-carmen']);
  });
});
