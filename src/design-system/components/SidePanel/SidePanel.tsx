import { useEffect, useId, useRef, type ReactNode } from 'react';
import { cx } from '../../utils/cx';
import { IconButton } from '../IconButton/IconButton';
import styles from './SidePanel.module.css';

export interface SidePanelProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  subtitle?: ReactNode;
  children: ReactNode;
  /** Acciones al pie del panel. */
  footer?: ReactNode;
  /** Ancho en escritorio. Default 400px. */
  width?: string;
  headingLevel?: 2 | 3;
  className?: string;
}

/**
 * Panel lateral NO modal (M3 side sheet estándar) para el detalle contextual: la página
 * sigue siendo usable detrás. Al abrir, el foco va al título; al cerrar (botón o Esc dentro
 * del panel) vuelve al control que lo abrió.
 */
export function SidePanel({ open, onClose, title, subtitle, children, footer, width = '400px', headingLevel = 2, className }: SidePanelProps) {
  const titleId = useId();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (open) {
      openerRef.current = document.activeElement as HTMLElement | null;
      headingRef.current?.focus();
    } else if (openerRef.current?.isConnected) {
      openerRef.current.focus();
      openerRef.current = null;
    }
  }, [open]);

  if (!open) return null;
  const H = `h${headingLevel}` as const;
  return (
    <aside
      aria-labelledby={titleId}
      className={cx(styles.panel, className)}
      style={{ '--_width': width } as React.CSSProperties}
      onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } }}
    >
      <header className={styles.header}>
        <div className={styles.headings}>
          <H id={titleId} ref={headingRef} tabIndex={-1} className={styles.title}>{title}</H>
          {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
        </div>
        <IconButton icon="close" label="Cerrar panel" onClick={onClose} />
      </header>
      <div className={styles.body}>{children}</div>
      {footer && <footer className={styles.footer}>{footer}</footer>}
    </aside>
  );
}
