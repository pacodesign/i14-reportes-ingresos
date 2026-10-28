import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';
import { buildDataset, dataset as ds } from '../data/dataset';
import { geographies, rubroLines } from '../data/structure';
import { buildWorkbook, toExportTable } from '../export/exportXlsx';
import { toCents } from './calc';
import { buildComparativo, DETAIL_LEVELS, findLine, leavesOf, reportTree, selectLevels } from './comparativo';
import { cellDetail } from './detail';
import { buildExploration } from './explorar';
import type { ComparativoQuery, ComparisonRow, ReportLine } from './types';

const q = (over: Partial<ComparativoQuery> = {}): ComparativoQuery => ({ fiscalYear: 2026, month: 7, viewMode: 'cumulative', ...over });
const byId = (rows: ComparisonRow[]) => new Map(rows.map((r) => [r.lineId, r]));
const v = (c: { value: number | null }) => c.value;
const sumFacts = (pred: (f: (typeof ds.revenue)[number]) => boolean) => toCents(ds.revenue.filter(pred).reduce((a, f) => a + f.amount, 0));

function eachParent(line: ReportLine, fn: (l: ReportLine) => void) {
  if (line.children?.length) { fn(line); line.children.forEach((c) => eachParent(c, fn)); }
}

describe('dataset sintético', () => {
  it('es la fuente única y está marcado como demostración', () => {
    expect(ds.mock).toBe(true);
    expect(ds.classification.every((n) => n.mock)).toBe(true);
    expect(ds.geographies.every((g) => g.mock)).toBe(true);
  });
  it('tiene al menos tres rubros, subniveles y los 13 municipios de Campeche', () => {
    expect(rubroLines().length).toBeGreaterThanOrEqual(3);
    expect(ds.classification.some((n) => n.level === 'subconcepto')).toBe(true);
    expect(geographies.length).toBe(13);
  });
  it('las claves completas tienen 9 segmentos (formato observado del PIVOT)', () => {
    expect(ds.classification.every((n) => n.fullKey.split('.').length === 9)).toBe(true);
  });
  it('es reproducible (semilla fija)', () => {
    expect(buildDataset()).toEqual(ds);
  });
});

describe('agregación y reconciliación', () => {
  for (const viewMode of ['monthly', 'cumulative'] as const) {
    it(`subtotal = Σ hijas en las tres medidas (${viewMode})`, () => {
      const rows = byId(buildComparativo(ds, q({ viewMode })).rows);
      eachParent(ds.structure, (line) => {
        for (const m of ['priorYear', 'estimated', 'actual'] as const) {
          const kids = line.children!.map((c) => v(rows.get(c.id)![m])).filter((x): x is number => x !== null);
          expect(v(rows.get(line.id)![m])).toBeCloseTo(toCents(kids.reduce((a, b) => a + b, 0)), 2);
        }
      });
    });
  }

  it('el total del reporte = Σ de todos los movimientos del periodo (sin doble conteo)', () => {
    const total = buildComparativo(ds, q()).rows[0];
    expect(v(total.actual)).toBeCloseTo(sumFacts((f) => f.fiscalYear === 2026 && f.month <= 7), 2);
    expect(v(total.priorYear)).toBeCloseTo(sumFacts((f) => f.fiscalYear === 2025 && f.month <= 7), 2);
  });

  it('cada hoja agrega exactamente sus subconceptos', () => {
    const rows = byId(buildComparativo(ds, q({ viewMode: 'monthly', month: 3 })).rows);
    for (const leaf of leavesOf(ds.structure)) {
      const expected = sumFacts((f) => f.fiscalYear === 2026 && f.month === 3 && f.classificationId.startsWith(`${leaf.classificationPrefix}.`));
      expect(v(rows.get(leaf.id)!.actual)).toBeCloseTo(expected, 2);
    }
  });

  it('acumulado = Σ de los mensuales del mismo ejercicio', () => {
    const cum = byId(buildComparativo(ds, q({ month: 6 })).rows);
    const monthly = [1, 2, 3, 4, 5, 6].map((m) => byId(buildComparativo(ds, q({ month: m, viewMode: 'monthly' })).rows));
    for (const [id, row] of cum) {
      for (const m of ['priorYear', 'estimated', 'actual'] as const) {
        const parts = monthly.map((mm) => v(mm.get(id)![m])).filter((x): x is number => x !== null);
        if (v(row[m]) === null) expect(parts.length).toBe(0);
        else expect(v(row[m])).toBeCloseTo(toCents(parts.reduce((a, b) => a + b, 0)), 2);
      }
    }
  });

  it('diferencias y % se recalculan sobre el subtotal (no se suman)', () => {
    const total = buildComparativo(ds, q()).rows[0];
    expect(v(total.diffPrior)).toBeCloseTo(v(total.actual)! - v(total.priorYear)!, 2);
    expect(v(total.pctEstimate)).toBeCloseTo((v(total.actual)! / v(total.estimated)!) * 100 - 100, 8);
  });
});

