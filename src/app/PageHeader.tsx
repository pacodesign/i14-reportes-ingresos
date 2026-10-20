import type { ReactNode } from 'react';
import { Text } from '@ds/index';
import styles from './shell.module.css';

/** Encabezado de página sobre el lienzo: único h1, descripción y acciones opcionales. */
export function PageHeader({ title, description, actions }: { title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <header className={styles.pageHeader}>
      <div className={styles.pageHeadings}>
        <Text variant="headline-medium" as="h1">{title}</Text>
        {description && <Text variant="body-large" color="on-surface-variant">{description}</Text>}
      </div>
      {actions && <div className={styles.pageActions}>{actions}</div>}
    </header>
  );
}
