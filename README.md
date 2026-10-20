# I-14 · Reportes Ejecutivos de Ingresos

Prototipo web por fases para consultar, comparar y explorar información de ingresos (DGI). **Datos de demostración**: no es un sistema productivo ni sustituye a SIAF.

```bash
pnpm install
pnpm dev        # http://localhost:5173 → /resumen · catálogo visual en /ui-kit
pnpm build
pnpm test        # unitarias
pnpm test:e2e    # navegador (5 fases); requiere Chrome o `npx playwright install chromium`
```

- Especificación: `I14_guia_prototipado_por_fases_v0.2.md`
- Reglas para desarrollar: `CLAUDE.md` · Design system: `DESIGN_SYSTEM.md` · Supuestos: `ASSUMPTIONS.md`
- Análisis de fuentes: `docs/F2_analisis_fuentes_y_plan.md` · Matriz de aceptación: `docs/F5_matriz_aceptacion.md`
