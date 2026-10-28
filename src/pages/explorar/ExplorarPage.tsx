import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { BentoGrid, Breadcrumbs, Button, EmptyState, FilterBar, MessageBanner, SegmentedButton, Tag, Text, Tile } from '@ds/index';
import { PageHeader } from '../../app/PageHeader';
import { sectionById } from '../../app/navigation';
import { useGlobalFilters } from '../../features/filters/FiltersProvider';
import { geographySum, writeFilters, viewModeLabel } from '../../features/filters/model/filters';
import { ConsultaNotices } from '../../features/ingresos/components/ConsultaNotices';
import { ExploreDetailPanel } from '../../features/ingresos/components/ExploreDetailPanel';
import { ExploreTable, type ExploreCell } from '../../features/ingresos/components/ExploreTable';
import { MovementsTable } from '../../features/ingresos/components/MovementsTable';
import { HiddenRowsNotice, WithoutMovementSwitch } from '../../features/ingresos/components/WithoutMovement';
import { visibleRows } from '../../features/ingresos/model/visibility';
import { useDataset } from '../../features/ingresos/DatasetProvider';
import { buildComparativo, findLine, reportTree } from '../../features/ingresos/model/comparativo';
import type { ColumnId } from '../../features/ingresos/model/detail';
import { buildExploration, LEVEL_LABEL, movementsFor, nodeForLine, type ExploreBreakdown } from '../../features/ingresos/model/explorar';
import { describeScope } from '../../features/ingresos/model/format';
import { momentOf } from '../../features/ingresos/model/momentos';
import { usePageTitle } from '../../shared/usePageTitle';

const section = sectionById('explorar');
const capital = (s: string) => s[0].toUpperCase() + s.slice(1);
const ROOT = 'raiz';

