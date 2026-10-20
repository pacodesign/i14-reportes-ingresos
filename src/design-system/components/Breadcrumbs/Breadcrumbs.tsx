import { Fragment } from 'react';
import { cx } from '../../utils/cx';
import { useLinkComponent } from '../../utils/LinkProvider';
import { Icon } from '../Icon/Icon';
import styles from './Breadcrumbs.module.css';

export interface BreadcrumbItem {
  label: string;
  /** Sin href = página actual (último elemento). */
  href?: string;
}

function Crumb({ item }: { item: BreadcrumbItem & { href: string } }) {
  const Link = useLinkComponent(item.href);
  return <Link href={item.href} className={styles.link}>{item.label}</Link>;
}

export function Breadcrumbs({ items, className }: { items: BreadcrumbItem[]; className?: string }) {
  return (
    <nav aria-label="Ruta de navegación" className={cx(styles.nav, className)}>
      <ol className={styles.list}>
        {items.map((item, i) => {
          const last = i === items.length - 1;
          return (
            <Fragment key={`${item.label}-${i}`}>
              <li className={styles.item}>
                {item.href && !last ? (
                  <Crumb item={item as BreadcrumbItem & { href: string }} />
                ) : (
                  <span aria-current={last ? 'page' : undefined} className={styles.current}>{item.label}</span>
                )}
              </li>
              {!last && <li aria-hidden="true" className={styles.sep}><Icon name="chevron_right" size={18} /></li>}
            </Fragment>
          );
        })}
      </ol>
    </nav>
  );
}
