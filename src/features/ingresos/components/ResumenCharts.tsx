import type { ReactNode } from 'react';
import { BarChart, EmptyState, Tag, Text, Tile, type BarChartRow, type BarChartSeries } from '@ds/index';
import { monthName } from '../../filters/model/filters';
import { columnLabels, formatCalc, formatMillions, NA_EXPLANATION, NA_SHORT } from '../model/format';
import { momentOf, type MomentId } from '../model/momentos';
import type { ResumenLine } from '../model/resumen';
import { buildResumenCharts, type ChartData } from '../model/resumenCharts';
import type { Calc, NaReason } from '../model/types';

export interface ResumenChartsProps {
  total: ResumenLine;
  breakdown: ResumenLine[];
  fiscalYear: number;
  moment?: MomentId;
  /** "Julio de 2026". */
  scope: string;
  /** Qué agrupa cada barra: "rubro" o, con filtro de rubro, "concepto". */
  unit: 'rubro' | 'concepto';
  linkFor: (l: ResumenLine) => { href: string; hint: string } | null;
  /** Periodo parcial: último mes con información (la distribución solo cubre esos meses). */
  partialThrough?: number | null;
}

const millions = (c: Calc) => (c.value === null ? NA_SHORT[c.reason] : formatMillions(c.value));
const pct = (c: Calc) => (c.value === null ? NA_SHORT[c.reason] : `${formatCalc(c, 'pct')} %`);
const signedPct = (c: Calc) => (c.value === null ? NA_SHORT[c.reason] : `${c.value > 0 ? '+' : ''}${formatCalc(c, 'pct')} %`);

/** Qué hacer cuando la gráfica no aplica (los mensajes dicen qué hacer). */
const NEXT_STEP: Partial<Record<NaReason, string>> = {
  'periodo-parcial': 'Elige un periodo dentro de los meses con información registrada.',
  'sin-informacion': 'Elige un mes anterior con información registrada.',
  'no-aplica-municipio': 'Quita el filtro de municipio para comparar contra la Ley estimada.',
  'pendiente-validacion': 'Cambia el momento del ingreso a Recaudado para ver esta comparación.',
  'no-aplica-momento': 'Cambia el momento del ingreso para ver esta comparación.',
};

/**
 * Visualización ejecutiva del Resumen (S-33): tres Tiles con barras derivadas de `buildResumen`.
 * Solo medidas compatibles con el momento elegido; si una comparación no aplica, se explica en lugar de graficarla.
 */
export function ResumenCharts({ total, breakdown, fiscalYear: y, moment, scope, unit, linkFor, partialThrough }: ResumenChartsProps) {
  const m = momentOf(moment);
  const labels = columnLabels(y, moment);
  const charts = buildResumenCharts(total, breakdown);
  const units = unit === 'rubro' ? 'rubros' : 'conceptos';

  const rows = (data: ChartData, note: (l: ChartData['lines'][number]) => string): BarChartRow[] =>
    data.lines.map((c) => {
      const link = linkFor(c.line);
      return {
        id: c.line.row.lineId,
        label: c.line.row.label,
        href: link?.href,
        values: c.values.map((v) => v.value),
        display: c.values.map(millions),
        note: note(c),
      };
    });
  const omittedNote = (data: ChartData) => {
    if (!data.omitted.length) return null;
    const names = data.omitted.map((l) => l.code ?? l.row.label);
    const list = names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} y ${names[names.length - 1]}`;
    return <> Sin información en el periodo (no se grafican): {list}.</>;
  };
  // La marca de demostración va al pie (en el encabezado aplastaba el título a 360 px).
  const demo = <Tag label="Datos de demostración" icon="science" tone="warning" />;
  const footer = (data: ChartData, extra?: string) => (
    <Text variant="body-small" color="on-surface-variant">
      {demo} Millones de pesos, redondeados; la cifra exacta está en la tabla y en el comparativo.{extra ? ` ${extra}` : ''}{omittedNote(data)}
    </Text>
  );
  const linkHint = 'ver el detalle';

  const body = (data: ChartData, chart: () => ReactNode) =>
    data.state.available ? (
      data.lines.length ? chart() : <EmptyState headingLevel={3} icon="bar_chart" title="Sin información" description={`No hay cifras de ${m.label.toLowerCase()} para ${scope}. ${NEXT_STEP['sin-informacion']}`} />
    ) : (
      <>
        <EmptyState
          headingLevel={3}
          icon="info"
          title="Comparación no disponible"
          description={`${NA_EXPLANATION[data.state.reason]} ${NEXT_STEP[data.state.reason] ?? ''}`.trim()}
        />
        <Text as="div" variant="body-small">{demo}</Text>
      </>
    );

  const estimateSeries: BarChartSeries[] = [
    { id: 'estimated', label: labels.estimated, tone: 'reference', abbr: 'LI' },
    { id: 'actual', label: labels.actual, tone: 'focus', abbr: m.abbr },
  ];
  const priorSeries: BarChartSeries[] = [
    { id: 'priorYear', label: labels.priorYear, tone: 'reference', abbr: `${m.abbr} ${y - 1}` },
    { id: 'actual', label: labels.actual, tone: 'focus', abbr: `${m.abbr} ${y}` },
  ];

  return (
    <>
      <Tile span={6} title={`Ley estimada contra ${m.label.toLowerCase()} · ${scope}`} subtitle={`Por ${unit}. Cada barra con su propia escala; junto al nombre, el avance del periodo.`}>
        {body(charts.estimateVsActual, () => (
          <BarChart
            aria-label={`Ley estimada contra ${m.label.toLowerCase()} por ${unit}, ${scope}`}
            series={estimateSeries}
            rows={rows(charts.estimateVsActual, (c) => `Avance ${pct(c.ratio)}`)}
            scale="row"
            linkHint={linkHint}
            footer={footer(charts.estimateVsActual, 'Avance = cifra del periodo ÷ Ley estimada del mismo periodo × 100 (demostrativa).')}
          />
        ))}
      </Tile>
      <Tile span={6} title={`${y} contra ${y - 1} · ${scope}`} subtitle={`${m.label}, por ${unit}. Cada barra con su propia escala; junto al nombre, la variación.`}>
        {body(charts.priorVsActual, () => (
          <BarChart
            aria-label={`${m.label} ${y} contra ${y - 1} por ${unit}, ${scope}`}
            series={priorSeries}
            rows={rows(charts.priorVsActual, (c) => `${signedPct(c.ratio)} vs. ${y - 1}`)}
            scale="row"
            linkHint={linkHint}
            footer={footer(charts.priorVsActual, `Mismos meses de ${y - 1}.`)}
          />
        ))}
      </Tile>
      <Tile span={12} title={`Distribución por ${unit} · ${scope}`} subtitle={`${labels.actual}: participación de cada ${unit} en el total (${millions(charts.distribution.total)}). Escala común.${partialThrough ? ` Periodo parcial: solo los meses con información, hasta ${monthName(partialThrough).toLowerCase()}.` : ''}`}>
        {body(charts.distribution, () => (
          <BarChart
            aria-label={`Distribución de ${m.label.toLowerCase()} por ${unit}, ${scope}`}
            series={[{ id: 'actual', label: labels.actual, tone: 'focus', abbr: m.abbr }]}
            rows={rows(charts.distribution, (c) => `${pct(c.ratio)} del total`)}
            linkHint={linkHint}
            footer={footer(charts.distribution, `La suma de los ${units} es el total.`)}
          />
        ))}
      </Tile>
    </>
  );
}
