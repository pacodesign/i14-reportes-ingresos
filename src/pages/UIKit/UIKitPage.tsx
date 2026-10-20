import { useEffect, useState } from 'react';
import { IconButton, Tabs, Text, TopAppBar, useTheme, type ThemeMode } from '@ds/index';
import { ColorSection, ComponentsSection, FoundationsSection } from './sections';
import { ContainersSection } from './ContainersSection';
import { ThemePlayground } from './ThemePlayground';
import styles from './UIKitPage.module.css';

const modeCycle: Record<ThemeMode, ThemeMode> = { system: 'light', light: 'dark', dark: 'system' };
const modeIcon: Record<ThemeMode, string> = { system: 'brightness_auto', light: 'light_mode', dark: 'dark_mode' };
const modeLabel: Record<ThemeMode, string> = { system: 'Tema: sistema', light: 'Tema: claro', dark: 'Tema: oscuro' };

const tabs = [
  { id: 'color', label: 'Color', icon: 'palette' },
  { id: 'foundations', label: 'Fundamentos', icon: 'text_fields' },
  { id: 'containers', label: 'Contenedores', icon: 'dashboard' },
  { id: 'components', label: 'Componentes', icon: 'widgets' },
];

export function UIKitPage() {
  const { mode, setMode } = useTheme();
  const [tab, setTabState] = useState(() => {
    const hash = window.location.hash.slice(1);
    return tabs.some((t) => t.id === hash) ? hash : 'color';
  });
  const setTab = (id: string) => {
    setTabState(id);
    history.replaceState(null, '', `#${id}`);
  };
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 0);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <div className={styles.page}>
      <TopAppBar
        title="Reportes de Ingresos · UI Kit"
        scrolled={scrolled}
        navigation={<IconButton icon="arrow_back" label="Volver a la aplicación" href="/resumen" />}
        actions={<IconButton icon={modeIcon[mode]} label={modeLabel[mode]} onClick={() => setMode(modeCycle[mode])} />}
      />
      <div className={styles.layout}>
        <main className={styles.main}>
          <header className={styles.intro}>
            <Text variant="display-small">Design System</Text>
            <Text variant="body-large" color="on-surface-variant">
              Basado en Material 3. Sistema visual neutro: los colores institucionales son variables que se propagan a todo el sitio
              desde <code>brand.config.ts</code>. Prueba a cambiarlos en el panel.
            </Text>
          </header>
          <Tabs items={tabs} value={tab} onChange={setTab} idPrefix="uikit" aria-label="Secciones del UI Kit" fullWidth={false} />
          <div id={`uikit-panel-${tab}`} role="tabpanel" aria-labelledby={`uikit-tab-${tab}`} className={styles.panel}>
            {tab === 'color' && <ColorSection />}
            {tab === 'foundations' && <FoundationsSection />}
            {tab === 'containers' && <ContainersSection />}
            {tab === 'components' && <ComponentsSection />}
          </div>
        </main>
        <div className={styles.aside}>
          <ThemePlayground />
        </div>
      </div>
    </div>
  );
}
