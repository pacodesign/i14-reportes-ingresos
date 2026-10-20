import type { ReactNode } from 'react';
import { cx } from '../../utils/cx';
import { Alert } from '../Alert/Alert';
import { Icon } from '../Icon/Icon';
import styles from './MessageBanner.module.css';

/** Patrón global de mensajes en tres niveles (DRS): el nivel se comunica con icono y texto, no solo con color. */
export type MessageLevel = 'bloqueo' | 'advertencia' | 'informacion';

const map = {
  bloqueo: { tone: 'error', icon: 'block', label: 'Bloqueo' },
  advertencia: { tone: 'warning', icon: 'warning', label: 'Advertencia' },
  informacion: { tone: 'info', icon: 'info', label: 'Información' },
} as const;

export interface MessageBannerProps {
  level: MessageLevel;
  title?: ReactNode;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
}

/** Mensaje de bloque (sección o página). */
export function MessageBanner({ level, title, children, action, className }: MessageBannerProps) {
  const m = map[level];
  return (
    <Alert
      tone={m.tone}
      emphasis={level === 'bloqueo' ? 'strong' : 'subtle'}
      icon={m.icon}
      title={<><span className="ds-visually-hidden">{m.label}: </span>{title}</>}
      action={action}
      className={className}
    >
      {children}
    </Alert>
  );
}

/** Mensaje junto a un campo o elemento. */
export function InlineMessage({ level, children, id, className }: { level: MessageLevel; children: ReactNode; id?: string; className?: string }) {
  const m = map[level];
  return (
    <p id={id} className={cx(styles.inline, styles[level], className)}>
      <Icon name={m.icon} size={18} filled />
      <span><span className="ds-visually-hidden">{m.label}: </span>{children}</span>
    </p>
  );
}
