import type { InputHTMLAttributes, ReactNode } from 'react';
import { cx } from '../../utils/cx';
import styles from './Radio.module.css';

export interface RadioProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label?: ReactNode;
}

/** Agrupar siempre los Radio en un <fieldset> con <legend> o role="radiogroup" + aria-label. */
export function Radio({ label, className, ...rest }: RadioProps) {
  return (
    <label className={cx(styles.root, rest.disabled && styles.disabled, className)}>
      <span className={cx(styles.target, 'ds-state-layer')}>
        <input type="radio" className={styles.input} {...rest} />
        <span className={styles.circle} aria-hidden="true" />
      </span>
      {label && <span className={styles.label}>{label}</span>}
    </label>
  );
}
