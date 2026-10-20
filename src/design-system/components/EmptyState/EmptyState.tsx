import type { ReactNode } from 'react';
import { cx } from '../../utils/cx';
import { Icon } from '../Icon/Icon';
import styles from './EmptyState.module.css';

export interface EmptyStateProps {
  icon?: string;
  title: string;
  /** Debe decir qué hacer a continuación (principio "los mensajes dicen qué hacer"). */
  description?: ReactNode;
  action?: ReactNode;
  /** Nivel del encabezado para respetar la jerarquía de la página. */
  headingLevel?: 2 | 3;
  className?: string;
}

export function EmptyState({ icon = 'inbox', title, description, action, headingLevel = 2, className }: EmptyStateProps) {
  const H = `h${headingLevel}` as const;
  return (
    <div className={cx(styles.empty, className)}>
      <span className={styles.iconWrap}><Icon name={icon} size={24} /></span>
      <H className={styles.title}>{title}</H>
      {description && <p className={styles.description}>{description}</p>}
      {action && <div className={styles.action}>{action}</div>}
    </div>
  );
}
