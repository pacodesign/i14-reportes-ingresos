# I-14 · Reportes Ejecutivos de Ingresos
## Especificación de prototipo web por fases · V0.2

> Basado en la presentación «I-14 · Reportes Ejecutivos de Ingresos», propuesta V0.1, y el paquete documental de I-14 recibido posteriormente. Este documento es una **propuesta de diseño y prototipado**, no una especificación contable o de integración ya validada.

> **Control de versión:** La Fase 1 NO cambia y puede concluir como estaba planeada. Antes de iniciar la Fase 2, entregar al IDE los archivos de referencia y el anexo de fuente de datos de esta V0.2. No rehacer el shell salvo que se detecte un problema real de navegación.

## 1. Objetivo del producto
Construir una capa web satélite sobre la información disponible en SIAF/PIVOT para transformar, condensar, comparar y explorar información de ingresos sin reconstruir manualmente los reportes ejecutivos en Excel. SIAF permanece como fuente de verdad; el aplicativo no modifica los datos de origen.

**Tres preguntas guía**: ¿Cómo vamos? ¿Cómo estamos respecto a lo estimado y al año anterior? ¿De qué se compone una cifra?

## 2. Alcance del MVP
- Resumen ejecutivo: Ley estimada, recaudación, avance, variación contra ejercicio anterior y acceso al comparativo.
- Comparativo (núcleo): ejercicio, periodo, recaudación, Ley de Ingresos estimada, año anterior, diferencias, porcentajes, vista mensual/acumulada, exportación Excel.
- Exploración: rubro > tipo > clase > concepto > subconcepto; delegación/municipio como dimensión adicional, sujeta a validación del cruce y jerarquía exacta.
- Actualización simulada: ejercicio, periodo, fuente, procesamiento, estado de reconocimiento y disponibilidad.

**Fuera del MVP**: sustitución de SIAF, modificación/corrección de registros, redefinición del clasificador, recaudación, reportes normativos, alertas, predicción, workflows, notificaciones, administrador avanzado de reglas.

## 3. Arquitectura UX

| Ruta propuesta | Pantalla | Elementos | Acción principal |
|---|---|---|---|
| `/resumen` | Resumen ejecutivo | KPIs, filtros, desglose por rubro, acceso a comparativo | Interpretar estado general |
| `/comparativo` | Comparativo de ingresos | Tabla, filtros, mensual/acumulado, diferencias, Excel | Resolver consulta ejecutiva |
| `/explorar` | Explorar ingresos | Breadcrumbs, jerarquía, dimensiones, importes, navegación | Rastrear composición |
| `/actualizar` | Actualizar información | Fuente, periodo, progreso y estado de datos simulados | Preparar datos para consulta |
| Panel contextual | Detalle de cifra | Valor, periodo, ejercicio, filtros, descomposición, procedencia simulada | Entender de dónde sale el importe |

## 4. Flujos end-to-end

**A. Consulta ejecutiva:** entrar a resumen → seleccionar ejercicio/periodo/filtros → leer KPIs → abrir comparativo o detalle.

**B. Comparativo:** abrir comparativo → seleccionar ejercicio, periodo y mensual/acumulado → consultar tabla → revisar diferencias → exportar Excel congruente con los filtros.

**C. Trazabilidad:** pulsar importe → abrir panel de detalle con contexto → navegar rubro/tipo/clase/concepto/subconcepto y delegación/municipio → regresar preservando contexto.

**D. Actualización (simulada):** elegir ejercicio/periodo → activar procesamiento → visualizar estado validando/procesando/disponible/error simulado → volver a consultas.

## 5. Contrato de datos sugerido (solo para prototipo)

