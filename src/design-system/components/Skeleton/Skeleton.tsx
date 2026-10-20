import type { CSSProperties } from 'react';
import { cx } from '../../utils/cx';
import styles from './Skeleton.module.css';

export interface SkeletonProps {
  width?: CSSProperties['width'];
  height?: CSSProperties['height'];
  /** text = línea de texto · block = área (radio nested) · circle */
  shape?: 'text' | 'block' | 'circle';
  className?: string;
}

/** Marcador de carga. Decorativo: el contenedor debe anunciar el estado con aria-busy / texto oculto. */
export function Skeleton({ width = '100%', height, shape = 'text', className }: SkeletonProps) {
  return <span aria-hidden="true" className={cx(styles.skeleton, styles[shape], className)} style={{ width, height }} />;
}
