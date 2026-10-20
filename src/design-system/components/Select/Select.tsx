import { useId, type ReactNode, type SelectHTMLAttributes } from 'react';
import { cx } from '../../utils/cx';
import { Icon } from '../Icon/Icon';
// Misma anatomía visual que TextField outlined (label siempre flotante).
import tf from '../TextField/TextField.module.css';
import styles from './Select.module.css';

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'children'> {
  label: string;
  options: SelectOption[];
  /** Texto de la opción vacía inicial. */
  placeholder?: string;
  supportingText?: ReactNode;
  errorText?: ReactNode;
  fullWidth?: boolean;
}

/** Selección nativa (accesible en móvil y lectores de pantalla) con el estilo de TextField outlined. */
export function Select({ label, options, placeholder = 'Selecciona una opción', supportingText, errorText, fullWidth, className, id, ...rest }: SelectProps) {
  const autoId = useId();
  const selectId = id ?? autoId;
  const helperId = `${selectId}-helper`;
  const helper = errorText ?? supportingText;
  return (
    <div className={cx(tf.field, tf.outlined, tf.forceFloat, Boolean(errorText) && tf.error, fullWidth && tf.fullWidth, className)}>
      <div className={tf.container}>
        <div className={tf.inputWrap}>
          <select
            id={selectId}
            className={cx(tf.input, styles.select)}
            aria-invalid={errorText ? true : undefined}
            aria-describedby={helper ? helperId : undefined}
            {...rest}
          >
            <option value="">{placeholder}</option>
            {options.map((o) => <option key={o.value} value={o.value} disabled={o.disabled}>{o.label}</option>)}
          </select>
          <label htmlFor={selectId} className={tf.label}>{label}{rest.required && <span aria-hidden="true">*</span>}</label>
        </div>
        <div className={tf.trailing}><Icon name="arrow_drop_down" /></div>
        <fieldset aria-hidden="true" className={tf.outline}>
          <legend className={tf.legend}><span>{label}{rest.required && '*'}</span></legend>
        </fieldset>
      </div>
      {helper && <div id={helperId} className={tf.supporting}><span>{helper}</span></div>}
    </div>
  );
}
