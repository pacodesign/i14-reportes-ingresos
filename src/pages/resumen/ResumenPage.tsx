import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { BentoGrid, Button, FilterBar, KpiTile, SegmentedButton, Tag, Text, Tile } from '@ds/index';
import { PageHeader } from '../../app/PageHeader';
import { sectionById } from '../../app/navigation';
import { useGlobalFilters } from '../../features/filters/FiltersProvider';
import { monthName, writeFilters, type ViewMode } from '../../features/filters/model/filters';
import { CifraDetailPanel } from '../../features/ingresos/components/CifraDetailPanel';
import type { CellRef } from '../../features/ingresos/components/ComparativoTable';
import { ConsultaNotices } from '../../features/ingresos/components/ConsultaNotices';
import { RubroSummaryTable } from '../../features/ingresos/components/RubroSummaryTable';
import { useDataset } from '../../features/ingresos/DatasetProvider';
import { describeScope, formatCalc, formatMillions, NA_EXPLANATION, NA_SHORT } from '../../features/ingresos/model/format';
import { nodeForLine } from '../../features/ingresos/model/explorar';
import { buildResumen, type ResumenLine } from '../../features/ingresos/model/resumen';
import type { Calc } from '../../features/ingresos/model/types';
import { usePageTitle } from '../../shared/usePageTitle';

const section = sectionById('resumen');

/** KPI: valor en millones o el motivo de ausencia (nunca 0). */
const kpiValue = (c: Calc, kind: 'amount' | 'pct') =>
  c.value === null ? null : kind === 'amount' ? formatMillions(c.value) : `${formatCalc(c, 'pct')} %`;
const kpiEmpty = (c: Calc) => (c.value === null ? NA_SHORT[c.reason] : undefined);
const signedMillions = (c: Calc) => (c.value === null ? NA_SHORT[c.reason] : `${c.value > 0 ? '+' : ''}${formatMillions(c.value)}`);

