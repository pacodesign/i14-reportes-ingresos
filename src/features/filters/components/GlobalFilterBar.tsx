import { useEffect, useState } from 'react';
import { FilterBar, InlineMessage, MultiSelect, Select, SegmentedButton, Tag } from '@ds/index';
import { useGlobalFilters } from '../FiltersProvider';
import { DEFAULT_MOMENT, INCOME_MOMENTS, momentOf, type MomentId } from '../../ingresos/model/momentos';
import { defaultRangeStart, describePeriod, listGeographies, monthName, viewModeLabel, type ViewMode } from '../model/filters';

/**
 * Filtros globales: vista temporal (mensual · acumulado · rango), ejercicio, mes(es), rubro y municipio.
 * Se conservan entre pantallas. La unidad de consulta es el mes fiscal (sin selector de días).
 */
export function GlobalFilterBar() {
  const { filters, periods, rubroOptions, geographyOptions, setFilters } = useGlobalFilters();
  const year = periods.find((p) => p.fiscalYear === filters.fiscalYear)!;
  const rubro = rubroOptions.find((o) => o.value === filters.rubroId)?.label;
  // Resumen sin saturar la barra: hasta 4 nombres y "y N más"; la lista completa está en el aviso de la consulta.
  const geo = listGeographies(filters.geographyIds, geographyOptions, 4);
  const geoCount = filters.geographyIds?.length ?? 0;
  const isRange = filters.viewMode === 'range';
  const start = filters.startMonth ?? filters.month;
  // Retroalimentación cuando se corrige un rango que habría quedado invertido; se borra al cambiar de periodo.
  const [adjusted, setAdjusted] = useState<string | null>(null);
  useEffect(() => { if (!isRange) setAdjusted(null); }, [isRange]);

  const moment = momentOf(filters.moment);
  // Meses sin captura: solo para los momentos que se registran como la recaudación (no para la Ley calendarizada).
  const monthLabel = (m: number) =>
    moment.coverage === 'recaudacion' && year.lastRecordedMonth !== null && m > year.lastRecordedMonth
      ? `${monthName(m)} · sin ${moment.id === 'recaudado' ? 'recaudación' : moment.label.toLowerCase()}` : monthName(m);
  const monthOptions = (disabledBefore = 0) =>
    year.availableMonths.map((m) => ({ value: String(m), label: monthLabel(m), disabled: m < disabledBefore }));

  const setView = (v: ViewMode) => {
    setAdjusted(null);
    setFilters(v === 'range'
      ? { viewMode: v, startMonth: defaultRangeStart(filters.month, year.availableMonths) }
      : { viewMode: v, startMonth: undefined });
  };
  const setStart = (m: number) => {
    if (m > filters.month) {
      setAdjusted(`Ajustamos el mes final a ${monthName(m).toLowerCase()} para que el rango no quede invertido.`);
      setFilters({ startMonth: m, month: m });
    } else {
      setAdjusted(null);
      setFilters({ startMonth: m });
    }
  };

  return (
    <FilterBar
      aria-label="Filtros de consulta"
      summary={
        <>
          {viewModeLabel(filters.viewMode)} · <strong>{describePeriod(filters)}</strong> · <strong>{moment.label}</strong>
          {rubro ? <> · rubro <strong>{rubro}</strong></> : ' · todos los rubros'}
          {geo ? (geoCount === 1 ? <> · municipio <strong>{geo}</strong></> : <> · suma de {geoCount} municipios: <strong>{geo}</strong></>) : ' · todos los municipios'}.
        </>
      }
      message={adjusted && <InlineMessage level="informacion">{adjusted}</InlineMessage>}
      actions={<Tag label="Datos de ejemplo" icon="science" />}
    >
      <Select
        label="Momento del ingreso"
        value={filters.moment ?? DEFAULT_MOMENT}
        onChange={(e) => e.target.value && setFilters({ moment: e.target.value as MomentId })}
        // Los momentos sin datos ni reglas validadas se listan, deshabilitados, para que se sepa que están previstos.
        options={INCOME_MOMENTS.map((m) => ({ value: m.id, label: m.status === 'pendiente' ? `${m.label} · pendiente de validación` : m.label, disabled: m.status === 'pendiente' }))}
        placeholder="Elige un momento"
      />
      <SegmentedButton
        label="Vista"
        value={filters.viewMode}
        onChange={(v) => setView(v as ViewMode)}
        options={[{ value: 'monthly', label: 'Mensual' }, { value: 'cumulative', label: 'Acumulado' }, { value: 'range', label: 'Rango' }]}
      />
      <Select
        label="Ejercicio fiscal"
        value={String(filters.fiscalYear)}
        onChange={(e) => setFilters({ fiscalYear: Number(e.target.value) })}
        options={periods.map((p) => ({ value: String(p.fiscalYear), label: String(p.fiscalYear) }))}
        placeholder="Elige un ejercicio"
      />
      {isRange ? (
        <>
          <Select
            label="Mes inicial"
            value={String(start)}
            onChange={(e) => e.target.value && setStart(Number(e.target.value))}
            options={monthOptions()}
            placeholder="Elige un mes"
          />
          <Select
            label="Mes final"
            value={String(filters.month)}
            onChange={(e) => e.target.value && setFilters({ month: Number(e.target.value) })}
            // Los meses anteriores al inicial no se pueden elegir: el rango nunca queda invertido.
            options={monthOptions(start)}
            placeholder="Elige un mes"
          />
        </>
      ) : (
        <Select
          label={filters.viewMode === 'monthly' ? 'Mes' : 'Mes de corte'}
          value={String(filters.month)}
          onChange={(e) => setFilters({ month: Number(e.target.value) })}
          options={monthOptions()}
          placeholder="Elige un mes"
        />
      )}
      <Select
        label="Rubro"
        value={filters.rubroId ?? ''}
        onChange={(e) => setFilters({ rubroId: e.target.value || undefined })}
        options={rubroOptions}
        placeholder="Todos los rubros"
      />
      <MultiSelect
        label="Municipio"
        value={filters.geographyIds ?? []}
        onChange={(ids) => setFilters({ geographyIds: ids.length ? ids : undefined })}
        options={geographyOptions}
        emptyText="Todos los municipios"
        countText={(n) => `${n} municipios`}
        // «Todos» (sin filtro) incluye lo que no tiene municipio asignado; marcar los 13 no lo incluye.
        allOption="Todos los municipios"
        selectionNote="Las cifras serán la suma de los municipios elegidos; no incluyen lo que no tiene municipio asignado."
      />
    </FilterBar>
  );
}
