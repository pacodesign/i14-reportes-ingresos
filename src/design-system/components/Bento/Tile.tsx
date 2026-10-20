import type { CSSProperties, HTMLAttributes, ReactNode } from 'react';
import { cx } from '../../utils/cx';
import { Icon } from '../Icon/Icon';
import styles from './Bento.module.css';

export type TileSpan = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;

export interface TileProps extends Omit<HTMLAttributes<HTMLElement>, 'title'> {
  /** Columnas que ocupa en la rejilla de 12 (expanded). Default 12. */
  span?: TileSpan;
  /** Columnas en medium (rejilla de 6). Default: ceil(span / 2). */
  spanMedium?: 1 | 2 | 3 | 4 | 5 | 6;
  /** Filas que ocupa (solo tiene efecto si BentoGrid define `rowHeight`). */
  rowSpan?: number;
  /**
   * default = superficie tile (el 90 % de los casos)
   * tonal   = tile de apoyo / secundario (filtros, resúmenes laterales)
   * outlined = tile sobre una superficie del mismo tono o para impresión
   * accent  = destacado de marca (primary-container). Máx. 1 por vista.
   */
  variant?: 'default' | 'tonal' | 'outlined' | 'accent';
  /** Encabezado opcional. */
  title?: ReactNode;
  subtitle?: ReactNode;
  icon?: string;
  /** Acciones del encabezado (IconButton / Button text). */
  actions?: ReactNode;
  /** none = contenido a sangre (mapas, imágenes, tablas) · dense = 16px · default = 24px. */
  padding?: 'none' | 'dense' | 'default';
  /** Nivel del título para respetar la jerarquía de la página. Default 2. */
  headingLevel?: 2 | 3 | 4;
  /** medium = title-medium (default) · large = headline-small seminegrita (títulos de sección principales). */
  titleVariant?: 'medium' | 'large';
  as?: 'div' | 'section' | 'article' | 'aside' | 'li' | 'form';
}

export function Tile({
  span = 12, spanMedium, rowSpan, variant = 'default', title, subtitle, icon, actions,
  padding = 'default', headingLevel = 2, titleVariant = 'medium', as, className, style, children, ...rest
}: TileProps) {
  const Tag = as ?? (title ? 'section' : 'div');
  const hasHeader = Boolean(title || actions);
  const H = `h${headingLevel}` as const;
  return (
    <Tag
      className={cx(styles.tile, styles[variant], styles[`pad-${padding}`], className)}
      style={{
        '--_span': span,
        '--_span-md': spanMedium ?? Math.ceil(span / 2),
        ...(rowSpan ? { '--_row-span': rowSpan } : {}),
        ...style,
      } as CSSProperties}
      {...rest}
    >
      {hasHeader && (
        <header className={styles.header}>
          {icon && <Icon name={icon} className={styles.headerIcon} />}
          <div className={styles.headings}>
            {title && <H className={cx(styles.title, titleVariant === 'large' && styles.titleLarge)}>{title}</H>}
            {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
          </div>
          {actions && <div className={styles.actions}>{actions}</div>}
        </header>
      )}
      {children}
    </Tag>
  );
}
