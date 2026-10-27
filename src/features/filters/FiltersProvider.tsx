import { createContext, useCallback, useContext, useEffect, useMemo, useRef, type ReactNode } from 'react';
import { useSearchParams } from 'react-router';
import { geographies, rubroLines } from '../ingresos/data/structure';
import { useDataset } from '../ingresos/DatasetProvider';
import { periodsFrom, type FiscalYearAvailability } from './data/fiscalPeriods';
import { defaultFilters, normalizeFilters, parseFilters, writeFilters, type FilterDomains, type GlobalFilters } from './model/filters';

const STORAGE_KEY = 'i14:filtros'; // Ajuste de navegación del prototipo (no contiene datos personales).

export interface FilterOption { value: string; label: string }
const rubroOptions: FilterOption[] = rubroLines().map((r) => ({ value: r.id, label: r.label }));
const geographyOptions: FilterOption[] = geographies.map((g) => ({ value: g.id, label: g.label }));
const domains: FilterDomains = { rubroIds: rubroOptions.map((o) => o.value), geographyIds: geographyOptions.map((o) => o.value) };

interface FiltersContextValue {
  filters: GlobalFilters;
  periods: FiscalYearAvailability[];
  rubroOptions: FilterOption[];
  geographyOptions: FilterOption[];
  setFilters: (patch: Partial<GlobalFilters>) => void;
}

const FiltersContext = createContext<FiltersContextValue | null>(null);

function store(f: GlobalFilters) {
  try { sessionStorage.setItem(STORAGE_KEY, JSON.stringify(f)); } catch { /* sin almacenamiento: solo URL */ }
}

function readStored(): Partial<GlobalFilters> | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Partial<GlobalFilters>) : null;
  } catch {
    return null;
  }
}

/**
 * Fuente única de los filtros globales. La URL manda; si una ruta llega sin filtros
 * (p. ej. desde el menú) se completan con la última selección y se escriben en la URL.
 */
export function FiltersProvider({ children }: { children: ReactNode }) {
  const [params, setParams] = useSearchParams();
  const { dataset } = useDataset();
  const periods = useMemo(() => periodsFrom(dataset), [dataset]);
  const fallback = useMemo(() => defaultFilters(periods), [periods]);
  const lastRef = useRef<GlobalFilters>(normalizeFilters(readStored() ?? {}, periods, fallback, domains));

  const filters = useMemo(() => {
    const fromUrl = parseFilters(params);
    return fromUrl ? normalizeFilters(fromUrl, periods, lastRef.current, domains) : lastRef.current;
  }, [params, periods]);

  useEffect(() => {
    lastRef.current = filters;
    store(filters);
    // URL sin filtros o con valores no disponibles → se reescribe con la selección efectiva.
    const canonical = writeFilters(params, filters);
    if (canonical.toString() !== params.toString()) setParams(canonical, { replace: true });
  }, [filters, params, setParams]);

  const setFilters = useCallback(
    (patch: Partial<GlobalFilters>) => {
      const next = normalizeFilters({ ...lastRef.current, ...patch }, periods, lastRef.current, domains);
      // Se guarda de inmediato (no solo en el efecto): si la página se deja antes del siguiente render, no se pierde.
      lastRef.current = next;
      store(next);
      setParams((p) => writeFilters(p, next));
    },
    [setParams, periods],
  );

  const value = useMemo(() => ({ filters, periods, rubroOptions, geographyOptions, setFilters }), [filters, periods, setFilters]);
  return <FiltersContext.Provider value={value}>{children}</FiltersContext.Provider>;
}

export function useGlobalFilters() {
  const ctx = useContext(FiltersContext);
  if (!ctx) throw new Error('useGlobalFilters debe usarse dentro de <FiltersProvider>');
  return ctx;
}