Definir entidades desacopladas de componentes:
- `FiscalPeriod`: `fiscalYear`, `month`, `viewMode` (`monthly`/`cumulative`).
- `ClassificationNode`: `id`, `label`, `level` (`rubro|tipo|clase|concepto|subconcepto`), `parentId`, `fiscalYear`.
- `Geography`: `id`, `label`, `kind` (`delegacion|municipio`). No asumir que delegación y municipio sean equivalentes.
- `RevenueFact`: `fiscalYear`, `month`, `classificationId`, `geographyId?`, `amount`, `sourceRecordId?` (ID **sintético** de demostración).
- `EstimateFact`: mismas claves dimensionales aplicables y `amount`, solo si se dispone de un ejemplo validado de granularidad.
- `ComparisonRow`: `classificationId`, `actual`, `estimated`, `priorYear`, `absoluteDifference`, `percentageDifference`, `progressPercentage` más `calculationStatus`.
- `ProcessingRun`: `fiscalYear`, `month`, `sourceLabel`, `status`, `startedAt`, `warnings`.

**Importantísimo:** la estructura real de PIVOT, reglas contables, nivel de granularidad de estimado y jerarquías no están confirmados por la presentación. No usar estos nombres como contrato final de integración.

## 6. Reglas de consistencia y simulación
- Generar un único conjunto de datos sintéticos, reutilizado en todas las vistas y exportaciones.
- El acumulado es la suma de los meses disponibles del ejercicio correspondiente **solo como lógica demostrativa**, con etiqueta de supuesto.
- No inventar reparticiones mensuales oficiales de la Ley estimada. Si la granularidad es desconocida, utilizar estimados sintéticos explícitos o marcar el comparativo como pendiente de validación.
- Las diferencias porcentuales deben tener fórmulas demostrativas documentadas y reemplazables, nunca atribuidas a DGI sin validación.
- Tratar divisiones entre cero como `N/D`, no como cero por ciento.
- No combinar bases incomparables (p. ej. anual vs mensual) sin indicar alcance y correspondencia temporal.
- El total de los importes visibles por desglose debe reconciliar con el nivel superior cuando se muestre como desagregación completa.
- Si falta un periodo o dato, indicar "Sin información"; jamás fabricar valores para llenar huecos silenciosamente.
- Los exportables deben usar las cifras y filtros vigentes, etiquetados como DEMOSTRACIÓN.

## 7. PROMPT MAESTRO — pegar como contexto del proyecto

```text
Actúa como un equipo senior de Product Design, UX Engineering y Frontend Development.

PROYECTO: I-14 — Reportes Ejecutivos de Ingresos, Dirección General de Ingresos (DGI).

OBJETIVO: construir por fases un prototipo web funcional para consultar, comparar y explorar información de ingresos que hoy se obtiene de SIAF/PIVOT y se consolida manualmente en Excel.

NATURALEZA: capa web satélite de consulta/explotación. No sustituye SIAF, no modifica registros contables, no gestiona la recaudación y no reemplaza reportes normativos.

MVP: 1) resumen ejecutivo, 2) comparativo (núcleo principal), 3) exploración jerárquica y detalle de cifras, 4) actualización simulada, 5) exportación Excel.

DIMENSIONES: ejercicio fiscal, periodo, rubro, niveles del clasificador, delegación/municipio. Vistas mensual/acumulado, recaudación, estimado y ejercicio anterior. La disponibilidad exacta de cada combinación se debe validar.

UX: aplicación desktop-first, institucional, sobria y centrada en tareas. Menú lateral, filtros claros, tablas legibles, indicadores, navegación y estados vacíos/error/carga. No priorizar gráficos decorativos sobre cifras consultables.

IMPLEMENTACIÓN: si existe un repositorio, respeta su stack. Si no existe, usa React, TypeScript y Tailwind. Separa UI, tipos, datasets, filtros, cálculo y servicios; construye componentes reutilizables. Sin backend ni autenticación real en esta etapa.

DATOS: estrictamente sintéticos, etiquetados "Datos de demostración". Fuente única para todas las pantallas. Los importes de resumen/comparativo/detalle/exportación deben reconciliar. No inventar catálogos oficiales, fórmulas contables aprobadas ni integraciones productivas.

PROHIBICIONES: no modificar SIAF, no fijar ingesta por CSV/API como arquitectura definitiva, no crear módulos fuera del MVP, no presentar mock data como resultados reales, no inferir reglas de DGI.

METODOLOGÍA: implementar exclusivamente la fase solicitada. Antes de cada fase, describir alcance, archivos a modificar, criterios de aceptación y supuestos. Al terminar, indicar qué funciona, qué es simulado y qué requiere validación. No avanzar automáticamente.

FASES: 1 Shell; 2 Comparativo; 3 Resumen; 4 Exploración; 5 Actualización y validación integral.

PRIMERA INSTRUCCIÓN: inspecciona el repositorio y ejecuta exclusivamente la Fase 1. Antes de escribir código, presenta un plan conciso.
```

