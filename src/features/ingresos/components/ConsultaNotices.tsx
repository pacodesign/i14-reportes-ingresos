import { MessageBanner, Tile } from '@ds/index';
import { listGeographies, monthName } from '../../filters/model/filters';
import { geographies } from '../data/structure';
import { describeScope } from '../model/format';
import { momentOf } from '../model/momentos';
import type { Comparativo } from '../model/types';

/**
 * Avisos de la consulta (periodo parcial, sin recaudación, municipio, sin año anterior).
 * Mismos textos en comparativo y resumen; solo se pinta lo que aplica.
 */
export function ConsultaNotices({ comparativo }: { comparativo: Comparativo }) {
  const q = comparativo.query;
  const through = comparativo.revenueThroughMonth;
  const head = comparativo.rows[0];
  const moment = momentOf(q.moment);
  const isRecaudado = moment.id === 'recaudado';
  const noRevenue = head?.actual.value === null && head.actual.reason === 'sin-informacion';
  if (isRecaudado && !comparativo.isPartial && !noRevenue && !q.geographyIds?.length && comparativo.priorYearAvailable) return null;

  return (
    <Tile span={12} padding="dense">
      {moment.note && (
        <MessageBanner level={moment.status === 'pendiente' ? 'advertencia' : 'informacion'} title={moment.status === 'pendiente' ? `${moment.label}: pendiente de validación` : `Momento del ingreso: ${moment.label}`}>
          {moment.note}
        </MessageBanner>
      )}
      {comparativo.isPartial && through && (
        <MessageBanner level="advertencia" title="Periodo parcial">
          {isRecaudado ? 'La recaudación' : `El ${moment.label.toLowerCase()}`} de {q.fiscalYear} está registrad{isRecaudado ? 'a' : 'o'} hasta {monthName(through).toLowerCase()}. Se muestra lo {isRecaudado ? 'recaudado' : moment.label.toLowerCase()} de {monthName(comparativo.months[0]).toLowerCase()} a {monthName(through).toLowerCase()}; las comparaciones del periodo aparecen como N/D porque no son comparables con bases de {comparativo.months.length} meses.
        </MessageBanner>
      )}
      {noRevenue && moment.status === 'disponible' && (
        <MessageBanner level="informacion" title={isRecaudado ? 'Sin recaudación registrada' : `Sin ${moment.label.toLowerCase()} registrado`}>
          No hay {isRecaudado ? 'recaudación capturada' : `cifras de ${moment.label.toLowerCase()} capturadas`} para {describeScope(q)}. El estimado sí está calendarizado; elige un mes anterior para comparar.
        </MessageBanner>
      )}
      {Boolean(q.geographyIds?.length) && (
        <MessageBanner level="informacion" title={q.geographyIds!.length > 1 ? `Suma de ${q.geographyIds!.length} municipios` : 'Consulta por municipio'}>
          {q.geographyIds!.length > 1 ? 'Las cifras agregadas son la suma de ' : 'Las cifras corresponden a '}
          {listGeographies(q.geographyIds, geographies.map((g) => ({ value: g.id, label: g.label })))}; no incluyen lo que no tiene municipio asignado.{' '}
          {moment.byMunicipio
            ? 'La Ley estimada, las transferencias federales y los financiamientos no se registran por municipio en los datos de ejemplo, por eso aparecen como N/D.'
            : `${moment.label} se registra para todo el Estado, no por municipio, en los datos de ejemplo: sus cifras aparecen como N/D al filtrar por municipio.`}
        </MessageBanner>
      )}
      {!comparativo.priorYearAvailable && (
        <MessageBanner level="informacion" title={`Sin datos de ${q.fiscalYear - 1}`}>
          El dataset de demostración no incluye el ejercicio {q.fiscalYear - 1}; las comparaciones contra el año anterior no se pueden determinar.
        </MessageBanner>
      )}
    </Tile>
  );
}
