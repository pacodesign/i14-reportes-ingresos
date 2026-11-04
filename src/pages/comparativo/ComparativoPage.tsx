import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { BentoGrid, Button, FilterBar, FilterChipGroup, Tag, Text, Tile, useSnackbar } from '@ds/index';
import { PageHeader } from '../../app/PageHeader';
import { sectionById } from '../../app/navigation';
import { useGlobalFilters } from '../../features/filters/FiltersProvider';
import { geographySum, listGeographies, writeFilters, viewModeLabel } from '../../features/filters/model/filters';
import { CifraDetailPanel } from '../../features/ingresos/components/CifraDetailPanel';
import { ConsultaNotices } from '../../features/ingresos/components/ConsultaNotices';
import { HiddenRowsNotice, WithoutMovementSwitch } from '../../features/ingresos/components/WithoutMovement';
import { visibleRows } from '../../features/ingresos/model/visibility';
import { ComparativoTable, type CellRef } from '../../features/ingresos/components/ComparativoTable';
import { useDataset } from '../../features/ingresos/DatasetProvider';
import { downloadComparativoPdf } from '../../features/ingresos/export/exportPdf';
import { downloadComparativoXlsx, type ExportContext } from '../../features/ingresos/export/exportXlsx';
import { buildComparativo, DETAIL_LEVELS, findLine, reportTree, selectLevels, type DetailLevel } from '../../features/ingresos/model/comparativo';
import type { ColumnId } from '../../features/ingresos/model/detail';
import { nodeForLine } from '../../features/ingresos/model/explorar';
import { describeScope, reportTitle } from '../../features/ingresos/model/format';
import { momentOf } from '../../features/ingresos/model/momentos';
import type { Dataset, ViewMode } from '../../features/ingresos/model/types';
import { usePageTitle } from '../../shared/usePageTitle';

const section = sectionById('comparativo');

const LEVEL_LABEL: Record<DetailLevel, string> = { rubro: 'Rubro', tipo: 'Tipo', clase: 'Clase', concepto: 'Concepto', subconcepto: 'Subconcepto' };
const DEFAULT_LEVELS: DetailLevel[] = ['rubro', 'tipo', 'clase'];

