import type { ViewMode } from '../../filters/model/filters';
import type { MomentId } from './momentos';

/**
 * Contrato de datos DEL PROTOTIPO (guía §5). No es el contrato de integración con SIAF/PIVOT:
 * los nombres siguen la estructura observada (docs/F2_analisis_fuentes_y_plan.md §4) solo como referencia.
 */

/** Niveles del clasificador por rubros (DGI_CAT_003). */
export type ClassificationLevel = 'rubro' | 'tipo' | 'clase' | 'concepto' | 'subconcepto';

export interface ClassificationNode {
  /** Clave compuesta relativa al presupuestario: "RUBRO.TIPO.CLASE.CONCEPTO.SUBCONCEPTO" (p. ej. "1.1.02.01.00"). */
  id: string;
  label: string;
  level: ClassificationLevel;
  parentId: string | null;
  /** Clave completa de 9 segmentos con el formato del PIVOT (CI.TI.TF.FE.R.T.CC.CO.SC). Sintética. */
  fullKey: string;
  mock: true;
}

export interface Geography {
  id: string;
  label: string;
  /** Municipio de Campeche. El origen observado tiene Delegaciones (oficinas), no municipios (S-12). */
  kind: 'municipio';
  abbreviation: string;
  mock: true;
}

/** Movimiento de recaudación sintético (equivale a "5 Ley de Ingresos Recaudada" · ABONO). */
export interface RevenueFact {
  sourceRecordId: string;
  fiscalYear: number;
  month: number;
  /** Subconcepto (hoja del clasificador). */
  classificationId: string;
  geographyId?: string;
  amount: number;
}

/** Ley de Ingresos estimada, calendarizada por mes (como LI26). Sin municipio: no se distribuye territorialmente. */
export interface EstimateFact {
  fiscalYear: number;
  month: number;
  classificationId: string;
  amount: number;
}

/** Línea del reporte ejecutivo (jerarquía del comparativo, no del CRI). */
/** total · grupo · rubro · tipo · clase = jerarquía ejecutiva; concepto · subconcepto = clasificador bajo cada clase. */
export type ReportLineKind = 'total' | 'grupo' | 'rubro' | 'tipo' | 'clase' | 'concepto' | 'subconcepto';

export interface ReportLine {
  id: string;
  label: string;
  kind: ReportLineKind;
  /** Hojas: prefijo de clasificación que agregan ("1.1.02"). Las demás suman a sus hijas. */
  classificationPrefix?: string;
  /** Hoja que no se registra por municipio (transferencias federales, financiamientos). */
  sinMunicipio?: boolean;
  children?: ReportLine[];
}

/** Meses con información registrada por ejercicio (cobertura declarada del dataset). */
export interface Coverage {
  fiscalYear: number;
  estimateMonths: number[];
  revenueMonths: number[];
}

export interface Dataset {
  structure: ReportLine;
  classification: ClassificationNode[];
  geographies: Geography[];
  revenue: RevenueFact[];
  estimates: EstimateFact[];
  coverage: Coverage[];
  /** Cobros NO presupuestarios (rubros A–D, `classificationId` = clave del rubro). Fuera del comparativo (S-28). */
  nonBudgetRevenue: RevenueFact[];
  /** Momento «Devengado»: hechos de EJEMPLO independientes (no derivados de la recaudación), S-31. */
  accrued: RevenueFact[];
  /** Modificaciones de EJEMPLO a la Ley estimada; Modificado = estimado + modificaciones (supuesto, S-31). */
  modifications: EstimateFact[];
  mock: true;
}

export type { ViewMode };

/** Por qué una cifra no se puede determinar. */
export type NaReason = 'sin-informacion' | 'division-entre-cero' | 'periodo-parcial' | 'no-aplica-municipio' | 'sin-ley-estimada' | 'pendiente-validacion' | 'no-aplica-momento';

/** Valor calculado: número o "no determinable" con su motivo. */
export type Calc = { value: number; reason?: undefined } | { value: null; reason: NaReason };

export type CalculationStatus = 'completo' | 'parcial' | 'sin-informacion';

export interface ComparisonRow {
  lineId: string;
  label: string;
  kind: ReportLineKind;
  depth: number;
  priorYear: Calc;
  estimated: Calc;
  actual: Calc;
  /** REC − REC año anterior */
  diffPrior: Calc;
  /** REC / REC ant × 100 − 100 */
  pctPrior: Calc;
  /** REC − LI */
  diffEstimate: Calc;
  /** REC / LI × 100 − 100 */
  pctEstimate: Calc;
  calculationStatus: CalculationStatus;
}

export interface ComparativoQuery {
  fiscalYear: number;
  month: number;
  viewMode: ViewMode;
  /** Rango personalizado: primer mes (≤ month). */
  startMonth?: number;
  /** Momento del ingreso de las columnas "año" y "año anterior" (S-31). Ausente = Recaudado. */
  moment?: MomentId;
  rubroId?: string;
  /** Municipios elegidos (suma de sus cifras). Vacío o ausente = todos. */
  geographyIds?: string[];
}

export interface Comparativo {
  query: ComparativoQuery;
  rows: ComparisonRow[];
  /** Meses que abarca el periodo consultado. */
  months: number[];
  /** Último mes con recaudación del ejercicio en el rango (si el rango es parcial). */
  revenueThroughMonth: number | null;
  isPartial: boolean;
  priorYearAvailable: boolean;
}
