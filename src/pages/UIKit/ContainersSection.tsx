import { BentoGrid, Button, Card, Chip, Divider, Icon, IconButton, LinearProgress, Text, Tile } from '@ds/index';
import styles from './UIKitPage.module.css';

const tokens: Array<[string, string, string]> = [
  ['--ds-color-canvas', 'Lienzo (nivel 0)', 'surface-container · oscuro: surface'],
  ['--ds-color-tile', 'Tile (nivel 1)', 'surface-container-lowest · oscuro: surface-container'],
  ['--ds-color-tile-tonal', 'Tile tonal', 'surface-container-high · oscuro: highest'],
  ['--ds-container-radius', 'Radio del tile', '20px (16px en compact)'],
  ['--ds-container-radius-nested', 'Radio nivel 2', '12px'],
  ['--ds-container-gap', 'Separación entre tiles', '16px (12px en compact)'],
  ['--ds-container-padding', 'Padding del tile', '24px (16px en compact / dense)'],
];

const manifests = [
  { folio: '2026-09', gen: 'Septiembre 2026', type: 'SIAF / PIVOT (simulada)', status: 'Procesando' },
  { folio: '2026-08', gen: 'Agosto 2026', type: 'SIAF / PIVOT (simulada)', status: 'Disponible' },
  { folio: '2026-07', gen: 'Julio 2026', type: 'SIAF / PIVOT (simulada)', status: 'Disponible' },
];