/** Comparativo ejecutivo de ingresos (Fase 2). Datos sintéticos; fórmulas demostrativas. */
export function ComparativoPage() {
  usePageTitle(section.label);
  const { dataset } = useDataset();
  const { filters, rubroOptions, geographyOptions } = useGlobalFilters();
  const view: ViewMode = filters.viewMode;
  const [params] = useSearchParams();
  const [selected, setSelectedState] = useState<CellRef | null>(null);
  // Regreso desde la exploración (?celda=lineId:columna): la cifra queda resaltada y enfocada, sin reabrir el panel.
  const [highlight, setHighlight] = useState<CellRef | null>(() => parseCell(dataset, params.get('celda')));
  // Niveles visibles (selección múltiple). Al volver con una cifra resaltada, su nivel se incluye para que se vea.
  const [levels, setLevels] = useState<DetailLevel[]>(() => {
    const kind = highlight && findLine(reportTree(dataset), highlight.lineId)?.kind;
    return kind && DETAIL_LEVELS.includes(kind as DetailLevel) && !DEFAULT_LEVELS.includes(kind as DetailLevel)
      ? DETAIL_LEVELS.filter((l) => DEFAULT_LEVELS.includes(l) || l === kind) : DEFAULT_LEVELS;
  });
  const tableRef = useRef<HTMLDivElement>(null);
  const setSelected = (c: CellRef | null) => { setHighlight(null); setSelectedState(c); };
  useEffect(() => {
    if (!highlight) return;
    // Después del foco de cambio de ruta del shell (useRouteFocus corre en el efecto del padre).
    const t = setTimeout(() => {
      const btn = tableRef.current?.querySelector<HTMLButtonElement>('button[aria-pressed="true"]');
      btn?.scrollIntoView({ block: 'center' });
      btn?.focus({ preventScroll: true });
    }, 0);
    return () => clearTimeout(t);
  }, []);
  const [exporting, setExporting] = useState<'xlsx' | 'pdf' | null>(null);
  const snackbar = useSnackbar();

  const query = useMemo(
    () => ({ fiscalYear: filters.fiscalYear, month: filters.month, startMonth: filters.startMonth, viewMode: view, rubroId: filters.rubroId, geographyIds: filters.geographyIds, moment: filters.moment }),
    [filters, view],
  );
  const comparativo = useMemo(() => buildComparativo(dataset, query), [dataset, query]);
  // Nivel de detalle y, después, la preferencia de filas sin movimiento: solo presentación, los totales no cambian.
  const visible = useMemo(
    () => visibleRows(selectLevels(comparativo.rows, levels), {
      showWithoutMovement: !filters.hideWithoutMovement,
      moment: query.moment,
      amounts: (r) => r,
      keep: (r) => r.kind === 'total' || r.kind === 'grupo',
    }),
    [comparativo, levels, filters.hideWithoutMovement, query.moment],
  );
  const rows = visible.rows;
  const rubroLabel = rubroOptions.find((o) => o.value === filters.rubroId)?.label;
  const geoLabel = geographySum(filters.geographyIds, geographyOptions);
  const title = reportTitle(describeScope(query), query.moment);
  const selectedVisible = selected && rows.some((r) => r.lineId === selected.lineId) ? selected : null;
  const exploreHref = (lineId: string, column: ColumnId) => {
    const p = writeFilters(params, filters);
    p.delete('celda');
    p.set('nodo', nodeForLine(dataset, lineId) ?? 'raiz');
    p.set('desde', `${lineId}:${column}`);
    return `/explorar?${p}`;
  };


  // Un solo contexto para Excel y PDF (S-35): mismas filas, orden, filtros y aviso de filas ocultas.
  const exportContext = (): ExportContext => ({
    comparativo,
    rows,
    filters: [
      `Rubro: ${rubroLabel ?? 'Todos'}`,
      `Municipio: ${filters.geographyIds?.length ? `${filters.geographyIds.length > 1 ? 'suma de ' : ''}${listGeographies(filters.geographyIds, geographyOptions)} (sin lo que no tiene municipio asignado)` : 'Todos (incluye lo que no tiene municipio asignado)'}`,
      `Nivel de detalle: ${levels.length ? levels.map((l) => LEVEL_LABEL[l]).join(', ') : 'solo total y grupos'}`,
      `Conceptos sin movimiento: ${filters.hideWithoutMovement ? 'ocultos' : 'se muestran'}`,
    ],
    generatedAt: new Date(),
    hiddenRows: visible.hidden,
  });
  const exportAs = async (format: 'xlsx' | 'pdf') => {
    const name = format === 'xlsx' ? 'el Excel' : 'el PDF';
    setExporting(format);
    try {
      await (format === 'xlsx' ? downloadComparativoXlsx : downloadComparativoPdf)(exportContext());
      snackbar(`Se descargó ${name} con las cifras de demostración que ves en pantalla.`);
    } catch {
      snackbar(`No se pudo generar ${name}. Inténtalo de nuevo.`);
    } finally {
      setExporting(null);
    }
  };

  return (
    <>
      <PageHeader title={section.label} description={<>{describeSection(momentOf(filters.moment))} · <strong>{viewModeLabel(filters.viewMode)} · {describeScope(filters)}</strong></>} />
      <BentoGrid>
        <Tile span={12} variant="tonal" padding="dense">
          <FilterBar
            aria-label="Opciones del comparativo"
            summary={`${viewModeLabel(view)}: ${describeScope(query)}. Selecciona cualquier cifra para ver su detalle.`}
            actions={
              <>
                <Button icon="download" onClick={() => exportAs('xlsx')} disabled={exporting !== null}>{exporting === 'xlsx' ? 'Generando…' : 'Exportar a Excel'}</Button>
                <Button variant="outlined" icon="picture_as_pdf" onClick={() => exportAs('pdf')} disabled={exporting !== null}>{exporting === 'pdf' ? 'Generando…' : 'Exportar a PDF'}</Button>
              </>
            }
          >
            <FilterChipGroup
              label="Nivel de detalle"
              value={levels}
              onChange={(v) => setLevels(v as DetailLevel[])}
              options={DETAIL_LEVELS.map((l) => ({ value: l, label: LEVEL_LABEL[l] }))}
            />
            <WithoutMovementSwitch />
          </FilterBar>
        </Tile>

        <ConsultaNotices comparativo={comparativo} />

        <Tile
          span={12}
          title={title}
          subtitle={`Cifras en pesos${rubroLabel ? ` · ${rubroLabel}` : ''}${geoLabel ? ` · ${geoLabel}` : ''}`}
          actions={<Tag label="Datos de demostración" icon="science" tone="warning" />}
        >
          <HiddenRowsNotice hidden={visible.hidden} />
          <div ref={tableRef}>
            <ComparativoTable comparativo={comparativo} rows={rows} caption={title} selected={selectedVisible ?? highlight} onSelect={setSelected} />
          </div>
          <Text variant="body-small" color="on-surface-variant">
            <strong>0.00</strong>: cifra registrada en cero. <strong>Sin información</strong>: no hay registros en el periodo. <strong>N/D</strong>: no determinable (base cero, base sin información o periodo parcial). <strong>Sin movimiento en el periodo</strong>: concepto cuyas cifras de importe son todas «Sin información» o cero. Las diferencias y porcentajes usan fórmulas de demostración.
          </Text>
        </Tile>
      </BentoGrid>

      <CifraDetailPanel query={query} cell={selectedVisible} rubroLabel={rubroLabel} exploreHref={exploreHref} onClose={() => setSelected(null)} />
    </>
  );
}

/** Descripción de la página con el momento elegido; con Recaudado, la de siempre. */
function describeSection(m: ReturnType<typeof momentOf>) {
  if (m.id === 'recaudado') return section.description;
  return m.compare.estimate === 'no-aplica'
    ? 'Ley de Ingresos estimada contra el ejercicio anterior, mensual o acumulado.'
    : `${m.label} contra Ley de Ingresos estimada y contra el ejercicio anterior, mensual o acumulado.`;
}

const COLUMNS: ColumnId[] = ['priorYear', 'estimated', 'actual', 'diffPrior', 'pctPrior', 'diffEstimate', 'pctEstimate'];
function parseCell(dataset: Dataset, raw: string | null): CellRef | null {
  const [lineId, column] = (raw ?? '').split(':');
  return lineId && findLine(reportTree(dataset), lineId) && COLUMNS.includes(column as ColumnId) ? { lineId, column: column as ColumnId } : null;
}
