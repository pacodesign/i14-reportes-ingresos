import ExcelJS from 'exceljs';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { describe, expect, it } from 'vitest';
import { dataset as ds } from '../data/dataset';
import { buildComparativo, DETAIL_LEVELS, selectLevels } from '../model/comparativo';
import { formatCalc } from '../model/format';
import type { ComparativoQuery } from '../model/types';
import { buildPdf, PDF_IDENTITY, pdfRows } from './exportPdf';
import { buildWorkbook, toExportTable } from './exportXlsx';

const q = (over: Partial<ComparativoQuery> = {}): ComparativoQuery => ({ fiscalYear: 2026, month: 7, viewMode: 'cumulative', ...over });
const tableFor = (over: Partial<ComparativoQuery> = {}, hiddenRows = 0) => {
  const c = buildComparativo(ds, q(over));
  const rows = selectLevels(c.rows, DETAIL_LEVELS);
  return { c, rows, t: toExportTable({ comparativo: c, rows, filters: ['Rubro: Todos'], generatedAt: new Date(2026, 10, 3), hiddenRows }) };
};

describe('exportación PDF (S-35)', () => {
  it('celdas con el mismo formato que la tabla en pantalla', () => {
    const { rows, t } = tableFor();
    const cells = pdfRows(t);
    expect(cells).toHaveLength(rows.length);
    const ids = t.columns as Array<'priorYear' | 'estimated' | 'actual' | 'diffPrior' | 'pctPrior' | 'diffEstimate' | 'pctEstimate'>;
    rows.forEach((r, i) => {
      expect(cells[i][0]).toBe(r.label);
      ids.forEach((id, j) => expect(cells[i][j + 1]).toBe(formatCalc(r[id], id.startsWith('pct') ? 'pct' : 'amount')));
    });
  });
  it('tabla extensa: varias páginas y ninguna fila omitida', () => {
    const { t } = tableFor();
    const doc = buildPdf(jsPDF, autoTable, t);
    expect(doc.getNumberOfPages()).toBeGreaterThan(1);
    const drawn = (doc as unknown as { lastAutoTable: { body: unknown[] } }).lastAutoTable.body;
    expect(drawn).toHaveLength(t.body.length);
    expect(doc.output('arraybuffer').byteLength).toBeGreaterThan(10_000);
  });
  it('Excel y PDF comparten la misma tabla: mismas filas, orden y cifras', async () => {
    const { t } = tableFor({ moment: 'devengado', geographyIds: ['mun-carmen'] }, 3);
    const ws = (await buildWorkbook(ExcelJS, t)).worksheets[0];
    const first = t.meta.length + 5; // aviso, título, meta, fila en blanco, encabezado
    const xlsx = t.body.map((_, i) => ws.getRow(first + i).getCell(1).value);
    expect(pdfRows(t).map((r) => r[0])).toEqual(xlsx);
    expect(t.meta.join(' ')).toMatch(/Momento del ingreso: Devengado/);
    expect(t.meta.join(' ')).toMatch(/Filas ocultas: 3/);
  });
  it('orden institucional: Financiamientos al final, igual que en pantalla', () => {
    const { t } = tableFor();
    const rubros = pdfRows(t).map((r) => r[0]).filter((l) => ['Impuestos', 'Derechos', 'Productos', 'Aprovechamientos', 'Participaciones', 'Aportaciones', 'Ingresos derivados de Financiamientos'].includes(l));
    expect(rubros.at(-1)).toBe('Ingresos derivados de Financiamientos');
  });
  it('identidad institucional preparada pero sin inventar logotipos, firmas ni leyendas', () => {
    expect(PDF_IDENTITY.logo).toBeNull();
    expect(PDF_IDENTITY.signatures).toEqual([]);
    expect(PDF_IDENTITY.legalNote).toBeNull();
    // La estructura admite firmas validadas sin cambiar el código del reporte.
    const doc = buildPdf(jsPDF, autoTable, tableFor().t, { ...PDF_IDENTITY, signatures: [{ name: 'Nombre por validar', role: 'Cargo por validar' }] });
    expect(doc.getNumberOfPages()).toBeGreaterThan(1);
  });
});
