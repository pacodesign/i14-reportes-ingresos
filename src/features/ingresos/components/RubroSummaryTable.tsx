import { Button, DataTable, DataTableCellButton, LinearProgress, type DataTableColumn } from '@ds/index';
import { columnLabels, formatCalc } from '../model/format';
import type { ResumenLine } from '../model/resumen';
import type { CellRef } from './ComparativoTable';
import styles from './ingresos.module.css';

export interface RubroSummaryTableProps {
  lines: ResumenLine[];
  total: ResumenLine;
  fiscalYear: number;
  caption: string;
  /** Destino del comparativo filtrado por la línea (solo rubros). */
  comparativoHref: (lineId: string) => string | null;
  selected?: CellRef | null;
  onSelect: (cell: CellRef) => void;
}

/** Resumen por rubro: cifras del comparativo + avance del periodo y anual. La fila final es el total (Σ = total). */
export function RubroSummaryTable({ lines, total, fiscalYear, caption, comparativoHref, selected, onSelect }: RubroSummaryTableProps) {
  const labels = columnLabels(fiscalYear);
  const cellBtn = (l: ResumenLine, column: 'actual' | 'estimated' | 'pctPrior', header: string) => (
    <DataTableCellButton
      muted={l.row[column].value === null}
      selected={selected?.lineId === l.row.lineId && selected.column === column}
      context={`${header}, ${l.row.label}. Ver detalle`}
      onClick={() => onSelect({ lineId: l.row.lineId, column })}
    >
      {formatCalc(l.row[column], column === 'pctPrior' ? 'pct' : 'amount')}
    </DataTableCellButton>
  );
  const pct = (c: ResumenLine['progressPeriod']) => (c.value === null ? formatCalc(c, 'pct') : `${formatCalc(c, 'pct')} %`);

  const columns: DataTableColumn<ResumenLine>[] = [
    {
      id: 'label', header: 'Rubro', rowHeader: true, minWidth: '220px',
      cell: (l) => {
        const href = l === total ? null : comparativoHref(l.row.lineId);
        return href ? (
          <Button variant="text" size="small" trailingIcon="arrow_forward" href={href} className={styles.rowLink}>
            {l.row.label}<span className="ds-visually-hidden">: ver en el comparativo</span>
          </Button>
        ) : l.row.label;
      },
    },
    { id: 'actual', header: labels.actual, numeric: true, minWidth: '10rem', cell: (l) => cellBtn(l, 'actual', labels.actual) },
    { id: 'estimated', header: labels.estimated, numeric: true, minWidth: '10rem', cell: (l) => cellBtn(l, 'estimated', labels.estimated) },
    { id: 'progressPeriod', header: 'Avance del periodo', numeric: true, minWidth: '7rem', cell: (l) => pct(l.progressPeriod) },
    {
      id: 'progressAnnual', header: `Avance anual (LI ${fiscalYear})`, numeric: true, minWidth: '9rem',
      cell: (l) => (
        <div className={styles.progressCell}>
          <span>{pct(l.progressAnnual)}</span>
          {l.progressAnnual.value !== null && (
            <LinearProgress value={Math.min(100, Math.max(0, l.progressAnnual.value))} label={`Avance anual, ${l.row.label}`} />
          )}
        </div>
      ),
    },
    { id: 'pctPrior', header: `% vs. ${fiscalYear - 1}`, numeric: true, minWidth: '6.5rem', cell: (l) => cellBtn(l, 'pctPrior', `% vs. ${fiscalYear - 1}`) },
  ];

  return (
    <DataTable
      caption={caption}
      captionHidden
      columns={columns}
      rows={[...lines, total]}
      rowKey={(l) => `${l === total ? 'total:' : ''}${l.row.lineId}`}
      rowKind={(l) => (l === total ? 'total' : 'data')}
      selectedRowKey={selected ? `${selected.lineId === total.row.lineId ? 'total:' : ''}${selected.lineId}` : undefined}
      dense
    />
  );
}
