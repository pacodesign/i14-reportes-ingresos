import { Icon, Tag, Text } from '@ds/index';
import type { ProcessingCheck } from '../model/actualizacion';
import styles from './ingresos.module.css';

/** Comprobaciones simuladas del procesamiento: estado con icono Y texto (nunca solo color). */
export function ProcessingChecks({ checks, pendingFrom }: { checks: ProcessingCheck[]; pendingFrom?: number }) {
  return (
    <ol className={styles.checks} aria-label="Comprobaciones (simuladas)">
      {checks.map((c, i) => {
        const pending = pendingFrom !== undefined && i >= pendingFrom;
        return (
          <li key={c.id} className={styles.check}>
            <Icon
              name={pending ? 'radio_button_unchecked' : c.ok ? 'check_circle' : 'cancel'}
              filled={!pending}
              className={pending ? styles.checkPending : c.ok ? styles.checkOk : styles.checkError}
            />
            <div className={styles.checkText}>
              <Text variant="title-small" as="span">
                {c.label}
                <span className="ds-visually-hidden">: {pending ? 'pendiente' : c.ok ? 'correcto' : 'con error'}</span>
              </Text>
              {!pending && <Text variant="body-small" color="on-surface-variant" as="span">{c.detail}</Text>}
            </div>
            {!pending && <Tag label={c.ok ? 'Correcto' : 'Error'} tone={c.ok ? 'success' : 'error'} icon={c.ok ? 'check' : 'close'} />}
          </li>
        );
      })}
    </ol>
  );
}
