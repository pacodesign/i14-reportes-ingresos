import { useMemo } from 'react';
import { Button, DataTable, Divider, SidePanel, Tag, Text, type DataTableColumn } from '@ds/index';
import { useDataset } from '../DatasetProvider';
import { geographies } from '../data/structure';
import { findLine, reportTree } from '../model/comparativo';
import { cellDetail, type ColumnId, type CompositionItem } from '../model/detail';
import { columnLabels, describeScope, FORMULAS, formatCalc, NA_EXPLANATION } from '../model/format';
import { sumCalcs } from '../model/calc';
import type { ComparativoQuery } from '../model/types';
import { describeGeographies, monthName } from '../../filters/model/filters';
import styles from './ingresos.module.css';

const MEASURE_SOURCE: Record<'priorYear' | 'estimated' | 'actual', string> = {
  priorYear: 'Suma de movimientos de recaudación del ejercicio anterior (equivale a "5 Ley de Ingresos Recaudada", abonos).',
  estimated: 'Suma de la Ley de Ingresos estimada calendarizada por mes.',
  actual: 'Suma de movimientos de recaudación del ejercicio (equivale a "5 Ley de Ingresos Recaudada", abonos).',
};

const kindOf = (c: ColumnId) => (c === 'pctPrior' || c === 'pctEstimate' ? 'pct' : 'amount');

export interface CifraDetailPanelProps {
  query: ComparativoQuery;
  cell: { lineId: string; column: ColumnId } | null;
  rubroLabel?: string;
  /** Destino de "Explorar composición" (Fase 4). */
  exploreHref?: (lineId: string, column: ColumnId) => string;
  onClose: () => void;
}

/** Detalle contextual de una cifra: valor, contexto, fórmula, composición y procedencia sintética. */
export function CifraDetailPanel({ query, cell, rubroLabel, exploreHref, onClose }: CifraDetailPanelProps) {
  const { dataset } = useDataset();
  const detail = useMemo(() => (cell ? cellDetail(dataset, query, cell.lineId, cell.column) : null), [dataset, query, cell]);
  if (!cell || !detail) return <SidePanel open={false} onClose={onClose} title="">{null}</SidePanel>;

  const labels = columnLabels(query.fiscalYear);
  const colLabel = labels[cell.column];
  const kind = kindOf(cell.column);
  const geo = describeGeographies(query.geographyIds, geographies.map((g) => ({ value: g.id, label: g.label })));
  const line = findLine(reportTree(dataset), cell.lineId)!;
  const isBase = cell.column === 'priorYear' || cell.column === 'estimated' || cell.column === 'actual';
  const scopeYear = cell.column === 'priorYear' ? query.fiscalYear - 1 : query.fiscalYear;

  const compositionColumns: DataTableColumn<CompositionItem | { id: 'suma'; label: string; value: ReturnType<typeof sumCalcs> }>[] = [
    { id: 'label', header: detail.compositionLevel === 'concepto' ? 'Concepto (ejemplo)' : 'Línea', rowHeader: true, cell: (r) => (
      <>{r.label}{'key' in r && r.key ? <span className={styles.key}>{r.key}</span> : null}</>
    ) },
    { id: 'value', header: 'Importe', numeric: true, cell: (r) => formatCalc(r.value, 'amount') },
  ];
  const compositionRows = detail.composition.length
    ? [...detail.composition, { id: 'suma' as const, label: 'Suma', value: sumCalcs(detail.composition.map((c) => c.value)) }]
    : [];

  return (
    <SidePanel
      open
      onClose={onClose}
      title={detail.row.label}
      subtitle={`${colLabel} · ${describeScope({ ...query, fiscalYear: scopeYear })}`}
      width="440px"
      footer={
        <>
          {exploreHref && <Button variant="tonal" icon="account_tree" href={exploreHref(cell.lineId, cell.column)}>Explorar composición</Button>}
          <Button variant="text" onClick={onClose}>Cerrar</Button>
        </>
      }
    >
      <div className={styles.valueBlock}>
        <Text variant="headline-small" as="p" className={styles.value}>{formatCalc(detail.value, kind)}{kind === 'pct' && detail.value.value !== null ? ' %' : ''}</Text>
        {detail.value.value === null && <Text variant="body-medium" color="on-surface-variant">{NA_EXPLANATION[detail.value.reason]}</Text>}
        <Tag label="Dato de demostración" icon="science" />
      </div>

      <dl className={styles.defs}>
        <dt>Ejercicio</dt><dd>{scopeYear}</dd>
        <dt>Periodo</dt><dd>{query.viewMode === 'monthly' ? 'Mensual' : 'Acumulado'} · {describeScope({ ...query, fiscalYear: scopeYear })}</dd>
        {detail.row.calculationStatus === 'parcial' && cell.column !== 'priorYear' && cell.column !== 'estimated' && (
          <><dt>Cobertura</dt><dd>Recaudación registrada hasta {monthName(Math.max(...dataset.coverage.find((c) => c.fiscalYear === query.fiscalYear)!.revenueMonths)).toLowerCase()}</dd></>
        )}
        <dt>Filtros</dt><dd>{rubroLabel ? `Rubro: ${rubroLabel}` : 'Todos los rubros'} · {geo ?? 'Todos los municipios'}</dd>
        <dt>Cálculo</dt>
        <dd>{isBase ? (line.children?.length ? 'Suma de las líneas que la componen.' : MEASURE_SOURCE[cell.column as 'actual']) : FORMULAS[cell.column as keyof typeof FORMULAS]}</dd>
      </dl>
      <Text variant="body-small" color="on-surface-variant">Fórmula de demostración, no aprobada por la DGI (ver supuestos del prototipo).</Text>

      {detail.operands && (
        <>
          <Divider />
          <dl className={styles.defs}>
            <dt>{labels.actual}</dt><dd className={styles.num}>{formatCalc(detail.operands.actual, 'amount')}</dd>
            <dt>{labels[detail.operands.baseLabel]}</dt><dd className={styles.num}>{formatCalc(detail.operands.base, 'amount')}</dd>
          </dl>
        </>
      )}

      {compositionRows.length > 0 && (
        <>
          <Divider />
          <DataTable
            caption={detail.compositionLevel === 'concepto' ? 'Composición por concepto del clasificador' : 'Composición'}
            columns={compositionColumns}
            rows={compositionRows}
            rowKey={(r) => r.id}
            rowKind={(r) => (r.id === 'suma' ? 'total' : 'data')}
            dense
          />
        </>
      )}

      {detail.records && (
        <Text variant="body-small" color="on-surface-variant">
          Procedencia simulada: {detail.records.count} movimientos sintéticos
          {detail.records.sample.length > 0 && <> (p. ej. <span className={styles.mono}>{detail.records.sample.join(', ')}</span>)</>}. Las claves y movimientos no son reales.
        </Text>
      )}
    </SidePanel>
  );
}
