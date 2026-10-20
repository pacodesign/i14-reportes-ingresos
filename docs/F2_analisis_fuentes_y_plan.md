# I-14 · Fase 2 — Análisis de fuentes, matriz de mapeo y plan

> Entregable previo a la Fase 2 (guía v0.2 §11). **Estado: plan validado por el responsable (2026-10-19) e implementado.** S-11 se resolvió con la propuesta (recaudación hasta el último mes con dato + N/D). Pendiente: validación de DGI de las preguntas del §7.
> Fecha: 2026-10-19. Archivos analizados en `Iniciativa 14 /Documentción Compartida/`. Este documento describe **estructura**; no reproduce importes reales.

Convención de estado: **A** = observado en archivo · **B** = inferido para el prototipo · **C** = pendiente de validar con DGI.

---

## 1. Inventario de fuentes

| Archivo | Qué es | Hallazgos principales |
|---|---|---|
| `OF. 1155 Iniciativa I-14.pdf` | Oficio SAFIN03/TES/DGI/1155/2026 (10 sep 2026), **SAFIN · Gobierno del Estado de Campeche**, DGI. | Anuncia **6** documentos; recibimos 4. **Faltan:** PIVOT julio **2026**, PowerPoint "Presentación Básica del Clasificador por Rubros de Ingresos" y Word **"Guía Básica para el llenado del Reporte"** (criterios del reporte). El reporte requerido es un "Reporte Ejecutivo Comparativo de los Ingresos Presupuestarios Recaudados Mensualmente" con comparativos REC 2026/REC 2025 y REC 2026/LI 2026. |
| `COMPARATIVO 2026 EJEMPLO.xlsx` | Libro del reporte actual: 32 hojas (25 visibles). | Ver §2. |
| `DGI_CAT_003_ELEMENTOS_COMPONENTES_RUBROS.xlsx` | Catálogo de elementos del clasificador por rubros (SIAF). Una hoja, 4,270 filas, celdas combinadas (formato de reporte). | Ver §3. |
| `DGI_PIVOT_Movimientos_Ingresos 01 AL 31 DE JULIO 2025.xlsx` | Tabla dinámica sobre un **modelo de datos Power Pivot** (22 MB en `xl/model`). Filtros: CuentaIngreso = "5 Ley de Ingresos Recaudada", TipoMovimiento = ABONO. | Ver §4. Los registros crudos están en formato VertiPaq; sin Excel solo se leen los metadatos y la tabla dinámica resumida. |

## 2. Comparativo 2026 (estructura observada)

### 2.1 Hojas

| Grupo | Hojas | Uso |
|---|---|---|
| Fuentes de columnas | `RECAUDADO25` (recaudado 2025, ene–dic + total, emitida por Dir. Gral. de Contabilidad Gubernamental) · `LI26` (Ley de Ingresos **estimada 2026 calendarizada por mes** + total; enlazada a un libro externo `CALENDARIO`, con fila de control contra `ANALITICO`) | Columnas B y C del reporte |
| Reporte **mensual** | `ENE` … `DIC` (12) | Un mes |
| Reporte **acumulado** | `ENE-FEB` … `ENE-DIC` (11) | Enero → mes |
| Ocultas de apoyo | `RECAUDADO 2024`, `LeyIng 2025`, `CONVENIOS`, `INCENTIVOS`, `EXCEDENTE ENE`, `CIERRE 24,LI25 CIERRE EST25`, `ResumenMAY` | Referencias y cierres previos |

### 2.2 Columnas del reporte (hojas mensuales y acumuladas)

