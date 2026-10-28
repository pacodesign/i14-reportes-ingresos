import type { ClassificationNode, Coverage, Dataset, EstimateFact, ReportLine, RevenueFact } from '../model/types';
import { CRI_RUBROS, geographies, leafConfigs, NON_BUDGET_ANNUAL, reportStructure, type LeafConfig } from './structure';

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

/** Reparte un importe entre los municipios (pesos ficticios ± ruido); el último recibe el residuo para que Σ = total. */
function splitByMunicipio(total: number, rand: () => number): Array<{ geographyId: string; amount: number }> {
  const w = geographies.map((g) => g.weight * (0.8 + rand() * 0.4));
  const sum = w.reduce((a, b) => a + b, 0);
  let assigned = 0;
  return geographies.map((g, i) => {
    const amount = i === geographies.length - 1 ? cents(total - assigned) : cents((total * w[i]) / sum);
    assigned = cents(assigned + amount);
    return { geographyId: g.id, amount };
  });
}
const segment = (i: number) => String(i).padStart(2, '0');

/**
 * Nombres del clasificador que NO coinciden con la jerarquía ejecutiva del comparativo
 * (allí Participaciones y Aportaciones aparecen como "rubros"). Nombre CRI del rubro 8 (S-21).
 */
const CLASSIFICATION_LABELS: Record<string, string> = {
  ...Object.fromEntries(CRI_RUBROS.filter((r) => r.presupuestario).map((r) => [r.code, r.label])),
  '0.1': 'Endeudamiento Interno',
  '8.1': 'Participaciones',
  '8.2': 'Aportaciones',
};

