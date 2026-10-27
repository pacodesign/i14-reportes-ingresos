import { FilterBar, MultiSelect, Select, Tag } from '@ds/index';
import { useGlobalFilters } from '../FiltersProvider';
import { describeGeographies, describePeriod, monthName } from '../model/filters';

/** Filtros globales: ejercicio, periodo (mes de corte), rubro y municipio. Se conservan entre pantallas. */
export function GlobalFilterBar() {
  const { filters, periods, rubroOptions, geographyOptions, setFilters } = useGlobalFilters();
  const year = periods.find((p) => p.fiscalYear === filters.fiscalYear)!;
  const rubro = rubroOptions.find((o) => o.value === filters.rubroId)?.label;
  const geo = describeGeographies(filters.geographyIds, geographyOptions);
  const monthLabel = (m: number) =>
    year.lastRecordedMonth !== null && m > year.lastRecordedMonth ? `${monthName(m)} · sin recaudación` : monthName(m);

  return (
    <FilterBar
      aria-label="Filtros de consulta"
      summary={
        <>
          Consultando <strong>{describePeriod(filters)}</strong>
          {rubro ? <> · rubro <strong>{rubro}</strong></> : ' · todos los rubros'}
          {geo ? <> · <strong>{geo}</strong></> : ' · todos los municipios'}.
        </>
      }
      actions={<Tag label="Datos de ejemplo" icon="science" />}
    >
      <Select
        label="Ejercicio fiscal"
        value={String(filters.fiscalYear)}
        onChange={(e) => setFilters({ fiscalYear: Number(e.target.value) })}
        options={periods.map((p) => ({ value: String(p.fiscalYear), label: String(p.fiscalYear) }))}
        placeholder="Elige un ejercicio"
      />
      <Select
        label="Periodo (mes)"
        value={String(filters.month)}
        onChange={(e) => setFilters({ month: Number(e.target.value) })}
        options={year.availableMonths.map((m) => ({ value: String(m), label: monthLabel(m) }))}
        placeholder="Elige un mes"
      />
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
      />
    </FilterBar>
  );
}