export function ContainersSection() {
  return (
    <BentoGrid>
      {/* ---------- Anatomía ---------- */}
      <Tile span={7} icon="layers" title="Anatomía" subtitle="Tres niveles como máximo. El contenedor delimita; no decora.">
        <div className={styles.anatomy} aria-hidden="true">
          <span className={styles.anatomyTag}>0 · Lienzo</span>
          <div className={styles.anatomyGrid}>
            <div className={styles.anatomyTile}>
              <span className={styles.anatomyTag}>1 · Tile</span>
              <div className={styles.anatomyNested}><span className={styles.anatomyTag}>2 · Anidado</span></div>
            </div>
            <div className={styles.anatomyTile}><span className={styles.anatomyTag}>1 · Tile</span></div>
            <div className={styles.anatomyTile} style={{ gridColumn: '1 / -1' }}><span className={styles.anatomyTag}>1 · Tile (span 12)</span></div>
          </div>
        </div>
        <ol className={styles.levelList}>
          <li><Text variant="title-small" as="span">Nivel 0 · Lienzo.</Text> <Text variant="body-medium" as="span" color="on-surface-variant">Fondo de la página. Sin borde ni radio. Aquí viven títulos de página, tabs y app bar.</Text></li>
          <li><Text variant="title-small" as="span">Nivel 1 · Tile.</Text> <Text variant="body-medium" as="span" color="on-surface-variant">Bloque bento: una región con un único propósito. Radio 20px, sin sombra, separación uniforme.</Text></li>
          <li><Text variant="title-small" as="span">Nivel 2 · Anidado.</Text> <Text variant="body-medium" as="span" color="on-surface-variant">Solo cuando un tile contiene elementos repetibles (Card) o un subgrupo. Radio 12px.</Text></li>
        </ol>
      </Tile>

      <Tile span={5} icon="straighten" title="Medidas" subtitle="Tokens de contenedor">
        <dl className={styles.tokenTable}>
          {tokens.map(([token, name, value]) => (
            <div key={token} className={styles.tokenTableRow}>
              <dt><Text variant="label-large" as="span">{name}</Text></dt>
              <dd>
                <code>{token}</code>
                <Text variant="body-small" color="on-surface-variant" as="span">{value}</Text>
              </dd>
            </div>
          ))}
        </dl>
      </Tile>

      {/* ---------- Ejemplo ---------- */}
      <div className={styles.gridHeading}>
        <Text variant="headline-small">Ejemplo de composición</Text>
        <Text variant="body-medium" color="on-surface-variant">
          Un tablero construido solo con BentoGrid + Tile. Los encabezados de grupo, como este, van sobre el lienzo y no llevan contenedor.
        </Text>
      </div>

      <Tile span={4} variant="accent" icon="payments" title="Recaudación del mes">
        <Text variant="display-medium" as="p">$98.6 <Text variant="title-large" as="span">M</Text></Text>
        <Text variant="body-medium" as="p">+8.2 % vs. septiembre 2025</Text>
      </Tile>
      <Tile span={4} icon="flag" title="Avance contra lo estimado">
        <Text variant="display-medium" as="p">73 %</Text>
        <Text variant="body-medium" as="p" color="on-surface-variant">Enero a septiembre 2026</Text>
      </Tile>
      <Tile span={4} icon="category" title="Rubros con información">
        <Text variant="display-medium" as="p">6</Text>
        <Text variant="body-medium" as="p" color="on-surface-variant">de 9 rubros del clasificador</Text>
      </Tile>

      <Tile
        span={8}
        title="Últimos procesamientos"
        subtitle="Lista dentro de un tile: filas separadas por divisores, sin cajas por fila"
        actions={<Button variant="text" size="small" trailingIcon="arrow_forward">Ver todos</Button>}
      >
        <ul className={styles.list}>
          {manifests.map((m, i) => (
            <li key={m.folio}>
              {i > 0 && <Divider />}
              <div className={styles.listRow}>
                <Icon name="description" className={styles.listIcon} />
                <div className={styles.listText}>
                  <Text variant="title-small" as="span">{m.gen}</Text>
                  <Text variant="body-small" color="on-surface-variant" as="span">{m.folio} · {m.type}</Text>
                </div>
                <Chip label={m.status} variant="suggestion" />
              </div>
            </li>
          ))}
        </ul>
      </Tile>

      <Tile span={4} variant="tonal" title="Avance por rubro" subtitle="Tile tonal: información de apoyo">
        <div className={styles.stack}>
          {[['Impuestos', 85], ['Derechos', 52], ['Aprovechamientos', 31]].map(([l, v]) => (
            <div key={l} className={styles.meter}>
              <div className={styles.meterLabel}>
                <Text variant="label-large" as="span">{l}</Text>
                <Text variant="label-large" as="span" color="on-surface-variant">{v} %</Text>
              </div>
              <LinearProgress value={Number(v)} label={`Avance ${l}`} />
            </div>
          ))}
        </div>
      </Tile>

      <Tile span={12} title="Delegaciones o municipios" subtitle="Nivel 2: Cards anidadas para elementos repetibles" actions={<IconButton icon="more_vert" label="Más opciones" />}>
        <div className={styles.nestedGrid}>
          {['Delegación Norte', 'Delegación Centro', 'Delegación Oriente'].map((r, i) => (
            <Card key={r} variant="filled">
              <div className={styles.cardBody}>
                <Text variant="title-small">{r}</Text>
                <Text variant="body-small" color="on-surface-variant">{14 - i * 3} conceptos con recaudación</Text>
              </div>
            </Card>
          ))}
        </div>
      </Tile>

      {/* ---------- Reglas ---------- */}
      <div className={styles.gridHeading}>
        <Text variant="headline-small">Cuándo contenerizar</Text>
      </div>
      <Tile span={6} icon="check_circle" title="Sí usar un tile">
        <ul className={styles.ruleList}>
          <li>Una región con <b>un único propósito</b>: un KPI, un formulario o sección de formulario, una lista, un mapa, una tabla.</li>
          <li>Contenido que el usuario debe <b>escanear por separado</b> (tableros, detalle de un registro dividido en bloques).</li>
          <li>Paneles laterales de filtros o resúmenes (variante <code>tonal</code>).</li>
          <li>Un único destacado por vista (variante <code>accent</code>).</li>
        </ul>
      </Tile>
      <Tile span={6} icon="cancel" title="No usar un tile">
        <ul className={styles.ruleList}>
          <li>Para un <b>elemento suelto</b> (un botón, un título, un párrafo): va directo en el lienzo o en el tile padre.</li>
          <li>Títulos de página, tabs, breadcrumbs y encabezados de grupo: siempre sobre el lienzo.</li>
          <li><b>Caja dentro de caja dentro de caja.</b> Más de 2 niveles se resuelven con espaciado o <code>Divider</code>.</li>
          <li>Filas de una lista o tabla: se separan con divisores, no con una caja por fila.</li>
          <li>Texto largo de lectura (avisos legales, ayudas): un solo tile o el lienzo, nunca fragmentado.</li>
        </ul>
      </Tile>
    </BentoGrid>
  );
}
