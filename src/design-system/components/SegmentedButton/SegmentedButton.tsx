import { useId } from 'react';
import { cx } from '../../utils/cx';
import { Icon } from '../Icon/Icon';
import styles from './SegmentedButton.module.css';

export interface SegmentedOption {
  value: string;
  label: string;
  icon?: string;
  disabled?: boolean;
}

export interface SegmentedButtonProps {
  /** Nombre visible del grupo (p. ej. "Vista"). */
  label: string;
  /** Oculta visualmente el nombre del grupo (sigue siendo accesible). */
  labelHidden?: boolean;
  options: SegmentedOption[];
  value: string;
  onChange: (value: string) => void;
  className?: string;
}

/**
 * Segmented button M3 de selección única. Radios nativos: flechas para cambiar,
 * un solo tab stop, anuncio correcto en lectores de pantalla.
 */
export function SegmentedButton({ label, labelHidden, options, value, onChange, className }: SegmentedButtonProps) {
  const name = useId();
  return (
    <fieldset className={cx(styles.group, className)}>
      <legend className={cx(styles.legend, labelHidden && 'ds-visually-hidden')}>{label}</legend>
      <div className={styles.track}>
        {options.map((o) => {
          const selected = o.value === value;
          return (
            <label key={o.value} className={cx(styles.segment, 'ds-state-layer', selected && styles.selected, o.disabled && styles.disabled)}>
              <input
                type="radio"
                name={name}
                value={o.value}
                checked={selected}
                disabled={o.disabled}
                onChange={() => onChange(o.value)}
                className={styles.input}
              />
              {selected ? <Icon name="check" size={18} /> : o.icon && <Icon name={o.icon} size={18} />}
              <span>{o.label}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
