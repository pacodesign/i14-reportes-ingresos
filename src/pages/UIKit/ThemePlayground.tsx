import { brandConfig, Button, Divider, Text, Tile, useTheme, type BrandConfig } from '@ds/index';
import styles from './UIKitPage.module.css';

const seedFields: Array<{ key: keyof Omit<BrandConfig, 'neutral'>; label: string }> = [
  { key: 'primary', label: 'Primary · guinda' },
  { key: 'secondary', label: 'Secondary · pizarra' },
  { key: 'tertiary', label: 'Tertiary · gris' },
  { key: 'success', label: 'Success · verde' },
  { key: 'warning', label: 'Warning · naranja' },
  { key: 'info', label: 'Info' },
  { key: 'error', label: 'Error' },
];

export function ThemePlayground() {
  const { config, setConfig } = useTheme();

  return (
    <Tile
      as="aside"
      icon="tune"
      title="Playground de marca"
      subtitle={<>Cambios temporales. Para fijarlos edita <code>theme/brand.config.ts</code>.</>}
      className={styles.playground}
    >
      <div className={styles.seedList}>
        {seedFields.map(({ key, label }) => (
          <label key={key} className={styles.seedRow}>
            <input
              type="color"
              value={config[key].seed}
              onChange={(e) => setConfig({ ...config, [key]: { ...config[key], seed: e.target.value } })}
            />
            <span className={styles.seedLabel}>
              <Text variant="label-large">{label}</Text>
              <Text variant="body-small" color="on-surface-variant">{config[key].seed.toUpperCase()}</Text>
            </span>
          </label>
        ))}
      </div>
      <Divider />
      <label className={styles.sliderRow}>
        <Text variant="label-large">Tinte de neutros · croma {config.neutral.chroma}</Text>
        <input
          type="range"
          min={0}
          max={12}
          step={1}
          value={config.neutral.chroma}
          onChange={(e) => {
            const chroma = Number(e.target.value);
            setConfig({ ...config, neutral: { ...config.neutral, chroma, variantChroma: chroma * 2 } });
          }}
        />
        <Text variant="body-small" color="on-surface-variant">0 = grises puros · 2 = recomendado · 12 = muy teñido</Text>
      </label>
      <label className={styles.sliderRow}>
        <Text variant="label-large">Matiz de neutros</Text>
        <select
          className={styles.select}
          value={config.neutral.tintFrom ?? 'none'}
          onChange={(e) => {
            const v = e.target.value;
            setConfig({ ...config, neutral: { ...config.neutral, tintFrom: v === 'none' ? null : (v as 'primary' | 'secondary' | 'tertiary') } });
          }}
        >
          <option value="primary">Primary (guinda)</option>
          <option value="secondary">Secondary (pizarra)</option>
          <option value="tertiary">Tertiary (gris)</option>
          <option value="none">Ninguno (gris puro)</option>
        </select>
      </label>
      <Button variant="outlined" icon="restart_alt" onClick={() => setConfig(brandConfig)}>
        Restablecer marca
      </Button>
    </Tile>
  );
}
