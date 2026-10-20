import { cx } from '../../utils/cx';
import styles from './Divider.module.css';

export interface DividerProps {
  /** inset = sangría inicial de 16px (listas) · middle = sangría en ambos lados. */
  inset?: 'none' | 'start' | 'middle';
  vertical?: boolean;
  className?: string;
}

export function Divider({ inset = 'none', vertical, className }: DividerProps) {
  return <hr className={cx(styles.divider, vertical && styles.vertical, styles[`inset-${inset}`], className)} aria-orientation={vertical ? 'vertical' : undefined} />;
}