describe('concepto y subconcepto en el comparativo', () => {
  it('cada clase = Σ conceptos y cada concepto = Σ subconceptos, en las tres medidas', () => {
    const tree = reportTree(ds);
    const rows = byId(buildComparativo(ds, q()).rows);
    let checked = 0;
    eachParent(tree, (line) => {
      if (line.kind !== 'clase' && line.kind !== 'concepto') return;
      for (const m of ['priorYear', 'estimated', 'actual'] as const) {
        const kids = line.children!.map((c) => v(rows.get(c.id)![m])).filter((x): x is number => x !== null);
        if (kids.length) expect(v(rows.get(line.id)![m])).toBeCloseTo(toCents(kids.reduce((a, b) => a + b, 0)), 2);
      }
      checked++;
    });
    expect(checked).toBeGreaterThan(20);
  });

  it('las filas incluyen conceptos y subconceptos bajo su clase, con mayor profundidad', () => {
    const rows = buildComparativo(ds, q()).rows;
    const i = rows.findIndex((r) => r.lineId === 'l-1.1.02');
    expect(rows[i + 1].kind).toBe('concepto');
    expect(rows[i + 2].kind).toBe('subconcepto');
    expect(rows[i + 2].depth).toBe(rows[i].depth + 2);
  });
});

describe('niveles de detalle (selección múltiple)', () => {
  it('muestra solo los niveles elegidos (más total y grupos) y recalcula la sangría', () => {
    const rows = buildComparativo(ds, q()).rows;
    const sel = selectLevels(rows, ['rubro', 'concepto']);
    expect(new Set(sel.map((r) => r.kind))).toEqual(new Set(['total', 'grupo', 'rubro', 'concepto']));
    const concepto = sel.find((r) => r.kind === 'concepto')!;
    expect(concepto.depth).toBe(3); // total › grupo › rubro › concepto (tipo y clase ocultos)
    expect(selectLevels(rows, []).every((r) => r.kind === 'total' || r.kind === 'grupo')).toBe(true);
    expect(selectLevels(rows, DETAIL_LEVELS)).toHaveLength(rows.length);
  });
});

describe('varios municipios', () => {
  it('filtrar por dos municipios = suma de cada uno', () => {
    const [a, b] = geographies;
    const one = (ids: string[]) => v(buildComparativo(ds, q({ geographyIds: ids })).rows[0].actual)!;
    expect(one([a.id, b.id])).toBeCloseTo(one([a.id]) + one([b.id]), 2);
  });
  it('desglose por municipio: solo los elegidos, sin «Sin municipio asignado», y su suma = total = comparativo', () => {
    const sel = q({ geographyIds: ['mun-carmen', 'mun-escarcega'] });
    const ex = buildExploration(ds, { ...sel, nodeId: null, breakdown: 'municipio' });
    expect(ex.rows.map((r) => r.id)).toEqual(['mun-carmen', 'mun-escarcega']);
    expect(toCents(ex.rows.reduce((acc, r) => acc + v(r.actual)!, 0))).toBe(v(ex.total.actual));
    expect(v(ex.total.actual)).toBe(v(buildComparativo(ds, sel).rows[0].actual));
  });
  it('«Todos» (sin filtro) ≠ marcar los 13: Todos incluye lo que no tiene municipio y la Ley estimada', () => {
    const all = buildComparativo(ds, q()).rows[0];
    const thirteen = buildComparativo(ds, q({ geographyIds: geographies.map((g) => g.id) })).rows[0];
    expect(v(all.actual)!).toBeGreaterThan(v(thirteen.actual)!);
    expect(thirteen.estimated.reason).toBe('no-aplica-municipio');
    const ex = buildExploration(ds, { ...q(), nodeId: null, breakdown: 'municipio' });
    expect(ex.rows.at(-1)!.kind).toBe('sin-municipio');
    expect(toCents(ex.rows.reduce((acc, r) => acc + (v(r.actual) ?? 0), 0))).toBe(v(all.actual));
  });
});

