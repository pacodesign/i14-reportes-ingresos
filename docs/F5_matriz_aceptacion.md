# I-14 · Matriz de aceptación del prototipo (Fases 1–5)

> Cierre de la Fase 5 (guía v0.2 §8). Prototipo con **datos sintéticos**: "PASA" significa que el comportamiento del prototipo cumple el criterio, **no** que las reglas estén aprobadas por la DGI.
> Corrida de referencia: 20 oct 2026 (tras el ajuste de municipios y rubros CRI) · `pnpm test` (unitarias) + `pnpm test:e2e` (navegador: Chrome, build de producción).

## 1. Resumen de evidencia

| Suite | Tipo | Resultado |
|---|---|---|
| `src/**/*.test.ts` (5 archivos) | Unitarias (Vitest): fórmulas, agregación, filtros, resumen, exploración, actualización, exportación XLSX | **69 / 69** |
| `e2e/fase1-shell.mjs` | Navegador: navegación, filtros, teclado, 360/800/1440 px, claro/oscuro, axe | **44 / 44** |
| `e2e/fase2-comparativo.mjs` | Comparativo, vistas, filtros, detalle, Excel, axe | **32 / 32** |
| `e2e/fase3-resumen.mjs` | KPI = comparativo, avances, 10 rubros CRI, no presupuestarios, municipios, navegación, axe | **30 / 30** |
| `e2e/fase4-exploracion.mjs` | Recorrido comparativo → subconcepto → municipio → regreso, axe | **30 / 30** |
| `e2e/fase5-actualizacion.mjs` | Actualización simulada y flujo D, error, restablecer, axe | **25 / 25** |
| **Total navegador** | | **161 / 161** |

`pnpm typecheck` y `pnpm build` en verde (advertencia de tamaño de bloque, ver §5).

## 2. Flujos end-to-end (guía §4)

| Flujo | Recorrido probado | Resultado | Evidencia |
|---|---|---|---|
| **A · Consulta ejecutiva** | Resumen → filtros → KPI → "Ver comparativo completo" / rubro → comparativo filtrado (vista y filtros conservados) | **PASA** | fase3: "Rubro abre el comparativo filtrado…", "CTA conserva filtros" |
| **B · Comparativo** | Comparativo → ejercicio/periodo → mensual/acumulado → diferencias → **Excel** con las mismas cifras y filas | **PASA** | fase2: "XLSX: total = pantalla", "XLSX: mismas filas", "XLSX marcado DEMOSTRACIÓN" |
| **C · Trazabilidad** | Cifra del comparativo → detalle → "Explorar composición" → concepto → subconcepto → municipio → movimientos → "Volver al comparativo" (filtros y selección) | **PASA** | fase4: 30 comprobaciones del recorrido |
| **D · Actualización** | Actualizar → procesar agosto 2026 → validación → disponible → consultar en comparativo, resumen y exploración | **PASA** | fase5: "Comparativo agosto = total procesado", "Acumulado ya no es parcial", "Exploración: raíz = total" |

## 3. Criterios por fase

### Fase 1 · Shell
| Criterio | Resultado | Evidencia |
|---|---|---|
| Navegación sin errores; `/` → resumen; 404 | PASA | fase1 |
| Etiqueta visible "Prototipo · Datos de demostración" | PASA | fase1 |
| Filtros persisten entre pantallas y al recargar; URL normalizada | PASA | fase1 |
| Teclado: saltar al contenido, foco al cambiar de ruta | PASA | fase1 |
| Responsive básico (sin scroll horizontal a 360/800 px) | PASA | fase1–5 |

### Fase 2 · Comparativo
| Criterio | Resultado | Evidencia |
|---|---|---|
| Filtros efectivos (ejercicio, periodo, rubro, municipio) | PASA | fase2, `comparativo.test.ts` |
| Mensual/acumulado consistente (acumulado = Σ mensuales) | PASA | `comparativo.test.ts` |
| Agregaciones que cuadran (subtotal = Σ hijas; total = Σ movimientos) | PASA | `comparativo.test.ts`, fase2 |
| División entre cero y ausencias → N/D / "Sin información" | PASA | `calc.test.ts`, fase2 |
| Panel contextual conservando filtros | PASA | fase2 |
| Exportación XLSX real con valores visibles | PASA | fase2, `comparativo.test.ts` |
| Cifras identificadas como sintéticas | PASA | fase2 (Tags, aviso, XLSX) |

