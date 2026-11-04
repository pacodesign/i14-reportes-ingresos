# I-14 · Reportes Ejecutivos de Ingresos (prototipo)

Capa web satélite para consultar, comparar y explorar ingresos de SIAF/PIVOT (DGI). **Prototipo con datos sintéticos**: sin backend, sin autenticación, no modifica SIAF. Especificación vigente: `I14_guia_prototipado_por_fases_v0.2.md` (la v0.1 queda como histórico). Análisis de fuentes reales y matriz de mapeo: `docs/F2_analisis_fuentes_y_plan.md`. Cliente: SAFIN · Gobierno del Estado de Campeche (DGI). Supuestos y pendientes de validación: `ASSUMPTIONS.md`.

React 19 + Vite + TypeScript (pnpm). Design system propio basado en Material 3, heredado de SMA Residuos (`DESIGN_SYSTEM.md`).

## Comandos
- `pnpm dev` — servidor de desarrollo (`/` → `/resumen`; catálogo visual en `/ui-kit`)
- `pnpm build` — typecheck + build
- `pnpm typecheck`
- `pnpm test` — pruebas unitarias (Vitest) de cálculos, agregación, filtros, exploración, actualización y exportación
- `pnpm test:e2e` — build + pruebas en navegador de las 5 fases, del rango de meses, de los momentos del ingreso, de la selección de municipios, de los conceptos sin movimiento, de las gráficas del Resumen, del orden y columnas homologadas y de la exportación PDF (Playwright + axe, `e2e/`); resultados en `e2e/results/latest.json`. Matriz de aceptación: `docs/F5_matriz_aceptacion.md`

## Metodología (guía §7)
- Implementar **exclusivamente la fase solicitada**. Antes: plan con alcance, archivos, criterios de aceptación y supuestos. Después: qué funciona, qué es simulado y qué requiere validación. No avanzar de fase sin pedirlo.
- Fases: 1 Shell ✅ · 2 Comparativo ✅ · 3 Resumen ✅ · 4 Exploración ✅ · 5 Actualización y validación integral ✅.

## Estructura
- `src/design-system/` — UI Kit (tokens, tema, componentes genéricos). Sin lógica de negocio. Import: `@ds/index`.
- `src/features/<feature>/` — dominio: `model/` (tipos y funciones puras), `data/` (datasets sintéticos con `mock: true`), `components/`, hooks/servicios cuando existan.
  - `features/filters/` — filtros globales (momento del ingreso, ejercicio, periodo, rubro, municipio de selección múltiple). `FiltersProvider` + `useGlobalFilters()`; la URL es la fuente (`?momento=&ejercicio=&periodo=&inicio=&vista=mensual|acumulado|rango&rubro=&geo=mun-a,mun-b`; sin `momento` = Recaudado; `sinmov=ocultar` oculta conceptos sin movimiento (preferencia de presentación, `model/visibility.ts`, S-32); `periodo` = mes final, `inicio` solo en rango). Periodos derivados de la cobertura del dataset. La vista temporal (mensual · acumulado · rango de meses) es global: se elige en la barra de filtros, no en cada página. Meses del periodo: `periodMonths` (`filters/model/filters.ts`).
  - `features/ingresos/` — dominio del comparativo: `model/types.ts` (contrato del prototipo), `model/calc.ts` (fórmulas puras), `model/comparativo.ts` (`buildComparativo`: filas con subtotales; `reportTree`: jerarquía extendida hasta concepto/subconcepto; `selectLevels`: niveles visibles), `model/detail.ts` (detalle de cifra), `model/resumen.ts` (`buildResumen`: KPI y desglose derivados de `buildComparativo` + avances), `model/resumenCharts.ts` (`buildResumenCharts`: datos de las gráficas del Resumen y cuándo una comparación aplica, S-33), `model/explorar.ts` (`buildExploration`: nodo del clasificador, desglose por municipio, movimientos, equivalencias con el comparativo), `model/format.ts` (formatos, N/D, encabezados y títulos por momento), `model/momentos.ts` (catálogo de momentos del ingreso y regla de cada comparación: válida · pendiente · no aplica; S-31), `data/structure.ts` (jerarquía ejecutiva, 13 municipios de Campeche, catálogo `CRI_RUBROS` 0–9 y A–D) + `data/dataset.ts` (dataset base sintético, semilla fija, y `sourcePool`: fuente simulada para la actualización), `DatasetProvider` (`useDataset()`: **fuente única vigente** = base + periodos procesados en la sesión), `model/actualizacion.ts` (procesamiento simulado, comprobaciones, orden de periodos), `export/exportXlsx.ts` (`toExportTable`: tabla única de exportación; XLSX con ExcelJS, carga diferida) + `export/exportPdf.ts` (PDF con jsPDF + autotable sobre la misma tabla; identidad institucional en `PDF_IDENTITY`, pendiente de validar, S-35), `components/`. **Toda pantalla obtiene el dataset con `useDataset()` (nunca importando `dataset` directamente) y usa estas mismas funciones; nunca recalcula importes por su cuenta.**
