import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { BentoGrid, Button, KpiTile, Tag, Text, Tile } from '@ds/index';
import { PageHeader } from '../../app/PageHeader';
import { sectionById } from '../../app/navigation';
import { useGlobalFilters } from '../../features/filters/FiltersProvider';
import { monthName, writeFilters, viewModeLabel } from '../../features/filters/model/filters';
import { CifraDetailPanel } from '../../features/ingresos/components/CifraDetailPanel';
import type { CellRef } from '../../features/ingresos/components/ComparativoTable';
import { ConsultaNotices } from '../../features/ingresos/components/ConsultaNotices';
import { ResumenCharts } from '../../features/ingresos/components/ResumenCharts';
import { RubroSummaryTable } from '../../features/ingresos/components/RubroSummaryTable';
import { HiddenRowsNotice, WithoutMovementSwitch } from '../../features/ingresos/components/WithoutMovement';
import { visibleRows } from '../../features/ingresos/model/visibility';
import { useDataset } from '../../features/ingresos/DatasetProvider';
import { describeScope, formatCalc, formatMillions, NA_EXPLANATION, NA_SHORT } from '../../features/ingresos/model/format';
import { nodeForLine } from '../../features/ingresos/model/explorar';
import { momentOf } from '../../features/ingresos/model/momentos';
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
  const { filters, rubroOptions } = useGlobalFilters();
  const [params] = useSearchParams();
  const [selected, setSelected] = useState<CellRef | null>(null);

  const query = useMemo(
    () => ({ fiscalYear: filters.fiscalYear, month: filters.month, startMonth: filters.startMonth, viewMode: filters.viewMode, rubroId: filters.rubroId, geographyIds: filters.geographyIds, moment: filters.moment }),
    [filters],
  );
  const resumen = useMemo(() => buildResumen(dataset, query), [dataset, query]);
  const { total, nonBudget, comparativo, yearToDateThroughMonth } = resumen;
  // Preferencia «Mostrar conceptos sin movimiento» (S-32): solo qué filas se pintan; el total no cambia.
  const shown = { showWithoutMovement: !filters.hideWithoutMovement, moment: filters.moment, amounts: (l: ResumenLine) => l.row };
  const breakdown = visibleRows(resumen.breakdown, shown);
  const nonBudgetLines = nonBudget && visibleRows(nonBudget.lines, shown);
  const rubroLabel = rubroOptions.find((o) => o.value === filters.rubroId)?.label;
  const scope = describeScope(query);
  const y = filters.fiscalYear;
  const moment = momentOf(filters.moment);
  const isRecaudado = moment.id === 'recaudado';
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
        description={<>{isRecaudado ? section.description : `Cómo vamos: Ley estimada, ${moment.label.toLowerCase()}, avance y comparación con el ejercicio anterior.`} · <strong>{viewModeLabel(filters.viewMode)} · {describeScope(filters)}</strong></>}
        actions={<Button trailingIcon="arrow_forward" href={comparativoHref()}>Ver comparativo completo</Button>}
      />
      <BentoGrid>
        <ConsultaNotices comparativo={comparativo} />

        {moment.compare.estimate !== 'no-aplica' && <KpiTile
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
        />}
        <KpiTile
          label={moment.kpiLabel}
          icon={isRecaudado ? 'payments' : 'account_balance'}
          value={kpiValue(total.row.actual, 'amount')}
          emptyText={kpiEmpty(total.row.actual)}
          supportingText={
            total.row.actual.value === null ? `${scope} · ${NA_EXPLANATION[total.row.actual.reason]}`
              : moment.compare.estimate === 'no-aplica' ? `${scope} · Ley de Ingresos de ejemplo`
                : `${scope} · ${comparativo.isPartial && ytd ? `Registrado de ${ytd} · ` : ''}Contra lo estimado: ${signedMillions(total.row.diffEstimate)}`
          }
          action={detailBtn('actual', moment.kpiLabel.toLowerCase())}
        />
        <KpiTile
          label="Avance"
          icon="percent"
          value={kpiValue(total.progressPeriod, 'pct')}
          emptyText={kpiEmpty(total.progressPeriod)}
          secondary={{ label: `Anual (LI ${y})`, value: kpiValue(total.progressAnnual, 'pct') }}
          supportingText={isRecaudado
            ? `Del periodo: recaudado ÷ estimado de ${scope}. Anual: recaudado${ytd ? ` de ${ytd}` : ''} ÷ Ley estimada de enero a diciembre.`
            : total.progressPeriod.value === null ? `${moment.label}: ${NA_EXPLANATION[total.progressPeriod.reason]}` : ''}
          action={<Button variant="text" size="small" href={comparativoHref()}>Ver en el comparativo</Button>}
        />
        <KpiTile
          label={`Contra ${y - 1}`}
          icon="compare_arrows"
          value={kpiValue(total.row.pctPrior, 'pct')}
          emptyText={kpiEmpty(total.row.pctPrior)}
          supportingText={total.row.pctPrior.value === null ? `${scope} · ${NA_EXPLANATION[total.row.pctPrior.reason]}` : `${scope} · Diferencia: ${signedMillions(total.row.diffPrior)} respecto de ${y - 1}`}
          action={detailBtn('pctPrior', `la comparación contra ${y - 1}`)}
        />

        <ResumenCharts
          total={total}
          breakdown={resumen.breakdown}
          fiscalYear={y}
          moment={filters.moment}
          scope={scope}
          unit={rubroLabel ? 'concepto' : 'rubro'}
          linkFor={linkFor}
          partialThrough={comparativo.isPartial ? comparativo.revenueThroughMonth : null}
        />

        <Tile
          span={12}
          title={`${breakdownTitle} · ${scope}`}
          subtitle={rubroLabel ? 'Cifras en pesos. Selecciona un concepto para ver su composición, o una cifra para ver su detalle.' : 'Rubros presupuestarios del Clasificador por Rubros de Ingresos, en pesos. Selecciona un rubro para abrirlo, o una cifra para ver su detalle.'}
          actions={<Tag label="Datos de demostración" icon="science" tone="warning" />}
        >
          <WithoutMovementSwitch />
          <HiddenRowsNotice hidden={breakdown.hidden} />
          <RubroSummaryTable
            lines={breakdown.rows}
            total={total}
            fiscalYear={y}
            moment={moment.id}
            caption={`${breakdownTitle}, ${scope}`}
            linkFor={linkFor}
            selected={selected}
            onSelect={setSelected}
          />
          <Text variant="body-small" color="on-surface-variant">
            Mismas columnas y orden que el Comparativo de ingresos; los avances están en «Avance por rubro», abajo. Indicadores en millones de pesos (redondeados); la cifra exacta está en el detalle y en el comparativo.{' '}
            {!isRecaudado && <>Cifras de <strong>{moment.label}</strong> de ejemplo. <strong>Pendiente</strong>: comparación cuyo significado para este momento no ha validado la DGI. <strong>No aplica</strong>: sin sentido para el momento elegido. </>}
            <strong>0.00</strong>: cifra registrada en cero. <strong>Sin información</strong>: no hay registros en el periodo. <strong>Sin movimiento en el periodo</strong>: rubro cuyas cifras de importe son todas «Sin información» o cero. <strong>Periodo parcial</strong>: cobertura incompleta del intervalo solicitado. <strong>N/D</strong>: no determinable.
          </Text>
        </Tile>

        {/* Complementa la tabla anterior (S-34): mismos rubros, orden, enlaces, filtros y filas visibles. */}
        <Tile
          span={12}
          title={`Avance por ${rubroLabel ? 'concepto' : 'rubro'} · ${scope}`}
          subtitle={`Avance del periodo y avance anual de cada fila de «${breakdownTitle}».`}
          actions={<Tag label="Datos de demostración" icon="science" tone="warning" />}
        >
          <RubroSummaryTable
            view="avance"
            lines={breakdown.rows}
            total={total}
            fiscalYear={y}
            moment={moment.id}
            caption={`Avance por ${rubroLabel ? 'concepto' : 'rubro'}, ${scope}`}
            linkFor={linkFor}
            onSelect={setSelected}
          />
          <Text variant="body-small" color="on-surface-variant">
            {breakdown.hidden > 0 && <>Se ocultan los mismos {breakdown.hidden} conceptos sin movimiento que en la tabla anterior. </>}
            {isRecaudado
              ? <><strong>Avance del periodo</strong> = recaudado ÷ Ley estimada del mismo periodo × 100. <strong>Avance anual</strong> = recaudado acumulado ÷ Ley estimada de enero a diciembre × 100. Fórmulas de demostración, no aprobadas por la DGI.</>
              : <><strong>Pendiente</strong> o <strong>No aplica</strong>: el avance de {moment.label} no está validado o no tiene sentido para este momento.</>}
            {' '}<strong>N/D</strong>: no determinable (periodo parcial o base cero).
          </Text>
        </Tile>

        {nonBudget && (
          <Tile
            span={12}
            title={`Ingresos no presupuestarios · ${scope}`}
            subtitle="Fuera del total presupuestario: no forman parte del comparativo ni de la Ley de Ingresos, por eso no tienen estimado ni avance."
            actions={<Tag label="Datos de demostración" icon="science" tone="warning" />}
          >
            <HiddenRowsNotice hidden={nonBudgetLines!.hidden} />
            <RubroSummaryTable
              lines={nonBudgetLines!.rows}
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