| Col. | Encabezado literal | Fórmula observada (A) |
|---|---|---|
| A | CONCEPTO | Texto (jerarquía por posición de fila y negritas) |
| B | INGRESOS RECAUDADOS 2025 | Mensual: `RECAUDADO25!<mes>`. Acumulado: `SUM(RECAUDADO25!ene:mes)` |
| C | INGRESOS ESTIMADOS 2026 | Mensual: `LI26!<mes>`. Acumulado: `MES!C + ENE-(mes-1)!C` (encadenado) |
| D | INGRESOS RECAUDADOS 2026 | Mensual: **captura manual** (valores escritos en hojas de detalle). Acumulado: encadenado como C |
| E | AMPLIACIONES / REDUCCIONES PRESUPUESTALES REC 2026/REC 2025 | `D − B` |
| F | % | `D / B × 100 − 100` |
| G | AMPLIACIONES / REDUCCIONES PRESUPUESTALES REC 2026/LI 2026 | `D − C` |
| H | % | `D / C × 100 − 100` |

Subtotales y totales: `SUM` o suma explícita de hijas en B, C, D, E y G; los % se recalculan sobre los subtotales (no se suman).

### 2.3 Jerarquía de conceptos (filas 9–145, ≈137 filas)

```
TOTAL DE INGRESOS PRESUPUESTARIOS RECAUDADOS
├─ INGRESOS DE FUENTES LOCALES
│  ├─ IMPUESTOS → tipo (p. ej. Impuestos sobre los ingresos) → clase (p. ej. Sobre servicios de hospedaje)
│  ├─ DERECHOS → tipo → clase → (algunas sublíneas propias, p. ej. Poder Judicial: Secretarías / Placas…)
│  ├─ PRODUCTOS → tipo → clase
│  └─ APROVECHAMIENTOS → tipo → clase
├─ TOTAL PARTICIPACIONES, APORTACIONES, CONVENIOS, INCENTIVOS … Y FONDOS DISTINTOS
│  ├─ PARTICIPACIONES · APORTACIONES (FONE, FASSA, FAIS, FAM…) · CONVENIOS · INCENTIVOS … · FONDOS DISTINTOS DE APORTACIONES
└─ FINANCIAMIENTOS
```

Las filas hoja del reporte están en su mayoría a nivel **clase** del clasificador (nivel 3); hay agrupaciones ejecutivas que **no existen en el CRI** ("Ingresos de fuentes locales", "Total participaciones…") y sublíneas propias del reporte.

### 2.4 Anomalías detectadas (C — confirmar con DGI; el prototipo **no** las replica ni las corrige en silencio)

1. **Meses sin captura cuentan como 0**: SEP–DIC tienen D vacío → F y H = −100 %. El acumulado ENE-SEP compara estimado de 9 meses contra recaudación de ~7½ meses (AGO parcial: 30 de ~71 filas capturadas). → Mezcla de bases incomparables (guía §6).
2. **Año anterior mezclado**: 14 filas toman la columna B de `RECAUDADO 2024` en lugar de `RECAUDADO25` (filas 30, 54–56, 68, 78–79, 84–86, 96, 121, 126, 140).
3. **Fuente duplicada**: filas 71 (Multas) y 72 (Indemnizaciones) apuntan a la misma celda `RECAUDADO25!J74`.
4. **Desalineación**: fila 36 toma B de `RECAUDADO25` fila 36 y C de `LI26` fila 37; su concepto viene de un libro externo (`[21]RECAUDADO`).
5. **41 porcentajes fijados a 0** a mano (p. ej. F24, H26) para evitar divisiones entre cero.
6. Los cruces entre hojas son **por posición de fila** (desfases distintos en `LI26`, `RECAUDADO25` y hojas de mes): frágil ante altas/bajas de conceptos.
7. Fila de control (148–149) compara contra `RECAUDADO 2024` con un total escrito a mano.
8. Encabezados institucionales distintos entre hojas ("Secretaría de Administración y Finanzas" vs "…Finanzas y Planeación").

## 3. Catálogo DGI_CAT_003 (estructura observada)

