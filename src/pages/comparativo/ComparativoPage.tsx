import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { BentoGrid, Button, FilterBar, FilterChipGroup, SegmentedButton, Tag, Text, Tile, useSnackbar } from '@ds/index';
import { PageHeader } from '../../app/PageHeader';
import { sectionById } from '../../app/navigation';
import { useGlobalFilters } from '../../features/filters/FiltersProvider';
import { describeGeographies, writeFilters } from '../../features/filters/model/filters';
import { CifraDetailPanel } from '../../features/ingresos/components/CifraDetailPanel';
import { ConsultaNotices } from '../../features/ingresos/components/ConsultaNotices';
import { ComparativoTable, type CellRef } from '../../features/ingresos/components/ComparativoTable';
import { useDataset } from '../../features/ingresos/DatasetProvider';
import { downloadComparativoXlsx } from '../../features/ingresos/export/exportXlsx';
import { buildComparativo, DETAIL_LEVELS, findLine, reportTree, selectLevels, type DetailLevel } from '../../features/ingresos/model/comparativo';
import type { ColumnId } from '../../features/ingresos/model/detail';
import { nodeForLine } from '../../features/ingresos/model/explorar';
import { describeScope } from '../../features/ingresos/model/format';
import type { Dataset, ViewMode } from '../../features/ingresos/model/types';
import { usePageTitle } from '../../shared/usePageTitle';

const section = sectionById('comparativo');

const LEVEL_LABEL: Record<DetailLevel, string> = { rubro: 'Rubro', tipo: 'Tipo', clase: 'Clase', concepto: 'Concepto', subconcepto: 'Subconcepto' };
const DEFAULT_LEVELS: DetailLevel[] = ['rubro', 'tipo', 'clase'];

/** Comparativo ejecutivo de ingresos (Fase 2). Datos sintéticos; fórmulas demostrativas. */
export function ComparativoPage() {
  usePageTitle(section.label);
  const { dataset } = useDataset();
  const { filters, rubroOptions, geographyOptions, setFilters } = useGlobalFilters();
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
  const [exporting, setExporting] = useState(false);
  const snackbar = useSnackbar();

  const query = useMemo(
    () => ({ fiscalYear: filters.fiscalYear, month: filters.month, viewMode: view, rubroId: filters.rubroId, geographyIds: filters.geographyIds }),
    [filters, view],
  );
  const comparativo = useMemo(() => buildComparativo(dataset, query), [dataset, query]);
  const rows = useMemo(() => selectLevels(comparativo.rows, levels), [comparativo, levels]);
  const rubroLabel = rubroOptions.find((o) => o.value === filters.rubroId)?.label;
  const geoLabel = describeGeographies(filters.geographyIds, geographyOptions);
  const title = `Ingresos presupuestarios recaudados ${describeScope(query)}`;
  const selectedVisible = selected && rows.some((r) => r.lineId === selected.lineId) ? selected : null;
  const exploreHref = (lineId: string, column: ColumnId) => {
    const p = writeFilters(params, filters);
    p.delete('celda');
    p.set('nodo', nodeForLine(dataset, lineId) ?? 'raiz');
    p.set('desde', `${lineId}:${column}`);
    return `/explorar?${p}`;
  };

  const setView = (v: string) => setFilters({ viewMode: v as ViewMode });

  const exportXlsx = async () => {
    setExporting(true);
    try {
      await downloadComparativoXlsx({
        comparativo,
        rows,
        filters: [`Rubro: ${rubroLabel ?? 'Todos'}`, `Municipio: ${geoLabel ?? 'Todos'}`, `Nivel de detalle: ${levels.length ? levels.map((l) => LEVEL_LABEL[l]).join(', ') : 'solo total y grupos'}`],
        generatedAt: new Date(),
      });
      snackbar('Se descargó el Excel con las cifras de demostración que ves en pantalla.');
    } catch {
      snackbar('No se pudo generar el Excel. Inténtalo de nuevo.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <>
      <PageHeader title={section.label} description={section.description} />
      <BentoGrid>
        <Tile span={12} variant="tonal" padding="dense">
          <FilterBar
            aria-label="Opciones del comparativo"
            summary={`Vista ${view === 'monthly' ? 'mensual' : 'acumulada'}: ${describeScope(query)}. Selecciona cualquier cifra para ver su detalle.`}
            actions={<Button icon="download" onClick={exportXlsx} disabled={exporting}>{exporting ? 'Generando…' : 'Exportar a Excel'}</Button>}
          >
            <SegmentedButton label="Vista" value={view} onChange={setView} options={[{ value: 'monthly', label: 'Mensual' }, { value: 'cumulative', label: 'Acumulado' }]} />
            <FilterChipGroup
              label="Nivel de detalle"
              value={levels}
              onChange={(v) => setLevels(v as DetailLevel[])}
              options={DETAIL_LEVELS.map((l) => ({ value: l, label: LEVEL_LABEL[l] }))}
            />
          </FilterBar>
        </Tile>

        <ConsultaNotices comparativo={comparativo} />

        <Tile
          span={12}
          title={title}
          subtitle={`Cifras en pesos${rubroLabel ? ` · ${rubroLabel}` : ''}${geoLabel ? ` · ${geoLabel}` : ''}`}
          actions={<Tag label="Datos de demostración" icon="science" tone="warning" />}
        >
          <div ref={tableRef}>
            <ComparativoTable comparativo={comparativo} rows={rows} caption={title} selected={selectedVisible ?? highlight} onSelect={setSelected} />
          </div>
          <Text variant="body-small" color="on-surface-variant">
            <strong>N/D</strong>: no determinable (base cero, base sin información o periodo parcial). <strong>Sin información</strong>: no hay registros en el periodo. Las diferencias y porcentajes usan fórmulas de demostración.
          </Text>
        </Tile>
      </BentoGrid>

      <CifraDetailPanel query={query} cell={selectedVisible} rubroLabel={rubroLabel} exploreHref={exploreHref} onClose={() => setSelected(null)} />
    </>
  );
}

const COLUMNS: ColumnId[] = ['priorYear', 'estimated', 'actual', 'diffPrior', 'pctPrior', 'diffEstimate', 'pctEstimate'];
function parseCell(dataset: Dataset, raw: string | null): CellRef | null {
  const [lineId, column] = (raw ?? '').split(':');
  return lineId && findLine(reportTree(dataset), lineId) && COLUMNS.includes(column as ColumnId) ? { lineId, column: column as ColumnId } : null;
}
