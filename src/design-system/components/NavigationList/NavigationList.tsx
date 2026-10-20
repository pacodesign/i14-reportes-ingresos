import { cx } from '../../utils/cx';
import { useLinkComponent } from '../../utils/LinkProvider';
import { Icon } from '../Icon/Icon';
import styles from './NavigationList.module.css';

export interface NavItem {
  id: string;
  href: string;
  label: string;
  icon: string;
  /** Contador opcional (p. ej. pendientes). */
  badge?: number;
}

export interface NavigationListProps {
  items: NavItem[];
  activeId?: string;
  'aria-label': string;
  onNavigate?: () => void;
  className?: string;
}

function NavLink({ item, active, onNavigate }: { item: NavItem; active: boolean; onNavigate?: () => void }) {
  const Link = useLinkComponent(item.href);
  return (
    <Link href={item.href} aria-current={active ? 'page' : undefined} className={cx(styles.item, 'ds-state-layer', active && styles.active)} onClick={onNavigate}>
      <Icon name={item.icon} filled={active} />
      <span className={styles.label}>{item.label}</span>
      {item.badge ? <span className={styles.badge}>{item.badge}<span className="ds-visually-hidden"> pendientes</span></span> : null}
    </Link>
  );
}

/** Lista de navegación (M3 navigation drawer). El ítem activo usa primary-container (regla de neutralidad). */
export function NavigationList({ items, activeId, onNavigate, className, ...aria }: NavigationListProps) {
  return (
    <nav aria-label={aria['aria-label']} className={className}>
      <ul className={styles.list}>
        {items.map((item) => (
          <li key={item.id}><NavLink item={item} active={item.id === activeId} onNavigate={onNavigate} /></li>
        ))}
      </ul>
    </nav>
  );
}
