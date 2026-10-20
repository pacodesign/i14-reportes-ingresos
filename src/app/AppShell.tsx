import { useRef, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router';
import { Button, Drawer, Icon, IconButton, NavigationList, Tag, Text } from '@ds/index';
import { FiltersProvider } from '../features/filters/FiltersProvider';
import { DatasetProvider } from '../features/ingresos/DatasetProvider';
import { GlobalFilterBar } from '../features/filters/components/GlobalFilterBar';
import { useRouteFocus } from '../shared/useRouteFocus';
import { activeSectionId, appSections } from './navigation';
import { ThemeToggle } from './ThemeToggle';
import styles from './shell.module.css';

const navItems = appSections.map(({ id, href, label, icon }) => ({ id, href, label, icon }));

/** Layout de la aplicación: encabezado institucional, navegación lateral, filtros globales y contenido. */
export function AppShell() {
  const { pathname } = useLocation();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const mainRef = useRef<HTMLElement>(null);
  useRouteFocus(mainRef);

  const nav = (onNavigate?: () => void) => (
    <NavigationList items={navItems} activeId={activeSectionId(pathname)} aria-label="Navegación principal" onNavigate={onNavigate} />
  );
  const footer = (
    <div className={styles.asideFooter}>
      <Button variant="text" size="small" icon="widgets" href="/ui-kit">UI Kit</Button>
    </div>
  );

  return (
    <DatasetProvider>
    <FiltersProvider>
      <div className={styles.shell}>
        <a href="#contenido" className="ds-skip-link">Saltar al contenido</a>
        <header className={`${styles.header} ds-no-print`}>
          <IconButton icon="menu" label="Abrir menú de navegación" className={styles.menuBtn} onClick={() => setDrawerOpen(true)} aria-expanded={drawerOpen} />
          <Link to="/resumen" className={styles.brand}>
            <span className={styles.logo}><Icon name="account_balance" /></span>
            <span className={styles.brandText}>
              <Text variant="title-small" as="span">Reportes Ejecutivos de Ingresos</Text>
              <Text variant="body-small" color="on-surface-variant" as="span">Dirección General de Ingresos</Text>
            </span>
          </Link>
          <div className={styles.headerEnd}>
            {/* Aviso permanente (guía I-14, Fase 1): nada en este prototipo es dato oficial. */}
            <Tag tone="warning" icon="science" label="Prototipo · Datos de demostración" className={styles.protoLong} />
            <Tag tone="warning" icon="science" label="Datos de demostración" className={styles.protoShort} />
            <ThemeToggle />
          </div>
        </header>

        <aside className={`${styles.aside} ds-no-print`}>
          {nav()}
          {footer}
        </aside>

        <Drawer open={drawerOpen} onClose={() => setDrawerOpen(false)} label="Menú de navegación" className="ds-no-print">
          <div className={styles.drawerHead}>
            <Text variant="title-small" as="p">Reportes Ejecutivos de Ingresos</Text>
            <IconButton icon="close" label="Cerrar menú" onClick={() => setDrawerOpen(false)} />
          </div>
          {nav(() => setDrawerOpen(false))}
          {footer}
        </Drawer>

        <main id="contenido" ref={mainRef} tabIndex={-1} className={styles.main}>
          <div className={`${styles.context} ds-no-print`}>
            <GlobalFilterBar />
          </div>
          <Outlet />
        </main>
      </div>
    </FiltersProvider>
    </DatasetProvider>
  );
}