- Elementos con prefijo y código: `{CI}` Clasificación general (4) · `{TI}` Tipo de ingreso económico (4) · `{TF}` Fuente de origen (3) · `{FE}` Tipo de fuente (7) · `{RUBRO}` (14) · `{TIPO}` (60) · `{CLASE}` (84) · `{CONCEPTO}` (471) · `{SUBCONCEPTO}` (932). **(A)**
- Cada elemento declara su "característica universal" (alias `CL01…CL10`, `IN0xx`) y su **nivel** 1–5. Presupuestario y no presupuestario conviven. **(A)**
- Los códigos son **relativos al padre** (TIPO "1" existe en cada rubro). El catálogo **no trae explícita la relación padre-hijo**. **(A)** La relación se obtiene de la clave compuesta del PIVOT (§4). **(B)**

## 4. PIVOT de movimientos (estructura observada)

**Modelo estrella (A)** — tablas y columnas del modelo de datos:

| Tabla | Columnas |
|---|---|
| `MovimientoIngresos` (hechos) | MovimientoID, TransaccionGUID, RubroID, CuentaIngresoID, DelegacionID, TipoPersonaID, **Importe**, **TipoMovimiento** (ABONO/CARGO), **FechaAfectacion** (+ mes, índice de meses), FechaOperacion, FechaCreacion, Referencia, ConvenioPrograma, banderas B* de fondo (RecursosLibreDisposicion, RecursosEtiquetados, ImpuestoPredialMunicipios, …) |
| `Rubros` | RubroID, **ClaveRubro**, Rubro |
| `CuentasIngresos` | CuentaIngresoID, ClaveCuentaIngreso, CuentaIngreso, Naturaleza — momentos: 1 Estimada · 2 Por ejecutar · 3 Modificaciones · 4 Devengada · **5 Recaudada** · 6 Registro no presupuestario · 7 Cobros no presupuestarios |
| `Delegaciones` | DelegacionID, ClaveDelegacion, Delegacion, Abreviatura |
| `TiposPersonas` | Física / Moral |

- **ClaveRubro** de 9 segmentos `CI.TI.TF.FE.RUBRO.TIPO.CLASE.CONCEPTO.SUBCONCEPTO` (p. ej. `1.1.1.1.1.1.01.01.00`). **(A, segmentación inferida B)**
- **Conciliación verificada (A):** el total del PIVOT de julio 2025 (Recaudada, ABONO) **coincide al centavo** con `RECAUDADO25` julio, y a nivel `RUBRO.TIPO.CLASE` coinciden las filas probadas (libros, hospedaje, nóminas `1.5.01`, recargos). El total incluye importes con CI = 3 (créditos fiscales año en curso). **(C: ¿deben incluirse?)**
- **Delegación** es una dimensión del origen (oficinas), **no municipio**; el comparativo actual **no** la usa. **(A)**
- Tratamiento de CARGOS (signos) no observable: la tabla dinámica filtra solo ABONO. **(C)**

---

## 5. Matriz de mapeo