## 8. PROMPTS POR FASE

### Fase 1 — Shell y navegación
```text
Implementa exclusivamente la Fase 1 del prototipo I-14.
Construye el layout desktop-first con navegación lateral: Resumen ejecutivo, Comparativo de ingresos, Explorar ingresos y Actualizar información; encabezado institucional, etiqueta visible "Prototipo · Datos de demostración", selector global de ejercicio y periodo, y componentes base para filtros, KPIs, tablas, breadcrumbs, panel lateral y estados vacíos.
Implementa rutas navegables con placeholders significativos; no construyas aún cálculos ni flujos de integración. Los filtros deben persistir entre pantallas mediante estado compartido y ser accesibles por teclado. Si el repositorio trae un design system, úsalo; en caso contrario crea tokens neutrales con azul marino, fondos claros y tipografía legible, evitando imitar una identidad oficial inexistente.
Criterios de aceptación: navegación sin errores, layout coherente, filtros persistentes, estados iniciales claros, responsive básico, sin datos reales ni backend. Entrega resumen de archivos y pendientes. Detente al terminar.
```

### Fase 2 — Modelo sintético y comparativo principal
```text
Implementa exclusivamente la Fase 2 del prototipo I-14, aprovechando el shell existente.
Crea un modelo tipado y un dataset sintético pequeño y coherente para varios meses de dos ejercicios demostrativos, con al menos tres rubros de ejemplo, subniveles y dos localidades sintéticas. Los nombres oficiales, claves y cifras deberán quedar claramente marcados como ejemplos. Reutiliza UNA sola fuente mock para calcular totales y detalles. 
Construye /comparativo con filtros de ejercicio, periodo, rubro y delegación/municipio; selector mensual/acumulado; tabla con concepto, Ley estimada, recaudación actual, ejercicio anterior, diferencias y porcentajes, totales y subtotales. Para fórmulas, implementa funciones puras con definiciones visibles en un archivo `ASSUMPTIONS.md`: son fórmulas de demostración, NO reglas aprobadas de DGI. Maneja división por cero y ausencias con N/D. Al seleccionar un importe, abre panel contextual básico de su registro/agrupación, conservando filtros. Exporta la tabla actualmente filtrada a XLSX si existe una librería adecuada; si no, incorpora una librería estable o explica y propone un fallback CSV explícitamente distinto de Excel, sin renombrar CSV como XLSX.
Criterios de aceptación: filtros efectivos; vista mensual/acumulada consistente; agregaciones que cuadran; exportación con valores visibles; cifras identificadas como sintéticas; sin backend; pruebas unitarias de agregación y cálculos. No desarrolles otras pantallas. Detente.
```

### Fase 3 — Resumen ejecutivo
```text
Implementa exclusivamente la Fase 3 del prototipo I-14.
Construye /resumen CONSUMIENDO EXACTAMENTE EL MISMO dataset y las mismas funciones ya usadas en /comparativo. Presenta cuatro KPI: Ley estimada, recaudación, avance y comparación contra ejercicio anterior. Agrega un resumen por rubro y CTA "Ver comparativo completo". Los filtros globales de ejercicio/periodo/rubro/geografía deben actualizar la vista y conservarse al navegar. Elige representaciones sobrias que prioricen claridad numérica; no agregues indicadores predictivos ni alertas. Al pulsar cifras o rubros, navega al comparativo o abre el detalle respetando el contexto.
Criterios: los totales visibles de resumen coinciden con comparativo; estados sin información; todas las interacciones funcionales; texto y títulos entendibles; sin datos reales. Detente.
```

