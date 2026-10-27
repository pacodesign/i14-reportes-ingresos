import type { FiscalYearAvailability } from '../data/fiscalPeriods';

/**
 * Filtros globales compartidos por todas las pantallas. Viven en la URL
 * (`?ejercicio=2026&periodo=9`) para conservarse al navegar, recargar y compartir.
 * Rubro y municipio vienen del dataset de demostración (Fase 2).
 */
export interface GlobalFilters {
  fiscalYear: number;
  /** Mes de corte (1–12). */
  month: number;
  /** Rubro de la jerarquía ejecutiva (id de ReportLine). */
  rubroId?: string;
  /** Municipios elegidos (ids de Geography). Vacío o ausente = todos. URL: `geo=mun-a,mun-b`. */
  geographyIds?: string[];
  /** Vista mensual o acumulada (guía §5 `FiscalPeriod.viewMode`), compartida por resumen y comparativo. */
  viewMode: ViewMode;
}

export type ViewMode = 'monthly' | 'cumulative';

export const FILTER_PARAMS = { fiscalYear: 'ejercicio', month: 'periodo', rubroId: 'rubro', geographyIds: 'geo', viewMode: 'vista' } as const;
const VIEW_PARAM: Record<ViewMode, string> = { monthly: 'mensual', cumulative: 'acumulado' };

export const MONTH_NAMES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
] as const;

export const monthName = (month: number) => MONTH_NAMES[month - 1] ?? '';

const lastMonth = (p: FiscalYearAvailability) => p.lastRecordedMonth ?? Math.max(...p.availableMonths);

/** Ejercicio más reciente y su último mes con recaudación registrada. */
export function defaultFilters(periods: FiscalYearAvailability[]): GlobalFilters {
  const latest = [...periods].sort((a, b) => b.fiscalYear - a.fiscalYear)[0];
  return { fiscalYear: latest.fiscalYear, month: lastMonth(latest), viewMode: 'cumulative' };
}

/** Valores válidos de los filtros de dimensión (lo que no exista se descarta). */
export interface FilterDomains {
  rubroIds: string[];
  geographyIds: string[];
}

/** Lee los filtros de la URL. Devuelve null si la URL no trae ejercicio ni periodo. */
export function parseFilters(params: URLSearchParams): Partial<GlobalFilters> | null {
  const year = Number(params.get(FILTER_PARAMS.fiscalYear));
  const month = Number(params.get(FILTER_PARAMS.month));
  if (!params.has(FILTER_PARAMS.fiscalYear) && !params.has(FILTER_PARAMS.month)) return null;
  return {
    fiscalYear: Number.isInteger(year) && year > 0 ? year : undefined,
    month: Number.isInteger(month) && month > 0 ? month : undefined,
    rubroId: params.get(FILTER_PARAMS.rubroId) ?? undefined,
    geographyIds: params.get(FILTER_PARAMS.geographyIds)?.split(',').filter(Boolean) || undefined,
    viewMode: params.get(FILTER_PARAMS.viewMode) === VIEW_PARAM.monthly ? 'monthly' : params.get(FILTER_PARAMS.viewMode) === VIEW_PARAM.cumulative ? 'cumulative' : undefined,
  };
}

/**
 * Ajusta una selección a lo disponible: ejercicio inexistente → `fallback`;
 * mes no disponible en el ejercicio → su último mes disponible.
 */
export function normalizeFilters(
  partial: Partial<GlobalFilters>,
  periods: FiscalYearAvailability[],
  fallback: GlobalFilters,
  domains?: FilterDomains,
): GlobalFilters {
  const year = periods.find((p) => p.fiscalYear === partial.fiscalYear) ?? periods.find((p) => p.fiscalYear === fallback.fiscalYear) ?? periods[0];
  const wanted = partial.month ?? fallback.month;
  const month = year.availableMonths.includes(wanted) ? wanted : lastMonth(year);
  const keep = (v: string | undefined, valid?: string[]) => (v && (!valid || valid.includes(v)) ? v : undefined);
  // Solo valores válidos, sin repetir y en el orden del catálogo; ninguno → undefined (= todos).
  const keepMany = (vs: string[] | undefined, valid?: string[]) => {
    const set = new Set(vs ?? []);
    const out = valid ? valid.filter((v) => set.has(v)) : [...set];
    return out.length ? out : undefined;
  };
  return {
    fiscalYear: year.fiscalYear,
    month,
    rubroId: keep(partial.rubroId, domains?.rubroIds),
    geographyIds: keepMany(partial.geographyIds, domains?.geographyIds),
    viewMode: partial.viewMode ?? fallback.viewMode ?? 'cumulative',
  };
}

export function writeFilters(params: URLSearchParams, f: GlobalFilters): URLSearchParams {
  const next = new URLSearchParams(params);
  next.set(FILTER_PARAMS.fiscalYear, String(f.fiscalYear));
  next.set(FILTER_PARAMS.month, String(f.month));
  next.set(FILTER_PARAMS.viewMode, VIEW_PARAM[f.viewMode]);
  if (f.rubroId) next.set(FILTER_PARAMS.rubroId, f.rubroId);
  else next.delete(FILTER_PARAMS.rubroId);
  if (f.geographyIds?.length) next.set(FILTER_PARAMS.geographyIds, f.geographyIds.join(','));
  else next.delete(FILTER_PARAMS.geographyIds);
  return next;
}

/** "Septiembre 2026" */
export const describePeriod = (f: GlobalFilters) => `${monthName(f.month)} ${f.fiscalYear}`;

/** Texto corto de los municipios elegidos: undefined (todos) · "Campeche" · "Campeche, Carmen" · "3 municipios". */
export function describeGeographies(ids: string[] | undefined, options: Array<{ value: string; label: string }>): string | undefined {
  if (!ids?.length) return undefined;
  const names = options.filter((o) => ids.includes(o.value)).map((o) => o.label);
  return names.length <= 2 ? names.join(', ') : `${names.length} municipios`;
}
