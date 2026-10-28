import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { cx } from '../../utils/cx';
import { Button } from '../Button/Button';
import { Checkbox } from '../Checkbox/Checkbox';
import { Icon } from '../Icon/Icon';
import { Popover } from '../Popover/Popover';
import tf from '../TextField/TextField.module.css';
import styles from './MultiSelect.module.css';

const PANEL_WIDTH = 300;

export interface MultiSelectOption {
  value: string;
  label: string;
}

export interface MultiSelectProps {
  label: string;
  options: MultiSelectOption[];
  /** Valores elegidos. Vacío = ninguno elegido (se muestra `emptyText`, p. ej. "Todos los municipios"). */
  value: string[];
  onChange: (value: string[]) => void;
  /** Texto cuando no hay selección. */
  emptyText: string;
  /** Resumen con 3 o más elegidos: p. ej. (n) => `${n} municipios`. */
  countText: (n: number) => string;
  /**
   * Opción explícita "sin filtro" al inicio de la lista (p. ej. "Todos los municipios"): marcada cuando no hay
   * selección; al elegirla se restablece. Úsala cuando "ninguno elegido" NO equivale a "todos marcados" (el
   * estado sin filtro incluye datos que ninguna opción cubre). Sustituye a "Elegir todos" y "Limpiar".
   */
  allOption?: string;
  /** Aviso dentro del panel mientras hay opciones elegidas (p. ej. qué representa la cifra). */
  selectionNote?: string;
  supportingText?: string;
  fullWidth?: boolean;
  className?: string;
}

/**
 * Lista desplegable de selección múltiple con la anatomía de `Select` (TextField outlined).
 * El botón abre un `Popover` con casillas (fieldset/legend), "Elegir todos" y "Limpiar".
 * Esc o clic fuera cierran y devuelven el foco al botón. El resumen visible es el nombre accesible.
 */
export function MultiSelect({ label, options, value, onChange, emptyText, countText, allOption, selectionNote, supportingText, fullWidth, className }: MultiSelectProps) {
  const [open, setOpen] = useState(false);
  const [align, setAlign] = useState<'start' | 'end'>('start');
  const anchorRef = useRef<HTMLButtonElement>(null);
  const id = useId();
  const panelId = `${id}-panel`;
  const helperId = `${id}-helper`;
  const close = useCallback(() => setOpen(false), []);
  // Estado local inmediato: el valor externo puede llegar en una transición (p. ej. vía URL) y la casilla
  // no debe parpadear de vuelta mientras tanto. Se re-sincroniza cuando cambia el valor externo.
  const [selected, setSelected] = useState(value);
  const externalKey = value.join('|');
  useEffect(() => setSelected(value.slice()), [externalKey]); // depende solo del contenido, no de la referencia
  const commit = (next: string[]) => { setSelected(next); onChange(next); };

  const chosen = options.filter((o) => selected.includes(o.value));
  const summary = chosen.length === 0 ? emptyText : chosen.length <= 2 ? chosen.map((o) => o.label).join(', ') : countText(chosen.length);
  const toggle = (v: string) => commit(selected.includes(v) ? selected.filter((x) => x !== v) : options.filter((o) => o.value === v || selected.includes(o.value)).map((o) => o.value));

  return (
    <div className={cx(tf.field, tf.outlined, tf.forceFloat, fullWidth && tf.fullWidth, styles.root, className)}>
      <div className={cx(tf.container, 'ds-popover-anchor', styles.container)}>
        <div className={tf.inputWrap}>
          <button
            ref={anchorRef}
            type="button"
            id={`${id}-trigger`}
            className={cx(tf.input, styles.trigger)}
            aria-haspopup="true"
            aria-expanded={open}
            aria-controls={panelId}
            aria-describedby={supportingText ? helperId : undefined}
            onClick={() => {
              // Se abre hacia el lado donde cabe (campo junto al borde derecho → alineado al final).
              const r = anchorRef.current?.closest('.ds-popover-anchor')?.getBoundingClientRect();
              if (r) setAlign(r.left + PANEL_WIDTH > window.innerWidth - 8 ? 'end' : 'start');
              setOpen((o) => !o);
            }}
          >
            <span className="ds-visually-hidden">{label}: </span>
            <span className={styles.summary}>{summary}</span>
            {/* Con 3+ el resumen visible es un conteo; el nombre accesible lleva la lista completa. */}
            {chosen.length > 2 && <span className="ds-visually-hidden"> ({chosen.map((o) => o.label).join(', ')})</span>}
          </button>
          <span aria-hidden="true" className={tf.label}>{label}</span>
        </div>
        <div className={tf.trailing} aria-hidden="true"><Icon name={open ? 'arrow_drop_up' : 'arrow_drop_down'} /></div>
        <fieldset aria-hidden="true" className={tf.outline}>
          <legend className={tf.legend}><span>{label}</span></legend>
        </fieldset>
        <Popover open={open} onClose={close} anchorRef={anchorRef} id={panelId} align={align} width={PANEL_WIDTH} aria-label={label}>
          <fieldset className={styles.list}>
            <legend className="ds-visually-hidden">{label}</legend>
            {allOption && (
              <Checkbox label={allOption} checked={selected.length === 0} onChange={() => commit([])} className={cx(styles.option, styles.allOption)} />
            )}
            {options.map((o) => (
              <Checkbox key={o.value} label={o.label} checked={selected.includes(o.value)} onChange={() => toggle(o.value)} className={styles.option} />
            ))}
          </fieldset>
          {selectionNote && selected.length > 0 && <p className={styles.note} aria-live="polite">{selectionNote}</p>}
          {!allOption && (
            <div className={styles.actions}>
              <Button variant="text" size="small" onClick={() => commit(options.map((o) => o.value))} disabled={selected.length === options.length}>Elegir todos</Button>
              <Button variant="text" size="small" onClick={() => commit([])} disabled={selected.length === 0}>Limpiar</Button>
            </div>
          )}
        </Popover>
      </div>
      {supportingText && <div id={helperId} className={tf.supporting}><span>{supportingText}</span></div>}
    </div>
  );
}