describe('rango personalizado (marzo–junio)', () => {
  const range = q({ viewMode: 'range', startMonth: 3, month: 6 });

  it('rango = Σ de los meses del rango, en las tres medidas', () => {
    const r = byId(buildComparativo(ds, range).rows);
    const monthly = [3, 4, 5, 6].map((m) => byId(buildComparativo(ds, q({ month: m, viewMode: 'monthly' })).rows));
    for (const [id, row] of r) {
      for (const m of ['priorYear', 'estimated', 'actual'] as const) {
        const parts = monthly.map((mm) => v(mm.get(id)![m])).filter((x): x is number => x !== null);
        if (v(row[m]) !== null) expect(v(row[m])).toBeCloseTo(toCents(parts.reduce((a, b) => a + b, 0)), 2);
      }
    }
  });

  it('rango = acumulado a junio − acumulado a febrero', () => {
    const total = (qq: ReturnType<typeof q>) => v(buildComparativo(ds, qq).rows[0].actual)!;
    expect(total(range)).toBeCloseTo(total(q({ month: 6 })) - total(q({ month: 2 })), 2);
  });

  it('rango con meses sin captura (junio–septiembre) → parcial, recaudación hasta julio', () => {
    const c = buildComparativo(ds, q({ viewMode: 'range', startMonth: 6, month: 9 }));
    expect(c.months).toEqual([6, 7, 8, 9]);
    expect(c.isPartial).toBe(true);
    expect(c.revenueThroughMonth).toBe(7);
    expect(c.rows[0].pctEstimate).toEqual({ value: null, reason: 'periodo-parcial' });
  });

  it('rango completamente sin captura (agosto–octubre) → sin información', () => {
    expect(buildComparativo(ds, q({ viewMode: 'range', startMonth: 8, month: 10 })).rows[0].actual).toEqual({ value: null, reason: 'sin-informacion' });
  });

  it('la exportación nombra la hoja con el rango', () => {
    const t = toExportTable({ comparativo: buildComparativo(ds, range), rows: buildComparativo(ds, range).rows, filters: [], generatedAt: new Date(2026, 9, 28) });
    expect(t.sheetName).toBe('MAR-JUN 2026 DEMO');
    expect(t.title).toMatch(/Marzo–junio de 2026/);
  });
});

describe('ausencias y casos de borde', () => {
  it('mes sin recaudación capturada → "sin información" y comparaciones no determinables', () => {
    const total = buildComparativo(ds, q({ month: 9, viewMode: 'monthly' })).rows[0];
    expect(total.actual).toEqual({ value: null, reason: 'sin-informacion' });
    expect(total.pctPrior.value).toBeNull();
    expect(v(total.estimated)).not.toBeNull(); // el estimado sí existe (calendarizado)
    expect(total.calculationStatus).toBe('sin-informacion');
  });

  it('acumulado con meses faltantes → parcial: recaudación hasta el último mes, % en N/D (S-11)', () => {
    const comp = buildComparativo(ds, q({ month: 9 }));
    expect(comp.isPartial).toBe(true);
    expect(comp.revenueThroughMonth).toBe(7);
    const total = comp.rows[0];
    expect(v(total.actual)).toBeCloseTo(sumFacts((f) => f.fiscalYear === 2026 && f.month <= 7), 2);
    expect(total.pctEstimate).toEqual({ value: null, reason: 'periodo-parcial' });
    expect(total.calculationStatus).toBe('parcial');
  });

  it('estimado cero → % contra estimado N/D (no 0 %)', () => {
    const r = byId(buildComparativo(ds, q()).rows).get('l-6.1.09')!;
    expect(v(r.estimated)).toBe(0);
    expect(r.pctEstimate).toEqual({ value: null, reason: 'division-entre-cero' });
  });

  it('concepto sin ejercicio anterior → sin información y % N/D', () => {
    const r = byId(buildComparativo(ds, q()).rows).get('l-1.3.01')!;
    expect(r.priorYear).toEqual({ value: null, reason: 'sin-informacion' });
    expect(r.pctPrior.value).toBeNull();
  });

  it('ejercicio sin año anterior en el dataset (2025) → toda la columna sin información', () => {
    const comp = buildComparativo(ds, q({ fiscalYear: 2025, month: 12 }));
    expect(comp.priorYearAvailable).toBe(false);
    expect(comp.rows.every((r) => r.priorYear.value === null)).toBe(true);
  });
});

