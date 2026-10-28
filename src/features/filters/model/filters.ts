import type { FiscalYearAvailability } from '../data/fiscalPeriods';
import { DEFAULT_MOMENT, isMomentId, type MomentId } from '../../ingresos/model/momentos';

/**
 * Filtros globales compartidos por todas las pantallas. Viven en la URL
 * (`?ejercicio=2026&periodo=9`) para conservarse al navegar, recargar y compartir.
 * Rubro y municipio vienen del dataset de demostración (Fase 2).
 */
export interface GlobalFilters {
  fiscalYear: number;
  /** Mes de corte (1–12): el mes consultado (mensual) o el último mes del intervalo (acumulado y rango). */
  month: number;
  /** Solo en rango personalizado: primer mes del intervalo (1–12, ≤ `month`). URL: `inicio=3`. */
  startMonth?: number;
  /** Rubro de la jerarquía ejecutiva (id de ReportLine). */
  rubroId?: string;
  /** Municipios elegidos (ids de Geography). Vacío o ausente = todos. URL: `geo=mun-a,mun-b`. */
  geographyIds?: string[];
  /** Modalidad temporal (guía §5 `FiscalPeriod.viewMode`): un mes, enero → mes, o rango personalizado. */
  viewMode: ViewMode;
  /** Momento del ingreso (S-31). Ausente = Recaudado (compatibilidad). URL: `momento=devengado`. */
  moment?: MomentId;
  /**
   * Preferencia de presentación (S-32): ocultar conceptos sin movimiento en el periodo. Ausente = se muestran todos.
   * URL: `sinmov=ocultar`. No filtra datos: los totales no cambian.
   */
  hideWithoutMovement?: boolean;
}

/** monthly = un solo mes · cumulative = enero → mes de corte · range = mes inicial → mes final (mismo ejercicio). */
export type ViewMode = 'monthly' | 'cumulative' | 'range';

export const FILTER_PARAMS = { fiscalYear: 'ejercicio', month: 'periodo', startMonth: 'inicio', moment: 'momento', rubroId: 'rubro', geographyIds: 'geo', viewMode: 'vista', hideWithoutMovement: 'sinmov' } as const;
const VIEW_PARAM: Record<ViewMode, string> = { monthly: 'mensual', cumulative: 'acumulado', range: 'rango' };
const VIEW_LABEL: Record<ViewMode, string> = { monthly: 'Mensual', cumulative: 'Acumulado', range: 'Rango' };
export const viewModeLabel = (v: ViewMode) => VIEW_LABEL[v];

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
  const start = Number(params.get(FILTER_PARAMS.startMonth));
  if (!params.has(FILTER_PARAMS.fiscalYear) && !params.has(FILTER_PARAMS.month)) return null;
  const vista = params.get(FILTER_PARAMS.viewMode);
  return {
    fiscalYear: Number.isInteger(year) && year > 0 ? year : undefined,
    month: Number.isInteger(month) && month > 0 ? month : undefined,
    startMonth: Number.isInteger(start) && start > 0 ? start : undefined,
    rubroId: params.get(FILTER_PARAMS.rubroId) ?? undefined,
    geographyIds: params.get(FILTER_PARAMS.geographyIds)?.split(',').filter(Boolean) || undefined,
    // Compatibilidad: un enlace con periodo pero sin `vista` (anterior a la vista global) es acumulado.
    viewMode: (Object.keys(VIEW_PARAM) as ViewMode[]).find((v) => VIEW_PARAM[v] === vista) ?? 'cumulative',
    moment: isMomentId(params.get(FILTER_PARAMS.moment)) ? (params.get(FILTER_PARAMS.moment) as MomentId) : undefined,
    hideWithoutMovement: params.get(FILTER_PARAMS.hideWithoutMovement) === 'ocultar' || undefined,
  };
}

/** Rango por defecto al cambiar a «Rango»: el trimestre que termina en el mes de corte (supuesto de interfaz, S-30). */
export const defaultRangeStart = (month: number, available: number[]) => Math.max(Math.min(...available), month - 2);

/**
 * Ajusta una selección a lo disponible: ejercicio inexistente → `fallback`;
 * mes no disponible en el ejercicio → su último mes disponible. En rango, un mes inicial
 * inválido toma el valor por defecto y un rango invertido (inicio > final) se ordena.
 */
