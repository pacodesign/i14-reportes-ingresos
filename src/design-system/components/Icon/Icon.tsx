import type { HTMLAttributes } from 'react';
import { cx } from '../../utils/cx';
import styles from './Icon.module.css';

export interface IconProps extends HTMLAttributes<HTMLSpanElement> {
  /** Nombre del icono de Material Symbols Rounded (ej. "delete", "recycling"). */
  name: string;
  /** Tamaño en px. Default 24. */
  size?: 18 | 20 | 24 | 40 | 48;
  /** Relleno del icono (estado activo/seleccionado). */
  filled?: boolean;
  /** Etiqueta accesible. Si se omite, el icono es decorativo (aria-hidden). */
  label?: string;
}

export function Icon({ name, size = 24, filled = false, label, className, style, ...rest }: IconProps) {
  return (
    <span
      className={cx(styles.icon, className)}
      style={{ '--ds-icon-size': `${size}px`, '--ds-icon-fill': filled ? 1 : 0, ...style } as React.CSSProperties}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      {...rest}
    >
      {name}
    </span>
  );
}
