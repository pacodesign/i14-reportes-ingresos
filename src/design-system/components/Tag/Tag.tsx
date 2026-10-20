import { cx } from '../../utils/cx';
import { Icon } from '../Icon/Icon';
import styles from './Tag.module.css';

export type TagTone = 'neutral' | 'primary' | 'info' | 'success' | 'warning' | 'error';

export interface TagProps {
  label: string;
  tone?: TagTone;
  /** Material Symbol. Recomendado: el estado nunca debe depender solo del color. */
  icon?: string;
  className?: string;
}

/** Etiqueta estática (no interactiva) para claves, estados y marcas como "Ejemplo". Para acciones usa Chip. */
export function Tag({ label, tone = 'neutral', icon, className }: TagProps) {
  return (
    <span className={cx(styles.tag, styles[tone], className)}>
      {icon && <Icon name={icon} size={18} filled />}
      {label}
    </span>
  );
}