### Fase 4 — Exploración y trazabilidad
```text
Implementa exclusivamente la Fase 4 del prototipo I-14.
Construye /explorar con navegación jerárquica rubro > tipo > clase > concepto > subconcepto y delegación/municipio como dimensión de filtro o desglose independiente. No asumas una relación fija entre clasificación económica y geografía más allá de la que se haya simulado en el dataset. Incorpora breadcrumbs, botones volver, tabla por nivel y panel lateral de detalle con valor, periodo, ejercicio, dimensiones, comparación y explicación de desagregación (sin atribuir una regla contable no confirmada a DGI). Permite comenzar el recorrido desde una celda del comparativo; regresa a /comparativo conservando filtros, scroll/selección razonablemente.
Criterios: suma de hijos = padre cuando se representa desglose completo; sin doble contabilización; preservación de filtros; recorrido de al menos una cifra desde comparativo hasta subconcepto y localidad; estados de último nivel y sin datos claros. Detente.
```

### Fase 5 — Actualización simulada y prueba integral
```text
Implementa exclusivamente la Fase 5 del prototipo I-14.
Construye /actualizar como una SIMULACIÓN de preparación de información proveniente de SIAF/PIVOT, sin subir ni modificar registros reales y sin dar por definido un mecanismo de integración. Muestra ejercicio, periodo, fuente, botón Procesar información y estados: pendiente, procesando, validando, disponible y error simulado. Muestra comprobaciones representativas de reconocimiento de periodo y clasificador; todas son simuladas y deben estar etiquetadas. Al concluir, permite volver a consultas.
Prueba los flujos completos: (A) resumen → comparativo; (B) comparativo → mensual/acumulado → Excel; (C) comparativo → detalle → exploración → regreso; (D) actualizar → disponibilidad → consulta. Prueba estados sin información, divisiones entre cero, agregaciones, persistencia de filtros, teclado y que ninguna cifra se presente como dato oficial.
Entrega una matriz de aceptación con PASA/FALLA, pendientes de validación de DGI, limitaciones técnicas y supuestos. No agregues módulos fuera de alcance. Detente.
```

## 9. Guion de validación del prototipo
1. "Seleccione el periodo que analizaría normalmente. ¿Qué necesita saber primero?"
2. "¿Dónde consultaría cómo vamos respecto de la Ley estimada?"
3. "¿Cómo compararía este resultado con el mismo periodo del ejercicio anterior?"
4. "Si le cuestionan la cifra de un rubro, ¿cómo explicaría su composición?"
5. "¿El Excel exportado le permite dejar de hacer una parte del trabajo manual actual?"
6. "¿Qué consulta o regla sigue faltando para que esto represente el reporte real?"

Registrar en cada tarea: ¿logró el objetivo?, fricciones, elementos faltantes, reglas por confirmar y trabajo que aún ocurriría fuera de la solución.

## 10. Información pendiente de validación
- **Ya contamos con archivos de referencia**, aunque falta completar su análisis técnico de hojas, campos, columnas, fórmulas y relaciones.
- Confirmar con DGI cuáles partes del archivo comparativo 2026 constituyen la estructura final (columnas, agrupaciones, subtotales y totales).
- Fórmulas exactas: avance, diferencias, porcentajes, acumulados y signos de movimientos.
- Clasificadores por ejercicio y vigencia; relación exacta con delegación/municipio.
- Granularidad y periodicidad de Ley estimada e histórico comparativo.
- Reglas para correcciones, partidas sin dato, ejercicios con clasificadores distintos y datos tardíos.
- Quién actualiza/consulta y qué permisos realmente requiere la operación.
- Integración y disponibilidad de fuente, decisión reservada a Tecnología.

