import type { jsPDF as JsPdfType } from 'jspdf';
import type autoTableType from 'jspdf-autotable';
import { formatAmount, formatPct } from '../model/format';
import { saveBlob, toExportTable, type ExportContext, type ExportTable } from './exportXlsx';

/**
 * Exportación PDF del comparativo (S-35). Usa EXACTAMENTE la misma `ExportTable` que el Excel
 * (`toExportTable`): mismas filas, orden, columnas, contexto y aviso de filas ocultas. Solo cambia el formato.
 */

/**
 * Identidad institucional: ESTRUCTURA PREPARADA, contenido pendiente de validación con la DGI (S-35).
 * No se inventan logotipos, firmas ni leyendas formales: mientras sean null no se dibujan.
 */
export interface PdfIdentity {
  /** Encabezado de cada página (dependencia emisora). */
  issuer: string;
  /** Logotipo institucional como data URL (PNG/JPEG). Pendiente: null. */
  logo: { dataUrl: string; widthMm: number; heightMm: number } | null;
  /** Bloque de firmas al final del documento. Pendiente: vacío. */
  signatures: Array<{ name: string; role: string }>;
  /** Leyenda formal al pie. Pendiente: null. */
  legalNote: string | null;
}

export const PDF_IDENTITY: PdfIdentity = {
  issuer: 'Gobierno del Estado de Campeche · Dirección General de Ingresos',
  logo: null,
  signatures: [],
  legalNote: null,
};

const PCT_COLS = new Set(['pctPrior', 'pctEstimate']);
const MARGIN = 12; // mm
const HEADER_H = 14; // mm reservados arriba de cada página (identidad)
const GRAY = 90;
const LIGHT = 235;

/** Celdas con el MISMO formato que la tabla en pantalla (#,##0.00 y porcentajes con 2 decimales). */
export function pdfRows(t: ExportTable): string[][] {
  return t.body.map((b) => b.cells.map((c, i) => {
    if (i === 0 || typeof c === 'string') return String(c);
    return PCT_COLS.has(t.columns[i - 1]) ? formatPct(c) : formatAmount(c);
  }));
}

/** Documento PDF (carta horizontal) con encabezado repetido, filas que no se parten y «Página X de Y». */
export function buildPdf(JsPdf: typeof JsPdfType, autoTable: typeof autoTableType, t: ExportTable, identity: PdfIdentity = PDF_IDENTITY) {
  const doc = new JsPdf({ orientation: 'landscape', unit: 'mm', format: 'letter' });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();

  const drawPageHeader = () => {
    let x = MARGIN;
    if (identity.logo) {
      doc.addImage(identity.logo.dataUrl, MARGIN, 6, identity.logo.widthMm, identity.logo.heightMm);
      x += identity.logo.widthMm + 4;
    }
    doc.setFont('helvetica', 'bold').setFontSize(9).setTextColor(40);
    doc.text(identity.issuer, x, 10);
    doc.setFont('helvetica', 'normal').setFontSize(8).setTextColor(GRAY);
    doc.text('Prototipo · datos sintéticos de demostración', W - MARGIN, 10, { align: 'right' });
    doc.setDrawColor(200).setLineWidth(0.2).line(MARGIN, HEADER_H - 1, W - MARGIN, HEADER_H - 1);
  };

  // Portada de la consulta (primera página): título, aviso y contexto completo.
  let y = HEADER_H + 6;
  doc.setFont('helvetica', 'bold').setFontSize(14).setTextColor(20);
  doc.text(doc.splitTextToSize(t.title, W - 2 * MARGIN), MARGIN, y);
  y += 7;
  doc.setFontSize(9).setTextColor(40);
  doc.text(doc.splitTextToSize(t.notice, W - 2 * MARGIN), MARGIN, y);
  y += 5;
  doc.setFont('helvetica', 'normal').setFontSize(8.5).setTextColor(GRAY);
  for (const line of t.meta) {
    const wrapped = doc.splitTextToSize(line, W - 2 * MARGIN);
    doc.text(wrapped, MARGIN, y);
    y += 4 * wrapped.length;
  }

  const body = pdfRows(t);
  autoTable(doc, {
    startY: y + 2,
    head: [t.header],
    body,
    theme: 'grid',
    showHead: 'everyPage', // el encabezado se repite en cada página
    rowPageBreak: 'avoid', // una fila nunca se corta entre páginas
    margin: { top: HEADER_H + 4, left: MARGIN, right: MARGIN, bottom: 14 },
    styles: { font: 'helvetica', fontSize: 7.5, cellPadding: 1.4, lineColor: 210, lineWidth: 0.1, textColor: 30, overflow: 'linebreak', valign: 'top' },
    headStyles: { fillColor: LIGHT, textColor: 30, fontStyle: 'bold', halign: 'right', valign: 'bottom' },
    columnStyles: Object.fromEntries(t.header.map((_, i) => [i, i === 0 ? { cellWidth: 72, halign: 'left' } : { halign: 'right' }])),
    didParseCell: (data) => {
      if (data.section === 'head' && data.column.index === 0) data.cell.styles.halign = 'left';
      if (data.section !== 'body') return;
      const row = t.body[data.row.index];
      if (row.emphasis) data.cell.styles.fontStyle = 'bold';
      if (data.column.index === 0) data.cell.styles.cellPadding = { top: 1.4, bottom: 1.4, right: 1.4, left: 1.4 + row.depth * 3 };
      else if (typeof row.cells[data.column.index] === 'string') data.cell.styles.textColor = GRAY; // Sin información · N/D · Pendiente
    },
    didDrawPage: drawPageHeader,
  });

  // Cierre: cuántas filas hay (nada se omite en silencio) y espacio preparado para firmas o leyendas validadas.
  const lastY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;
  let endY = lastY + 6;
  if (endY > H - 24) { doc.addPage(); drawPageHeader(); endY = HEADER_H + 8; }
  doc.setFont('helvetica', 'normal').setFontSize(8).setTextColor(GRAY);
  doc.text(`Filas exportadas: ${body.length} (las mismas que se ven en pantalla y que contiene el Excel de esta consulta).`, MARGIN, endY);
  if (identity.signatures.length) {
    const colW = (W - 2 * MARGIN) / identity.signatures.length;
    identity.signatures.forEach((s, i) => {
      const x = MARGIN + i * colW + colW / 2;
      doc.line(x - 30, endY + 22, x + 30, endY + 22);
      doc.text([s.name, s.role], x, endY + 26, { align: 'center' });
    });
  }

  // Pie en todas las páginas: aviso, leyenda (si existe) y paginación.
  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal').setFontSize(7.5).setTextColor(GRAY);
    doc.text(identity.legalNote ?? 'Formato institucional pendiente de validación. Cifras de demostración; no son oficiales.', MARGIN, H - 7);
    doc.text(`Página ${i} de ${pages}`, W - MARGIN, H - 7, { align: 'right' });
  }
  return doc;
}

/** Descarga en el navegador. jsPDF se carga bajo demanda, como ExcelJS. */
export async function downloadComparativoPdf(ctx: ExportContext) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
  const t = toExportTable(ctx);
  const doc = buildPdf(jsPDF, autoTable, t);
  saveBlob(doc.output('blob'), `I14_comparativo_${t.sheetName.replace(/\s+/g, '_')}.pdf`);
}
