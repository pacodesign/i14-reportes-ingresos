import { cx } from '../../utils/cx';
import { Chip } from '../Chip/Chip';
import styles from './FilterChipGroup.module.css';

export interface FilterChipOption {
  value: string;
  label: string;
}

export interface FilterChipGroupProps {
  /** Nombre visible del grupo (p. ej. "Nivel de detalle"). */
  label: string;
  options: FilterChipOption[];
  value: string[];
  onChange: (value: string[]) => void;
  className?: string;
}

/**
 * Selección múltiple con chips de filtro (M3 filter chips) en un `fieldset`.
 * Cada chip es un botón con `aria-pressed`; el orden del resultado sigue el de `options`.
 */
export function FilterChipGroup({ label, options, value, onChange, className }: FilterChipGroupProps) {
  const toggle = (v: string) =>
    onChange(options.filter((o) => (o.value === v ? !value.includes(v) : value.includes(o.value))).map((o) => o.value));
  return (
    <fieldset className={cx(styles.group, className)}>
      <legend className={styles.legend}>{label}</legend>
      <div className={styles.chips}>
        {options.map((o) => (
          <Chip key={o.value} variant="filter" label={o.label} selected={value.includes(o.value)} onClick={() => toggle(o.value)} />
        ))}
      </div>
    </fieldset>
  );
}
