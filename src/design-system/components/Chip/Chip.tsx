import type { ButtonHTMLAttributes } from 'react';
import { cx } from '../../utils/cx';
import { Icon } from '../Icon/Icon';
import styles from './Chip.module.css';

export type ChipVariant = 'assist' | 'filter' | 'input' | 'suggestion';

export interface ChipProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  label: string;
  /**
   * assist = acción contextual · filter = alternar filtro (usa `selected`)
   * input = valor ingresado por el usuario (usa `onRemove`) · suggestion = sugerencia dinámica
   */
  variant?: ChipVariant;
  icon?: string;
  selected?: boolean;
  elevated?: boolean;
  /** Solo `input`: muestra botón de cerrar. */
  onRemove?: () => void;
}

export function Chip({ label, variant = 'assist', icon, selected = false, elevated, onRemove, className, type = 'button', ...rest }: ChipProps) {
  const isFilter = variant === 'filter';
  const leading = isFilter && selected ? 'check' : icon;
  return (
    <span className={cx(styles.chip, styles[variant], selected && styles.selected, elevated && styles.elevated, rest.disabled && styles.disabled, className)}>
      <button
        type={type}
        className={cx(styles.action, 'ds-state-layer', leading && styles.hasLeading)}
        aria-pressed={isFilter ? selected : undefined}
        {...rest}
      >
        {leading && <Icon name={leading} size={18} className={styles.icon} />}
        <span>{label}</span>
      </button>
      {variant === 'input' && onRemove && (
        <button type="button" className={cx(styles.remove, 'ds-state-layer')} aria-label={`Quitar ${label}`} onClick={onRemove} disabled={rest.disabled}>
          <Icon name="close" size={18} />
        </button>
      )}
    </span>
  );
}
