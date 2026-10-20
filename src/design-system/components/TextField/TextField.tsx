import { useId, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from 'react';
import { cx } from '../../utils/cx';
import { Icon } from '../Icon/Icon';
import styles from './TextField.module.css';

interface BaseProps {
  label: string;
  variant?: 'filled' | 'outlined';
  /** Texto de ayuda bajo el campo. Si hay `errorText`, se reemplaza por él. */
  supportingText?: ReactNode;
  /** Mensaje de error. Su presencia pone el campo en estado de error. */
  errorText?: ReactNode;
  leadingIcon?: string;
  /** Icono o nodo al final (p. ej. un IconButton para limpiar / mostrar contraseña). */
  trailing?: ReactNode;
  prefixText?: string;
  suffixText?: string;
  fullWidth?: boolean;
  /** Muestra contador si hay maxLength. */
  showCount?: boolean;
}

type InputProps = BaseProps & Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> & { multiline?: false };
type TextareaProps = BaseProps & TextareaHTMLAttributes<HTMLTextAreaElement> & { multiline: true };
export type TextFieldProps = InputProps | TextareaProps;

export function TextField(props: TextFieldProps) {
  const {
    label, variant = 'outlined', supportingText, errorText, leadingIcon, trailing,
    prefixText, suffixText, fullWidth, showCount, className, id, placeholder, multiline, ...rest
  } = props;
  const autoId = useId();
  const inputId = id ?? autoId;
  const helperId = `${inputId}-helper`;
  const hasError = Boolean(errorText);
  const helper = errorText ?? supportingText;
  const count = showCount && rest.maxLength ? `${String(rest.value ?? rest.defaultValue ?? '').length} / ${rest.maxLength}` : null;

  const fieldProps = {
    id: inputId,
    className: styles.input,
    // El espacio permite detectar "vacío" con :placeholder-shown para el label flotante.
    placeholder: placeholder ?? ' ',
    'aria-invalid': hasError || undefined,
    'aria-describedby': helper || count ? helperId : undefined,
  };

  return (
    <div
      className={cx(
        styles.field,
        styles[variant],
        hasError && styles.error,
        leadingIcon && styles.hasLeading,
        placeholder && styles.forceFloat,
        (prefixText || suffixText) && styles.hasAffix,
        multiline && styles.multiline,
        fullWidth && styles.fullWidth,
        className,
      )}
    >
      <div className={styles.container}>
        {leadingIcon && <Icon name={leadingIcon} className={styles.leading} />}
        <div className={styles.inputWrap}>
          {prefixText && <span className={styles.prefix}>{prefixText}</span>}
          {multiline ? (
            <textarea {...fieldProps} {...(rest as TextareaHTMLAttributes<HTMLTextAreaElement>)} />
          ) : (
            <input {...fieldProps} {...(rest as InputHTMLAttributes<HTMLInputElement>)} />
          )}
          {suffixText && <span className={styles.suffix}>{suffixText}</span>}
          <label htmlFor={inputId} className={styles.label}>
            {label}
            {rest.required && <span aria-hidden="true">*</span>}
          </label>
        </div>
        {trailing && <div className={styles.trailing}>{typeof trailing === 'string' ? <Icon name={trailing} /> : trailing}</div>}
        {variant === 'outlined' ? (
          <fieldset aria-hidden="true" className={styles.outline}>
            <legend className={styles.legend}>
              <span>{label}{rest.required && '*'}</span>
            </legend>
          </fieldset>
        ) : (
          <span className={styles.activeIndicator} aria-hidden="true" />
        )}
      </div>
      {(helper || count) && (
        <div id={helperId} className={styles.supporting}>
          <span>{helper}</span>
          {count && <span className={styles.count}>{count}</span>}
        </div>
      )}
    </div>
  );
}
