import { DataTable, Text, type DataTableColumn } from '@ds/index';
import { monthName } from '../../filters/model/filters';
import type { MovementList } from '../model/explorar';
import { formatAmount, formatCalc } from '../model/format';
import styles from './ingresos.module.css';

type Row = MovementList['items'][number] | { sourceRecordId: 'total'; month: 0; geographyLabel: string; amount: number | null };

/** Movimientos sintéticos que forman la cifra de un subconcepto (procedencia simulada, S-22). */
export function MovementsTable({ list, caption }: { list: MovementList; caption: string }) {
  const columns: DataTableColumn<Row>[] = [
    { id: 'id', header: 'Movimiento (sintético)', rowHeader: true, cell: (r) => (r.sourceRecordId === 'total' ? `Total (${list.count} movimientos)` : <span className={styles.mono}>{r.sourceRecordId}</span>) },
    { id: 'mes', header: 'Mes', cell: (r) => (r.month ? monthName(r.month) : '') },
    { id: 'geo', header: 'Delegación', cell: (r) => r.geographyLabel },
    { id: 'importe', header: 'Importe', numeric: true, cell: (r) => (r.amount === null ? formatCalc(list.total, 'amount') : formatAmount(r.amount)) },
  ];
  const rows: Row[] = [...list.items, { sourceRecordId: 'total', month: 0, geographyLabel: '', amount: list.total.value }];
  return (
    <>
      <DataTable caption={caption} captionHidden columns={columns} rows={rows} rowKey={(r) => r.sourceRecordId} rowKind={(r) => (r.sourceRecordId === 'total' ? 'total' : 'data')} dense maxHeight="50vh" />
      <Text variant="body-small" color="on-surface-variant">
        {list.count > list.items.length ? `Se muestran ${list.items.length} de ${list.count} movimientos; el total incluye todos. ` : ''}
        Movimientos y claves de ejemplo: equivalen a "5 Ley de Ingresos Recaudada" (abonos) del origen, pero no son registros reales.
      </Text>
    </>
  );
}
