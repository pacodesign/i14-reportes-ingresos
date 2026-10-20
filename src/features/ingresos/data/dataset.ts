import type { ClassificationNode, Coverage, Dataset, EstimateFact, ReportLine, RevenueFact } from '../model/types';
import { geographies, leafConfigs, reportStructure, type LeafConfig } from './structure';

/**
 * FUENTE ÚNICA de datos de demostración para todas las vistas y exportaciones.
 * Importes FICTICIOS generados con semilla fija (reproducibles). No provienen de SIAF ni del Excel real.
 */

const SEED = 14_2026;
const CURRENT_YEAR = 2026;
const PRIOR_YEAR = 2025;

/** Cobertura de ejemplo: reproduce el caso observado (estimado calendarizado de 12 meses, recaudación capturada hasta julio). */
export const coverage: Coverage[] = [
  { fiscalYear: CURRENT_YEAR, estimateMonths: range(1, 12), revenueMonths: range(1, 7) },
  { fiscalYear: PRIOR_YEAR, estimateMonths: range(1, 12), revenueMonths: range(1, 12) },
];

function range(from: number, to: number) {
  return Array.from({ length: to - from + 1 }, (_, i) => from + i);
}

/** PRNG determinista (mulberry32). */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const cents = (n: number) => Math.round(n * 100) / 100;
const segment = (i: number) => String(i).padStart(2, '0');

/**
 * Nombres del clasificador que NO coinciden con la jerarquía ejecutiva del comparativo
 * (allí Participaciones y Aportaciones aparecen como "rubros"). Nombre CRI del rubro 8 (S-21).
 */
const CLASSIFICATION_LABELS: Record<string, string> = {
  '8': 'Participaciones, Aportaciones, Convenios, Incentivos derivados de la colaboración fiscal y Fondos distintos de aportaciones',
  '8.1': 'Participaciones',
  '8.2': 'Aportaciones',
};

/** Clasificación: rubro/tipo/clase de la estructura + conceptos y subconceptos de ejemplo. */
function buildClassification(): ClassificationNode[] {
  const nodes = new Map<string, ClassificationNode>();
  const fullKey = (id: string, federal: boolean) => {
    const [r, t, c = '00', co = '00', sc = '00'] = id.split('.');
    // CI.TI.TF.FE · 1 presupuestario · 1 corriente · TF/FE según origen (formato observado; valores de ejemplo).
    return `1.1.${federal ? '1.5' : '1.1'}.${r}.${t}.${c}.${co}.${sc}`;
  };
  const add = (id: string, label: string, level: ClassificationNode['level'], parentId: string | null, federal: boolean) => {
    if (!nodes.has(id)) nodes.set(id, { id, label: CLASSIFICATION_LABELS[id] ?? label, level, parentId, fullKey: fullKey(id, federal), mock: true });
  };
  const walk = (line: ReportLine, rubroLabel?: string, tipoLabel?: string) => {
    if (line.kind === 'rubro') rubroLabel = line.label;
    if (line.kind === 'tipo') tipoLabel = line.label;
    const cfg = (line as ReportLine & { config?: LeafConfig }).config;
    if (cfg) {
      const [r, t] = cfg.prefix.split('.');
      add(r, rubroLabel ?? r, 'rubro', null, !!cfg.federal);
      add(`${r}.${t}`, tipoLabel ?? rubroLabel ?? `${r}.${t}`, 'tipo', r, !!cfg.federal);
      add(cfg.prefix, cfg.label, 'clase', `${r}.${t}`, !!cfg.federal);
      for (let i = 1; i <= cfg.concepts; i++) {
        const co = `${cfg.prefix}.${segment(i)}`;
        add(co, `Concepto de ejemplo ${segment(i)}`, 'concepto', cfg.prefix, !!cfg.federal);
        add(`${co}.00`, `Subconcepto de ejemplo ${segment(i)}.00`, 'subconcepto', co, !!cfg.federal);
      }
    }
    line.children?.forEach((c) => walk(c, rubroLabel, tipoLabel));
  };
  walk(reportStructure);
  return [...nodes.values()];
}

