import type { ReactNode } from 'react';
import { cx } from '../../utils/cx';
import { Icon } from '../Icon/Icon';
import styles from './Timeline.module.css';

export interface TimelineItem {
  id: string;
  title: ReactNode;
  /** Fecha/hora legible. */
  time: string;
  /** ISO para <time dateTime>. */
  dateTime?: string;
  description?: ReactNode;
  icon?: string;
  /** Resalta el evento (p. ej. cambio de estado). */
  emphasis?: boolean;
  meta?: ReactNode;
}

/** Línea de tiempo cronológica (lista ordenada). El orden lo decide quien la usa. */
export function Timeline({ items, 'aria-label': label, className }: { items: TimelineItem[]; 'aria-label': string; className?: string }) {
  return (
    <ol className={cx(styles.timeline, className)} aria-label={label}>
      {items.map((it) => (
        <li key={it.id} className={cx(styles.item, it.emphasis && styles.emphasis)}>
          <span className={styles.marker} aria-hidden="true">
            <Icon name={it.icon ?? 'circle'} size={18} filled={it.emphasis} />
          </span>
          <div className={styles.body}>
            <time className={styles.time} dateTime={it.dateTime}>{it.time}</time>
            <span className={styles.title}>{it.title}</span>
            {it.description && <span className={styles.description}>{it.description}</span>}
            {it.meta && <span className={styles.meta}>{it.meta}</span>}
          </div>
        </li>
      ))}
    </ol>
  );
}
