import { useId, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { cx } from '../../utils/cx';
import styles from './DataTable.module.css';

export type DataTableRowKind = 'data' | 'emphasis' | 'subtotal' | 'total';

export interface DataTableColumn<Row> {
  id: string;
  header: ReactNode;
  /** Celda de la fila. Debe devolver texto ya formateado (el DS no formatea importes). */
  cell: (row: Row) => ReactNode;
  /** Cifras: alineadas a la derecha y con dígitos tabulares. */
  numeric?: boolean;
  /** Primera columna como encabezado de fila (`<th scope="row">`). */
  rowHeader?: boolean;
  /** Ancho mínimo (CSS). */
  minWidth?: string;
}

export interface DataTableProps<Row> {
  /** Título accesible de la tabla. Visible salvo `captionHidden`. */
  caption: ReactNode;
  captionHidden?: boolean;
  columns: DataTableColumn<Row>[];
  rows: Row[];
  rowKey: (row: Row) => string;
  /** Tipo de fila: énfasis = peso medio; subtotal/total = peso + fondo (+ filete en total), no solo color. */
  rowKind?: (row: Row) => DataTableRowKind;
  /** Nivel de sangría de la primera columna (jerarquías). */
  rowDepth?: (row: Row) => number;
  /** Contenido cuando no hay filas (p. ej. EmptyState). */
  empty?: ReactNode;
  /** Encabezado fijo al desplazar verticalmente dentro de `maxHeight`. */
  maxHeight?: string;
  dense?: boolean;
  /** Fila resaltada (p. ej. la que tiene abierto su detalle). */
  selectedRowKey?: string;
  className?: string;
}

export interface DataTableCellButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  /** Texto visible de la celda (cifra ya formateada). */
  children: ReactNode;
  /** Contexto solo para lectores de pantalla (concepto, columna, acción). Se agrega al nombre visible (WCAG 2.5.3). */
  context: string;
  /** Valor ausente ("Sin información", "N/D"): tono atenuado. */
  muted?: boolean;
  selected?: boolean;
}

/** Celda accionable: la cifra es el botón (abre su detalle). Mantiene alineación y dígitos tabulares. */
export function DataTableCellButton({ children, context, muted, selected, className, ...rest }: DataTableCellButtonProps) {
  return (
    <button type="button" className={cx(styles.cellButton, muted && styles.muted, selected && styles.cellSelected, className)} aria-pressed={selected ?? undefined} {...rest}>
      {children}
      <span className="ds-visually-hidden">{`, ${context}`}</span>
    </button>
  );
}

/**
 * Tabla de datos densa para cifras. Desplazamiento horizontal dentro de su propio
 * contenedor (enfocable con teclado), nunca de la página.
 */
export function DataTable<Row>({
  caption, captionHidden, columns, rows, rowKey, rowKind, rowDepth, empty, maxHeight, dense, selectedRowKey, className,
}: DataTableProps<Row>) {
  const captionId = useId();
  const isEmpty = rows.length === 0;
  return (
    <div className={cx(styles.frame, className)}>
      <div
        className={styles.scroll}
        style={maxHeight ? { maxHeight } : undefined}
        role="region"
        aria-labelledby={captionId}
        tabIndex={0}
      >
        <table className={cx(styles.table, dense && styles.dense)}>
          <caption id={captionId} className={cx(styles.caption, captionHidden && 'ds-visually-hidden')}>{caption}</caption>
          <thead>
            <tr>
              {columns.map((c) => (
                <th key={c.id} scope="col" className={cx(c.numeric && styles.numeric)} style={c.minWidth ? { minWidth: c.minWidth } : undefined}>
                  {c.header}
                </th>
              ))}
            </tr>
          </thead>
          {!isEmpty && (
            <tbody>
              {rows.map((row) => {
                const kind = rowKind?.(row) ?? 'data';
                const depth = rowDepth?.(row) ?? 0;
                return (
                  <tr key={rowKey(row)} className={cx(kind !== 'data' && styles[kind], selectedRowKey === rowKey(row) && styles.selectedRow)}>
                    {columns.map((c, i) => {
                      const Cell = c.rowHeader ? 'th' : 'td';
                      return (
                        <Cell
                          key={c.id}
                          scope={c.rowHeader ? 'row' : undefined}
                          className={cx(c.numeric && styles.numeric, c.rowHeader && styles.rowHeader)}
                          style={i === 0 && depth ? { paddingInlineStart: `calc(var(--_cell-pad) + ${depth} * var(--ds-space-5))` } : undefined}
                        >
                          {c.cell(row)}
                        </Cell>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          )}
        </table>
      </div>
      {/* Fuera del área desplazable: el mensaje siempre se ve al ancho del contenedor. */}
      {isEmpty && <div className={styles.emptyBlock}>{empty ?? 'Sin información'}</div>}
    </div>
  );
}