/** Exploración y trazabilidad (Fase 4): navegación por el clasificador y desglose por municipio. */
export function ExplorarPage() {
  usePageTitle(section.label);
  const { dataset } = useDataset();
  const { filters, geographyOptions } = useGlobalFilters();
  const [params, setParams] = useSearchParams();
  const [selected, setSelected] = useState<ExploreCell | null>(null);

  // Nodo: ?nodo= manda ("raiz" = todos los rubros); sin él, el rubro del filtro global (si equivale a un nodo) o la raíz.
  const rawNode = params.get('nodo');
  const nodeId = rawNode === ROOT ? null
    : rawNode && dataset.classification.some((n) => n.id === rawNode) ? rawNode
      : filters.rubroId ? nodeForLine(dataset, filters.rubroId) : null;
  useEffect(() => setSelected(null), [nodeId]);
  const breakdown: ExploreBreakdown = params.get('desglose') === 'municipio' ? 'municipio' : 'clasificacion';
  const from = params.get('desde'); // "lineId:columna" de la celda del comparativo que inició el recorrido

  const query = useMemo(
    () => ({ fiscalYear: filters.fiscalYear, month: filters.month, startMonth: filters.startMonth, viewMode: filters.viewMode, geographyIds: filters.geographyIds, moment: filters.moment, nodeId, breakdown }),
    [filters, nodeId, breakdown],
  );
  const exploration = useMemo(() => buildExploration(dataset, query), [dataset, query]);
  // Preferencia «Mostrar conceptos sin movimiento» (S-32): el nodo (última fila) se muestra siempre.
  const visible = useMemo(
    () => visibleRows(exploration.rows, { showWithoutMovement: !filters.hideWithoutMovement, moment: query.moment, amounts: (r) => r }),
    [exploration, filters.hideWithoutMovement, query.moment],
  );
  const notices = useMemo(() => buildComparativo(dataset, { ...query, rubroId: undefined }), [dataset, query]);
  const movements = useMemo(() => (exploration.isLeaf ? movementsFor(dataset, query) : null), [dataset, exploration.isLeaf, query]);
  const geoLabel = geographySum(filters.geographyIds, geographyOptions);
  const hasGeo = Boolean(filters.geographyIds?.length);
  const scope = describeScope(query);
  const moment = momentOf(filters.moment);
  // Estimado y Modificado son montos de la Ley: no tienen movimientos de ejemplo (S-31).
  const hasMovements = moment.coverage === 'recaudacion' && moment.status === 'disponible';

  const href = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) (v === null ? next.delete(k) : next.set(k, v));
    return `/explorar?${next}`;
  };
  const drillHref = (id: string) => href({ nodo: id, desglose: null });
  const comparativoHref = (lineId: string, column: ColumnId) => {
    const p = writeFilters(new URLSearchParams(), { ...filters, rubroId: undefined });
    p.set('celda', `${lineId}:${column}`);
    return `/comparativo?${p}`;
  };
  const backToComparativo = (() => {
    if (!from) return null;
    const [lineId, column] = from.split(':');
    const p = writeFilters(new URLSearchParams(), filters);
    p.set('celda', `${lineId}:${column}`);
    return `/comparativo?${p}`;
  })();

  const node = exploration.node;
  const parentHref = node ? (node.parentId ? drillHref(node.parentId) : href({ nodo: ROOT, desglose: null })) : null;
  const crumbs = [
    { label: 'Todos los rubros', href: node ? href({ nodo: ROOT, desglose: null }) : undefined },
    ...exploration.path.map((n, i) => ({ label: n.label, href: i < exploration.path.length - 1 ? drillHref(n.id) : undefined })),
  ];
  const lineLabel = exploration.comparativoLineId ? findLine(reportTree(dataset), exploration.comparativoLineId)?.label : null;
  const childMany = exploration.childLevel ? LEVEL_LABEL[exploration.childLevel].many : null;
  const title = `${node ? node.label : 'Todos los rubros'} · ${scope}`;
  const setBreakdown = (v: string) => { setSelected(null); setParams((p) => { const n = new URLSearchParams(p); if (v === 'municipio') n.set('desglose', 'municipio'); else n.delete('desglose'); return n; }); };

  return (
    <>
      <Breadcrumbs items={crumbs} />
      <PageHeader
        title={section.label}
        description={<>{section.description} · <strong>{viewModeLabel(filters.viewMode)} · {describeScope(filters)}</strong></>}
        actions={backToComparativo && <Button variant="tonal" icon="arrow_back" href={backToComparativo}>Volver al comparativo</Button>}
      />
      <BentoGrid>
        <Tile span={12} variant="tonal" padding="dense">
          <FilterBar
            aria-label="Opciones de exploración"
            summary={`${node ? `${capital(LEVEL_LABEL[node.level].one)} ${node.label}` : 'Todos los rubros'} · ${scope}${geoLabel ? ` · ${geoLabel}` : ''}. ${breakdown === 'municipio' ? 'Desglose por municipio.' : childMany ? `Composición por ${childMany}.` : 'Último nivel del clasificador.'}`}
            actions={parentHref && <Button variant="outlined" icon="arrow_upward" href={parentHref}>Subir un nivel</Button>}
          >
            <SegmentedButton label="Desglose" value={breakdown} onChange={setBreakdown} options={[{ value: 'clasificacion', label: 'Clasificador' }, { value: 'municipio', label: 'Por municipio' }]} />
            <WithoutMovementSwitch />
          </FilterBar>
        </Tile>

        <ConsultaNotices comparativo={notices} />

        <Tile
          span={12}
          title={title}
          subtitle={
            <>
              {node ? <>Clave <span className="ds-visually-hidden">sintética </span>{node.fullKey} (ejemplo) · </> : null}
              {lineLabel ? `En el comparativo: ${lineLabel}` : 'Sin línea equivalente en el comparativo'}
            </>
          }
          actions={<Tag label="Datos de demostración" icon="science" tone="warning" />}
        >
          {exploration.isLeaf && breakdown === 'clasificacion' && (
            <MessageBanner
              level="informacion"
              title="Último nivel del clasificador"
              action={<Button variant="text" size="small" onClick={() => setBreakdown('municipio')}>Ver por municipio</Button>}
            >
              Este subconcepto ya no se desagrega.{hasMovements ? ` Abajo están los movimientos que forman su cifra de ${moment.label.toLowerCase()}.` : ''}
            </MessageBanner>
          )}
          <HiddenRowsNotice hidden={visible.hidden} />
          {breakdown === 'municipio' && exploration.rows.length === 0 ? (
            <EmptyState headingLevel={3} icon="location_off" title="Sin información por municipio" description={moment.byMunicipio ? `No hay cifras de ${moment.label.toLowerCase()} registradas por municipio para este nodo con los filtros elegidos.` : `${moment.label}: los datos de ejemplo no se registran por municipio.`} />
          ) : (
            <ExploreTable exploration={exploration} rows={visible.rows} caption={title} drillHref={drillHref} selected={selected} onSelect={setSelected} />
          )}
          <Text variant="body-small" color="on-surface-variant">
            {exploration.rows.length > 0 && (breakdown === 'municipio'
              ? `Cada fila es un municipio por separado; la última fila es su suma. ${hasGeo ? '«Sin municipio asignado» no aparece porque no forma parte de los municipios elegidos. ' : '«Sin municipio asignado» agrupa lo que no se registra por municipio (transferencias federales y financiamientos). '}`
              : 'La última fila es el propio nodo: la suma de las filas anteriores es igual a su total. ')}
            <strong>0.00</strong>: cifra registrada en cero. <strong>Sin información</strong>: no hay registros en el periodo. <strong>Sin movimiento en el periodo</strong>: cifras de importe todas «Sin información» o cero. <strong>Periodo parcial</strong>: cobertura incompleta del intervalo solicitado. <strong>N/D</strong>: no determinable. Claves y nombres de conceptos de ejemplo; la jerarquía y su relación con municipio están pendientes de validar con la DGI.
          </Text>
        </Tile>

        {movements && (
          <Tile span={12} title="Movimientos que forman la cifra" subtitle={`${moment.label} · ${scope}${geoLabel ? ` · ${geoLabel}` : ''}`}>
            {!hasMovements ? (
              <EmptyState headingLevel={3} icon="receipt_long" title="Sin movimientos para este momento" description={`${moment.label} es un monto de la Ley de Ingresos de ejemplo: no se forma por movimientos.`} />
            ) : movements.count ? (
              <MovementsTable list={movements} caption={`Movimientos de ${node?.label}`} moment={moment.id} />
            ) : (
              <EmptyState headingLevel={3} icon="receipt_long" title="Sin movimientos" description={`No hay cifras de ${moment.label.toLowerCase()} registradas para este subconcepto en el periodo. Prueba con un mes anterior.`} />
            )}
          </Tile>
        )}
      </BentoGrid>

      <ExploreDetailPanel
        exploration={exploration}
        cell={selected}
        geographyLabel={geoLabel}
        drillHref={drillHref}
        comparativoHref={comparativoHref}
        onClose={() => setSelected(null)}
      />
    </>
  );
}
