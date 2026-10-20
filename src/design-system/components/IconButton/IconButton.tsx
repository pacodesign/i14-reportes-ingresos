import type { ButtonHTMLAttributes, Ref } from 'react';
import { cx } from '../../utils/cx';
import { Icon } from '../Icon/Icon';
import { useLinkComponent } from '../../utils/LinkProvider';
import styles from './IconButton.module.css';

export type IconButtonVariant = 'standard' | 'filled' | 'tonal' | 'outlined';

export interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  /** Nombre de Material Symbol. */
  icon: string;
  /** Etiqueta accesible OBLIGATORIA (no hay texto visible). */
  label: string;
  variant?: IconButtonVariant;
  size?: 'small' | 'medium' | 'large';
  /** Si se define, el botón se comporta como toggle (aria-pressed). */
  selected?: boolean;
  ref?: Ref<HTMLButtonElement>;
  /** Si se define, se renderiza como enlace (navegación), con el mismo aspecto. */
  href?: string;
}

const iconSize = { small: 20, medium: 24, large: 24 } as const;

export function IconButton({ icon, label, variant = 'standard', size = 'medium', selected, className, type = 'button', href, ...rest }: IconButtonProps) {
  const toggle = selected !== undefined;
  const LinkComp = useLinkComponent(href ?? '');
  if (href !== undefined) {
    return (
      <LinkComp href={href} aria-label={label} title={label} className={cx(styles.iconButton, 'ds-state-layer', styles[variant], styles[size], className)}>
        <Icon name={icon} size={iconSize[size]} />
      </LinkComp>
    );
  }
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      aria-pressed={toggle ? selected : undefined}
      className={cx(styles.iconButton, 'ds-state-layer', styles[variant], styles[size], toggle && styles.toggle, selected && styles.selected, className)}
      {...rest}
    >
      <Icon name={icon} size={iconSize[size]} filled={selected} />
    </button>
  );
}
