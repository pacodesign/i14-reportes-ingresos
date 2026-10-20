import { useEffect, useRef, type ReactNode } from 'react';
import { cx } from '../../utils/cx';
import styles from './Drawer.module.css';

export interface DrawerProps {
  open: boolean;
  onClose: () => void;
  /** Nombre accesible del panel. */
  label: string;
  children: ReactNode;
  className?: string;
}

/** Panel modal lateral (navegación en móvil). <dialog> nativo: foco atrapado, Esc y backdrop. */
export function Drawer({ open, onClose, label, children, className }: DrawerProps) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      aria-label={label}
      className={cx(styles.drawer, className)}
      onClose={onClose}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onClick={(e) => { if (e.target === ref.current) onClose(); }}
    >
      <div className={styles.surface}>{children}</div>
    </dialog>
  );
}
