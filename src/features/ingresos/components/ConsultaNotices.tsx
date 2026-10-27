import { MessageBanner, Tile } from '@ds/index';
import { monthName } from '../../filters/model/filters';
import { describeScope } from '../model/format';
import type { Comparativo } from '../model/types';

/**
 * Avisos de la consulta (periodo parcial, sin recaudación, municipio, sin año anterior).
 * Mismos textos en comparativo y resumen; solo se pinta lo que aplica.
 */
export function ConsultaNotices({ comparativo }: { comparativo: Comparativo }) {
  const q = comparativo.query;
  const through = comparativo.revenueThroughMonth;
  const head = comparativo.rows[0];
  const noRevenue = head?.actual.value === null && head.actual.reason === 'sin-informacion';
  if (!comparativo.isPartial && !noRevenue && !q.geographyIds?.length && comparativo.priorYearAvailable) return null;

  return (
    <Tile span={12} padding="dense">
      {comparativo.isPartial && through && (
        <MessageBanner level="advertencia" title="Periodo parcial">
          La recaudación de {q.fiscalYear} está registrada hasta {monthName(through).toLowerCase()}. Se muestra lo recaudado de enero a {monthName(through).toLowerCase()}; las comparaciones del periodo aparecen como N/D porque no son comparables con bases de {comparativo.months.length} meses.
        </MessageBanner>
      )}
      {noRevenue && (
        <MessageBanner level="informacion" title="Sin recaudación registrada">
          No hay recaudación capturada para {describeScope(q)}. El estimado sí está calendarizado; elige un mes anterior para comparar.
        </MessageBanner>
      )}
      {Boolean(q.geographyIds?.length) && (
        <MessageBanner level="informacion" title="Consulta por municipio">
          La Ley estimada, las transferencias federales y los financiamientos no se registran por municipio en los datos de ejemplo, por eso aparecen como N/D.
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
