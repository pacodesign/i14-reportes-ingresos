import { useEffect, useRef, type InputHTMLAttributes, type ReactNode } from 'react';
import { cx } from '../../utils/cx';
import { Icon } from '../Icon/Icon';
import styles from './Checkbox.module.css';

export interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label?: ReactNode;
  indeterminate?: boolean;
  error?: boolean;
}

export function Checkbox({ label, indeterminate = false, error, className, ...rest }: CheckboxProps) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = indeterminate;
  }, [indeterminate]);

  return (
    <label className={cx(styles.root, error && styles.error, rest.disabled && styles.disabled, className)}>
      <span className={cx(styles.target, 'ds-state-layer')}>
        <input ref={ref} type="checkbox" className={styles.input} aria-invalid={error || undefined} {...rest} />
        <span className={styles.box} aria-hidden="true">
          <Icon name={indeterminate ? 'remove' : 'check'} size={18} className={styles.mark} />
        </span>
      </span>
      {label && <span className={styles.label}>{label}</span>}
    </label>
  );
}