| Campo visible en pantalla | Hoja / campo de referencia | Filtro | Agrupación | Fórmula (observada o simulada) | Estado | Observaciones |
|---|---|---|---|---|---|---|
| Concepto | Comparativo col. A; PIVOT `Rubros.Rubro`; CAT_003 nombres | Rubro | Jerarquía ejecutiva (§2.3) sobre RUBRO › TIPO › CLASE | — | A / B | Jerarquía ejecutiva = agrupación propia del reporte; mapeo concepto → claves CRI inferido |
| Clave (detalle) | PIVOT `ClaveRubro` (9 segmentos) | — | — | — | A (formato) / B (uso) | En el prototipo, claves **sintéticas con el mismo formato** |
| Ingresos recaudados {año−1} | `RECAUDADO25` (mes) ← PIVOT CuentaIngreso 5, ABONO, FechaAfectacion | Ejercicio−1, mes | Por concepto | Mensual: mes; Acumulado: Σ ene..mes | A | Prototipo: Σ de hechos sintéticos del año anterior |
| Ingresos estimados {año} | `LI26` (calendario mensual) | Ejercicio, mes | Por concepto | Mensual: mes; Acumulado: Σ ene..mes | A (existe calendario) / C (origen `CALENDARIO`) | Estimado **mensual sintético** explícito, etiquetado |
| Ingresos recaudados {año} | Hojas de mes col. D (captura manual) ← PIVOT | Ejercicio, mes | Por concepto | Mensual: mes; Acumulado: Σ ene..mes | A / C | Mes sin dato → **"Sin información"** (no 0) |
| Ampliaciones/reducciones REC/REC (dif.) | col. E | — | Recalculada en subtotales | `REC − REC ant` | A | Etiqueta literal + ayuda "Diferencia" |
| % REC/REC | col. F | — | Recalculada (no sumada) | `REC / REC ant × 100 − 100`; divisor 0 → **N/D** | A (fórmula) / B (N/D) | El Excel fija 0 a mano |
| Ampliaciones/reducciones REC/LI (dif.) | col. G | — | Recalculada | `REC − LI` | A | |
| % REC/LI | col. H | — | Recalculada | `REC / LI × 100 − 100`; divisor 0 → **N/D** | A / B | |
| Vista Mensual / Acumulado | Hojas `MES` vs `ENE-MES` | Periodo | — | Acumulado = Σ ene..mes del mismo ejercicio | A | Si falta recaudación de algún mes del rango → **parcial** (§6, S-11) |
| Subtotales y totales | Filas SUM del comparativo | — | Suma de hijas (B, C, D); E/G recalculadas; % recalculados | Σ hijas | A | Reconciliación probada en tests |
| Delegación | PIVOT `Delegaciones` | Delegación | Filtro (no columna) | Σ hechos de la delegación | A (existe) / C (uso en reporte) | El comparativo actual no la usa; dos delegaciones sintéticas |
| Municipio | — | — | — | — | C | No aparece en ninguna fuente analizada |
| Detalle de cifra | PIVOT `MovimientoIngresos` | Todos los vigentes | Hijas del concepto | Composición = Σ hijas = valor | B | Procedencia: IDs sintéticos de movimiento |
| Exportar Excel | Formato del comparativo (encabezados, columnas B–H) | Vigentes | Igual que pantalla | Mismas cifras visibles | B | Marca **DEMOSTRACIÓN**; XLSX real |

---

## 6. Plan de la Fase 2 (propuesta)

### Alcance
Reproducir **funcionalmente el comparativo ejecutivo**: misma jerarquía (versión reducida), mismas 8 columnas y fórmulas observadas, vistas mensual y acumulada, filtros (ejercicio, periodo, rubro, delegación), panel de detalle de cifra y exportación XLSX. Sin otras pantallas.

### Dataset sintético
- **Estructura verificable**: jerarquía ejecutiva real reducida — Fuentes locales (Impuestos, Derechos, Aprovechamientos) y Participaciones/Aportaciones (Participaciones, Aportaciones) con tipos y clases con **nombres del CRI público** y claves de **formato real pero valores sintéticos**. Todo con `mock: true`.
- **Hechos** a nivel subconcepto × mes × delegación sintética (2) × momento (estimado / recaudado), con `sourceRecordId` sintético. Generados con una semilla fija (reproducible), importes ficticios.
- **Ejercicios**: 2025 completo (ene–dic) y 2026 con estimado calendarizado de 12 meses y recaudación **ene–jul**, reproduciendo el caso real de meses sin captura.
- Incluye a propósito: un concepto sin año anterior (→ N/D), uno con estimado 0 (→ N/D) y un mes sin recaudación (→ "Sin información").