- `src/pages/<sección>/` — composición por ruta (solo layout). `src/app/` — `AppShell` (barra, navegación, filtros globales), `PageHeader`, `navigation.ts`, `RootLayout`.
- Rutas: `/resumen`, `/comparativo` (`?celda=` resalta una cifra), `/explorar` (`?nodo=` · `raiz`, `?desglose=municipio`, `?desde=`), `/actualizar`, `/ui-kit`; `/` → `/resumen`; desconocidas → 404 dentro del shell.

## Reglas obligatorias
- **Toda pantalla se construye con componentes de `@ds/index`.** CSS de página solo para layout. Pantalla = `PageHeader` sobre el lienzo + `BentoGrid` con `Tile`s (DESIGN_SYSTEM.md §4, §11).
- **Nunca hex ni colores directos.** Solo `var(--md-sys-color-*)` y tokens `--md-sys-*` / `--ds-*`. Color en `src/design-system/theme/brand.config.ts` (paleta guinda provisional, ver ASSUMPTIONS S-01).
- Componente faltante → `src/design-system/components/<Nombre>/` (`.tsx` + `.module.css`), export en `index.ts`, demo en `src/pages/UIKit/sections.tsx` y entrada + changelog en `DESIGN_SYSTEM.md`.
- **Datos:** un único dataset sintético para todas las vistas y exportaciones. Etiquetar como demostración; nunca inventar catálogos oficiales, fórmulas DGI ni integraciones. Ausente → "Sin información"; división entre cero → "N/D" (nunca 0).
- Cálculos en funciones puras de `features/ingresos/model/`, nunca en componentes, con prueba unitaria. Fórmulas documentadas en `ASSUMPTIONS.md` como demostrativas.
- **Nunca copiar importes reales** de los archivos de referencia (`../Documentción Compartida/`) al código o la documentación: solo estructura.
- **Momentos del ingreso:** nunca presentar cifras de un momento como de otro ni rotular «recaudado» lo que no lo es. Toda etiqueta y regla de comparación sale de `momentos.ts`; una comparación sin significado validado se muestra «Pendiente», nunca como porcentaje.
- **Visibilidad de filas:** ocultar filas es solo presentación (`visibleRows`): nunca cambia importes ni totales, nunca convierte «Sin información» o N/D en cero, y siempre informa cuántas filas se ocultaron.
- Filtros: leer/escribir siempre con `useGlobalFilters()`; no duplicar estado de filtros en páginas.
- Comprobar claro y oscuro, 1440px (desktop-first), < 1024px (Drawer) y 360px sin scroll horizontal. WCAG 2.1 AA (axe). Un solo h1 por página; `usePageTitle` en cada página.
- Fuera del MVP (no construir): sustituir SIAF, editar registros, alertas, predicción, workflows, notificaciones, administración de reglas.
- Textos de interfaz en español (México).