/** Resumen ejecutivo (Fase 3): KPI y desglose derivados del MISMO comparativo. */
export function ResumenPage() {
  usePageTitle(section.label);
  const { dataset } = useDataset();
  const { filters, rubroOptions, setFilters } = useGlobalFilters();
  const [params] = useSearchParams();
  const [selected, setSelected] = useState<CellRef | null>(null);

  const query = useMemo(
    () => ({ fiscalYear: filters.fiscalYear, month: filters.month, viewMode: filters.viewMode, rubroId: filters.rubroId, geographyIds: filters.geographyIds }),
    [filters],
  );
  const resumen = useMemo(() => buildResumen(dataset, query), [dataset, query]);
  const { total, breakdown, nonBudget, comparativo, yearToDateThroughMonth } = resumen;
  const rubroLabel = rubroOptions.find((o) => o.value === filters.rubroId)?.label;
  const scope = describeScope(query);
  const y = filters.fiscalYear;
  const ytd = yearToDateThroughMonth ? `enero a ${monthName(yearToDateThroughMonth).toLowerCase()}` : null;

  const comparativoHref = (patch: Partial<typeof filters> = {}) => `/comparativo?${writeFilters(params, { ...filters, ...patch })}`;
  const breakdownTitle = rubroLabel ? `Resumen de ${rubroLabel}` : 'Resumen por rubro';
  const exploreHref = (nodeId: string) => {
    const p = writeFilters(params, { ...filters, rubroId: undefined });
    p.set('nodo', nodeId);
    return `/explorar?${p}`;
  };
  /** Rubros con equivalente en el comparativo → comparativo filtrado; el 8 (grupo) y los niveles inferiores → exploración. */
  const linkFor = (l: ResumenLine) => {
    if (!l.hasDetail) return null;
    if (rubroOptions.some((o) => o.value === l.row.lineId)) return { href: comparativoHref({ rubroId: l.row.lineId }), hint: 'ver en el comparativo' };
    const node = l.code ?? nodeForLine(dataset, l.row.lineId);
    return node ? { href: exploreHref(node), hint: 'ver su composición' } : null;
  };
  const detailBtn = (column: CellRef['column'], what: string) => (
    <Button
      variant="text"
      size="small"
      onClick={() => setSelected({ lineId: total.row.lineId, column })}
      aria-expanded={selected?.lineId === total.row.lineId && selected.column === column}
    >
      Ver detalle<span className="ds-visually-hidden"> de {what}</span>
    </Button>
  );

  return (
    <>
      <PageHeader
        title={section.label}
        description={section.description}
        actions={<Button trailingIcon="arrow_forward" href={comparativoHref()}>Ver comparativo completo</Button>}
      />
      <BentoGrid>
        <Tile span={12} variant="tonal" padding="dense">
          <FilterBar aria-label="Opciones del resumen" summary={`Vista ${filters.viewMode === 'monthly' ? 'mensual' : 'acumulada'}: ${scope}${rubroLabel ? ` · ${rubroLabel}` : ''}.`}>
            <SegmentedButton
              label="Vista"
              value={filters.viewMode}
              onChange={(v) => setFilters({ viewMode: v as ViewMode })}
              options={[{ value: 'monthly', label: 'Mensual' }, { value: 'cumulative', label: 'Acumulado' }]}
            />
          </FilterBar>
        </Tile>

        <ConsultaNotices comparativo={comparativo} />

        <KpiTile
          label="Ley de Ingresos estimada"
          icon="flag"
          value={kpiValue(total.row.estimated, 'amount')}
          emptyText={kpiEmpty(total.row.estimated)}
          supportingText={
            total.row.estimated.value === null
              ? NA_EXPLANATION[total.row.estimated.reason]
              : `${scope}${total.annualEstimate.value !== null ? ` · Anual ${y}: ${formatMillions(total.annualEstimate.value)}` : ''}`
          }
          action={detailBtn('estimated', 'la Ley de Ingresos estimada')}
        />
        <KpiTile
          label="Recaudación"
          icon="payments"
          value={kpiValue(total.row.actual, 'amount')}
          emptyText={kpiEmpty(total.row.actual)}
          supportingText={total.row.actual.value === null ? NA_EXPLANATION[total.row.actual.reason] : `${comparativo.isPartial && ytd ? `Registrada de ${ytd} · ` : ''}Contra lo estimado: ${signedMillions(total.row.diffEstimate)}`}
          action={detailBtn('actual', 'la recaudación')}
        />
        <KpiTile
          label="Avance"
          icon="percent"
          value={kpiValue(total.progressPeriod, 'pct')}
          emptyText={kpiEmpty(total.progressPeriod)}
          secondary={{ label: `Anual (LI ${y})`, value: kpiValue(total.progressAnnual, 'pct') }}
          supportingText={`Del periodo: recaudado ÷ estimado de ${scope}. Anual: recaudado${ytd ? ` de ${ytd}` : ''} ÷ Ley estimada de enero a diciembre.`}
          action={<Button variant="text" size="small" href={comparativoHref()}>Ver en el comparativo</Button>}
        />
        <KpiTile
          label={`Contra ${y - 1}`}
          icon="compare_arrows"
          value={kpiValue(total.row.pctPrior, 'pct')}
          emptyText={kpiEmpty(total.row.pctPrior)}
          supportingText={total.row.pctPrior.value === null ? NA_EXPLANATION[total.row.pctPrior.reason] : `Diferencia: ${signedMillions(total.row.diffPrior)} respecto de ${y - 1}`}
          action={detailBtn('pctPrior', `la comparación contra ${y - 1}`)}
        />

        <Tile
          span={12}
          title={`${breakdownTitle} · ${scope}`}
          subtitle={rubroLabel ? 'Cifras en pesos. Selecciona un concepto para ver su composición, o una cifra para ver su detalle.' : 'Rubros presupuestarios del Clasificador por Rubros de Ingresos, en pesos. Selecciona un rubro para abrirlo, o una cifra para ver su detalle.'}
          actions={<Tag label="Datos de demostración" icon="science" tone="warning" />}
        >
          <RubroSummaryTable
            lines={breakdown}
            total={total}
            fiscalYear={y}
            caption={`${breakdownTitle}, ${scope}`}
            linkFor={linkFor}
            selected={selected}
            onSelect={setSelected}
          />
          <Text variant="body-small" color="on-surface-variant">
            Indicadores en millones de pesos (redondeados); la cifra exacta está en el detalle y en el comparativo. <strong>Avance del periodo</strong> = recaudado ÷ Ley estimada del mismo periodo × 100. <strong>Avance anual</strong> = recaudado acumulado ÷ Ley estimada de enero a diciembre × 100. Fórmulas de demostración, no aprobadas por la DGI. <strong>N/D</strong>: no determinable.
          </Text>
        </Tile>

        {nonBudget && (
          <Tile
            span={12}
            title={`Ingresos no presupuestarios · ${scope}`}
            subtitle="Fuera del total presupuestario: no forman parte del comparativo ni de la Ley de Ingresos, por eso no tienen estimado ni avance."
            actions={<Tag label="Datos de demostración" icon="science" tone="warning" />}
          >
            <RubroSummaryTable
              lines={nonBudget.lines}
              total={nonBudget.total}
              fiscalYear={y}
              caption={`Ingresos no presupuestarios, ${scope}`}
              linkFor={() => null}
              onSelect={() => {}}
            />
            <Text variant="body-small" color="on-surface-variant">
              Cobros no presupuestarios de ejemplo (equivalen al momento "7 Cobros de Ingresos No Presupuestarios" del origen). <strong>N/D</strong> en estimado y avance: no aplica Ley de Ingresos.
            </Text>
          </Tile>
        )}
      </BentoGrid>

      <CifraDetailPanel
        query={query}
        cell={selected}
        rubroLabel={rubroLabel}
        exploreHref={(lineId) => {
          const p = writeFilters(params, filters);
          p.set('nodo', nodeForLine(dataset, lineId) ?? 'raiz');
          return `/explorar?${p}`;
        }}
        onClose={() => setSelected(null)}
      />
    </>
  );
}
