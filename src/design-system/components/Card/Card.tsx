import type { HTMLAttributes } from 'react';
import { cx } from '../../utils/cx';
import styles from './Card.module.css';

export interface CardProps extends HTMLAttributes<HTMLElement> {
  /** elevated = separa del fondo · filled = agrupa sutilmente · outlined = máxima neutralidad (default). */
  variant?: 'elevated' | 'filled' | 'outlined';
  /** Toda la card es clicable (añade capa de estado y foco). */
  interactive?: boolean;
  /** Padding interno estándar (16px). Desactívalo para medios a sangre. */
  padded?: boolean;
  as?: 'div' | 'article' | 'section' | 'a' | 'button' | 'li';
  href?: string;
}

export function Card({ variant = 'outlined', interactive, padded = true, as: Tag = 'div', className, ...rest }: CardProps) {
  return (
    <Tag
      className={cx(styles.card, styles[variant], interactive && styles.interactive, interactive && 'ds-state-layer', padded && styles.padded, className)}
      {...(rest as HTMLAttributes<HTMLElement>)}
    />
  );
}
