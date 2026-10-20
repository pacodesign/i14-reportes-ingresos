import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { dataset as baseDataset, sourcePool } from './data/dataset';
import { applyProcessed, processPeriod, type ProcessedPeriod, type ProcessingRun, type ProcessingScenario } from './model/actualizacion';
import type { Dataset, RevenueFact } from './model/types';

// Estado de la SIMULACIÓN, solo en esta sesión del navegador (ajuste de prototipo, sin datos personales).
const KEY_PERIODS = 'i14:procesados';
const KEY_RUNS = 'i14:procesamientos';

interface DatasetContextValue {
  /** Dataset vigente = base + periodos procesados en la sesión. Fuente ÚNICA para todas las vistas. */
  dataset: Dataset;
  pool: RevenueFact[];
  runs: ProcessingRun[];
  process: (fiscalYear: number, month: number, scenario: ProcessingScenario) => ProcessingRun;
  reset: () => void;
}

const DatasetContext = createContext<DatasetContextValue | null>(null);

function read<T>(key: string): T | null {
  try {
    const raw = sessionStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}
function write(key: string, value: unknown) {
  try { sessionStorage.setItem(key, JSON.stringify(value)); } catch { /* sin almacenamiento: vive en memoria */ }
}

export function DatasetProvider({ children }: { children: ReactNode }) {
  const [processed, setProcessed] = useState<ProcessedPeriod[]>(() => read<ProcessedPeriod[]>(KEY_PERIODS) ?? []);
  const [runs, setRuns] = useState<ProcessingRun[]>(() => read<ProcessingRun[]>(KEY_RUNS) ?? []);
  const dataset = useMemo(() => applyProcessed(baseDataset, sourcePool, processed), [processed]);

  useEffect(() => write(KEY_PERIODS, processed), [processed]);
  useEffect(() => write(KEY_RUNS, runs), [runs]);

  const process = useCallback((fiscalYear: number, month: number, scenario: ProcessingScenario) => {
    const { run } = processPeriod(dataset, sourcePool, fiscalYear, month, scenario);
    setRuns((r) => [run, ...r]);
    if (run.status === 'disponible') setProcessed((p) => [...p, { fiscalYear, month }]);
    return run;
  }, [dataset]);

  const reset = useCallback(() => { setProcessed([]); setRuns([]); }, []);

  const value = useMemo(() => ({ dataset, pool: sourcePool, runs, process, reset }), [dataset, runs, process, reset]);
  return <DatasetContext.Provider value={value}>{children}</DatasetContext.Provider>;
}

export function useDataset() {
  const ctx = useContext(DatasetContext);
  if (!ctx) throw new Error('useDataset debe usarse dentro de <DatasetProvider>');
  return ctx;
}
