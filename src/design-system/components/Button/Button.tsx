import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode, Ref } from 'react';
import { cx } from '../../utils/cx';
import { Icon } from '../Icon/Icon';
import { useLinkComponent } from '../../utils/LinkProvider';
import styles from './Button.module.css';

export type ButtonVariant = 'filled' | 'tonal' | 'outlined' | 'text' | 'elevated';
export type ButtonColor = 'primary' | 'secondary' | 'error';
export type ButtonSize = 'small' | 'medium' | 'large';

interface BaseProps {
  /** Jerarquía visual. filled = acción principal (1 por vista), tonal = secundaria, outlined/text = terciarias. */
  variant?: ButtonVariant;
  /** Rol de color. `error` solo para acciones destructivas. */
  color?: ButtonColor;
  size?: ButtonSize;
  /** Nombre de Material Symbol a la izquierda del texto. */
  icon?: string;
  /** Nombre de Material Symbol a la derecha del texto. */
  trailingIcon?: string;
  fullWidth?: boolean;
  children: ReactNode;
  ref?: Ref<HTMLButtonElement & HTMLAnchorElement>;
}

type ButtonAsButton = BaseProps & ButtonHTMLAttributes<HTMLButtonElement> & { href?: undefined };
type ButtonAsLink = BaseProps & AnchorHTMLAttributes<HTMLAnchorElement> & { href: string };
export type ButtonProps = ButtonAsButton | ButtonAsLink;

const iconSize = { small: 18, medium: 20, large: 24 } as const;

export function Button(props: ButtonProps) {
  const { variant = 'filled', color = 'primary', size = 'medium', icon, trailingIcon, fullWidth, className, children, ...rest } = props;
  const classes = cx(
    styles.button,
    'ds-state-layer',
    styles[variant],
    styles[`color-${color}`],
    styles[size],
    fullWidth && styles.fullWidth,
    className,
  );
  const content = (
    <>
      {icon && <Icon name={icon} size={iconSize[size]} />}
      <span className={styles.label}>{children}</span>
      {trailingIcon && <Icon name={trailingIcon} size={iconSize[size]} />}
    </>
  );

  const LinkComp = useLinkComponent(rest.href ?? '');
  if (rest.href !== undefined) {
    return (
      <LinkComp className={classes} {...(rest as AnchorHTMLAttributes<HTMLAnchorElement> & { href: string })}>
        {content}
      </LinkComp>
    );
  }
  const { type = 'button', ...buttonRest } = rest as ButtonHTMLAttributes<HTMLButtonElement>;
  return (
    <button type={type} className={classes} {...buttonRest}>
      {content}
    </button>
  );
}
