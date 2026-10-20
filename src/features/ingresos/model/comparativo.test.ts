import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';
import { buildDataset, dataset as ds } from '../data/dataset';
import { geographies, rubroLines } from '../data/structure';
import { buildWorkbook, toExportTable } from '../export/exportXlsx';
import { toCents } from './calc';
import { buildComparativo, findLine, leavesOf } from './comparativo';
import { cellDetail } from './detail';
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
  it('tiene al menos tres rubros, subniveles y dos delegaciones', () => {
    expect(rubroLines().length).toBeGreaterThanOrEqual(3);
    expect(ds.classification.some((n) => n.level === 'subconcepto')).toBe(true);
    expect(geographies.length).toBeGreaterThanOrEqual(2);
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

  it('delegación: Σ delegaciones = total local; estimado y federales no aplican', () => {
    const locales = byId(buildComparativo(ds, q()).rows).get('g-locales')!;
    const perGeo = geographies.map((g) => byId(buildComparativo(ds, q({ geographyId: g.id })).rows));
    const sum = perGeo.reduce((a, rows) => a + v(rows.get('g-locales')!.actual)!, 0);
    expect(sum).toBeCloseTo(v(locales.actual)!, 2);
    expect(perGeo[0].get('total')!.estimated).toEqual({ value: null, reason: 'no-aplica-delegacion' });
    expect(perGeo[0].get('g-federales')!.actual).toEqual({ value: null, reason: 'no-aplica-delegacion' });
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
    const d = cellDetail(ds, q(), 'l-1.1.02', 'actual');
    expect(d.records!.count).toBeGreaterThan(0);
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
