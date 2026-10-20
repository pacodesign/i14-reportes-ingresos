import type { ReactNode } from 'react';
import { cx } from '../../utils/cx';
import styles from './Badge.module.css';

export interface BadgeProps {
  /** Número o texto corto. Si se omite, es un punto (badge pequeño). */
  content?: number | string;
  /** Máximo a mostrar antes de "N+". Default 999. */
  max?: number;
  /** Elemento al que se ancla (normalmente un Icon). Sin children, el badge es inline. */
  children?: ReactNode;
  /** Texto accesible, p. ej. "3 notificaciones nuevas". */
  label?: string;
  className?: string;
}

export function Badge({ content, max = 999, children, label, className }: BadgeProps) {
  const text = typeof content === 'number' && content > max ? `${max}+` : content;
  const badge = (
    <span className={cx(styles.badge, content === undefined ? styles.small : styles.large, children !== undefined && styles.anchored, className)} aria-label={label} role={label ? 'status' : undefined}>
      {text}
    </span>
  );
  if (children === undefined) return badge;
  return (
    <span className={styles.wrapper}>
      {children}
      {badge}
    </span>
  );
}
