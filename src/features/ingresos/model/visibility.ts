import { momentOf, type MomentId } from './momentos';
import type { Calc } from './types';

/**
 * Preferencia de presentación «Mostrar conceptos sin movimiento» (S-32). Selector derivado: solo decide qué filas
 * YA calculadas se pintan; nunca cambia importes, totales ni la fuente de datos.
 *
 * Una fila está SIN MOVIMIENTO cuando todas sus cifras de importe visibles son «Sin información» o cero.
 * N/D, «Pendiente» y «No aplica» no cuentan como sin movimiento: llevan su propia explicación y la fila se queda.
 */

type AmountMeasure = 'priorYear' | 'estimated' | 'actual';
type WithAmounts = Record<AmountMeasure, Calc>;

/** Columnas de importe visibles para el momento (con Estimado no se muestra la Ley contra sí misma). */
export function amountColumns(moment?: MomentId): AmountMeasure[] {
  return momentOf(moment).compare.estimate === 'no-aplica' ? ['priorYear', 'actual'] : ['priorYear', 'estimated', 'actual'];
}

const isEmpty = (c: Calc) => c.value === 0 || (c.value === null && c.reason === 'sin-informacion');

export function isWithoutMovement(row: WithAmounts, columns: AmountMeasure[] = ['priorYear', 'estimated', 'actual']): boolean {
  return columns.every((c) => isEmpty(row[c]));
}

export interface VisibleRows<T> {
  rows: T[];
  /** Filas sin movimiento retiradas de la vista (0 si se muestran todas). */
  hidden: number;
}

/**
 * Filas a pintar según la preferencia. `keep` marca las filas que nunca se ocultan (totales y grupos
 * necesarios para leer la jerarquía); `amounts` obtiene las cifras de cada fila.
 */
export function visibleRows<T>(
  rows: T[],
  opts: { showWithoutMovement: boolean; moment?: MomentId; amounts: (r: T) => WithAmounts; keep?: (r: T) => boolean },
): VisibleRows<T> {
  if (opts.showWithoutMovement) return { rows, hidden: 0 };
  const columns = amountColumns(opts.moment);
  const out = rows.filter((r) => opts.keep?.(r) || !isWithoutMovement(opts.amounts(r), columns));
  return { rows: out, hidden: rows.length - out.length };
}
