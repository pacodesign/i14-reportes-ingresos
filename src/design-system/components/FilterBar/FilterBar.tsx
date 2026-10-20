import type { ReactNode } from 'react';
import { cx } from '../../utils/cx';
import styles from './FilterBar.module.css';

export interface FilterBarProps {
  /** Nombre accesible del grupo de filtros. */
  'aria-label': string;
  /** Controles de filtro (Select, SegmentedButton…). */
  children: ReactNode;
  /** Acciones a la derecha (Restablecer, Exportar). */
  actions?: ReactNode;
  /** Resumen legible de lo que se está consultando, anunciado al cambiar. */
  summary?: ReactNode;
  className?: string;
}

/** Barra de filtros: controles en línea que se ajustan al ancho, acciones al final y resumen opcional. */
export function FilterBar({ children, actions, summary, className, ...aria }: FilterBarProps) {
  return (
    <div role="group" aria-label={aria['aria-label']} className={cx(styles.bar, className)}>
      <div className={styles.row}>
        <div className={styles.controls}>{children}</div>
        {actions && <div className={styles.actions}>{actions}</div>}
      </div>
      {summary && <p className={styles.summary} aria-live="polite">{summary}</p>}
    </div>
  );
}
