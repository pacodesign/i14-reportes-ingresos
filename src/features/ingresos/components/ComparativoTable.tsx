import { DataTable, DataTableCellButton, EmptyState, type DataTableColumn, type DataTableRowKind } from '@ds/index';
import type { ColumnId } from '../model/detail';
import { momentOf, type MomentId } from '../model/momentos';
import { columnLabels, formatCalc } from '../model/format';
import type { Comparativo, ComparisonRow, ReportLineKind } from '../model/types';
import { amountColumns, isWithoutMovement } from '../model/visibility';
import { NoMovementMark } from './WithoutMovement';

export interface CellRef { lineId: string; column: ColumnId }

const rowKind: Record<ReportLineKind, DataTableRowKind> = {
  total: 'total', grupo: 'subtotal', rubro: 'subtotal', tipo: 'emphasis', clase: 'data', concepto: 'data', subconcepto: 'data',
};

/** Columnas en el orden y con los nombres del comparativo de referencia (años dinámicos). */
export const COMPARISON_COLUMNS: Array<{ id: ColumnId; kind: 'amount' | 'pct'; header: (y: number, m?: MomentId) => string }> = [
  { id: 'priorYear', kind: 'amount', header: (y, m) => columnLabels(y, m).priorYear },
  { id: 'estimated', kind: 'amount', header: (y, m) => columnLabels(y, m).estimated },
  { id: 'actual', kind: 'amount', header: (y, m) => columnLabels(y, m).actual },
  { id: 'diffPrior', kind: 'amount', header: (y, m) => columnLabels(y, m).diffPrior },
  { id: 'pctPrior', kind: 'pct', header: (y) => `% vs. ${y - 1}` },
  { id: 'diffEstimate', kind: 'amount', header: (y, m) => columnLabels(y, m).diffEstimate },
  { id: 'pctEstimate', kind: 'pct', header: (y) => `% vs. LI ${y}` },
];

/** Columnas visibles para el momento: si la comparación contra la LI no aplica (Estimado), la Ley no se repite. */
export const columnsForMoment = (m?: MomentId) =>
  momentOf(m).compare.estimate === 'no-aplica' ? COMPARISON_COLUMNS.filter((c) => !['estimated', 'diffEstimate', 'pctEstimate'].includes(c.id)) : COMPARISON_COLUMNS;

export interface ComparativoTableProps {
  comparativo: Comparativo;
  rows: ComparisonRow[];
  caption: string;
  selected?: CellRef | null;
  onSelect: (cell: CellRef) => void;
}

export function ComparativoTable({ comparativo, rows, caption, selected, onSelect }: ComparativoTableProps) {
  const y = comparativo.query.fiscalYear;
  const mo = comparativo.query.moment;
  const columns: DataTableColumn<ComparisonRow>[] = [
    {
      id: 'concepto', header: 'Concepto', rowHeader: true, minWidth: '300px',
      cell: (r) => <>{r.label}{r.kind !== 'total' && r.kind !== 'grupo' && isWithoutMovement(r, amountColumns(mo)) && <NoMovementMark />}</>,
    },
    ...columnsForMoment(mo).map((c) => ({
      id: c.id,
      header: c.header(y, mo),
      numeric: true,
      minWidth: c.kind === 'pct' ? '6.5rem' : '10rem',
      cell: (r: ComparisonRow) => {
        const value = r[c.id];
        const isSel = selected?.lineId === r.lineId && selected.column === c.id;
        return (
          <DataTableCellButton
            muted={value.value === null}
            selected={isSel}
            context={`${c.header(y, mo)}, ${r.label}. Ver detalle`}
            onClick={() => onSelect({ lineId: r.lineId, column: c.id })}
          >
            {formatCalc(value, c.kind)}
          </DataTableCellButton>
        );
      },
    })),
  ];

  return (
    <DataTable
      caption={caption}
      captionHidden
      columns={columns}
      rows={rows}
      rowKey={(r) => r.lineId}
      rowKind={(r) => rowKind[r.kind]}
      rowDepth={(r) => r.depth}
      selectedRowKey={selected?.lineId}
      maxHeight="70vh"
      dense
      empty={<EmptyState headingLevel={3} icon="table_chart" title="Sin información" description="No hay conceptos para los filtros elegidos. Prueba con otro rubro o municipio." />}
    />
  );
}
