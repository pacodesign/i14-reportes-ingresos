import { Button, DataTable, DataTableCellButton, LinearProgress, type DataTableColumn } from '@ds/index';
import { columnLabels, formatCalc } from '../model/format';
import type { ResumenLine } from '../model/resumen';
import type { CellRef } from './ComparativoTable';
import { momentOf, type MomentId } from '../model/momentos';
import { amountColumns, isWithoutMovement } from '../model/visibility';
import { NoMovementMark } from './WithoutMovement';
import styles from './ingresos.module.css';

export interface RubroSummaryTableProps {
  lines: ResumenLine[];
  total: ResumenLine;
  fiscalYear: number;
  /** Momento del ingreso: rotula las columnas y oculta la Ley si el momento es el Estimado. */
  moment?: MomentId;
  caption: string;
  /** Enlace del nombre de la fila (comparativo filtrado o exploración); null = sin enlace. */
  linkFor: (line: ResumenLine) => { href: string; hint: string } | null;
  /** Encabezado de la primera columna. */
  firstHeader?: string;
  selected?: CellRef | null;
  onSelect: (cell: CellRef) => void;
  /**
   * comparativo = mismas columnas y orden que el Comparativo de ingresos (S-34): año anterior · estimado ·
   * cifra del ejercicio · diferencia · % vs. año anterior. avance = tabla complementaria con los avances
   * del periodo y anual de las mismas filas.
   */
  view?: 'comparativo' | 'avance';
}

type AmountColumn = 'priorYear' | 'estimated' | 'actual' | 'diffPrior' | 'pctPrior';

/** Resumen por rubro: cifras del comparativo, o sus avances (`view`). La fila final es el total (Σ = total). */
export function RubroSummaryTable({ lines, total, fiscalYear, moment, caption, linkFor, firstHeader = 'Rubro', selected, onSelect, view = 'comparativo' }: RubroSummaryTableProps) {
  const labels = columnLabels(fiscalYear, moment);
  const kindOf = (column: AmountColumn) => (column === 'pctPrior' ? 'pct' : 'amount');
  const cellBtn = (l: ResumenLine, column: AmountColumn, header: string) => !l.hasDetail ? (
    // Sin línea en el comparativo (rubros sin datos, no presupuestarios): cifra sin panel de detalle.
    <span className={l.row[column].value === null ? styles.mutedCell : undefined}>{formatCalc(l.row[column], kindOf(column))}</span>
  ) : (
    <DataTableCellButton
      muted={l.row[column].value === null}
      selected={selected?.lineId === l.row.lineId && selected.column === column}
      context={`${header}, ${l.row.label}. Ver detalle`}
      onClick={() => onSelect({ lineId: l.row.lineId, column })}
    >
      {formatCalc(l.row[column], kindOf(column))}
    </DataTableCellButton>
  );
  const pct = (c: ResumenLine['progressPeriod']) => (c.value === null ? formatCalc(c, 'pct') : `${formatCalc(c, 'pct')} %`);

  const amount = (id: AmountColumn, header: string, minWidth = '10rem'): DataTableColumn<ResumenLine> =>
    ({ id, header, numeric: true, minWidth, cell: (l) => cellBtn(l, id, header) });
  const labelColumn: DataTableColumn<ResumenLine> = {
    id: 'label', header: firstHeader, rowHeader: true, minWidth: '260px',
    cell: (l) => {
      const link = l === total ? null : linkFor(l);
      const mark = l !== total && isWithoutMovement(l.row, amountColumns(moment)) && <NoMovementMark />;
      return link ? (
        <>
          <Button variant="text" size="small" trailingIcon="arrow_forward" href={link.href} className={styles.rowLink}>
            {l.row.label}<span className="ds-visually-hidden">: {link.hint}</span>
          </Button>
          {mark}
        </>
      ) : <>{l.row.label}{mark}</>;
    },
  };
  // Secuencia del Comparativo de ingresos: el estimado antes que la cifra del ejercicio.
  const comparativoColumns = [
    labelColumn,
    amount('priorYear', labels.priorYear),
    amount('estimated', labels.estimated),
    amount('actual', labels.actual),
    amount('diffPrior', labels.diffPrior),
    amount('pctPrior', `% vs. ${fiscalYear - 1}`, '6.5rem'),
  ];
  const avanceColumns: DataTableColumn<ResumenLine>[] = [
    labelColumn,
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
  ];
  const columns = view === 'avance' ? avanceColumns : comparativoColumns;

  return (
    <DataTable
      caption={caption}
      captionHidden
      columns={momentOf(moment).compare.estimate === 'no-aplica' ? columns.filter((c) => c.id !== 'estimated') : columns}
      rows={[...lines, total]}
      rowKey={(l) => `${l === total ? 'total:' : ''}${l.row.lineId}`}
      rowKind={(l) => (l === total ? 'total' : 'data')}
      selectedRowKey={selected ? `${selected.lineId === total.row.lineId ? 'total:' : ''}${selected.lineId}` : undefined}
      dense
    />
  );
}
