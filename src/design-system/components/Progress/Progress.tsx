import { cx } from '../../utils/cx';
import styles from './Progress.module.css';

interface ProgressBaseProps {
  /** 0–100. Si se omite, es indeterminado. */
  value?: number;
  /** Etiqueta accesible obligatoria. */
  label: string;
  className?: string;
}

export function LinearProgress({ value, label, className }: ProgressBaseProps) {
  const determinate = value !== undefined;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={determinate ? Math.round(value) : undefined}
      className={cx(styles.linear, !determinate && styles.indeterminate, className)}
      style={determinate ? ({ '--_value': `${Math.min(100, Math.max(0, value))}%` } as React.CSSProperties) : undefined}
    >
      <span className={styles.bar} />
    </div>
  );
}

export function CircularProgress({ value, label, size = 48, className }: ProgressBaseProps & { size?: number }) {
  const determinate = value !== undefined;
  const r = 20;
  const c = 2 * Math.PI * r;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={determinate ? Math.round(value) : undefined}
      className={cx(styles.circular, !determinate && styles.spin, className)}
      style={{ width: size, height: size }}
    >
      <svg viewBox="0 0 48 48" width={size} height={size}>
        <circle className={styles.track} cx="24" cy="24" r={r} />
        <circle
          className={styles.arc}
          cx="24"
          cy="24"
          r={r}
          strokeDasharray={c}
          strokeDashoffset={determinate ? c * (1 - Math.min(100, Math.max(0, value)) / 100) : c * 0.7}
        />
      </svg>
    </div>
  );
}
