import { useEffect, useRef, type ReactNode, type RefObject } from 'react';
import { cx } from '../../utils/cx';
import styles from './Popover.module.css';

export interface PopoverProps {
  open: boolean;
  onClose: (reason: 'escape' | 'outside' | 'blur') => void;
  /** Botón que abre el popover (recibe el foco al cerrar con Esc). Debe tener aria-expanded y aria-controls. */
  anchorRef: RefObject<HTMLElement | null>;
  id: string;
  children: ReactNode;
  /** Alineación respecto al ancla. `end` para controles a la derecha de la app bar. */
  align?: 'start' | 'end';
  width?: number;
  'aria-label'?: string;
  className?: string;
}

/**
 * Superficie flotante (patrón disclosure). Cierra con Esc, clic fuera o al sacar el foco.
 * Al abrir enfoca el primer elemento interactivo. El contenedor del ancla debe ser `position: relative`
 * (usa la clase `ds-popover-anchor`).
 */
export function Popover({ open, onClose, anchorRef, id, children, align = 'end', width = 320, className, ...aria }: PopoverProps) {
  const ref = useRef<HTMLDivElement>(null);
  // Un clic dentro sobre algo no enfocable (p. ej. la etiqueta de una casilla) manda el foco al ancestro
  // enfocable (<main>): ese "blur" no debe cerrar el popover antes de que el clic llegue a su destino.
  const pointerInside = useRef(false);

  useEffect(() => {
    if (!open) return;
    const el = ref.current;
    el?.querySelector<HTMLElement>('button:not(:disabled), a[href], input, [tabindex]:not([tabindex="-1"])')?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose('escape');
        anchorRef.current?.focus();
      }
    };
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!el?.contains(t) && !anchorRef.current?.contains(t)) onClose('outside');
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onDown);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onDown);
    };
  }, [open, onClose, anchorRef]);

  if (!open) return null;
  return (
    <div
      ref={ref}
      id={id}
      data-ds-popover=""
      role="region"
      aria-label={aria['aria-label']}
      className={cx(styles.popover, styles[align], className)}
      style={{ width }}
      onPointerDown={() => {
        pointerInside.current = true;
        window.setTimeout(() => { pointerInside.current = false; }, 0);
      }}
      onBlur={(e) => {
        if (pointerInside.current) return;
        const next = e.relatedTarget as Node | null;
        if (next && !ref.current?.contains(next) && !anchorRef.current?.contains(next)) onClose('blur');
      }}
    >
      {children}
    </div>
  );
}