### Fase 3 · Resumen
| Criterio | Resultado | Evidencia |
|---|---|---|
| Totales del resumen = comparativo | PASA | `resumen.test.ts`, fase3 |
| Estados sin información / parcial / municipio | PASA | fase3 |
| Interacciones (detalle, rubro → comparativo, CTA) | PASA | fase3 |
| Sin indicadores predictivos ni alertas | PASA | Revisión de diseño (DESIGN_SYSTEM §13.5) |

### Fase 4 · Exploración
| Criterio | Resultado | Evidencia |
|---|---|---|
| Σ hijos = padre en todos los nodos y medidas; sin doble conteo | PASA | `explorar.test.ts`, fase4 |
| Preservación de filtros | PASA | fase4 |
| Recorrido de una cifra hasta subconcepto y municipio | PASA | fase4 |
| Último nivel y "sin datos" claros | PASA | fase4 |
| No asumir relación clasificación ↔ geografía | PASA | Fila "Sin municipio asignado" (S-20) |

### Fase 5 · Actualización
| Criterio | Resultado | Evidencia |
|---|---|---|
| Simulación sin subir ni modificar registros reales; sin definir integración | PASA | Aviso permanente; `actualizacion.ts` solo usa la fuente sintética |
| Estados pendiente · procesando · validando · disponible · error simulado | PASA | fase5 |
| Comprobaciones de periodo y clasificador, etiquetadas como simuladas | PASA | fase5 |
| Volver a consultas al concluir | PASA | fase5 (flujo D) |
| No saltar periodos; error no incorpora datos parciales | PASA | `actualizacion.test.ts`, fase5 |

### Transversales
| Criterio | Resultado | Evidencia / nota |
|---|---|---|
| Ninguna cifra presentada como oficial | PASA | Etiquetas en barra, tablas, KPI, panel, XLSX y movimientos |
| Persistencia de filtros (incl. vista) | PASA | fase1–5 |
| Teclado | PASA | fase1, fase4 (foco al volver), fase5 (procesar con Enter) |
| WCAG 2.1 AA automatizado (axe) en claro y oscuro | PASA | 0 violaciones en todas las pantallas probadas |
| Lectores de pantalla (prueba manual con VoiceOver/NVDA) | **NO VERIFICADO** | Solo pruebas automatizadas; recomendable una revisión manual |
| Pruebas con usuarios de la DGI (guía §9) | **PENDIENTE** | Guion de validación listo en la guía §9 |

## 4. Pendientes de validación con la DGI

1. **Documentos faltantes del oficio 1155:** PIVOT julio 2026, Presentación del Clasificador, **Guía Básica para el llenado del Reporte**.
2. **Fórmulas** (S-09, S-10, S-16): variación `a ÷ b × 100 − 100`, N/D en divisor 0 y las dos definiciones de **avance**.
3. **Meses sin captura y acumulado parcial** (S-11).
4. **Estructura del reporte:** columnas y jerarquía ejecutiva; anomalías del Excel (docs/F2 §2.4).
5. **Clasificador:** relación padre-hijo, rubro 8 y equivalencias con el comparativo (S-19, S-21).
6. **Municipio:** el prototipo usa los 13 municipios de Campeche (ajuste del 20 oct 2026), pero el origen trae Delegaciones: ¿cómo se relacionan y cuál requiere el reporte? (S-12, S-20).
7. **Alcance del total:** créditos fiscales (CI = 3) y tratamiento de CARGOS (S-13).
8. **Operación:** quién actualiza/consulta y con qué permisos; reglas de correcciones y datos tardíos.
9. **Integración** con SIAF/PIVOT (decisión de Tecnología): el prototipo no la define (S-23).
10. **Identidad visual** aplicable (S-01, S-02).

## 5. Limitaciones técnicas

- **Datos y estado en el navegador.** El dataset completo vive en memoria y los periodos procesados en `sessionStorage`; con volúmenes reales (miles de movimientos por mes) la agregación tendría que ocurrir en un servicio, no en el cliente.
- **Sin backend, autenticación ni permisos.**
- **Tamaño del bloque principal** ≈ 533 KB (159 KB gzip); ExcelJS se carga bajo demanda (929 KB). Optimizable con división por rutas.
- **Exportación XLSX** con formato básico (encabezados, números, negritas, sangría); no replica el formato del Excel institucional.
- **Pruebas en navegador** usan Chrome instalado (o el Chromium de Playwright); se basan en textos de la interfaz y deben ajustarse si cambian los textos.
- **Escritorio primero.** A 360 px todo es usable, pero los filtros ocupan mucha altura.
- **Sin historial de versiones**: el repositorio no tiene commits todavía.

## 6. Supuestos

Ver `ASSUMPTIONS.md` (S-01 a S-26) y la tabla de fórmulas demostrativas.
