# Design System · I-14 Reportes Ejecutivos de Ingresos

> Derivado del Design System de **SMA Residuos** (v0.18, 2026-10-13): mismos tokens, tema, lenguaje bento y componentes, con el contenido adaptado a la consulta de ingresos y componentes nuevos para datos (§10, §13).
> Documento vivo. **Se actualiza cada vez que se agrega o modifica un componente, token o regla visual.**
> Base: [Material Design 3](https://m3.material.io) · Implementación: React + TypeScript + CSS Modules + CSS custom properties.
> Catálogo visual: `pnpm dev` → página **UI Kit** (pestañas Color / Fundamentos / Contenedores / Componentes, con playground de marca).

---

## 1. Principios

1. **Neutro primero.** La interfaz es mayoritariamente superficies neutras (blancos, grises, negros ligeramente teñidos). El color institucional aparece para **jerarquía y acción**, no para decorar.
2. **El color es una variable.** Ningún componente, página ni estilo usa un hex directo. Todo consume **roles** (`var(--md-sys-color-*)`). Cambiar un seed en `brand.config.ts` repinta todo el sitio, en claro y oscuro.
3. **Material 3 como base, no como límite.** Seguimos tokens, anatomía y estados de M3. Cuando nos desviamos, queda documentado aquí (ver §9).
4. **Accesible por defecto.** Contraste AA mínimo, foco visible, objetivos táctiles ≥ 40px, semántica HTML nativa, `prefers-reduced-motion` respetado.
5. **Contenido contenerizado tipo bento.** El contenido se organiza en bloques (tiles) con bordes redondeados sobre un lienzo neutro, con separación uniforme. Se contenerizan **solo las regiones que lo necesitan** (ver §4).
6. **Las pantallas se construyen solo con el UI Kit.** Si falta algo, se crea como componente en `src/design-system/components/` y se documenta aquí, no se resuelve con estilos sueltos en la página.

---

## 2. Arquitectura

```
src/design-system/
├── theme/
│   ├── brand.config.ts     ← ÚNICA fuente de verdad del color (seeds + tinte de neutros)
│   ├── createScheme.ts     ← seeds → paletas tonales HCT → roles M3 (claro + oscuro)
│   └── ThemeProvider.tsx   ← inyecta CSS vars, modo light/dark/system, useTheme()
├── tokens/
│   ├── tokens.css          ← tipografía, forma, elevación, estados, movimiento, espaciado, layout
│   ├── base.css            ← reset + estilos base del documento
│   └── state-layer.css     ← clase .ds-state-layer (hover/focus/pressed M3)
├── components/<Nombre>/    ← <Nombre>.tsx + <Nombre>.module.css (Bento/ = BentoGrid + Tile)
├── utils/cx.ts · utils/LinkProvider.tsx (enlaza Button/Breadcrumbs con el router)
├── styles.css              ← entrada de estilos (importar una vez)
└── index.ts                ← barrel: import { Button, … } from '@ds/index'
```

Alias de importación: `@ds/*` → `src/design-system/*`.

---

## 3. Color

### 3.1 Colores institucionales → roles M3

> **I-14 · Paleta neutra con guinda (v1.1, 2026-10-19):** el **guinda `#9F2241` es el único color de marca** (primary). Secondary pasa a **pizarra neutro `#454A52`** (anillo de foco, acentos puntuales) y tertiary a **gris `#7A7D83`**; neutros en gris puro (croma 0/2). Se retiran el morado y el arena heredados de SMA (Tlaxcala); el cliente es SAFIN Campeche. Ver `ASSUMPTIONS.md` S-01. La tabla siguiente se conserva como referencia del DS de origen; los roles vigentes de secondary/tertiary son los de esta nota.

Analizados en espacio **HCT** (Hue-Chroma-Tone) de M3:

| Institucional | HCT (H / C / T) | Rol en el sistema | Valor en modo claro | Notas |
|---|---|---|---|---|
| Guinda `#9F2241` | 11 / 67 / 36 | **primary** | `#9F2241` exacto (fidelidad) | Guinda institucional (identidad federal, usada por el Gobierno de Tlaxcala). Contraste con blanco 7.6:1 |
| Morado `#422B7C` | 299 / 47 / 25 | **secondary** | `#422B7C` exacto (fidelidad) | Contraste con blanco 11.2:1 |
| Magenta `#A2185D` | 358 / 72 / 36 | — (sin rol de UI) | — | Retirado de la UI: a < 15° de matiz del guinda, no se distinguirían. Queda en `brandRaw` |
| Arena `#BBAE8F` | 92 / 14 / 71 | **tertiary** | T40 → `#685E43` | T71 no sirve para texto (2.2:1); se baja a T40 |
| Verde `#78B52F` | 132 / 66 / 68 | **success** (semántico) | T40 → `#3E6A00` | 2.5:1 original; ajustado a T40 |
| Naranja `#ED8119` | 56 / 60 / 65 | **warning** (semántico) | T40 → `#934B00` | 2.7:1 original; ajustado a T40 |
| Bermellón `#C93100` | 33 / 83 / 45 | **error** | `#C93100` exacto (fidelidad) | Elegido para separarse del guinda (ΔE CAM16-UCS 18.3) y del naranja de advertencia (ΔE 19.5); en oscuro 7.4 / 8.0. Contraste con blanco 5.4:1. Sustituye al rojo M3 `#B3261E` (ΔE 11 con el guinda) |
| — `#2B6CB0` | — | **info** (semántico) | T40 | Azul neutro respecto a la marca |

**Fidelidad de marca** (`fidelity: true`): en modo claro el rol principal usa el tono exacto del seed en lugar del T40 estándar de M3, siempre que cumpla ≥ 4.5:1 contra blanco. En modo oscuro siempre se usa T80 (regla M3).

Los colores originales en crudo están en `brandRaw` (`brand.config.ts`) **solo para logotipos/ilustraciones**, nunca para UI.

### 3.2 Neutros

- Paleta `neutral` y `neutral-variant` en **gris puro** (`tintFrom: null`, croma 0): fondo de página, superficies, bordes y texto secundario no se tiñen con la marca. El color institucional queda reservado a acciones, iconos y estados.
- Configurable en `brandConfig.neutral`: `tintFrom: 'primary' | 'secondary' | 'tertiary' | null` (null = gris puro) y `chroma` (0–12).

### 3.3 Mapa de tonos por rol

Para cada paleta de acento `X` ∈ {primary, secondary, tertiary, error, success, warning, info}:

| Rol | Claro | Oscuro |
|---|---|---|
| `X` | T40 (o tono de marca con fidelidad) | T80 |
| `on-X` | T100 | T20 |
| `X-container` | T90 | T30 |
| `on-X-container` | T30 | T90 |
| `X-fixed` / `X-fixed-dim` | T90 / T80 | T90 / T80 |
| `on-X-fixed` / `on-X-fixed-variant` | T10 / T30 | T10 / T30 |

Superficies (N = neutral, NV = neutral-variant):

| Rol | Claro | Oscuro |
|---|---|---|
| `surface` / `background` | N98 | N6 |
| `surface-dim` / `surface-bright` | N87 / N98 | N6 / N24 |
| `surface-container-lowest → highest` | N100, N96, N94, N92, N90 | N4, N10, N12, N17, N22 |
| `on-surface` | N10 | N90 |
| `surface-variant` / `on-surface-variant` | NV90 / NV30 | NV30 / NV80 |
| `outline` / `outline-variant` | NV50 / NV80 | NV60 / NV30 |
| `inverse-surface` / `inverse-on-surface` | N20 / N95 | N90 / N20 |
| `inverse-primary` | P80 | P(tono claro) |

### 3.4 Reglas de uso del color

- **Fondo de página:** lienzo `--ds-color-canvas`; las regiones van en tiles `--ds-color-tile` (ver §4). Agrupar con niveles de superficie, no con colores de marca.
- **Texto:** `on-surface` (principal) y `on-surface-variant` (secundario, ayudas, labels). Nunca gris hardcodeado.
- **Bordes:** `outline-variant` para divisores y bordes decorativos; `outline` para bordes de campos interactivos.
- **Primary (guinda):** acción principal, estado activo/seleccionado, indicadores de navegación, links.
- **Secondary (pizarra neutro):** **anillo de foco de teclado** y acentos puntuales de bajo protagonismo. No para estados de selección ni como segundo color de marca.
- **Tertiary (gris):** etiquetas de categoría e ilustraciones; sin carga cromática.
- **Semánticos:** success / warning / info / error **solo** para comunicar estado, nunca decoración.
- `error` (bermellón) es exclusivo de errores y acciones destructivas. Se distingue del guinda por matiz y luminosidad, y además siempre va con icono y texto.
- Pareja obligatoria: cualquier fondo `X` lleva contenido `on-X`.
- **Cifras:** nunca se colorean por signo (verde/rojo). Positivo o negativo se lee en el número; el color semántico queda para estados del sistema.

### 3.5 Modo claro / oscuro

`ThemeProvider` aplica `data-theme="light|dark|system"` en `<html>`. `system` sigue `prefers-color-scheme`. La preferencia se guarda en `localStorage` (`ds-theme-mode`). Hook: `const { mode, setMode, config, setConfig, theme } = useTheme()`.

### 3.6 Cambiar la marca

1. Editar seeds en `src/design-system/theme/brand.config.ts`.
2. Todo el sitio se regenera (roles, paletas `--md-ref-palette-{nombre}{tono}`, claro y oscuro).
3. Para probar sin tocar código: playground del UI Kit, o `setConfig()` en runtime.

---

## 4. Contenedores · lenguaje bento

La delimitación visual del sitio se hace con **contenedores de bordes redondeados dispuestos en rejilla (bento box)** sobre un lienzo neutro. El contenedor **delimita** regiones de contenido; no decora. La separación entre bloques la da el **cambio de tono + espacio uniforme**, no sombras ni bordes.

### 4.1 Niveles (máximo 3)

| Nivel | Qué es | Superficie (claro / oscuro) | Radio | Borde / sombra |
|---|---|---|---|---|
| **0 · Lienzo** | Fondo de la página | `--ds-color-canvas` → ≈ N97 (mezcla de surface-container-low y surface) / surface | ninguno | ninguno |
| **1 · Tile** | Bloque bento: una región con un único propósito | `--ds-color-tile` → surface-container-lowest / surface-container | 20px (`--ds-container-radius`) | ninguno |
| **2 · Anidado** | Elemento repetible o subgrupo dentro de un tile (Card, grupo de campos) | Card filled/outlined | 12px (`--ds-container-radius-nested`) | según variante de Card |

En modo oscuro el tile es **más claro** que el lienzo (en M3 oscuro, más "alto" = más claro). No existe un nivel 3: más profundidad se resuelve con espaciado o `Divider`.

### 4.2 Medidas

| Token | Valor | Compact (< 600px) |
|---|---|---|
| `--ds-container-gap` (entre tiles) | 16px | 12px |
| `--ds-container-padding` (interno del tile) | 24px | 16px |
| `--ds-container-padding-dense` | 16px | 16px |
| `--ds-container-radius` | 20px (`--md-sys-shape-corner-large-increased`, M3 Expressive) | 16px |
| `--ds-container-radius-nested` | 12px | 12px |
| `--ds-container-header-gap` (header → contenido) | 16px | 16px |

La separación entre tiles es **siempre uniforme** dentro de una misma rejilla.

### 4.3 Rejilla

`<BentoGrid>`: 12 columnas en expanded (≥ 840px), 6 en medium (600–839px) y 1 en compact (< 600px, todos los tiles a ancho completo). Cada `<Tile span={n}>` ocupa n de 12 columnas; en medium ocupa `ceil(n/2)` de 6 (sobreescribible con `spanMedium`). Spans habituales: **12** (ancho completo) · **8 + 4** (contenido + apoyo) · **6 + 6** · **4 + 4 + 4** (KPIs) · **7 + 5**. Las filas se ajustan al contenido; para composiciones con alturas fijas usar `rowHeight` + `rowSpan`.

### 4.4 Variantes de tile

| Variante | Uso |
|---|---|
| `default` | El 90 % de los casos. |
| `tonal` | Información de apoyo: filtros, resúmenes laterales, contexto secundario. |
| `outlined` | Tile sobre una superficie del mismo tono, o para impresión. |
| `accent` | Destacado de marca (primary-container). **Máximo 1 por vista.** |

### 4.5 Cuándo contenerizar (solo lo necesario)

**Sí usar un tile:**
- Una región con **un único propósito**: un KPI, un formulario o sección de formulario, una lista, un mapa o una tabla.
- Contenido que se **escanea por separado**: tableros, o el detalle de un registro dividido en bloques.
- Paneles laterales de filtros o resúmenes (`tonal`).

**No usar un tile:**
- Para un **elemento suelto** (un botón, un título, un párrafo): va directo en el lienzo o en el tile padre.
- Títulos de página, tabs, breadcrumbs, app bar y **encabezados de grupo**: siempre sobre el lienzo.
- **Caja dentro de caja dentro de caja**: más de 2 niveles se resuelven con espaciado o `Divider`.
- Filas de una lista o tabla: se separan con divisores, no con una caja por fila.
- Texto largo de lectura: va en un solo tile o en el lienzo, nunca fragmentado.

### 4.6 Anatomía del tile

Header opcional (`icon` + `title` en title-medium + `subtitle` en body-small + `actions` a la derecha), seguido del contenido. Con `padding="none"` el contenido va a sangre (mapas, imágenes, tablas) y el header conserva su padding.

---

## 5. Tipografía

Familia: **Outfit** (Google Fonts, geométrica, variable 300–700), fallback `system-ui`. Monoespaciada (`--md-ref-typeface-mono`) solo para claves del clasificador e identificadores técnicos. Las cifras usan Outfit con `font-variant-numeric: tabular-nums` (DataTable, KpiTile). Escala M3 completa como tokens `--md-sys-typescale-{rol}-{tamaño}` (shorthand `font`) + `-tracking`.

| Token | Peso / tamaño / interlineado | Uso |
|---|---|---|
| display-large / medium / small | 400 · 57/64 · 45/52 · 36/44 | Héroes, cifras clave de dashboard |
| headline-large / medium / small | 400 · 32/40 · 28/36 · 24/32 | Títulos de página y sección |
| title-large / medium / small | 400 22/28 · 500 16/24 · 500 14/20 | Títulos de card, app bar, diálogos |
| body-large / medium / small | 400 · 16/24 · 14/20 · 12/16 | Texto corrido, descripciones, ayudas |
| label-large / medium / small | 500 · 14/20 · 12/16 · 11/16 | Botones, chips, etiquetas, badges |

Uso: `<Text variant="headline-small" color="on-surface-variant">`.

**Énfasis:** token `--md-ref-weight-semibold` (600) solo para títulos de sección principales (`Tile titleVariant="large"`, 24px) y nombres en tarjetas de catálogo (title-large 22px). No usar 600 en texto corrido. El tag por defecto depende de la familia (display→h1, headline→h2, title→h3, body→p, label→span); sobreescribir con `as` para respetar la jerarquía semántica.

## 6. Forma

`--md-sys-shape-corner-*`: none 0 · extra-small 4 · small 8 · medium 12 · large 16 · large-increased 20 · extra-large 28 · full.

| Componente | Forma |
|---|---|
| Button, IconButton, Switch, Badge | full |
| Chip | small (8) |
| TextField | extra-small (4) |
| **Tile (bento)** | large-increased (20) · 16 en compact |
| Card (nivel 2), Alert | medium (12) |
| Dialog | extra-large (28) |

## 7. Elevación

`--md-sys-elevation-level0…5`. **Preferir el cambio de tono de superficie** (`surface-container-*`) sobre la sombra; la sombra se reserva para elementos que flotan (cards elevated, diálogos, menús, hover de botones filled/tonal).

## 8. Estados, movimiento, espaciado y layout

- **Capas de estado** (clase `.ds-state-layer`): overlay del color del contenido. hover 8 % · focus 10 % · pressed 10 % · dragged 16 %.
- **Deshabilitado:** contenido `on-surface` al 38 %, contenedor `on-surface` al 12 %.
- **Foco:** outline 3px `secondary` con offset 2px (`:focus-visible`).
- **Movimiento:** easing `standard` / `emphasized` (+ accelerate/decelerate); duraciones short1–4 (50–200ms), medium1–4 (250–400ms), long1–2. Con `prefers-reduced-motion` las duraciones se anulan.
- **Espaciado:** rejilla de 4px → `--ds-space-{1,2,3,4,5,6,8,10,12,16}` (4…64px). No usar valores fuera de la escala.
- **Layout (window size classes M3):** compact < 600px (margen 16) · medium 600–839 (24) · expanded ≥ 840 (24) · ancho máx. 1280px · separación entre paneles 24px.
- **Z-index:** app-bar 100 · drawer 200 · dialog 300 · snackbar 400 · tooltip 500.

## 9. Desviaciones respecto a M3 (decisiones del proyecto)

| Decisión | Motivo |
|---|---|
| Fidelidad de marca: primary/secondary usan el tono exacto institucional en modo claro | Reconocimiento institucional; ambos pasan AA |
| Secondary = pizarra neutro (no un secondary derivado del primary) | Paleta lo más neutra posible: el único color de marca es el guinda (I-14 v1.1) |
| Error = bermellón `#C93100` en lugar del rojo M3 | El rojo M3 se confundía con el guinda primario |
| Estados seleccionados/activos (chip filter, IconButton tonal, Button tonal primary) usan `primary-container` en vez de `secondary-container` | Secondary es un acento saturado; usarlo en selección rompería la neutralidad |
| Roles semánticos extra: `success`, `warning`, `info` con el mismo esquema de tonos que error | M3 no los define; necesarios para estados de procesamiento y avisos |
| Card por defecto `outlined` | Máxima neutralidad |
| Lenguaje bento: lienzo `surface-container` + tiles `surface-container-lowest` (en oscuro, `surface` + `surface-container`), en lugar de un fondo `surface` plano | Delimitación visual por bloques sin recurrir a sombras ni bordes |
| Riel de Progress en `outline-variant` (no `surface-container-highest`) | Mantiene el contraste sobre tiles tonales |
| TextField por defecto `outlined` | Máxima neutralidad |

---

## 10. Componentes (UI Kit)

Import: `import { Button, TextField, … } from '@ds/index'`. Los iconos son **Material Symbols Rounded** por nombre (`icon="delete"`), catálogo: https://fonts.google.com/icons

| Componente | Variantes / props clave | Cuándo usar |
|---|---|---|
| **BentoGrid** | `rowHeight`, `dense`, `as` | Rejilla de layout de toda pantalla con bloques. 12/6/1 columnas. |
| **Tile** | `span` 1–12, `spanMedium`, `rowSpan`; `variant` default · tonal · outlined · accent; `title`, `subtitle`, `icon`, `actions`, `headingLevel` 2–4, `titleVariant` medium · large (headline-small, peso 600: títulos de sección principales); `padding` default · dense · none | Bloque bento (nivel 1). Ver §4. |
| **Icon** | `name`, `size` 18/20/24/40/48, `filled`, `label` | Iconografía. Sin `label` es decorativo (aria-hidden). |
| **Text** | `variant` (escala M3), `color`, `as` | Todo texto con estilo tipográfico. |
| **Button** | `variant` filled · tonal · elevated · outlined · text; `color` primary · secondary · error; `size` small(32) · medium(40) · large(56); `icon`, `trailingIcon`, `fullWidth`, `href` (renderiza `<a>`), `ref` | filled: **1 acción principal por vista**. tonal: secundaria importante. outlined/text: baja jerarquía. `secondary` solo para CTAs de marca. `error` solo destructivas. |
| **IconButton** | `variant` standard · filled · tonal · outlined; `size`; `selected` (toggle con aria-pressed); `label` **obligatorio**; `ref`; `href` (se renderiza como enlace con el mismo aspecto, para navegación) | Acciones compactas en barras, tablas, cards. |
| **TextField** | `variant` outlined (default) · filled; `label`, `supportingText`, `errorText`, `leadingIcon`, `trailing`, `prefixText`, `suffixText`, `multiline`, `showCount`+`maxLength`, `fullWidth` | Entrada de texto. Label siempre visible (no usar placeholder como label). Unidades con `prefixText`/`suffixText` ($, M$, %). |
| **Checkbox** | `label`, `indeterminate`, `error` | Selección múltiple / aceptar condiciones. |
| **Radio** | `label`, `name` | Una opción de varias. Agrupar en `<fieldset>` + `<legend>`. |
| **Switch** | `label`, `icons` | Ajuste con efecto inmediato (sin botón Guardar). |
| **Chip** | `variant` assist · filter · input · suggestion; `selected`, `icon`, `onRemove`, `elevated` | filter: filtros de listados. input: valores capturados (tags). assist: acción contextual. |
| **Card** | `variant` outlined (default) · filled · elevated; `interactive`, `padded`, `as` | **Nivel 2**: elemento repetible (registro, ruta, entidad) dentro de un Tile. No usar como bloque de layout; para eso está Tile. |
| **Badge** | `content` (sin content = punto), `max`, `label`, children = ancla | Contadores y notificaciones sobre iconos. |
| **Divider** | `inset` none · start · middle; `vertical` | Separar grupos dentro de listas o paneles. |
| **Alert** *(propio)* | `tone` info · success · warning · error; `emphasis` subtle (default) · strong; `title`, `action`, `onClose` | Mensajes de estado persistentes en página/formulario. `strong` solo para errores bloqueantes. |
| **TopAppBar** | `variant` small · center; `navigation`, `actions` (máx. 3), `scrolled`, `sticky`, `titleAs` h1 · div, `overlay` | Barra superior de cada pantalla. |
| **Tabs** | `variant` primary · secondary; `items`, `value`, `onChange`, `idPrefix` | Cambiar entre vistas hermanas. Navegación con flechas/Home/End. Panel con `id={`${idPrefix}-panel-${id}`}`. |
| **Dialog** | `open`, `onClose`, `headline`, `icon`, `actions` | Confirmaciones y decisiones que bloquean el flujo. Acciones con `Button variant="text"`. Basado en `<dialog>` nativo. |
| **Tag** | `label`, `tone` neutral · primary · info · success · warning · error; `icon` | Etiqueta **estática** (claves, estados de procesamiento, "Ejemplo", "Prototipo · Datos de demostración"). Acompañar el estado con icono o texto, nunca solo color. Para acciones usar Chip. |
| **Breadcrumbs** | `items: { label, href? }[]` | Ruta de navegación en páginas de segundo nivel o más. El último elemento es la página actual (`aria-current`). Va sobre el lienzo. |
| **Skeleton** | `width`, `height`, `shape` text · block · circle | Estado de carga. Decorativo: el contenedor anuncia la carga con `aria-busy` + texto oculto. |
| **EmptyState** | `icon`, `title`, `description`, `action`, `headingLevel` | Vacíos y "sin resultados". La descripción dice qué hacer a continuación. |
| **Select** | `label`, `options`, `placeholder`, `supportingText`, `errorText`, `fullWidth` | Selección de una opción de un catálogo. `<select>` nativo (accesible y cómodo en móvil) con la anatomía de TextField outlined (label siempre flotante). |
| **MessageBanner** | `level` bloqueo · advertencia · informacion; `title`, `action` | Patrón global de **mensajes en tres niveles** del DRS para bloques/secciones. El nivel se anuncia con icono **y** texto oculto ("Bloqueo:"). Bloqueo = impide continuar; advertencia = avisa sin detener; información = contexto. |
| **InlineMessage** | `level`, `id` | El mismo patrón junto a un campo (asociar con `aria-describedby`). |
| **Carousel** | `items: { id, content }[]`, `aria-label`, `itemLabel`, `swipeHint` | **Slider horizontal de tarjetas dentro de un contenedor.** 3 por vista en escritorio, 2 en tablet, 1 en móvil con la siguiente asomando (swipe con scroll-snap). Flechas y contador ("1–3 de 5", cuenta como visible ≥ 60 % de la tarjeta) solo si hay más tarjetas que espacio. Patrón WAI-ARIA carousel, sin autoplay; todas las tarjetas son alcanzables con Tab (el carril se desplaza al foco); si no tienen controles, el carril recibe foco para desplazarse con flechas. |
| **Timeline** | `items: { id, title, time, dateTime?, description?, icon?, emphasis?, meta? }[]`, `aria-label` | Historial cronológico (lista ordenada). `emphasis` resalta eventos con cambio de estado. El orden lo decide quien la usa (procesamientos: más reciente primero). |
| **Popover** | `open`, `onClose`, `anchorRef`, `id`, `align` start · end, `width` | Superficie flotante (patrón disclosure) para menús de la app bar. Cierra con Esc (devuelve el foco al ancla), clic fuera o al sacar el foco. En compact se vuelve hoja a lo ancho bajo la app bar. El ancla va en `.ds-popover-anchor` con `aria-expanded`/`aria-controls`. |
| **NavigationList** | `items: { id, href, label, icon, badge? }[]`, `activeId`, `aria-label`, `onNavigate` | Navegación principal del shell (lateral en escritorio, dentro de Drawer en móvil). Ítem activo en primary-container con `aria-current="page"`. |
| **Drawer** | `open`, `onClose`, `label` | Panel modal lateral (navegación en < 1024px). `<dialog>` nativo: foco atrapado, Esc y backdrop. |
| **Snackbar** | `SnackbarProvider` + `useSnackbar()(texto)` | Confirmaciones breves no bloqueantes (p. ej. "Exportación lista"). `role=status`, 5 s. Nunca para errores que requieren acción. |
| **LinearProgress / CircularProgress** | `value` (omitir = indeterminado), `label` obligatorio | Progreso de procesos y cargas. |
| **DataTable** *(I-14)* | `caption` (+ `captionHidden`), `columns: { id, header, cell, numeric?, rowHeader?, minWidth? }[]`, `rows`, `rowKey`, `rowKind` data · emphasis · subtotal · total, `rowDepth`, `selectedRowKey`, `empty`, `maxHeight`, `dense` | Tablas de cifras (comparativo, desgloses). Numéricas a la derecha con dígitos tabulares; **emphasis** = peso medio (p. ej. nivel tipo), **subtotal** = peso + fondo, **total** = semibold + fondo + filete (no solo color); sangría por nivel; encabezado fijo que se ajusta en varias líneas (las cifras nunca). Scroll horizontal **dentro** de su marco (región enfocable con nombre = caption; `position: relative` para contener textos ocultos), nunca de la página. `selectedRowKey` resalta la fila con detalle abierto. Sin filas → `empty` fuera del área desplazable. **El DS no formatea importes.** |
| **DataTableCellButton** *(I-14)* | `children` (cifra visible), `context` (texto oculto: columna, concepto, acción), `muted`, `selected`, `onClick` | Cifra accionable dentro de `DataTable` (abre su detalle). Parece texto de tabla con subrayado punteado; hover/foco la revelan como control. Nombre accesible = cifra visible + contexto (WCAG 2.5.3). `selected` → `aria-pressed` y primary-container. `muted` para "Sin información" / "N/D". |
| **KpiTile** *(I-14)* | `label`, `value: string \| null`, `secondary?: { label, value }`, `supportingText`, `emptyText` (default "Sin información"; p. ej. "N/D"), `icon`, `meta`, `action`, `span` (default 3), `headingLevel` | Indicador clave: **es un Tile** (nivel 1), va directo en el `BentoGrid`, nunca dentro de otro tile. `value=null` muestra `emptyText`, **nunca 0**. `secondary` = la misma métrica con otra base (p. ej. avance anual), en title-large con su etiqueta. `action` al pie (Button text). |
| **SegmentedButton** *(I-14)* | `label` (+ `labelHidden`), `options: { value, label, icon?, disabled? }[]`, `value`, `onChange` | Selección única entre 2–4 vistas hermanas (Mensual / Acumulado). Radios nativos en `fieldset`: un tab stop, flechas para cambiar. Seleccionado en primary-container con check. |
| **FilterBar** *(I-14)* | `aria-label`, `children` (controles), `actions`, `summary`, `message` | Agrupa filtros (Select, SegmentedButton) en línea con acciones al final (Exportar). `summary` dice en texto qué se está consultando y se anuncia (`aria-live`). En compact los controles van a ancho completo. `message` = aviso bajo los controles (p. ej. `InlineMessage` cuando se corrigió una selección), anunciado con `aria-live`. |
| **BarChart** *(I-14)* | `series` (`label`, `tone: focus \| reference`, `abbr`), `rows` (`label`, `href?`, `values`, `display`, `note?`), `scale: shared \| row`, `aria-label`, `linkHint`, `footer` | Barras horizontales **sin librería**. Barras de 12 px, base recta en el eje y extremo de dato redondeado (4 px); valor en la punta con la abreviatura de la serie («LI $946.4 M»), así la identidad no depende del color; leyenda solo con 2+ series. `scale="row"`: cada fila con su escala (comparar series dentro de una fila cuando las magnitudes entre filas difieren mucho); `shared`: escala común (distribuciones). Cada fila es un enlace (o un bloque estático) cuyo **nombre accesible lista todos los valores** (equivalente textual; las barras son `aria-hidden`). Nulos o negativos no dibujan barra: se lee el texto. Contenedor angosto (≤ 560 px, *container query*): etiqueta arriba y barras a todo el ancho. **Color validado** con el validador de paletas: claro `primary` / `neutral50` (CVD ΔE 10.3); oscuro `primary50` / `neutral60` (CVD ΔE 7.4, banda que exige la segunda codificación por abreviatura); contraste ≥ 3:1. El gris es la serie de referencia a propósito (no categórica). `forced-colors`: CanvasText / GrayText. |
| **MultiSelect** *(I-14)* | `label`, `options`, `value: string[]`, `onChange`, `emptyText`, `countText(n)`, `allOption`, `selectionNote`, `supportingText`, `fullWidth` | Selección múltiple en lista desplegable con la anatomía de `Select` (outlined, label flotante). Resumen visible: ninguno → `emptyText` ("Todos los municipios"), 1–2 → nombres, 3+ → `countText`. Abre un `Popover` (alineado hacia donde cabe) con casillas en `fieldset`, "Elegir todos" y "Limpiar"; Esc o clic fuera cierran y devuelven el foco. Estado local inmediato: no parpadea si el valor externo llega en una transición (URL). Con 3+ elegidos, el nombre accesible incluye la lista completa. **`allOption`**: primera casilla «sin filtro» (marcada sin selección; elegirla restablece) que sustituye a «Elegir todos» y «Limpiar»; úsala cuando «ninguno elegido» no equivale a «todos marcados». **`selectionNote`**: aviso en el panel mientras hay selección. |
| **FilterChipGroup** *(I-14)* | `label`, `options`, `value: string[]`, `onChange` | Selección múltiple con **chips de filtro** (`aria-pressed`, check al estar activos) en un `fieldset` con leyenda. Para conjuntos cortos y visibles (niveles de detalle); el resultado conserva el orden de `options`. |
| **SidePanel** *(I-14)* | `open`, `onClose`, `title`, `subtitle`, `children`, `footer`, `width` (400px), `headingLevel` | Panel lateral **no modal** (M3 side sheet estándar) para el detalle de una cifra: la página sigue usable. Al abrir, foco al título; Esc dentro del panel o "Cerrar panel" lo cierran y devuelven el foco al control de origen. El layout fija `--ds-side-panel-top` (alto de la barra). Oculto al imprimir. |

### Pendientes (roadmap del UI Kit)

Autocomplete · Navigation Rail · List / ListItem · Tooltip · DataTable con ordenamiento · Hero (retirado en I-14: sin uso en una herramienta de consulta).

---

## 11. Reglas para construir pantallas

1. Toda pantalla se compone con componentes de `@ds/index`. Estilos locales de página solo para **layout** (grid, flex, gaps con `--ds-space-*`).
2. Estructura base de una pantalla: `TopAppBar` → título de página y tabs **sobre el lienzo** → `BentoGrid` con `Tile`s. Respetar las reglas de §4.5.
3. Cero hex, cero `px` de color, cero fuentes ad-hoc en páginas. Si se necesita un estilo nuevo recurrente → nuevo componente o token.
4. Una sola acción `filled` por vista; el resto tonal/outlined/text.
5. Formularios: `TextField` outlined, `supportingText` para ayudas, `errorText` para validación, acciones al final alineadas a la derecha (Cancelar `text` + Guardar `filled`).
6. Estados del sistema (éxito, advertencia, error) con `Alert` o roles semánticos, nunca con primary/secondary.
7. Verificar cada pantalla en **claro y oscuro** y en ancho compact (< 600px). Sin scroll horizontal a **360px**.
8. Un solo `h1` por página (el de la página; la app bar usa `titleAs="div"`). Jerarquía h1 → h2 (tiles/grupos) → h3 (tarjetas/ítems) sin saltos.
9. Cada página define su `document.title` (`usePageTitle`).
10. Estructura de pantalla de la app: `AppShell` (barra + navegación + filtros globales) → `PageHeader` (h1 + descripción) sobre el lienzo → `BentoGrid`. Breadcrumbs, cuando existan, van sobre el lienzo antes del `PageHeader`.
11. Todo layout incluye el enlace `.ds-skip-link` "Saltar al contenido" y `useRouteFocus`: al cambiar de ruta (incluidas redirecciones) el foco va al `<main>`.
12. El nombre accesible de un control debe contener su texto visible (WCAG 2.5.3): no usar `aria-label` distinto del texto; si hace falta contexto, añadir texto `ds-visually-hidden`.
13. Nunca usar `opacity` para "deshabilitar" un contenedor con texto (rompe el contraste AA): deshabilitar los controles y explicar por qué en texto.

---

## 12. Impresión

- `@page` con márgenes de 16 × 14 mm. Lienzo y tiles pasan a blanco; los tiles se delimitan con borde gris de 1px.
- Clase `.ds-no-print` para ocultar navegación, preguntas, botones y herramientas de prototipo.
- Los tiles **sí** pueden partirse entre páginas; las unidades de contenido (un requisito, un plazo, un resumen) **no** (`break-inside: avoid`).
- Toda página imprimible añade una línea solo-impresión con fecha de consulta y el aviso "Documento informativo".

---

## 13. Patrones de dominio · I-14 Reportes de Ingresos

Componentes de negocio en `src/features/<feature>/components/`. Se construyen **solo** con componentes del UI Kit; el contenido viene de datos (`data/*.ts`), nunca escrito en el JSX.

### 13.1 Datos de demostración

- **Aviso global permanente** "Prototipo · Datos de demostración" (Tag `warning` + icono `science`) en la barra superior de toda pantalla; en compact se abrevia a "Datos de demostración". *Diferencia con SMA*, que retiró el aviso global: la guía I-14 lo exige.
- Todo dato no validado por la DGI (periodos disponibles, catálogos, cifras, fórmulas) lleva `mock: true` y se marca con Tag **"Ejemplo"** / "Periodos de ejemplo" / "Simulada" (icono `science`).
- Exportaciones etiquetadas **DEMOSTRACIÓN** (Fase 2).
- Nunca presentar una cifra sintética como oficial ni atribuir una fórmula a la DGI sin validación.

### 13.2 Cifras y ausencias

- Dato inexistente → **"Sin información"**; división entre cero → **"N/D"**. Nunca 0 ni 0 % para rellenar huecos.
- Importes formateados fuera del DS (utilidades de dominio); el DS solo los alinea y tabula.
- Totales de desglose completos deben reconciliar con su nivel superior (regla de datos, Fases 2–4).

### 13.3 Filtros globales

| Pieza | Uso / reglas |
|---|---|
| `FiltersProvider` (`features/filters`) | Fuente única de ejercicio, periodo (mes de corte), rubro y geografía. **La URL manda** (`?ejercicio=&periodo=&rubro=&geo=`); una ruta sin filtros toma la última selección (sessionStorage, solo navegación) y la escribe en la URL. Valores no disponibles se normalizan (mes inexistente → último mes disponible del ejercicio). |
| `GlobalFilterBar` | FilterBar en la cabecera del contenido de todas las pantallas: **Momento del ingreso** (`Select`; Recaudado por defecto; los momentos pendientes se listan deshabilitados con «· pendiente de validación») · **Vista** (`SegmentedButton` Mensual · Acumulado · Rango) · Ejercicio fiscal · mes(es) según la vista — *Mes* (mensual), *Mes de corte* (acumulado) o *Mes inicial* + *Mes final* (rango; los meses finales anteriores al inicial se deshabilitan; si el inicial supera al final, el final se ajusta y se explica con `InlineMessage`) · Rubro · Municipio (`MultiSelect` con `allOption` «Todos los municipios»: sin filtro incluye lo que no tiene municipio asignado; marcar los 13 no). Resumen de municipios sin saturar: el campo muestra 1–2 nombres o «N municipios»; la línea de resumen, «suma de N municipios: A, B, C, D y 2 más»; `ConsultaNotices` da la lista completa y aclara que las cifras agregadas son su suma. Los meses sin captura dicen "· sin recaudación" (o "· sin devengado"); con Estimado y Modificado no aplica (Ley calendarizada). Resumen: «Rango · Marzo–junio de 2026 · Devengado · …». Con un momento distinto de Recaudado, títulos, columnas, KPI, total, detalle y Excel se rotulan con ese momento, y `ConsultaNotices` muestra el aviso del momento (S-31). La unidad es el mes fiscal: sin selector de días. |

### 13.4 Comparativo (Fase 2)

| Pieza | Uso / reglas |
|---|---|
| `ComparativoTable` | `DataTable` con las 8 columnas del comparativo de referencia (orden y encabezados literales, años dinámicos). Cada cifra es un `DataTableCellButton`. Tipos de fila: total → total, grupo/rubro → subtotal, tipo → emphasis, clase → data. |
| Opciones | Tile `tonal` con `FilterBar`: Vista (Mensual / Acumulado, en la URL `?vista=`), **Nivel de detalle con `FilterChipGroup`** (Rubro · Tipo · Clase · Concepto · Subconcepto, selección múltiple; total y grupos siempre visibles; sangría según niveles visibles) y **Exportar a Excel** (única acción `filled`) + **Exportar a PDF** (`outlined`). |
| Avisos | `MessageBanner` en un tile propio, solo cuando aplican: **advertencia** "Periodo parcial"; **información** "Sin recaudación registrada", "Consulta por municipio", "Sin datos de {año−1}". |
| `CifraDetailPanel` | `SidePanel` 440px: valor (o N/D con su explicación), Tag "Dato de demostración", ejercicio, periodo, cobertura, filtros, cálculo/fórmula (con la advertencia de que es demostrativa), operandos de diferencias y %, **composición** (DataTable con fila "Suma" que reconcilia) y procedencia sintética. No cambia filtros ni navega. |
| Leyenda | Bajo la tabla: qué significan N/D y Sin información. |
| Exportación | **«Exportar a Excel»** (`Button` filled) y **«Exportar a PDF»** (`Button` outlined, icono `picture_as_pdf`) en las acciones de la barra de opciones; mientras se genera uno, ambos se deshabilitan y el activo dice «Generando…»; `Snackbar` al terminar o al fallar. Los dos formatos salen de la **misma** `toExportTable` (filas visibles, orden, contexto y aviso de filas ocultas). PDF: carta horizontal, encabezado de columnas repetido en cada página, filas que no se parten, «Página X de Y», «Filas exportadas: N» al final; identidad institucional preparada (`PDF_IDENTITY`) sin logotipos ni firmas mientras no se validen (S-35). |
| `ConsultaNotices` | Tile de avisos compartido por comparativo y resumen (mismos textos y condiciones). |

### 13.5 Resumen ejecutivo (Fase 3)

| Pieza | Uso / reglas |
|---|---|
| Estructura | `PageHeader` con CTA **"Ver comparativo completo"** (única acción `filled`) → tile `tonal` con Vista → `ConsultaNotices` → 4 `KpiTile` (span 3) → **visualización** (`ResumenCharts`: 2 tiles span 6 + 1 span 12) → tile del desglose → tile «Avance por rubro». |
| Visualización (S-33) | `BarChart` con datos de `buildResumenCharts` (derivados de `buildResumen`, sin recalcular): **Ley estimada contra el momento** y **{año} contra {año−1}** (barras pareadas, escala por fila, avance o variación junto al nombre) y **Distribución por rubro** (escala común, participación en el total). Una comparación solo se grafica si el comparativo la determina para el total; si no (periodo parcial, momento pendiente o sin Ley por municipio), `EmptyState` «Comparación no disponible» con el motivo y qué hacer. Filas sin cifras: listadas en el pie, nunca como cero. Cada barra lleva al detalle (comparativo filtrado o exploración) con los filtros. Pie con unidades y `Tag` «Datos de demostración». Sin pastel. |
| KPI | Ley de Ingresos estimada · Recaudación · Avance (periodo + `secondary` anual) · Contra {año−1}. Importes en millones (1 decimal); ausencias con `emptyText` = "Sin información"/"N/D" y su explicación como apoyo. Acción "Ver detalle" (abre `CifraDetailPanel` del total) o "Ver en el comparativo". |
| `RubroSummaryTable` | `DataTable` denso; última fila = total. `view="comparativo"` (S-34): **misma secuencia que el Comparativo** — Rubro · Recaudados {año−1} · Estimados {año} · Recaudados {año} · Diferencia · % vs. {año−1}. `view="avance"`: tile complementario «Avance por rubro» con Avance del periodo · Avance anual (cifra + `LinearProgress` limitado a 0–100), mismas filas y enlaces. Sin filtro: **los 10 rubros presupuestarios del CRI con su clave, en orden institucional (1–9 y el 0 al final)**; nombre de fila = enlace (comparativo filtrado, o exploración para el 8) con texto oculto; los nombres largos se parten en líneas (máx. 28rem). Cifras accionables (`DataTableCellButton`) solo si la fila tiene línea en el comparativo; si no, texto atenuado. |
| Bloque no presupuestario | Segundo tile "Ingresos no presupuestarios" con la misma tabla (A–D + total), **fuera del total presupuestario**; estimado y avances en N/D (no aplica Ley de Ingresos); sin enlaces ni panel. Solo sin filtro de rubro. |
| Sobriedad | Sin gráficas decorativas, alertas, semáforos ni proyecciones; el color no codifica desempeño (guinda = cifra del periodo, gris = base de comparación). |

### 13.6 Exploración y trazabilidad (Fase 4)

| Pieza | Uso / reglas |
|---|---|
| Estructura | `Breadcrumbs` (Todos los rubros › … › nodo, sobre el lienzo) → `PageHeader` (+ "Volver al comparativo" si se llegó desde una cifra) → tile `tonal` con Vista, **Desglose** (Clasificador / Por municipio) y "Subir un nivel" → `ConsultaNotices` → tile del nivel → (último nivel) tile de movimientos. |
| URL | `?nodo=` (`raiz` = todos los rubros), `?desglose=municipio`, `?desde=lineId:columna` (origen en el comparativo). Al volver, el comparativo recibe `?celda=lineId:columna`: la cifra queda **resaltada y enfocada** (sin reabrir el panel) y la tabla se desplaza hasta ella. |
| `ExploreTable` | Mismas 7 columnas que el comparativo (`COMPARISON_COLUMNS`). Nombre de fila = enlace "ver su composición" (texto oculto) si hay nivel inferior; clave sintética bajo el nombre; **última fila = el propio nodo** ("Total · …"), Σ filas = total. |
| `ExploreDetailPanel` | Valor, ejercicio, periodo, nivel, clave sintética, municipio, cálculo, **desagregación explicada** ("Suma de N conceptos del clasificador de ejemplo", "Sin municipio asignado…"), operandos de diferencias/% y composición con fila "Suma". Acciones: "Ver su composición", "Ver en el comparativo". |
| Último nivel | `MessageBanner` informativo "Último nivel del clasificador" con acción "Ver por municipio"; la tabla conserva la fila del propio nodo. `MovementsTable`: movimiento (mono), mes, municipio, importe y fila total; aviso de muestra parcial y de datos sintéticos. |
| Comparativo / Resumen | `CifraDetailPanel` añade **"Explorar composición"** (abre el nodo equivalente con los mismos filtros). |

### 13.7 Actualización simulada (Fase 5)

| Pieza | Uso / reglas |
|---|---|
| Aviso | `MessageBanner` informativo **"Simulación"** siempre visible al inicio: no se conecta a SIAF, no modifica registros, no define la integración. |
| Periodo a preparar | Ejercicio/periodo de los filtros globales, fuente con Tag "Simulada", **Estado** (Tag con icono y texto: Pendiente · Procesando · Validando · Disponible · Error (simulado)), Select "Escenario de simulación" y **"Procesar información"** (única acción `filled`). Si no se puede procesar, el botón se deshabilita y un `InlineMessage` dice por qué y qué hacer. |
| Progreso | `LinearProgress` con etiqueta durante "procesando"; `ProcessingChecks` revela las comprobaciones una a una durante "validando" (región `aria-live`). Sin animación con `prefers-reduced-motion`. |
| `ProcessingChecks` | Lista ordenada: icono (check_circle / cancel / pendiente) + título + detalle + Tag Correcto/Error. El estado también va en texto oculto. |
| Resultado | Éxito: `MessageBanner` con movimientos y total, y acciones "Ver resumen" / "Ver comparativo" (con el periodo procesado). Error: `MessageBanner` de **bloqueo** que explica qué no se incorporó y qué hacer. Snackbar breve en ambos casos. |
| Disponibilidad | Tile `tonal` con los 12 meses y su Tag (Disponible / Pendiente / Siguiente). |
| Historial | `Timeline` de la sesión (más reciente primero) y "Restablecer datos de demostración" con `Dialog` de confirmación. |

## Changelog

| Fecha | Cambio |
|---|---|
| 2026-11-03 | v2.3 · Exportación **PDF** en el Comparativo junto a Excel (jsPDF + jspdf-autotable, carga diferida), con la misma tabla de exportación; contexto con la preferencia de conceptos sin movimiento. |
| 2026-11-03 | v2.2 · Orden institucional de rubros (1–9 y 0 al final) en todas las vistas. «Resumen por rubro» con la secuencia de columnas del Comparativo (incluye {año−1} y la diferencia; estimado antes que recaudado) y avances en el tile complementario «Avance por rubro» (`RubroSummaryTable view`). |
| 2026-10-28 | v2.1 · Nuevo `BarChart` (barras horizontales sin librería, paleta validada claro/oscuro). Resumen con visualización ejecutiva (S-33): Ley estimada contra el momento, {año} contra {año−1} y distribución por rubro, con estados «Comparación no disponible». |
| 2026-10-28 | v2.0 · Preferencia **«Mostrar conceptos sin movimiento»** (`Switch` en las opciones de Comparativo y Explorar y en el desglose del Resumen; S-32): ocultar filas sin movimiento con aviso `MessageBanner` («N conceptos sin movimiento ocultos» · «Mostrar todos»); marca textual «Sin movimiento en el periodo» bajo el nombre de la fila. Leyendas que distinguen 0.00, Sin información, N/D y Sin movimiento. Sin componentes nuevos del UI Kit (componentes de dominio en `features/ingresos/components/WithoutMovement.tsx`). |
| 2026-10-28 | v1.9 · `MultiSelect`: props `allOption` y `selectionNote`; lista completa en el nombre accesible con 3+ elegidos. Municipio global con opción explícita «Todos los municipios» (se retira «Elegir todos», que producía una selección de 13 distinta de Todos); textos de «suma de» los municipios elegidos en avisos, subtítulos, detalle y Excel. |
| 2026-10-28 | v1.8 · Filtro global **Momento del ingreso** (Estimado · Modificado · Devengado · Recaudado; Ampliación/Reducción, Ampliación y Reducción como pendientes). Rótulos por momento en todas las vistas; «Pendiente» y «No aplica» como motivos de ausencia (nunca porcentajes). Sin componentes nuevos. |
| 2026-10-28 | v1.7 · Vista temporal global con **Rango** personalizado de meses (Mes inicial / Mes final) además de Mensual y Acumulado; textos de periodo unificados ("Marzo–junio de 2026"). `FilterBar.message`. |
| 2026-10-20 | v1.6 · Nuevos `MultiSelect` y `FilterChipGroup`. Municipio global de selección múltiple. Comparativo con niveles de detalle en chips (hasta concepto y subconcepto). **Corrección `Popover`**: un clic sobre texto no enfocable dentro del popover (p. ej. la etiqueta de una casilla) ya no lo cierra por pérdida de foco. `Tile` deja ver un popover abierto (`:has([data-ds-popover])`). |
| 2026-10-20 | v1.5 · Ajuste post-fases — Dimensión **Municipio** (13 municipios de Campeche) en filtro global, avisos y desglose de exploración. Resumen por rubro con los 10 rubros CRI y bloque de no presupuestarios (§13.5). Nombres largos de fila con salto de línea. Montos negativos en millones como "-$171.9 M". |
| 2026-10-19 | v1.4 · **I-14 Fase 5** — Patrones §13.7 (actualización simulada): `ProcessingChecks`, estados con Tag, historial con `Timeline`, restablecer con `Dialog`. Sin componentes nuevos de DS. Verificado con axe en claro/oscuro y 360px. |
| 2026-10-19 | v1.3 · **I-14 Fase 4** — Patrones §13.6 (exploración y trazabilidad): `ExploreTable`, `ExploreDetailPanel`, `MovementsTable`, regreso al comparativo con la cifra resaltada y enfocada. Sin componentes nuevos de DS. Verificado con axe en claro/oscuro y 360px. |
| 2026-10-19 | v1.2 · **I-14 Fase 3** — `KpiTile.secondary` (segunda base de la misma métrica) y `emptyText` para N/D. Patrones §13.5 (resumen ejecutivo) y `ConsultaNotices` compartido. Verificado con axe en claro/oscuro y 360px. |
| 2026-10-19 | v1.1 · **I-14 Fase 2** — Paleta neutra: guinda como único color de marca; secondary pizarra `#454A52`, tertiary gris `#7A7D83`, neutros croma 0/2; `brandRaw` solo guinda. `DataTable`: `rowKind` emphasis, `selectedRowKey`, encabezados multilínea, `position: relative` en el área de scroll (corrige desborde a 360px por textos ocultos). Nuevo `DataTableCellButton`. Patrones §13.4 (comparativo). Regla: cifras sin color por signo. Verificado con axe en claro/oscuro y 360px. |
| 2026-10-19 | v1.0 · **I-14 Fase 1** — DS importado de SMA Residuos v0.18. Contenido de UI Kit y documentación adaptados a ingresos. Paleta guinda conservada (provisional, ver §3.1). Retirado `Hero`. Nuevos: `DataTable`, `KpiTile`, `SegmentedButton`, `FilterBar`, `SidePanel`. Patrones de dominio §13 (datos de demostración, ausencias, filtros globales). Verificado con axe (WCAG 2.1 AA) en claro y oscuro, 1440/800/360px. |

Historial previo (v0.1–v0.18): ver `DESIGN_SYSTEM.md` del proyecto SMA Residuos.