### Arquitectura
```
src/features/ingresos/
  model/types.ts            ClassificationNode, ReportLine, RevenueFact, EstimateFact, ComparisonRow (guía §5)
  model/calc.ts             funciones puras: diff, variationPct (N/D), sumarizar, acumulado, estado de cálculo
  model/comparativo.ts      buildComparativo(dataset, filtros, vista) → filas con subtotales/totales
  model/format.ts           moneda (MXN), %, N/D, "Sin información"
  data/structure.ts         jerarquía ejecutiva + clasificador sintético
  data/dataset.ts           hechos sintéticos (fuente ÚNICA para todas las vistas)
  export/exportXlsx.ts      exportación (carga diferida)
  components/ComparativoTable.tsx · CifraDetailPanel.tsx · ComparativoFilters.tsx
  model/*.test.ts           Vitest: agregación, acumulados, N/D, reconciliación hijos = padre, filtros
```
- Filtros globales: se activan **Rubro** y **Delegación** en `GlobalFilterBar`; la vista mensual/acumulado pasa a la URL (`?vista=`).
- `DataTable` gana **celdas accionables** (botón por importe → abre `SidePanel`) y filas colapsables por nivel.
- Columnas en el **orden y nombres del Excel**, con años dinámicos (`Ingresos recaudados 2025`…).
- Exportación: **ExcelJS** (XLSX real con formato numérico, negritas en subtotales y encabezado "DEMOSTRACIÓN"), cargado bajo demanda. No se renombra CSV como XLSX.
- Pruebas unitarias con **Vitest** (`pnpm test`).

### Criterios de aceptación
1. Filtros efectivos (ejercicio, periodo, rubro, delegación) y conservados en URL.
2. Mensual vs acumulado consistentes: acumulado = Σ mensuales (test).
3. Subtotales = Σ hijas en B, C, D; diferencias y % recalculados (test).
4. División entre cero → N/D; mes sin dato → "Sin información"; acumulado con meses faltantes → aviso de parcialidad.
5. Clic en un importe → panel con valor, periodo, filtros, fórmula aplicada, composición (Σ hijas = valor) y procedencia sintética.
6. XLSX exportado con exactamente las cifras y filtros visibles, marcado DEMOSTRACIÓN.
7. Cifras identificadas como sintéticas; axe sin violaciones; 360 px sin scroll de página.
8. `pnpm typecheck`, `pnpm test`, `pnpm build` en verde.

### Supuestos nuevos (se agregarán a `ASSUMPTIONS.md`)
- S-08 Jerarquía ejecutiva reducida y nombres del CRI público; claves sintéticas con formato real.
- S-09 % = variación (`a/b×100−100`) tal como el Excel; "avance" (`REC/LI×100`) queda para la Fase 3.
- S-10 Divisor 0 → N/D (el Excel fija 0).
- S-11 Acumulado con algún mes sin recaudación del año actual → cifras hasta el último mes con dato + aviso "parcial"; % de comparación en N/D. *(Variante alternativa: comparar todas las bases solo hasta el último mes con dato.)*
- S-12 Delegación como filtro (dimensión del PIVOT); municipio no se modela.
- S-13 Se incluyen solo ingresos presupuestarios (CI = 1) en el sintético; inclusión de créditos fiscales (CI = 3) pendiente.

## 7. Preguntas para DGI / responsable

1. ¿Pueden enviar los 3 documentos faltantes del oficio, en especial la **Guía Básica para el llenado del Reporte**?
2. ¿Las anomalías de §2.4 son intencionales (p. ej. año anterior desde 2024 en ciertas filas)?
3. ¿Cómo debe verse un mes sin captura y el acumulado parcial (S-11)?
4. ¿Delegación es una dimensión requerida en el reporte ejecutivo? ¿Existe desglose por municipio en alguna fuente?
5. ¿Se incluyen los créditos fiscales (CI = 3) en el total recaudado?
6. ¿Tratamiento de CARGOS (cancelaciones/devoluciones) en la recaudación?