function buildFacts(classification: ClassificationNode[]) {
  const rand = rng(SEED);
  const revenue: RevenueFact[] = [];
  const estimates: EstimateFact[] = [];
  let seq = 0;
  const cfgByClase = new Map(leafConfigs().map((c) => [c.prefix, c]));
  const params: Array<{ sub: string; cfg: LeafConfig; share: number; weights: number[]; wSum: number }> = [];

  for (const sub of classification.filter((n) => n.level === 'subconcepto')) {
    const clase = sub.id.split('.').slice(0, 3).join('.');
    const cfg = cfgByClase.get(clase)!;
    const siblings = classification.filter((n) => n.level === 'subconcepto' && n.id.startsWith(`${clase}.`)).length;
    const share = cfg.annualEstimate / siblings;
    const weights = range(1, 12).map(() => 0.7 + rand() * 0.6);
    const wSum = weights.reduce((a, b) => a + b, 0);
    const growth = 0.02 + rand() * 0.06;
    params.push({ sub: sub.id, cfg, share, weights, wSum });

    for (const cov of coverage) {
      if (cfg.edge === 'sin-anio-anterior' && cov.fiscalYear === PRIOR_YEAR) continue;
      const annual = cov.fiscalYear === CURRENT_YEAR ? share : share / (1 + growth);
      for (const month of cov.estimateMonths) {
        estimates.push({ fiscalYear: cov.fiscalYear, month, classificationId: sub.id, amount: cents((annual * weights[month - 1]) / wSum) });
      }
      for (const month of cov.revenueMonths) {
        // Recaudación = estimado del mes ± 15 %; "Otros aprovechamientos" recauda sin estimado (caso de borde).
        const base = cfg.edge === 'estimado-cero' ? 150_000 + rand() * 250_000 : (annual * weights[month - 1]) / wSum;
        const total = base * (0.85 + rand() * 0.3);
        if (cfg.federal) {
          revenue.push({ sourceRecordId: `MOV-DEMO-${String(++seq).padStart(6, '0')}`, fiscalYear: cov.fiscalYear, month, classificationId: sub.id, amount: cents(total) });
        } else {
          const splitA = cents(total * (0.5 + rand() * 0.2));
          revenue.push({ sourceRecordId: `MOV-DEMO-${String(++seq).padStart(6, '0')}`, fiscalYear: cov.fiscalYear, month, classificationId: sub.id, geographyId: geographies[0].id, amount: splitA });
          revenue.push({ sourceRecordId: `MOV-DEMO-${String(++seq).padStart(6, '0')}`, fiscalYear: cov.fiscalYear, month, classificationId: sub.id, geographyId: geographies[1].id, amount: cents(cents(total) - splitA) });
        }
      }
    }
    if (cfg.edge === 'estimado-cero') {
      for (const e of estimates) if (e.classificationId === sub.id) e.amount = 0;
    }
  }
  // Fuente SIMULADA (Fase 5): movimientos de los meses aún no procesados del ejercicio en curso.
  // Semilla aparte para no alterar las cifras ya publicadas del dataset.
  const randPool = rng(SEED + 1);
  const pool: RevenueFact[] = [];
  const current = coverage.find((c) => c.fiscalYear === CURRENT_YEAR)!;
  for (const month of current.estimateMonths.filter((m) => !current.revenueMonths.includes(m))) {
    for (const { sub, cfg, share, weights, wSum } of params) {
      const base = cfg.edge === 'estimado-cero' ? 150_000 + randPool() * 250_000 : (share * weights[month - 1]) / wSum;
      const total = cents(base * (0.85 + randPool() * 0.3));
      const id = () => `MOV-DEMO-${String(++seq).padStart(6, '0')}`;
      if (cfg.federal) {
        pool.push({ sourceRecordId: id(), fiscalYear: CURRENT_YEAR, month, classificationId: sub, amount: total });
      } else {
        const splitA = cents(total * (0.5 + randPool() * 0.2));
        pool.push({ sourceRecordId: id(), fiscalYear: CURRENT_YEAR, month, classificationId: sub, geographyId: geographies[0].id, amount: splitA });
        pool.push({ sourceRecordId: id(), fiscalYear: CURRENT_YEAR, month, classificationId: sub, geographyId: geographies[1].id, amount: cents(total - splitA) });
      }
    }
  }
  return { revenue, estimates, pool };
}

/** Genera el dataset completo; mismo resultado en cada llamada (semilla fija). */
export function buildDataset(): Dataset {
  return buildSource().dataset;
}

/** Dataset publicado + fuente simulada de movimientos aún no procesados (Fase 5). */
export function buildSource(): { dataset: Dataset; pool: RevenueFact[] } {
  const classification = buildClassification();
  const facts = buildFacts(classification);
  return {
    dataset: { structure: reportStructure, classification, geographies, revenue: facts.revenue, estimates: facts.estimates, coverage, mock: true },
    pool: facts.pool,
  };
}

const source = buildSource();
/** Dataset BASE (antes de cualquier procesamiento simulado). En la UI usar `useDataset()`. */
export const dataset: Dataset = source.dataset;
/** Fuente SIAF/PIVOT simulada: movimientos que un procesamiento puede incorporar. */
export const sourcePool: RevenueFact[] = source.pool;
