import type { CSSProperties, HTMLAttributes } from 'react';
import { cx } from '../../utils/cx';
import styles from './Bento.module.css';

export interface BentoGridProps extends HTMLAttributes<HTMLElement> {
  /**
   * Alto fijo de fila (px) para composiciones con `rowSpan`.
   * Sin él, las filas se ajustan al contenido (recomendado para formularios y listas).
   */
  rowHeight?: number;
  /** Densidad: `dense` reduce el gap a 12px (dashboards con muchos tiles). */
  dense?: boolean;
  as?: 'div' | 'section' | 'main' | 'ul';
}

/**
 * Rejilla bento de 12 columnas (expanded ≥ 840px), 6 en medium (600–839px) y 1 en compact (< 600px).
 * Hijos directos: <Tile span={…}>.
 */
export function BentoGrid({ rowHeight, dense, as = 'div', className, style, ...rest }: BentoGridProps) {
  const Tag = as as 'div';
  return (
    <Tag
      className={cx(styles.grid, dense && styles.dense, className)}
      style={{ ...(rowHeight ? { '--_row': `${rowHeight}px` } : {}), ...style } as CSSProperties}
      {...(rest as HTMLAttributes<HTMLElement>)}
    />
  );
}
