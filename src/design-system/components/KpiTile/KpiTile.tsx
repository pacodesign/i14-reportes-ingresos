import type { ReactNode } from 'react';
import { cx } from '../../utils/cx';
import { Tile, type TileSpan } from '../Bento/Tile';
import { Icon } from '../Icon/Icon';
import styles from './KpiTile.module.css';

export interface KpiTileProps {
  /** Qué mide el indicador ("Recaudación"). */
  label: string;
  /** Cifra ya formateada. `null` = sin información (nunca se muestra como cero). */
  value: string | null;
  /** Segunda cifra del mismo indicador con otra base (p. ej. avance anual). Mismo peso semántico, menor tamaño. */
  secondary?: { label: string; value: string | null };
  /** Contexto de la cifra: periodo, comparación, unidad. */
  supportingText?: ReactNode;
  /** Texto cuando `value` es null. */
  emptyText?: string;
  icon?: string;
  /** Marcas junto a la etiqueta (p. ej. Tag "Ejemplo"). */
  meta?: ReactNode;
  /** Acción opcional (ver detalle). */
  action?: ReactNode;
  span?: TileSpan;
  headingLevel?: 2 | 3;
  className?: string;
}

/** Indicador clave: una cifra con su etiqueta y contexto, en un Tile de nivel 1. */
export function KpiTile({
  label, value, secondary, supportingText, emptyText = 'Sin información', icon, meta, action, span = 3, headingLevel = 2, className,
}: KpiTileProps) {
  const H = `h${headingLevel}` as const;
  return (
    <Tile span={span} spanMedium={3} className={cx(styles.kpi, className)}>
      <div className={styles.head}>
        {icon && <Icon name={icon} size={20} className={styles.icon} />}
        <H className={styles.label}>{label}</H>
        {meta}
      </div>
      {value === null ? (
        <p className={cx(styles.value, styles.empty)}>{emptyText}</p>
      ) : (
        <p className={styles.value}>{value}</p>
      )}
      {secondary && (
        <p className={styles.secondary}>
          <span className={styles.secondaryLabel}>{secondary.label}</span>{' '}
          <span className={cx(styles.secondaryValue, secondary.value === null && styles.emptyInline)}>{secondary.value ?? emptyText}</span>
        </p>
      )}
      {supportingText && <p className={styles.supporting}>{supportingText}</p>}
      {action && <div className={styles.action}>{action}</div>}
    </Tile>
  );
}
