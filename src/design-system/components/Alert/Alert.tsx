import type { ReactNode } from 'react';
import { cx } from '../../utils/cx';
import { Icon } from '../Icon/Icon';
import { IconButton } from '../IconButton/IconButton';
import styles from './Alert.module.css';

export type AlertTone = 'info' | 'success' | 'warning' | 'error';

const defaultIcon: Record<AlertTone, string> = {
  info: 'info',
  success: 'check_circle',
  warning: 'warning',
  error: 'error',
};

export interface AlertProps {
  tone?: AlertTone;
  title?: ReactNode;
  children?: ReactNode;
  /** subtle = superficie neutra con acento de color (default) · strong = contenedor tonal de color. */
  emphasis?: 'subtle' | 'strong';
  icon?: string;
  /** Acciones (normalmente Button variant="text"). */
  action?: ReactNode;
  onClose?: () => void;
  className?: string;
}

export function Alert({ tone = 'info', title, children, emphasis = 'subtle', icon, action, onClose, className }: AlertProps) {
  return (
    <div
      role={tone === 'error' || tone === 'warning' ? 'alert' : 'status'}
      className={cx(styles.alert, styles[emphasis], className)}
      style={{
        '--_accent': `var(--md-sys-color-${tone})`,
        '--_container': `var(--md-sys-color-${tone}-container)`,
        '--_on-container': `var(--md-sys-color-on-${tone}-container)`,
      } as React.CSSProperties}
    >
      <Icon name={icon ?? defaultIcon[tone]} filled className={styles.icon} />
      <div className={styles.body}>
        {title && <div className={styles.title}>{title}</div>}
        {children && <div className={styles.text}>{children}</div>}
        {action && <div className={styles.actions}>{action}</div>}
      </div>
      {onClose && <IconButton icon="close" label="Cerrar aviso" size="small" onClick={onClose} className={styles.close} />}
    </div>
  );
}
