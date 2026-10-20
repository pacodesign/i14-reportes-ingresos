import type { ReactNode } from 'react';
import { cx } from '../../utils/cx';
import styles from './TopAppBar.module.css';

export interface TopAppBarProps {
  title: ReactNode;
  /** small = título a la izquierda · center = título centrado (pantallas raíz, móvil). */
  variant?: 'small' | 'center';
  /** Normalmente un IconButton de menú o "volver". */
  navigation?: ReactNode;
  /** Máx. 3 IconButtons; el resto en menú overflow. */
  actions?: ReactNode;
  /** Cuando el contenido hace scroll bajo la barra: cambia a surface-container. */
  scrolled?: boolean;
  sticky?: boolean;
  /** Superpuesta a una imagen (Hero a sangre): fondo transparente y UI clara. */
  overlay?: boolean;
  /** Elemento del título. Usa 'div' cuando la página ya tiene su propio h1. Default 'h1'. */
  titleAs?: 'h1' | 'div';
  className?: string;
}

export function TopAppBar({ title, variant = 'small', navigation, actions, scrolled, sticky = true, overlay = false, titleAs: TitleTag = 'h1', className }: TopAppBarProps) {
  return (
    <header className={cx(styles.bar, styles[variant], scrolled && !overlay && styles.scrolled, sticky && styles.sticky, overlay && styles.overlay, className)}>
      <div className={styles.navigation}>{navigation}</div>
      <TitleTag className={styles.title}>{title}</TitleTag>
      <div className={styles.actions}>{actions}</div>
    </header>
  );
}
