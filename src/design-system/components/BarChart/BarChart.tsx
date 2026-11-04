import type { CSSProperties, ReactNode } from 'react';
import { cx } from '../../utils/cx';
import { useLinkComponent } from '../../utils/LinkProvider';
import styles from './BarChart.module.css';

export interface BarChartSeries {
  id: string;
  /** Nombre en la leyenda ("Ley de Ingresos estimada 2026"). */
  label: string;
  /** focus = la serie protagonista (marca) · reference = la base de comparación (gris). */
  tone: 'focus' | 'reference';
  /** Abreviatura junto a cada valor (identidad sin depender del color): "LI", "REC 2026". */
  abbr: string;
}

export interface BarChartRow {
  id: string;
  label: string;
  /** Destino al elegir la fila (detalle). */
  href?: string;
  /** Un valor por serie, en el orden de `series`. null = sin barra (se muestra `display`). */
  values: Array<number | null>;
  /** Texto de cada valor, ya formateado ("$1,085.9 M", "Sin información"). */
  display: string[];
  /** Dato complementario a la derecha de la etiqueta ("105.2 %", "37.4 % del total"). */
  note?: string;
}

export interface BarChartProps {
  series: BarChartSeries[];
  rows: BarChartRow[];
  /**
   * shared = una escala para todas las filas (distribuciones) · row = cada fila con su escala
   * (comparar series dentro de una fila cuando las magnitudes entre filas difieren mucho).
   */
  scale?: 'shared' | 'row';
  /** Nombre accesible de la lista. */
  'aria-label': string;
  /** Texto accesible añadido al enlace de cada fila ("ver en el comparativo"). */
  linkHint?: string;
  className?: string;
  /** Pie (unidades, notas). */
  footer?: ReactNode;
}

/**
 * Barras horizontales sin librería de gráficas: lista de filas con barras finas (≤ 16 px, extremo redondeado,
 * base recta), valor en la punta con la abreviatura de la serie y leyenda para ≥ 2 series.
 * Cada fila es un enlace cuyo nombre accesible incluye todos los valores (equivalente textual).
 * Valores nulos o negativos no dibujan barra: se lee el texto. Ver DESIGN_SYSTEM §10.
 */
export function BarChart({ series, rows, scale = 'shared', linkHint, className, footer, ...aria }: BarChartProps) {
  const Link = useLinkComponent('/'); // las filas enlazan a rutas internas
  const positive = (v: number | null) => (v !== null && v > 0 ? v : 0);
  const sharedMax = Math.max(0, ...rows.flatMap((r) => r.values.map(positive)));

  return (
    <div className={cx(styles.root, className)}>
      {series.length > 1 && (
        <ul className={styles.legend} aria-label="Leyenda">
          {series.map((s) => (
            <li key={s.id}><span className={cx(styles.swatch, styles[s.tone])} aria-hidden="true" />{s.label} <span className={styles.abbr}>({s.abbr})</span></li>
          ))}
        </ul>
      )}
      <ul className={styles.rows} aria-label={aria['aria-label']}>
        {rows.map((r) => {
          const max = scale === 'row' ? Math.max(0, ...r.values.map(positive)) : sharedMax;
          const spoken = `${r.label}: ${series.map((s, i) => `${s.label}, ${r.display[i]}`).join('; ')}${r.note ? `; ${r.note}` : ''}`;
          const head = (
            <>
              <span className={styles.label}>{r.label}</span>
              {r.note && <span className={styles.note}>{r.note}</span>}
            </>
          );
          const bars = (
            <span className={styles.bars} aria-hidden="true">
              {series.map((s, i) => {
                const v = r.values[i];
                const pct = max > 0 ? (positive(v) / max) * 100 : 0;
                return (
                  // El valor va en la punta de la barra: la barra ocupa su fracción del espacio que deja el texto.
                  <span key={s.id} className={styles.barRow} style={{ '--ds-bar-fraction': pct / 100 } as CSSProperties}>
                    {pct > 0 && <span className={cx(styles.bar, styles[s.tone])} />}
                    <span className={cx(styles.value, v === null && styles.muted)}>
                      {series.length > 1 && <span className={styles.abbr}>{s.abbr} </span>}{r.display[i]}
                    </span>
                  </span>
                );
              })}
            </span>
          );
          return (
            <li key={r.id} className={styles.row}>
              {r.href ? (
                <Link href={r.href} className={styles.link}>
                  <span className={styles.head} aria-hidden="true">{head}</span>
                  {bars}
                  <span className="ds-visually-hidden">{spoken}{linkHint ? `. ${linkHint}` : ''}</span>
                </Link>
              ) : (
                <div className={styles.static}>
                  <span className={styles.head} aria-hidden="true">{head}</span>
                  {bars}
                  <span className="ds-visually-hidden">{spoken}</span>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {footer && <div className={styles.footer}>{footer}</div>}
    </div>
  );
}