describe('filtros', () => {
  it('rubro: la raíz es el rubro y cuadra con la misma línea sin filtro', () => {
    const all = byId(buildComparativo(ds, q()).rows);
    for (const rubro of rubroLines()) {
      const comp = buildComparativo(ds, q({ rubroId: rubro.id }));
      expect(comp.rows[0].lineId).toBe(rubro.id);
      expect(comp.rows[0].actual).toEqual(all.get(rubro.id)!.actual);
    }
  });

  it('municipio: Σ municipios = total local; estimado y federales no aplican', () => {
    const locales = byId(buildComparativo(ds, q()).rows).get('g-locales')!;
    const perGeo = geographies.map((g) => byId(buildComparativo(ds, q({ geographyIds: [g.id] })).rows));
    const sum = perGeo.reduce((a, rows) => a + v(rows.get('g-locales')!.actual)!, 0);
    expect(sum).toBeCloseTo(v(locales.actual)!, 2);
    expect(perGeo[0].get('total')!.estimated).toEqual({ value: null, reason: 'no-aplica-municipio' });
    expect(perGeo[0].get('g-federales')!.actual).toEqual({ value: null, reason: 'no-aplica-municipio' });
  });
});

describe('detalle de cifra', () => {
  it('la composición suma el valor de la celda (línea con hijas y hoja por concepto)', () => {
    for (const id of ['total', 'r-1', 'l-1.1.02', 'l-8.2.01']) {
      const d = cellDetail(ds, q(), id, 'actual');
      const parts = d.composition.map((c) => c.value.value ?? 0);
      expect(toCents(parts.reduce((a, b) => a + b, 0))).toBeCloseTo(d.value.value!, 2);
    }
  });
  it('una hoja expone procedencia sintética', () => {
    for (const id of ['l-1.1.02', 's-1.1.02.01.00']) {
      const d = cellDetail(ds, q(), id, 'actual');
      expect(d.records!.count).toBeGreaterThan(0);
      expect(d.records!.sample[0]).toMatch(/^MOV-DEMO-/);
    }
    const d = cellDetail(ds, q(), 'l-1.1.02', 'actual');
    expect(d.records!.sample[0]).toMatch(/^MOV-DEMO-/);
  });
  it('una diferencia expone sus operandos', () => {
    const d = cellDetail(ds, q(), 'total', 'diffEstimate');
    expect(d.operands!.baseLabel).toBe('estimated');
    expect(v(d.value)).toBeCloseTo(v(d.operands!.actual)! - v(d.operands!.base)!, 2);
  });
});

describe('exportación', () => {
  it('exporta exactamente las filas y cifras visibles, marcadas como DEMOSTRACIÓN', async () => {
    const comparativo = buildComparativo(ds, q({ month: 9 }));
    const rows = comparativo.rows.filter((r) => r.depth <= 2);
    const t = toExportTable({ comparativo, rows, filters: ['Rubro: Todos'], generatedAt: new Date(2026, 9, 19) });
    expect(t.notice).toMatch(/^DEMOSTRACIÓN/);
    expect(t.body).toHaveLength(rows.length);
    expect(t.body[0].cells[3]).toBe(rows[0].actual.value);
    expect(t.body[0].cells[7]).toBe('N/D'); // parcial

    const wb = await buildWorkbook(ExcelJS, t);
    const back = new ExcelJS.Workbook();
    await back.xlsx.load(await wb.xlsx.writeBuffer());
    const ws = back.worksheets[0];
    expect(String(ws.getCell('A1').value)).toMatch(/^DEMOSTRACIÓN/);
    const headerRow = ws.getRows(1, ws.rowCount)!.find((r) => r.getCell(1).value === 'Concepto')!;
    const first = ws.getRow(headerRow.number + 1);
    expect(first.getCell(1).value).toBe(rows[0].label);
    expect(first.getCell(4).value).toBe(rows[0].actual.value);
  });

  it('findLine encuentra líneas por id', () => {
    expect(findLine(ds.structure, 'r-4')!.label).toBe('Derechos');
  });
});
