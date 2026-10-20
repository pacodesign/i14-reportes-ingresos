import { useEffect, useId, useRef, type ReactNode } from 'react';
import { cx } from '../../utils/cx';
import { Icon } from '../Icon/Icon';
import styles from './Dialog.module.css';

export interface DialogProps {
  open: boolean;
  onClose: () => void;
  headline: ReactNode;
  /** Icono opcional sobre el título (centra el encabezado, uso M3 para confirmaciones). */
  icon?: string;
  children?: ReactNode;
  /** Botones de acción, alineados a la derecha. Máx. 2 recomendados (confirmar + cancelar). */
  actions?: ReactNode;
  className?: string;
}

/** Diálogo modal basado en <dialog> nativo (foco atrapado, Esc y backdrop de serie). */
export function Dialog({ open, onClose, headline, icon, children, actions, className }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className={cx(styles.dialog, icon && styles.withIcon, className)}
      aria-labelledby={titleId}
      onClose={onClose}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose(); // clic en backdrop
      }}
    >
      <div className={styles.surface}>
        {icon && <Icon name={icon} className={styles.icon} />}
        <h2 id={titleId} className={styles.headline}>{headline}</h2>
        {children && <div className={styles.content}>{children}</div>}
        {actions && <div className={styles.actions}>{actions}</div>}
      </div>
    </dialog>
  );
}
