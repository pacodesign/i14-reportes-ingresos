import { Button, DataTable, DataTableCellButton, type DataTableColumn } from '@ds/index';
import type { ColumnId } from '../model/detail';
import type { ExploreRow, Exploration } from '../model/explorar';
import { formatCalc } from '../model/format';
import { COMPARISON_COLUMNS } from './ComparativoTable';
import styles from './ingresos.module.css';

export interface ExploreCell { rowId: string; column: ColumnId }

export interface ExploreTableProps {
  exploration: Exploration;
  caption: string;
  /** Destino al bajar un nivel desde una fila. */
  drillHref: (nodeId: string) => string;
  selected?: ExploreCell | null;
  onSelect: (cell: ExploreCell) => void;
}

/** Tabla de un nivel: hijas del nodo (o delegaciones) + fila final del propio nodo (Σ = total). Mismas columnas que el comparativo. */
export function ExploreTable({ exploration, caption, drillHref, selected, onSelect }: ExploreTableProps) {
  const y = exploration.query.fiscalYear;
  const { total } = exploration;
  const firstHeader = exploration.query.breakdown === 'delegacion' ? 'Delegación' : 'Concepto';

  const columns: DataTableColumn<ExploreRow>[] = [
    {
      id: 'label', header: firstHeader, rowHeader: true, minWidth: '280px',
      cell: (r) => (
        <>
          {r !== total && r.drillable ? (
            <Button variant="text" size="small" trailingIcon="chevron_right" href={drillHref(r.id)} className={styles.rowLink}>
              {r.label}<span className="ds-visually-hidden">: ver su composición</span>
            </Button>
          ) : (
            r === total ? `Total · ${r.label}` : r.label
          )}
          {r.key && <span className={styles.key}>{r.key}</span>}
        </>
      ),
    },
    ...COMPARISON_COLUMNS.map((c) => ({
      id: c.id,
      header: c.header(y),
      numeric: true,
      minWidth: c.kind === 'pct' ? '6.5rem' : '10rem',
      cell: (r: ExploreRow) => (
        <DataTableCellButton
          muted={r[c.id].value === null}
          selected={selected?.rowId === rowKey(r, total) && selected.column === c.id}
          context={`${c.header(y)}, ${r === total ? `total ${r.label}` : r.label}. Ver detalle`}
          onClick={() => onSelect({ rowId: rowKey(r, total), column: c.id })}
        >
          {formatCalc(r[c.id], c.kind)}
        </DataTableCellButton>
      ),
    })),
  ];

  return (
    <DataTable
      caption={caption}
      captionHidden
      columns={columns}
      rows={[...exploration.rows, total]}
      rowKey={(r) => rowKey(r, total)}
      rowKind={(r) => (r === total ? 'total' : 'data')}
      selectedRowKey={selected?.rowId}
      maxHeight="70vh"
      dense
    />
  );
}

/** El total se distingue de una fila hija con el mismo id. */
export const rowKey = (r: ExploreRow, total: ExploreRow) => (r === total ? `total:${r.id}` : r.id);