**Resultado esperado:** prototipo navegable y coherente capaz de demostrar una consulta completa, sin presentar supuestos como requerimientos aprobados ni comprometer arquitectura productiva.


## 11. Anexo V0.2 — Paquete documental recibido y transición a Fase 2

**Archivos entregados (nombres originales):**
1. `COMPARATIVO 2026 EJEMPLO.xlsx` — referencia para las columnas, agrupaciones y modalidades de reporte que deben modelarse en el comparativo web.
2. `DGI_CAT_003_ELEMENTOS_COMPONENTES_RUBROS.xlsx` — referencia para los clasificadores, códigos, relaciones y denominaciones; verificar estructura antes de implementarlos.
3. `DGI_PIVOT_Movimientos_Ingresos 01 AL 31 DE JULIO 2025.xlsx` — referencia de la estructura de datos de origen; NO confundir el periodo 2025 del PIVOT con los datos del comparativo de ejemplo 2026.
4. `OF. 1155 Iniciativa I-14.pdf` — insumo de alcance y contexto institucional, no especificación técnica de integración.

**Precaución:** la existencia de estos archivos no valida automáticamente el mapeo PIVOT → concepto ejecutivo, las fórmulas, tratamiento de signos, periodo acumulado, correspondencia de clasificadores ni la granularidad del estimado. Hasta verificarlo, utilizar datos sintéticos y reglas etiquetadas como demostrativas.

### Instrucción previa a Fase 2 — reconocer fuentes, sin reconstruir Fase 1

```text
Continúa el prototipo existente de I-14. La Fase 1 ya está en ejecución/construida: NO rehagas el layout, las rutas ni los componentes, salvo que detectes una incompatibilidad justificada.

Tenemos nuevos documentos de referencia:
- COMPARATIVO 2026 EJEMPLO.xlsx
- DGI_CAT_003_ELEMENTOS_COMPONENTES_RUBROS.xlsx
- DGI_PIVOT_Movimientos_Ingresos 01 AL 31 DE JULIO 2025.xlsx
- OF. 1155 Iniciativa I-14.pdf

ANTES de implementar Fase 2:
1. Inspecciona y describe hojas, encabezados, rangos, jerarquías, tablas, fórmulas y ejemplos relevantes del comparativo; identifica vista mensual y acumulada cuando correspondan.
2. Identifica campos reales presentes en el PIVOT y la composición del catálogo, sin asumir que sus denominaciones coinciden exactamente con el comparativo.
3. Construye una MATRIZ DE MAPEO con: campo visible en pantalla | hoja/campo de referencia | filtro | agrupación | fórmula observada o simulada | estado de validación | observaciones.
4. Separa explícitamente: A) observado en archivo, B) inferido para prototipo, C) pendiente de validación con DGI.
5. Define un dataset sintético basado en estructuras y nombres verificables, con importes ficticios y coherencia entre mensual, acumulado, totales, comparativo y desglose. No muestres datos reales o sensibles en el prototipo.
6. NO implementes ingestión real ni corrijas silenciosamente diferencias entre archivos de distinto ejercicio.
7. Presenta primero la matriz y el plan de Fase 2. Espera validación antes de programar.

Objetivo de Fase 2: reproducir funcionalmente el comparativo ejecutivo actual, no crear una tabla financiera genérica.
```

### Impacto por fase
- **Fase 1:** sin cambios obligatorios.
- **Fase 2:** ajustar estructura real de comparativo, nombres de columnas y matriz de cálculo; máxima prioridad.
- **Fase 3:** derivar KPI exclusivamente de los mismos datos y reglas que Fase 2.
- **Fase 4:** respetar los clasificadores y granularidad observados, sin inventar relaciones entre dimensiones.
- **Fase 5:** simular actualización de información de acuerdo con los tipos de fuentes revisados, sin cerrar arquitectura técnica.

**Nota:** Esta V0.2 agrega las fuentes como referencias y un protocolo de análisis; no afirma todavía que todas las fórmulas del Excel hayan sido auditadas o aprobadas por el área operativa.
