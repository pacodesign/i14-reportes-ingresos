import { useRef, type KeyboardEvent } from 'react';
import { cx } from '../../utils/cx';
import { Icon } from '../Icon/Icon';
import styles from './Tabs.module.css';

export interface TabItem {
  id: string;
  label: string;
  icon?: string;
  disabled?: boolean;
}

export interface TabsProps {
  items: TabItem[];
  value: string;
  onChange: (id: string) => void;
  /** primary = navegación de nivel superior · secondary = dentro de un área de contenido. */
  variant?: 'primary' | 'secondary';
  /** Prefijo de ids para enlazar con paneles: el panel debe tener id `${idPrefix}-panel-${id}`. */
  idPrefix?: string;
  fullWidth?: boolean;
  'aria-label'?: string;
  className?: string;
}

export function Tabs({ items, value, onChange, variant = 'primary', idPrefix = 'tabs', fullWidth = true, className, ...aria }: TabsProps) {
  const listRef = useRef<HTMLDivElement>(null);

  const onKeyDown = (e: KeyboardEvent) => {
    const enabled = items.filter((i) => !i.disabled);
    const idx = enabled.findIndex((i) => i.id === value);
    let next: TabItem | undefined;
    if (e.key === 'ArrowRight') next = enabled[(idx + 1) % enabled.length];
    if (e.key === 'ArrowLeft') next = enabled[(idx - 1 + enabled.length) % enabled.length];
    if (e.key === 'Home') next = enabled[0];
    if (e.key === 'End') next = enabled[enabled.length - 1];
    if (next) {
      e.preventDefault();
      onChange(next.id);
      listRef.current?.querySelector<HTMLButtonElement>(`#${idPrefix}-tab-${next.id}`)?.focus();
    }
  };

  return (
    <div ref={listRef} role="tablist" aria-label={aria['aria-label']} className={cx(styles.tabs, styles[variant], fullWidth && styles.fullWidth, className)} onKeyDown={onKeyDown}>
      {items.map((item) => {
        const active = item.id === value;
        return (
          <button
            key={item.id}
            id={`${idPrefix}-tab-${item.id}`}
            role="tab"
            type="button"
            aria-selected={active}
            aria-controls={`${idPrefix}-panel-${item.id}`}
            tabIndex={active ? 0 : -1}
            disabled={item.disabled}
            className={cx(styles.tab, 'ds-state-layer', active && styles.active, item.icon && variant === 'primary' && styles.stacked)}
            onClick={() => onChange(item.id)}
          >
            <span className={styles.content}>
              {item.icon && <Icon name={item.icon} filled={active} />}
              <span>{item.label}</span>
              {variant === 'primary' && <span className={styles.indicator} aria-hidden="true" />}
            </span>
            {variant === 'secondary' && <span className={styles.indicator} aria-hidden="true" />}
          </button>
        );
      })}
    </div>
  );
}
