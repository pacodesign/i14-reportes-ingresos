import { viewModeLabel } from '../../filters/model/filters';
import { useMemo } from 'react';
import { Button, DataTable, Divider, SidePanel, Tag, Text, type DataTableColumn } from '@ds/index';
import { useDataset } from '../DatasetProvider';
import { sumCalcs } from '../model/calc';
import { momentOf } from '../model/momentos';
import { buildExploration, comparativoLineFor, LEVEL_LABEL, type Exploration, type ExploreRow } from '../model/explorar';
import { columnLabels, describeScope, formatCalc, formulas, momentSource, NA_EXPLANATION } from '../model/format';
import type { Calc } from '../model/types';
import type { ExploreCell } from './ExploreTable';
import { rowKey } from './ExploreTable';
import styles from './ingresos.module.css';


export interface ExploreDetailPanelProps {
  exploration: Exploration;
  cell: ExploreCell | null;
  geographyLabel?: string;
  drillHref: (nodeId: string) => string;
  comparativoHref: (lineId: string, column: ExploreCell['column']) => string;
  onClose: () => void;
}

/** Detalle de una cifra explorada: contexto, cálculo, operandos y desagregación (Σ partes = valor). */
export function ExploreDetailPanel({ exploration, cell, geographyLabel, drillHref, comparativoHref, onClose }: ExploreDetailPanelProps) {
  const { dataset } = useDataset();
  const row = cell ? [...exploration.rows, exploration.total].find((r) => rowKey(r, exploration.total) === cell.rowId) : undefined;
  const isTotal = row === exploration.total;
  const isBase = cell && (cell.column === 'priorYear' || cell.column === 'estimated' || cell.column === 'actual');
  const q = exploration.query;

  // Composición por nivel del clasificador (solo nodos con hijas y medidas base).
  const composition = useMemo(() => {
    if (!row || !cell || !isBase || row.kind !== 'nodo' || exploration.query.breakdown !== 'clasificacion') return null;
    const nodeId = isTotal ? exploration.node?.id ?? null : row.id;
    const sub = buildExploration(dataset, { ...q, nodeId, breakdown: 'clasificacion' });
    return sub.rows.length ? { rows: sub.rows, level: sub.childLevel } : null;
  }, [dataset, row, cell, isBase, isTotal, exploration, q]);

  if (!row || !cell) return <SidePanel open={false} onClose={onClose} title="">{null}</SidePanel>;

  const labels = columnLabels(q.fiscalYear, q.moment);
  const FORMULAS = formulas(q.moment);
  const SOURCE = { priorYear: momentSource(q.moment, 'priorYear'), actual: momentSource(q.moment, 'actual'), estimated: 'Suma de la Ley de Ingresos estimada calendarizada en los meses del periodo.' };
  const kind = cell.column === 'pctPrior' || cell.column === 'pctEstimate' ? 'pct' : 'amount';
  const value: Calc = row[cell.column];
  const scopeYear = cell.column === 'priorYear' ? q.fiscalYear - 1 : q.fiscalYear;
  const node = row.kind === 'nodo' ? (isTotal ? exploration.node : dataset.classification.find((n) => n.id === row.id) ?? null) : exploration.node;
  const lineId = comparativoLineFor(dataset, node);
  const baseCol = cell.column === 'diffPrior' || cell.column === 'pctPrior' ? 'priorYear' : 'estimated';

  const disaggregation =
    row.kind === 'municipio' ? `${q.moment && q.moment !== 'recaudado' ? `${momentOf(q.moment).label} registrado` : 'Recaudación registrada'} en ${row.label} para ${exploration.node?.label ?? 'todos los rubros'}. La Ley estimada no se distribuye por municipio.`
      : row.kind === 'sin-municipio' ? 'Movimientos sin municipio asignado en el dataset de ejemplo (transferencias federales y financiamientos). Se muestran aparte para que la suma cuadre sin asignarlos a un municipio.'
        : composition ? `Suma de ${composition.rows.length} ${LEVEL_LABEL[composition.level!][composition.rows.length === 1 ? 'one' : 'many']} del clasificador de ejemplo.`
          : node?.level === 'subconcepto' ? 'Último nivel del clasificador: la cifra es la suma de sus movimientos sintéticos.' : null;

  const compColumns: DataTableColumn<ExploreRow | { id: 'suma'; label: string; value: Calc }>[] = [
    { id: 'label', header: composition ? LEVEL_LABEL[composition.level!].one[0].toUpperCase() + LEVEL_LABEL[composition.level!].one.slice(1) : '', rowHeader: true, cell: (r) => r.label },
    { id: 'v', header: 'Importe', numeric: true, cell: (r) => formatCalc('value' in r ? r.value : r[cell.column], 'amount') },
  ];

  return (
    <SidePanel
      open
      onClose={onClose}
      title={isTotal ? `Total · ${row.label}` : row.label}
      subtitle={`${labels[cell.column]} · ${describeScope({ ...q, fiscalYear: scopeYear })}`}
      width="440px"
      footer={
        <>
          {lineId && <Button variant="text" href={comparativoHref(lineId, cell.column)}>Ver en el comparativo</Button>}
          {!isTotal && row.drillable && <Button variant="tonal" href={drillHref(row.id)}>Ver su composición</Button>}
          <Button variant="text" onClick={onClose}>Cerrar</Button>
        </>
      }
    >
      <div className={styles.valueBlock}>
        <Text variant="headline-small" as="p" className={styles.value}>{formatCalc(value, kind)}{kind === 'pct' && value.value !== null ? ' %' : ''}</Text>
        {value.value === null && <Text variant="body-medium" color="on-surface-variant">{NA_EXPLANATION[value.reason]}</Text>}
        <Tag label="Dato de demostración" icon="science" />
      </div>
      <dl className={styles.defs}>
        <dt>Ejercicio</dt><dd>{scopeYear}</dd>
        <dt>Periodo</dt><dd>{viewModeLabel(q.viewMode)} · {describeScope({ ...q, fiscalYear: scopeYear })}</dd>
        {node && <><dt>Nivel</dt><dd>{LEVEL_LABEL[node.level].one}</dd></>}
        {node && <><dt>Clave</dt><dd><span className={styles.mono}>{node.fullKey}</span> (sintética)</dd></>}
        <dt>Municipio</dt><dd>{row.kind === 'municipio' || row.kind === 'sin-municipio' ? row.label : geographyLabel ?? 'Todos'}</dd>
        <dt>Cálculo</dt><dd>{isBase ? SOURCE[cell.column as keyof typeof SOURCE] : FORMULAS[cell.column as keyof typeof FORMULAS]}</dd>
        {disaggregation && <><dt>Desagregación</dt><dd>{disaggregation}</dd></>}
      </dl>
      <Text variant="body-small" color="on-surface-variant">Fórmulas y desagregación de demostración; no son reglas contables confirmadas por la DGI.</Text>

      {!isBase && (
        <>
          <Divider />
          <dl className={styles.defs}>
            <dt>{labels.actual}</dt><dd className={styles.num}>{formatCalc(row.actual, 'amount')}</dd>
            <dt>{labels[baseCol]}</dt><dd className={styles.num}>{formatCalc(row[baseCol], 'amount')}</dd>
          </dl>
        </>
      )}

      {composition && (
        <>
          <Divider />
          <DataTable
            caption="Composición"
            columns={compColumns}
            rows={[...composition.rows, { id: 'suma', label: 'Suma', value: sumCalcs(composition.rows.map((r) => r[cell.column])) }]}
            rowKey={(r) => r.id}
            rowKind={(r) => (r.id === 'suma' ? 'total' : 'data')}
            dense
          />
        </>
      )}
    </SidePanel>
  );
}