export function normalizeFilters(
  partial: Partial<GlobalFilters>,
  periods: FiscalYearAvailability[],
  fallback: GlobalFilters,
  domains?: FilterDomains,
): GlobalFilters {
  const year = periods.find((p) => p.fiscalYear === partial.fiscalYear) ?? periods.find((p) => p.fiscalYear === fallback.fiscalYear) ?? periods[0];
  const wanted = partial.month ?? fallback.month;
  let month = year.availableMonths.includes(wanted) ? wanted : lastMonth(year);
  const viewMode = partial.viewMode ?? fallback.viewMode ?? 'cumulative';
  let startMonth: number | undefined;
  if (viewMode === 'range') {
    const s = partial.startMonth ?? fallback.startMonth;
    startMonth = s !== undefined && year.availableMonths.includes(s) ? s : defaultRangeStart(month, year.availableMonths);
    if (startMonth > month) [startMonth, month] = [month, startMonth];
  }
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
    viewMode,
    ...(startMonth !== undefined ? { startMonth } : {}),
    // Un enlace sin `momento` es Recaudado (no hereda el momento de la sesión): la experiencia previa no cambia.
    ...(partial.moment && partial.moment !== DEFAULT_MOMENT ? { moment: partial.moment } : {}),
    // Igual que el momento: un enlace sin `sinmov` muestra todas las filas.
    ...(partial.hideWithoutMovement ? { hideWithoutMovement: true } : {}),
  };
}

export function writeFilters(params: URLSearchParams, f: GlobalFilters): URLSearchParams {
  const next = new URLSearchParams(params);
  next.set(FILTER_PARAMS.fiscalYear, String(f.fiscalYear));
  next.set(FILTER_PARAMS.month, String(f.month));
  next.set(FILTER_PARAMS.viewMode, VIEW_PARAM[f.viewMode]);
  if (f.moment && f.moment !== DEFAULT_MOMENT) next.set(FILTER_PARAMS.moment, f.moment);
  else next.delete(FILTER_PARAMS.moment);
  if (f.viewMode === 'range' && f.startMonth) next.set(FILTER_PARAMS.startMonth, String(f.startMonth));
  else next.delete(FILTER_PARAMS.startMonth);
  if (f.rubroId) next.set(FILTER_PARAMS.rubroId, f.rubroId);
  else next.delete(FILTER_PARAMS.rubroId);
  if (f.geographyIds?.length) next.set(FILTER_PARAMS.geographyIds, f.geographyIds.join(','));
  else next.delete(FILTER_PARAMS.geographyIds);
  if (f.hideWithoutMovement) next.set(FILTER_PARAMS.hideWithoutMovement, 'ocultar');
  else next.delete(FILTER_PARAMS.hideWithoutMovement);
  return next;
}

export type PeriodSpec = Pick<GlobalFilters, 'month' | 'fiscalYear' | 'viewMode' | 'startMonth'>;

/** Primer mes del periodo: el propio mes (mensual), enero (acumulado) o el mes inicial (rango). */
export const periodStart = (f: Pick<PeriodSpec, 'month' | 'viewMode' | 'startMonth'>) =>
  f.viewMode === 'monthly' ? f.month : f.viewMode === 'range' ? Math.min(f.startMonth ?? f.month, f.month) : 1;

/** Meses del periodo solicitado (1–12), en orden. */
export const periodMonths = (f: Pick<PeriodSpec, 'month' | 'viewMode' | 'startMonth'>) =>
  Array.from({ length: f.month - periodStart(f) + 1 }, (_, i) => periodStart(f) + i);

/** Periodo solicitado; independiente de la cobertura efectiva de recaudación. "Marzo–junio de 2026". */
export const describePeriod = (f: PeriodSpec) => {
  const start = periodStart(f);
  return start === f.month
    ? `${monthName(f.month)} de ${f.fiscalYear}`
    : `${monthName(start)}–${monthName(f.month).toLowerCase()} de ${f.fiscalYear}`;
};

/**
 * Lista legible de municipios elegidos, en orden del catálogo: "Carmen y Escárcega";
 * con `max`, "Campeche, Carmen, Champotón, Escárcega y 2 más". Sin selección → undefined (= todos).
 */
export function listGeographies(ids: string[] | undefined, options: Array<{ value: string; label: string }>, max = Infinity): string | undefined {
  if (!ids?.length) return undefined;
  const names = options.filter((o) => ids.includes(o.value)).map((o) => o.label);
  if (names.length > max) return `${names.slice(0, max).join(', ')} y ${names.length - max} más`;
  return names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} y ${names[names.length - 1]}`;
}

/** Para cifras agregadas: "Carmen" o "Suma de Carmen y Escárcega" (lista completa, sin truncar). */
export function geographySum(ids: string[] | undefined, options: Array<{ value: string; label: string }>): string | undefined {
  const list = listGeographies(ids, options);
  return list && ids!.length > 1 ? `Suma de ${list}` : list;
}

