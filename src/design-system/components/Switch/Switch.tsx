import type { InputHTMLAttributes, ReactNode } from 'react';
import { cx } from '../../utils/cx';
import { Icon } from '../Icon/Icon';
import styles from './Switch.module.css';

export interface SwitchProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label?: ReactNode;
  /** Muestra iconos check/close dentro del handle. */
  icons?: boolean;
}

/** Para activar/desactivar algo con efecto inmediato. Para formularios con "Guardar" usa Checkbox. */
export function Switch({ label, icons = false, className, ...rest }: SwitchProps) {
  return (
    <label className={cx(styles.root, rest.disabled && styles.disabled, icons && styles.withIcons, className)}>
      {label && <span className={styles.label}>{label}</span>}
      <span className={styles.track}>
        <input type="checkbox" role="switch" className={styles.input} {...rest} />
        <span className={cx(styles.handle, 'ds-state-layer')} aria-hidden="true">
          {icons && (
            <>
              <Icon name="check" size={18} className={styles.iconOn} />
              <Icon name="close" size={18} className={styles.iconOff} />
            </>
          )}
        </span>
      </span>
    </label>
  );
}