/** Clasificación: rubro/tipo/clase de la estructura + conceptos y subconceptos de ejemplo. */
function buildClassification(): ClassificationNode[] {
  const nodes = new Map<string, ClassificationNode>();
  const fullKey = (id: string) => {
    const [r, t = '0', c = '00', co = '00', sc = '00'] = id.split('.');
    // CI.TI.TF.FE · 1 presupuestario · TI 1 corriente / 3 financiamiento · TF/FE federal (5) o local (1). Formato observado; valores de ejemplo.
    return `1.${r === '0' ? '3' : '1'}.${r === '8' ? '1.5' : '1.1'}.${r}.${t}.${c}.${co}.${sc}`;
  };
  const add = (id: string, label: string, level: ClassificationNode['level'], parentId: string | null) => {
    if (!nodes.has(id)) nodes.set(id, { id, label: CLASSIFICATION_LABELS[id] ?? label, level, parentId, fullKey: fullKey(id), mock: true });
  };
  const walk = (line: ReportLine, rubroLabel?: string, tipoLabel?: string) => {
    if (line.kind === 'rubro') rubroLabel = line.label;
    if (line.kind === 'tipo') tipoLabel = line.label;
    const cfg = (line as ReportLine & { config?: LeafConfig }).config;
    if (cfg) {
      const [r, t] = cfg.prefix.split('.');
      add(r, rubroLabel ?? r, 'rubro', null);
      add(`${r}.${t}`, tipoLabel ?? rubroLabel ?? `${r}.${t}`, 'tipo', r);
      add(cfg.prefix, cfg.label, 'clase', `${r}.${t}`);
      for (let i = 1; i <= cfg.concepts; i++) {
        const co = `${cfg.prefix}.${segment(i)}`;
        add(co, `Concepto de ejemplo ${segment(i)}`, 'concepto', cfg.prefix);
        add(`${co}.00`, `Subconcepto de ejemplo ${segment(i)}.00`, 'subconcepto', co);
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
    if (cfg.months) continue; // estacionales: se generan al final con semilla propia (no alteran las demás cifras)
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
        if (cfg.sinMunicipio) {
          revenue.push({ sourceRecordId: `MOV-DEMO-${String(++seq).padStart(6, '0')}`, fiscalYear: cov.fiscalYear, month, classificationId: sub.id, amount: cents(total) });
        } else {
          for (const part of splitByMunicipio(cents(total), rand)) {
            revenue.push({ sourceRecordId: `MOV-DEMO-${String(++seq).padStart(6, '0')}`, fiscalYear: cov.fiscalYear, month, classificationId: sub.id, ...part });
          }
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
      if (cfg.sinMunicipio) {
        pool.push({ sourceRecordId: id(), fiscalYear: CURRENT_YEAR, month, classificationId: sub, amount: total });
      } else {
        for (const part of splitByMunicipio(total, randPool)) pool.push({ sourceRecordId: id(), fiscalYear: CURRENT_YEAR, month, classificationId: sub, ...part });
      }
    }
  }
  // No presupuestarios (A–D): cobros de TODOS los meses de cada ejercicio; las consultas solo ven los
  // meses con recaudación registrada (cobertura), así que procesar un periodo también los revela.
  const randNb = rng(SEED + 3);
  const nonBudget: RevenueFact[] = [];
  for (const cov of coverage) {
    for (const [code, annual] of Object.entries(NON_BUDGET_ANNUAL)) {
      const base = cov.fiscalYear === CURRENT_YEAR ? annual : annual / 1.05;
      for (const month of cov.estimateMonths) {
        nonBudget.push({ sourceRecordId: `NP-DEMO-${String(++seq).padStart(6, '0')}`, fiscalYear: cov.fiscalYear, month, classificationId: code, amount: cents((base / 12) * (0.75 + randNb() * 0.5)) });
      }
    }
  }
  // Momentos del ingreso (S-31). Devengado: cifras de ejemplo con semilla propia a partir de la Ley estimada
  // del mes (± ruido), NUNCA copiadas de la recaudación. Registradas para todos los meses; las consultas solo
  // ven los meses con información registrada (cobertura), como la recaudación.
  const randDev = rng(SEED + 4);
  const cfgOfSub = new Map(params.map((p) => [p.sub, p.cfg]));
  const accrued: RevenueFact[] = [];
  for (const e of estimates) {
    const cfg = cfgOfSub.get(e.classificationId)!;
    const base = cfg.edge === 'estimado-cero' ? 120_000 + randDev() * 200_000 : e.amount;
    const total = cents(base * (0.9 + randDev() * 0.3));
    const id = () => `DEV-DEMO-${String(++seq).padStart(6, '0')}`;
    if (cfg.sinMunicipio) accrued.push({ sourceRecordId: id(), fiscalYear: e.fiscalYear, month: e.month, classificationId: e.classificationId, amount: total });
    else for (const part of splitByMunicipio(total, randDev)) accrued.push({ sourceRecordId: id(), fiscalYear: e.fiscalYear, month: e.month, classificationId: e.classificationId, ...part });
  }
  // Modificaciones de ejemplo a la Ley estimada: por subconcepto y ejercicio, un ajuste de −6 % a +9 % a partir de un mes.
  const randMod = rng(SEED + 5);
  const modifications: EstimateFact[] = [];
  for (const cov of coverage) {
    for (const { sub } of params) {
      const factor = -0.06 + randMod() * 0.15;
      const from = 3 + Math.floor(randMod() * 6);
      for (const e of estimates.filter((x) => x.fiscalYear === cov.fiscalYear && x.classificationId === sub && x.month >= from)) {
        modifications.push({ fiscalYear: e.fiscalYear, month: e.month, classificationId: sub, amount: cents(e.amount * factor) });
      }
    }
  }
  // Conceptos ESTACIONALES de ejemplo (S-32): Ley, recaudación y devengado solo en sus meses; sin movimiento el
  // resto del año. Semilla propia y al final, para que las cifras previas del dataset no cambien. Sin modificaciones.
  const randSeason = rng(SEED + 6);
  for (const sub of classification.filter((n) => n.level === 'subconcepto')) {
    const cfg = cfgByClase.get(sub.id.split('.').slice(0, 3).join('.'))!;
    if (!cfg.months) continue;
    for (const cov of coverage) {
      const annual = cov.fiscalYear === CURRENT_YEAR ? cfg.annualEstimate : cfg.annualEstimate / 1.04;
      for (const month of cfg.months) {
        const amount = cents((annual / cfg.months.length) * (0.8 + randSeason() * 0.4));
        estimates.push({ fiscalYear: cov.fiscalYear, month, classificationId: sub.id, amount });
        const total = cents(amount * (0.85 + randSeason() * 0.3));
        const target = cov.revenueMonths.includes(month) ? revenue : cov.fiscalYear === CURRENT_YEAR ? pool : null;
        for (const part of splitByMunicipio(total, randSeason)) {
          target?.push({ sourceRecordId: `MOV-DEMO-${String(++seq).padStart(6, '0')}`, fiscalYear: cov.fiscalYear, month, classificationId: sub.id, ...part });
        }
        for (const part of splitByMunicipio(cents(amount * (0.9 + randSeason() * 0.3)), randSeason)) {
          accrued.push({ sourceRecordId: `DEV-DEMO-${String(++seq).padStart(6, '0')}`, fiscalYear: cov.fiscalYear, month, classificationId: sub.id, ...part });
        }
      }
    }
  }
  return { revenue, estimates, pool, nonBudget, accrued, modifications };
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
    dataset: { structure: reportStructure, classification, geographies, revenue: facts.revenue, estimates: facts.estimates, coverage, nonBudgetRevenue: facts.nonBudget, accrued: facts.accrued, modifications: facts.modifications, mock: true },
    pool: facts.pool,
  };
}

const source = buildSource();
/** Dataset BASE (antes de cualquier procesamiento simulado). En la UI usar `useDataset()`. */
export const dataset: Dataset = source.dataset;
/** Fuente SIAF/PIVOT simulada: movimientos que un procesamiento puede incorporar. */
export const sourcePool: RevenueFact[] = source.pool;
