import { Button, MessageBanner, Switch } from '@ds/index';
import { useGlobalFilters } from '../../filters/FiltersProvider';
import styles from './ingresos.module.css';

/** Preferencia global «Mostrar conceptos sin movimiento» (S-32). Activada por defecto: se ven todas las filas. */
export function WithoutMovementSwitch() {
  const { filters, setFilters } = useGlobalFilters();
  return (
    <Switch
      label="Mostrar conceptos sin movimiento"
      checked={!filters.hideWithoutMovement}
      onChange={(e) => setFilters({ hideWithoutMovement: !e.target.checked })}
    />
  );
}

/** Cuántas filas se ocultaron y cómo restaurarlas. No se pinta si no hay filas ocultas. */
export function HiddenRowsNotice({ hidden }: { hidden: number }) {
  const { setFilters } = useGlobalFilters();
  if (!hidden) return null;
  return (
    <MessageBanner
      level="informacion"
      title={hidden === 1 ? '1 concepto sin movimiento oculto' : `${hidden} conceptos sin movimiento ocultos`}
      action={<Button variant="text" size="small" onClick={() => setFilters({ hideWithoutMovement: false })}>Mostrar todos</Button>}
    >
      Sus cifras son «Sin información» o cero en todas las columnas de importe. Los totales y subtotales sí los incluyen.
    </MessageBanner>
  );
}

/** Marca bajo el nombre de una fila sin movimiento (visible cuando la preferencia las muestra). */
export const NoMovementMark = () => <span className={styles.noMovement}>Sin movimiento en el periodo</span>;
