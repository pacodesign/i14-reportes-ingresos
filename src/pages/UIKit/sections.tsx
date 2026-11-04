import { useState, type ReactNode } from 'react';
import { Contrast, hexFromArgb } from '@material/material-color-utilities';
import {
  Alert, Badge, BarChart, BentoGrid, Button, Card, Carousel, Checkbox, Chip, CircularProgress, DataTable, Dialog, Divider, FilterBar, Icon, IconButton,
  DataTableCellButton, FilterChipGroup, KpiTile, LinearProgress, MultiSelect, Radio, SegmentedButton, Select, SidePanel, Switch, Tabs, Tag, Text, TextField, Tile, Timeline, useTheme,
  type DataTableColumn, type TileSpan, type TypeScale,
} from '@ds/index';
import styles from './UIKitPage.module.css';

/* ---------------------------------------------------------------- helpers */

export function Section({ title, description, span = 12, children }: { title: string; description?: ReactNode; span?: TileSpan; children: ReactNode }) {
  return (
    <Tile title={title} subtitle={description} span={span} className={styles.section}>
      {children}
    </Tile>
  );
}

function Demo({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className={styles.demo}>
      <Text variant="label-medium" color="on-surface-variant" className={styles.demoLabel}>{label}</Text>
      <div className={styles.demoRow}>{children}</div>
    </div>
  );
}

/* ------------------------------------------------------------------ color */

const roleGroups: Array<{ name: string; roles: Array<[bg: string, fg: string]> }> = [
  { name: 'Primary', roles: [['primary', 'on-primary'], ['primary-container', 'on-primary-container'], ['primary-fixed', 'on-primary-fixed'], ['primary-fixed-dim', 'on-primary-fixed-variant']] },
  { name: 'Secondary', roles: [['secondary', 'on-secondary'], ['secondary-container', 'on-secondary-container'], ['secondary-fixed', 'on-secondary-fixed'], ['secondary-fixed-dim', 'on-secondary-fixed-variant']] },
  { name: 'Tertiary', roles: [['tertiary', 'on-tertiary'], ['tertiary-container', 'on-tertiary-container'], ['tertiary-fixed', 'on-tertiary-fixed'], ['tertiary-fixed-dim', 'on-tertiary-fixed-variant']] },
  { name: 'Semánticos', roles: [['error', 'on-error'], ['error-container', 'on-error-container'], ['success', 'on-success'], ['success-container', 'on-success-container'], ['warning', 'on-warning'], ['warning-container', 'on-warning-container'], ['info', 'on-info'], ['info-container', 'on-info-container']] },
  {
    name: 'Superficies (neutros)',
    roles: [
      ['surface-dim', 'on-surface'], ['surface', 'on-surface'], ['surface-bright', 'on-surface'],
      ['surface-container-lowest', 'on-surface'], ['surface-container-low', 'on-surface'], ['surface-container', 'on-surface'],
      ['surface-container-high', 'on-surface'], ['surface-container-highest', 'on-surface'], ['surface-variant', 'on-surface-variant'],
      ['inverse-surface', 'inverse-on-surface'], ['outline', 'shadow'], ['outline-variant', 'on-surface'],
    ],
  },
];

