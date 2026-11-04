import type ExcelJSType from 'exceljs';
import { monthName, periodStart, viewModeLabel } from '../../filters/model/filters';
import { columnLabels, describeScope, NA_SHORT, reportTitle } from '../model/format';
import { momentOf } from '../model/momentos';
import type { Calc, Comparativo, ComparisonRow } from '../model/types';

/** Columnas exportadas: mismo orden y nombres que la tabla en pantalla (y que el comparativo de referencia). */
const COLS = ['priorYear', 'estimated', 'actual', 'diffPrior', 'pctPrior', 'diffEstimate', 'pctEstimate'] as const;
const PCT_COLS = new Set<string>(['pctPrior', 'pctEstimate']);

export interface ExportContext {
  comparativo: Comparativo;
  /** Filas visibles (respeta el nivel de detalle elegido). */
  rows: ComparisonRow[];
  /** Filtros legibles, p. ej. ["Rubro: Impuestos", "Municipio: Todos"]. */
  filters: string[];
  generatedAt: Date;
  /** Filas sin movimiento ocultas por la preferencia (S-32): se exporta lo visible y se informa. */
  hiddenRows?: number;
}

export interface ExportTable {
  title: string;
  notice: string;
  meta: string[];
  header: string[];
  /** Ids de las columnas numéricas, en orden (para el formato de cada celda). */
  columns: string[];
  /** Celdas: número o texto ("Sin información" / "N/D"). */
  body: Array<{ depth: number; emphasis: boolean; cells: Array<string | number> }>;
  sheetName: string;
}

const cell = (c: Calc): string | number => (c.value === null ? NA_SHORT[c.reason] : c.value);

/** Modelo tabular puro de la exportación (probado en tests): mismas cifras que la pantalla. */
export function toExportTable({ comparativo, rows, filters, generatedAt, hiddenRows = 0 }: ExportContext): ExportTable {
  const q = comparativo.query;
  const labels = columnLabels(q.fiscalYear, q.moment);
  const cols = momentOf(q.moment).compare.estimate === 'no-aplica' ? COLS.filter((c) => !['estimated', 'diffEstimate', 'pctEstimate'].includes(c)) : COLS;
  const mon = monthName(q.month).slice(0, 3).toUpperCase();
  return {
    title: reportTitle(describeScope(q), q.moment),
    notice: 'DEMOSTRACIÓN · Datos sintéticos de prototipo. No son cifras oficiales ni provienen de SIAF.',
    meta: [
      `Momento del ingreso: ${momentOf(q.moment).label}${momentOf(q.moment).id === 'recaudado' ? '' : ' (cifras de ejemplo; comparaciones pendientes de validación)'}`,
      `Vista: ${viewModeLabel(q.viewMode).toLowerCase()}`,
      `Periodo consultado: ${describeScope(q)}`,
      ...filters,
      ...(comparativo.isPartial ? [`Periodo parcial: ${momentOf(q.moment).id === 'recaudado' ? 'recaudación registrada' : `${momentOf(q.moment).label.toLowerCase()} registrado`} hasta ${monthName(comparativo.revenueThroughMonth!).toLowerCase()}; comparaciones N/D.`] : []),
      ...(hiddenRows ? [`Filas ocultas: ${hiddenRows} conceptos sin movimiento (cifras «Sin información» o cero) no se exportan; los totales y subtotales sí los incluyen.`] : []),
      `Generado: ${generatedAt.toLocaleString('es-MX')}`,
    ],
    header: ['Concepto', ...cols.map((c) => labels[c])],
    columns: [...cols],
    body: rows.map((r) => ({
      depth: r.depth,
      emphasis: !['clase', 'concepto', 'subconcepto'].includes(r.kind),
      cells: [r.label, ...cols.map((c) => cell(r[c]))],
    })),
    sheetName: `${periodStart(q) === q.month ? mon : `${monthName(periodStart(q)).slice(0, 3).toUpperCase()}-${mon}`} ${q.fiscalYear} DEMO`,
  };
}

/** Libro XLSX real (no CSV renombrado). */
export async function buildWorkbook(ExcelJS: typeof ExcelJSType, t: ExportTable) {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Prototipo I-14 (demostración)';
  const ws = wb.addWorksheet(t.sheetName);
  ws.addRow([t.notice]).font = { bold: true, color: { argb: 'FF9F2241' } };
  ws.addRow([t.title]).font = { bold: true, size: 13 };
  t.meta.forEach((m) => ws.addRow([m]));
  ws.addRow([]);
  const header = ws.addRow(t.header);
  header.font = { bold: true };
  header.alignment = { wrapText: true, vertical: 'middle' };
  t.body.forEach((b) => {
    const row = ws.addRow(b.cells);
    row.getCell(1).alignment = { indent: b.depth };
    if (b.emphasis) row.font = { bold: true };
    b.cells.forEach((v, i) => {
      if (i === 0) return;
      const c = row.getCell(i + 1);
      c.alignment = { horizontal: 'right' };
      if (typeof v === 'number') c.numFmt = PCT_COLS.has(t.columns[i - 1]) ? '0.00' : '#,##0.00';
    });
  });
  ws.getColumn(1).width = 60;
  for (let i = 2; i <= t.header.length; i++) ws.getColumn(i).width = 20;
  ws.views = [{ state: 'frozen', ySplit: header.number }];
  return wb;
}

/** Descarga en el navegador. ExcelJS se carga bajo demanda (no pesa en la carga inicial). */
export async function downloadComparativoXlsx(ctx: ExportContext) {
  const { default: ExcelJS } = await import('exceljs');
  const t = toExportTable(ctx);
  const wb = await buildWorkbook(ExcelJS, t);
  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  saveBlob(blob, `I14_comparativo_${t.sheetName.replace(/\s+/g, '_')}.xlsx`);
}

/** Descarga un archivo generado en el navegador (Excel y PDF). */
export function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