export function ColorSection() {
  const { theme, mode } = useTheme();
  const isDark = mode === 'dark' || (mode === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  const scheme = isDark ? theme.dark : theme.light;
  const tones = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 95, 99, 100];

  return (
    <BentoGrid>
      <Section title="Roles de color" description="Los componentes solo consumen roles (--md-sys-color-*), nunca hex. Cada rol tiene su pareja 'on-' para el contenido.">
        {roleGroups.map((g) => (
          <div key={g.name} className={styles.roleGroup}>
            <Text variant="title-small">{g.name}</Text>
            <div className={styles.roleGrid}>
              {g.roles.map(([bg, fg]) => (
                <div key={bg} className={styles.role} style={{ background: `var(--md-sys-color-${bg})`, color: `var(--md-sys-color-${fg})` }}>
                  <span className={styles.roleName}>{bg}</span>
                  <span className={styles.roleHex}>{scheme[bg]?.toUpperCase()}</span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </Section>
      <Section title="Paletas tonales" description="Generadas en espacio HCT. Tonos de referencia: --md-ref-palette-{nombre}{tono}.">
        <div className={styles.palettes}>
          {Object.entries(theme.palettes).map(([name, p]) => (
            <div key={name} className={styles.paletteRow}>
              <Text variant="label-medium" className={styles.paletteName}>{name}</Text>
              <div className={styles.paletteTones}>
                {tones.map((t) => (
                  <div key={t} className={styles.tone} style={{ background: hexFromArgb(p.tone(t)), color: Contrast.ratioOfTones(t, 100) >= Contrast.ratioOfTones(t, 0) ? '#fff' : '#000' }} title={hexFromArgb(p.tone(t))}>
                    {t}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </Section>
    </BentoGrid>
  );
}

/* ------------------------------------------------------------ fundamentos */

const typeScale: TypeScale[] = [
  'display-large', 'display-medium', 'display-small', 'headline-large', 'headline-medium', 'headline-small',
  'title-large', 'title-medium', 'title-small', 'body-large', 'body-medium', 'body-small', 'label-large', 'label-medium', 'label-small',
];
const shapes = ['none', 'extra-small', 'small', 'medium', 'large', 'extra-large', 'full'];

export function FoundationsSection() {
  return (
    <BentoGrid>
      <Section title="Tipografía" description="Outfit con la escala tipográfica M3. Usa siempre <Text variant>.">
        <div className={styles.typeList}>
          {typeScale.map((v) => (
            <div key={v} className={styles.typeRow}>
              <Text variant="label-small" color="on-surface-variant" className={styles.typeToken}>{v}</Text>
              <Text variant={v} as="span">Recaudación acumulada 2026</Text>
            </div>
          ))}
        </div>
      </Section>
      <Section title="Forma" description="--md-sys-shape-corner-*" span={6}>
        <div className={styles.tokenGrid}>
          {shapes.map((s) => (
            <div key={s} className={styles.tokenItem}>
              <div className={styles.shapeBox} style={{ borderRadius: `var(--md-sys-shape-corner-${s})` }} />
              <Text variant="label-small" color="on-surface-variant">{s}</Text>
            </div>
          ))}
        </div>
      </Section>
      <Section title="Elevación" description="--md-sys-elevation-level0…5. Se prefiere el cambio de tono a la sombra." span={6}>
        <div className={styles.tokenGrid}>
          {[0, 1, 2, 3, 4, 5].map((l) => (
            <div key={l} className={styles.tokenItem}>
              <div className={styles.elevBox} style={{ boxShadow: `var(--md-sys-elevation-level${l})` }} />
              <Text variant="label-small" color="on-surface-variant">level{l}</Text>
            </div>
          ))}
        </div>
      </Section>
      <Section title="Espaciado" description="Rejilla de 4px: --ds-space-1…16.">
        <div className={styles.spaceList}>
          {[1, 2, 3, 4, 5, 6, 8, 10, 12, 16].map((s) => (
            <div key={s} className={styles.spaceRow}>
              <Text variant="label-small" color="on-surface-variant" className={styles.typeToken}>space-{s} · {s * 4}px</Text>
              <span className={styles.spaceBar} style={{ width: `var(--ds-space-${s})` }} />
            </div>
          ))}
        </div>
      </Section>
    </BentoGrid>
  );
}


/* --------------------------------------------------- demo DataTable */

interface DemoRow { id: string; concepto: string; estimado: string; recaudado: string; avance: string; kind: 'data' | 'emphasis' | 'subtotal' | 'total'; depth: number }
const demoRows: DemoRow[] = [
  { id: 'imp', concepto: 'Impuestos', estimado: '600.0', recaudado: '455.2', avance: '75.9 %', kind: 'subtotal', depth: 0 },
  { id: 'ing', concepto: 'Impuestos sobre los ingresos', estimado: '600.0', recaudado: '455.2', avance: '75.9 %', kind: 'emphasis', depth: 1 },
  { id: 'pred', concepto: 'Sobre servicios de hospedaje', estimado: '350.0', recaudado: '280.1', avance: '80.0 %', kind: 'data', depth: 2 },
  { id: 'nom', concepto: 'Sobre nóminas', estimado: '250.0', recaudado: '175.1', avance: '70.0 %', kind: 'data', depth: 2 },
  { id: 'der', concepto: 'Derechos', estimado: '400.0', recaudado: '0.0', avance: 'N/D', kind: 'subtotal', depth: 0 },
  { id: 'tot', concepto: 'Total', estimado: '1,000.0', recaudado: '455.2', avance: '45.5 %', kind: 'total', depth: 0 },
];
const demoColumns = (selected: string | null, onSelect: (id: string) => void): DataTableColumn<DemoRow>[] => [
  { id: 'concepto', header: 'Concepto', cell: (r) => r.concepto, rowHeader: true, minWidth: '220px' },
  { id: 'estimado', header: 'Ley estimada (M$)', cell: (r) => r.estimado, numeric: true },
  {
    id: 'recaudado', header: 'Recaudación (M$) · accionable', numeric: true,
    cell: (r) => (
      <DataTableCellButton context={`Recaudación, ${r.concepto}. Ver detalle`} selected={selected === r.id} onClick={() => onSelect(r.id)}>
        {r.recaudado}
      </DataTableCellButton>
    ),
  },
  { id: 'avance', header: 'Avance', cell: (r) => (r.avance === 'N/D' ? <DataTableCellButton muted context={`Avance, ${r.concepto}`} onClick={() => onSelect(r.id)}>N/D</DataTableCellButton> : r.avance), numeric: true },
];

/* ------------------------------------------------------------ componentes */

export function ComponentsSection() {
  const [filters, setFilters] = useState<string[]>(['impuestos']);
  const [inputs, setInputs] = useState(['Impuestos', 'Derechos']);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [subTab, setSubTab] = useState('mensual');
  const [view, setView] = useState('cumulative');
  const [panelOpen, setPanelOpen] = useState(false);
  const [cellSel, setCellSel] = useState<string | null>(null);
  const [mun, setMun] = useState<string[]>(['campeche', 'carmen']);
  const [munAll, setMunAll] = useState<string[]>([]);
  const [niveles, setNiveles] = useState<string[]>(['rubro', 'tipo', 'clase']);
  const [fav, setFav] = useState(false);
  const toggleFilter = (id: string) => setFilters((f) => (f.includes(id) ? f.filter((x) => x !== id) : [...f, id]));

  return (
    <BentoGrid>
      <Section title="Button" description="filled = acción principal (máx. 1 por vista) · tonal = secundaria · outlined/text = baja jerarquía · elevated = sobre imágenes/fondos con patrón.">
        <Demo label="Variantes · primary">
          <Button>Filled</Button>
          <Button variant="tonal">Tonal</Button>
          <Button variant="elevated">Elevated</Button>
          <Button variant="outlined">Outlined</Button>
          <Button variant="text">Text</Button>
        </Demo>
        <Demo label="Con icono · color secondary (acento de marca, uso puntual)">
          <Button icon="sync" color="secondary">Procesar información</Button>
          <Button variant="tonal" color="secondary" icon="download">Exportar</Button>
          <Button variant="text" color="secondary" trailingIcon="arrow_forward">Ver más</Button>
        </Demo>
        <Demo label="Destructivo · tamaños · deshabilitado">
          <Button color="error" icon="delete">Eliminar</Button>
          <Button size="small">Small</Button>
          <Button size="large">Large</Button>
          <Button disabled>Disabled</Button>
          <Button variant="outlined" disabled>Disabled</Button>
        </Demo>
      </Section>

      <Section title="IconButton" span={6}>
        <Demo label="standard · filled · tonal · outlined · toggle">
          <IconButton icon="search" label="Buscar" />
          <IconButton icon="edit" label="Editar" variant="filled" />
          <IconButton icon="filter_list" label="Filtrar" variant="tonal" />
          <IconButton icon="share" label="Compartir" variant="outlined" />
          <IconButton icon="star" label="Favorito" selected={fav} onClick={() => setFav(!fav)} />
          <IconButton icon="star" label="Favorito" variant="filled" selected={fav} onClick={() => setFav(!fav)} />
          <IconButton icon="delete" label="Eliminar" disabled />
        </Demo>
      </Section>

      <Section title="TextField" description="outlined es la variante por defecto (más neutra). filled para formularios densos sobre superficie.">
        <div className={styles.formGrid}>
          <TextField label="Concepto" supportingText="Nombre del concepto de ingreso" />
          <TextField label="Clave" leadingIcon="tag" defaultValue="1.1.01" />
          <TextField label="Importe" prefixText="$" type="number" inputMode="decimal" />
          <TextField label="Correo" type="email" errorText="Introduce un correo válido" defaultValue="contacto@" trailing="error" />
          <TextField variant="filled" label="Municipio" supportingText="Variante filled" />
          <TextField variant="filled" label="Buscar" leadingIcon="search" placeholder="Ej. Impuesto predial" />
          <TextField label="Observaciones" multiline rows={3} maxLength={200} showCount defaultValue="" />
          <TextField label="Deshabilitado" disabled defaultValue="No editable" />
        </div>
      </Section>

      <Section span={6} title="Selección" description="Checkbox = elegir varios / confirmar en formularios · Radio = uno de varios · Switch = efecto inmediato.">
        <Demo label="Checkbox">
          <Checkbox label="Incluir subtotales" defaultChecked />
          <Checkbox label="Mostrar ceros" />
          <Checkbox label="Mixto" indeterminate />
          <Checkbox label="Error" error />
          <Checkbox label="Deshabilitado" disabled defaultChecked />
        </Demo>
        <fieldset className={styles.fieldset}>
          <legend><Text variant="label-medium" color="on-surface-variant">Radio · base de comparación</Text></legend>
          <div className={styles.demoRow}>
            <Radio name="gen" label="Ley estimada" defaultChecked />
            <Radio name="gen" label="Ejercicio anterior" />
            <Radio name="gen" label="Ambos" />
            <Radio name="gen" label="No aplica" disabled />
          </div>
        </fieldset>
        <Demo label="Switch">
          <Switch label="Notificaciones" defaultChecked />
          <Switch label="Con iconos" icons />
          <Switch label="Deshabilitado" disabled />
        </Demo>
      </Section>

      <Section title="Chip" span={6}>
        <Demo label="filter">
          {[['impuestos', 'Impuestos'], ['derechos', 'Derechos'], ['productos', 'Productos'], ['aprovechamientos', 'Aprovechamientos']].map(([id, l]) => (
            <Chip key={id} variant="filter" label={l} selected={filters.includes(id)} onClick={() => toggleFilter(id)} />
          ))}
        </Demo>
        <Demo label="assist · suggestion · input">
          <Chip label="Ver detalle" icon="info" />
          <Chip label="Exportar" icon="download" elevated />
          <Chip variant="suggestion" label="Acumulado al mes" />
          {inputs.map((i) => (
            <Chip key={i} variant="input" label={i} onRemove={() => setInputs(inputs.filter((x) => x !== i))} />
          ))}
        </Demo>
      </Section>

      <Section title="Card" description="outlined es la variante por defecto (neutralidad). elevated para destacar; filled para agrupar.">
        <div className={styles.cardGrid}>
          {(['outlined', 'filled', 'elevated'] as const).map((v) => (
            <Card key={v} variant={v}>
              <div className={styles.cardBody}>
                <Icon name="account_balance" className={styles.cardIcon} />
                <Text variant="title-medium">Card {v}</Text>
                <Text variant="body-medium" color="on-surface-variant">Contenedor para agrupar información relacionada de un registro.</Text>
                <div className={styles.cardActions}>
                  <Button variant="text">Detalle</Button>
                </div>
              </div>
            </Card>
          ))}
          <Card variant="outlined" interactive as="button" onClick={() => setDialogOpen(true)}>
            <div className={styles.cardBody}>
              <Icon name="touch_app" className={styles.cardIcon} />
              <Text variant="title-medium">Card interactiva</Text>
              <Text variant="body-medium" color="on-surface-variant">Toda la superficie es clicable. Abre un diálogo.</Text>
            </div>
          </Card>
        </div>
      </Section>

      <Section title="Alert" description="Componente propio (no M3) con roles semánticos generados desde la marca. subtle por defecto para mantener la neutralidad.">
        <div className={styles.stack}>
          <Alert tone="info" title="Información">Las cifras de este prototipo son de demostración.</Alert>
          <Alert tone="success" title="Periodo disponible" onClose={() => {}}>La información de septiembre 2026 ya se puede consultar.</Alert>
          <Alert tone="warning" title="Periodo incompleto" action={<Button variant="text" size="small">Ver periodos</Button>}>
            Faltan meses del ejercicio anterior para comparar el acumulado completo.
          </Alert>
          <Alert tone="error" emphasis="strong" title="No se pudo guardar">Revisa los campos marcados e inténtalo de nuevo.</Alert>
        </div>
      </Section>

      <Section title="Tabs">
        <Tabs
          variant="secondary"
          idPrefix="demo"
          value={subTab}
          onChange={setSubTab}
          items={[{ id: 'mensual', label: 'Mensual' }, { id: 'acumulado', label: 'Acumulado' }, { id: 'anual', label: 'Anual' }]}
          aria-label="Vista"
        />
        <div id={`demo-panel-${subTab}`} role="tabpanel" className={styles.tabPanel}>
          <Text variant="body-medium" color="on-surface-variant">Contenido de «{subTab}»</Text>
        </div>
      </Section>

      <Section title="Badge · Divider · Progress">
        <Demo label="Badge">
          <Badge><Icon name="notifications" /></Badge>
          <Badge content={3} label="3 notificaciones"><Icon name="mail" /></Badge>
          <Badge content={1200} label="Más de 999"><Icon name="inbox" /></Badge>
          <Badge content="Nuevo" />
        </Demo>
        <Divider />
        <Demo label="Progress">
          <div className={styles.progressCol}>
            <LinearProgress value={65} label="Avance contra lo estimado" />
            <LinearProgress label="Cargando" />
          </div>
          <CircularProgress value={65} label="Avance" />
          <CircularProgress label="Cargando" />
        </Demo>
      </Section>


      <Section title="Carousel" description="Slider horizontal de tarjetas dentro de un contenedor: 3 por vista en escritorio, 2 en tablet y 1 (con la siguiente asomando) en móvil, con swipe. Sin autoplay; todas las tarjetas son alcanzables con teclado.">
        <Carousel
          aria-label="Ejemplo de slider de tarjetas"
          itemLabel="Tarjeta"
          items={Array.from({ length: 5 }, (_, j) => ({
            id: String(j),
            content: (
              <Card variant="outlined" className={styles.carouselDemo}>
                <Text variant="title-small">Tarjeta {j + 1}</Text>
                <Text variant="body-small" color="on-surface-variant">Contenido de ejemplo.</Text>
              </Card>
            ),
          }))}
        />
      </Section>

      <Section title="Timeline" description="Historial cronológico (p. ej. procesamientos de un periodo). El evento con cambio de estado se resalta." span={6}>
        <Timeline
          aria-label="Ejemplo de historial"
          items={[
            { id: '3', time: '12 oct 2026 · 10:40', title: 'Periodo disponible', description: 'Septiembre 2026', icon: 'check_circle', emphasis: true, meta: <Tag label="Disponible" tone="success" /> },
            { id: '2', time: '12 oct 2026 · 10:38', title: 'Validación del clasificador', description: 'Sin advertencias', icon: 'fact_check' },
            { id: '1', time: '12 oct 2026 · 10:35', title: 'Procesamiento iniciado', description: 'Fuente: SIAF / PIVOT (simulada)', icon: 'sync', emphasis: true },
          ]}
        />
      </Section>

      <Section title="Dialog" span={6}>
        <Demo label="Confirmación con icono">
          <Button variant="tonal" onClick={() => setDialogOpen(true)}>Abrir diálogo</Button>
        </Demo>
        <Dialog
          open={dialogOpen}
          onClose={() => setDialogOpen(false)}
          icon="delete"
          headline="¿Descartar el procesamiento?"
          actions={
            <>
              <Button variant="text" onClick={() => setDialogOpen(false)}>Cancelar</Button>
              <Button variant="text" color="error" onClick={() => setDialogOpen(false)}>Descartar</Button>
            </>
          }
        >
          Se perderá el avance del procesamiento de septiembre 2026. Podrás iniciarlo de nuevo.
        </Dialog>
      </Section>

      {/* KpiTile ya es un tile (nivel 1): va directo en la rejilla, nunca dentro de otro tile. Cifras de ejemplo. */}
      <KpiTile label="Ley de Ingresos estimada" icon="flag" value="$1,250.0 M" supportingText="Ejercicio 2026" meta={<Tag label="Ejemplo" icon="science" />} />
      <KpiTile label="Recaudación" icon="payments" value="$912.4 M" supportingText="Enero a septiembre 2026" />
      <KpiTile label="Avance" icon="percent" value="101.2 %" secondary={{ label: "Anual", value: "58.3 %" }} supportingText="KpiTile con secondary: misma métrica con otra base" />
      <KpiTile label="Contra ejercicio anterior" icon="compare_arrows" value={null} supportingText="KpiTile con value=null: «Sin información», nunca cero" />

      <Section title="FilterBar · SegmentedButton · Select" description="FilterBar agrupa filtros con acciones a la derecha y un resumen que se anuncia al cambiar. SegmentedButton = selección única con radios nativos (flechas para cambiar).">
        <FilterBar
          aria-label="Filtros de ejemplo"
          summary={`Vista ${view === 'monthly' ? 'mensual' : 'acumulada'} · septiembre 2026`}
          actions={<Button variant="outlined" icon="download">Exportar a Excel</Button>}
        >
          <Select label="Ejercicio fiscal" defaultValue="2026" options={[{ value: '2026', label: '2026' }, { value: '2025', label: '2025' }]} />
          <SegmentedButton label="Vista" value={view} onChange={setView} options={[{ value: 'monthly', label: 'Mensual' }, { value: 'cumulative', label: 'Acumulado' }]} />
        </FilterBar>
      </Section>

      <Section title="BarChart" description="Barras horizontales sin librería: barras finas con base recta y extremo redondeado, valor en la punta con la abreviatura de la serie (identidad sin depender del color), leyenda con 2+ series. scale=row compara series dentro de cada fila; shared, una escala común. Cada fila es un enlace con nombre accesible completo.">
        <BarChart
          aria-label="Ejemplo de comparación por fila"
          series={[{ id: 'a', label: 'Ley estimada 2026', tone: 'reference', abbr: 'LI' }, { id: 'b', label: 'Recaudado 2026', tone: 'focus', abbr: 'REC' }]}
          rows={[
            { id: 'r1', label: '1 · Impuestos', href: '/ui-kit', values: [1031.8, 1076.4], display: ['$1,031.8 M', '$1,076.4 M'], note: 'Avance 104.32 %' },
            { id: 'r2', label: '4 · Derechos', href: '/ui-kit', values: [69.9, 68.8], display: ['$69.9 M', '$68.8 M'], note: 'Avance 98.37 %' },
            { id: 'r3', label: '2 · Sin cifras', values: [null, null], display: ['Sin información', 'Sin información'] },
          ]}
          scale="row"
          linkHint="ver el detalle"
        />
        <BarChart
          aria-label="Ejemplo de distribución"
          series={[{ id: 'b', label: 'Recaudado 2026', tone: 'focus', abbr: 'REC' }]}
          rows={[
            { id: 'd1', label: '1 · Impuestos', values: [1076.4], display: ['$1,076.4 M'], note: '6.24 % del total' },
            { id: 'd2', label: '8 · Participaciones', values: [15112.6], display: ['$15,112.6 M'], note: '87.66 % del total' },
          ]}
        />
      </Section>

      <Section title="MultiSelect · FilterChipGroup" description="MultiSelect = lista desplegable de selección múltiple con la anatomía de Select: resumen visible (ninguno → texto vacío, 1–2 → nombres, 3+ → conteo), casillas en un Popover, «Elegir todos» y «Limpiar». Con allOption, la primera casilla es la opción explícita sin filtro («Todos los municipios»), que sustituye a «Elegir todos» y «Limpiar», y selectionNote explica qué representa la selección. FilterChipGroup = selección múltiple con chips de filtro (aria-pressed) dentro de un fieldset.">
        <FilterBar aria-label="Ejemplo de selección múltiple">
          <MultiSelect
            label="Municipio"
            value={mun}
            onChange={setMun}
            emptyText="Todos los municipios"
            countText={(n) => `${n} municipios`}
            options={[{ value: 'campeche', label: 'Campeche' }, { value: 'carmen', label: 'Carmen' }, { value: 'champoton', label: 'Champotón' }, { value: 'escarcega', label: 'Escárcega' }]}
          />
          <MultiSelect
            label="Municipio (con opción Todos)"
            value={munAll}
            onChange={setMunAll}
            emptyText="Todos los municipios"
            countText={(n) => `${n} municipios`}
            allOption="Todos los municipios"
            selectionNote="Las cifras serán la suma de los municipios elegidos."
            options={[{ value: 'campeche', label: 'Campeche' }, { value: 'carmen', label: 'Carmen' }, { value: 'champoton', label: 'Champotón' }, { value: 'escarcega', label: 'Escárcega' }]}
          />
          <FilterChipGroup
            label="Nivel de detalle"
            value={niveles}
            onChange={setNiveles}
            options={[{ value: 'rubro', label: 'Rubro' }, { value: 'tipo', label: 'Tipo' }, { value: 'clase', label: 'Clase' }, { value: 'concepto', label: 'Concepto' }, { value: 'subconcepto', label: 'Subconcepto' }]}
          />
        </FilterBar>
      </Section>

      <Section title="DataTable" description="Tabla densa para cifras: numéricas a la derecha con dígitos tabulares, subtotales y totales con peso y fondo (no solo color), sangría por nivel, scroll horizontal dentro de su contenedor (enfocable). El DS no formatea importes: llegan como texto. DataTableCellButton = cifra accionable (abre su detalle), con contexto oculto para lectores de pantalla y aria-pressed; selectedRowKey resalta la fila.">
        <DataTable<DemoRow>
          caption="Comparativo de ejemplo (cifras ficticias)"
          columns={demoColumns(cellSel, (id) => setCellSel(id === cellSel ? null : id))}
          rows={demoRows}
          rowKey={(r) => r.id}
          rowKind={(r) => r.kind}
          rowDepth={(r) => r.depth}
          selectedRowKey={cellSel ?? undefined}
        />
      </Section>

      <Section title="SidePanel" span={6} description="Panel lateral no modal para el detalle de una cifra. Foco al título al abrir; Esc o «Cerrar panel» devuelven el foco al control de origen.">
        <Demo label="Detalle contextual">
          <Button variant="tonal" icon="right_panel_open" onClick={() => setPanelOpen(true)} aria-expanded={panelOpen}>Abrir panel</Button>
        </Demo>
        <SidePanel open={panelOpen} onClose={() => setPanelOpen(false)} title="Impuesto predial" subtitle="Septiembre 2026 · Ejemplo" footer={<Button variant="text" onClick={() => setPanelOpen(false)}>Cerrar</Button>}>
          <Text variant="body-medium">Aquí irán el valor, el periodo, los filtros aplicados, la descomposición y la procedencia simulada.</Text>
        </SidePanel>
      </Section>
    </BentoGrid>
  );
}
