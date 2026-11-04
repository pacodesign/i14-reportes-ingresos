// Verificación de la exportación PDF (S-35): se descarga, refleja el contexto, pagina tablas extensas y comparte datos con el Excel.
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';
import AxeBuilder from '@axe-core/playwright';
import ExcelJS from 'exceljs';

const BASE = process.env.BASE ?? 'http://localhost:4173';
const OUT = fileURLToPath(new URL('./shots/', import.meta.url)); // ruta real (con espacios), no URL codificada
const results = [];
const check = (name, ok, extra = '') => { results.push({ name, ok }); console.log(`${ok ? 'PASA ' : 'FALLA'} · ${name}${extra ? ' · ' + extra : ''}`); };
const errors = [];
/** Texto del PDF con pdftotext (poppler). Sin pdftotext, las comprobaciones de contenido se omiten y se informa. */
const pdfText = (file) => { try { return execFileSync('pdftotext', ['-layout', file, '-'], { encoding: 'utf8' }); } catch { return null; } };

const browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch());
async function newPage(opts = {}) {
  const p = await (await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true, ...opts })).newPage();
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  return p;
}
async function axe(p, label) {
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(450);
  const r = await new AxeBuilder({ page: p }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  check(`axe · ${label}`, r.violations.length === 0, r.violations.map((v) => `${v.id}(${v.nodes.length}): ${v.nodes[0]?.target}`).join(' | '));
}
const download = async (p, button, file) => {
  const [dl] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: button }).click()]);
  await dl.saveAs(OUT + file);
  return dl.suggestedFilename();
};

const p = await newPage();
// Contexto completo: rango, devengado, dos municipios, sin movimiento oculto y todos los niveles.
await p.goto(BASE + '/comparativo?ejercicio=2026&periodo=6&vista=rango&inicio=3&momento=devengado&geo=mun-carmen,mun-escarcega&sinmov=ocultar');
const table = p.getByRole('table', { name: /Ingresos presupuestarios devengados/ });
await table.waitFor();
for (const level of ['Concepto', 'Subconcepto']) await p.getByRole('button', { name: level, exact: true }).click();
await p.waitForTimeout(300);
const screenLabels = (await table.locator('tbody th').allInnerTexts()).map((h) => h.split('\n')[0].trim());

// 1. Botón junto a Excel y descarga real
check('«Exportar a PDF» junto a «Exportar a Excel»', await p.getByRole('button', { name: 'Exportar a PDF' }).isVisible() && await p.getByRole('button', { name: 'Exportar a Excel' }).isVisible());
const pdfName = await download(p, 'Exportar a PDF', 'comparativo.pdf');
const bytes = readFileSync(OUT + 'comparativo.pdf');
check('Se descarga un PDF real', pdfName.endsWith('.pdf') && bytes.subarray(0, 5).toString() === '%PDF-' && bytes.length > 10_000, `${pdfName} · ${bytes.length} bytes`);
check('Aviso de descarga', await p.getByText('Se descargó el PDF con las cifras de demostración que ves en pantalla.').isVisible());

const text = pdfText(OUT + 'comparativo.pdf');
if (text === null) {
  check('pdftotext disponible para revisar el contenido (brew install poppler)', false);
} else {
  const flat = text.replace(/\s+/g, ' ');
  // 2. Contexto activo
  check('Título con momento y periodo', flat.includes('Ingresos presupuestarios devengados Marzo–junio de 2026'));
  check('Contexto: momento, vista, periodo, municipios, nivel y sin movimiento', ['Momento del ingreso: Devengado', 'Vista: rango', 'Periodo consultado: Marzo–junio de 2026', 'Municipio: suma de Carmen y Escárcega', 'Nivel de detalle: Rubro, Tipo, Clase, Concepto, Subconcepto', 'Conceptos sin movimiento: ocultos'].every((s) => flat.includes(s)));
  // En esta consulta las filas sin Ley por municipio son N/D (se quedan): no hay ocultas, igual que en pantalla.
  check('Sin filas ocultas en pantalla → el PDF no anuncia filas ocultas', (await p.getByText(/conceptos? sin movimiento ocultos?/).count()) === 0 && !flat.includes('Filas ocultas'));
  // 3. Tablas extensas
  const pages = [...flat.matchAll(/Página (\d+) de (\d+)/g)];
  const total = Number(pages[0]?.[2] ?? 0);
  check('Varias páginas con «Página X de Y»', total > 1 && pages.length === total, `${pages.length} de ${total}`);
  check('El encabezado de columnas se repite en cada página', (text.match(/^\s*Concepto\s{2,}/gm) ?? []).length === total, String((text.match(/^\s*Concepto\s{2,}/gm) ?? []).length));
  check(`Filas exportadas = filas en pantalla (${screenLabels.length})`, flat.includes(`Filas exportadas: ${screenLabels.length}`));
  check('Orden y filas como en pantalla (primera y última)', flat.includes(screenLabels[0]) && flat.lastIndexOf(screenLabels.at(-1)) > flat.lastIndexOf('Impuestos'));
  check('Cifras sin dato con su estado (Pendiente, N/D), no cero', flat.includes('Pendiente') && flat.includes('N/D'));
  check('Identidad institucional: encabezado preparado, formato pendiente de validación (sin logotipos ni firmas inventados)', flat.includes('Gobierno del Estado de Campeche · Dirección General de Ingresos') && flat.includes('Formato institucional pendiente de validación'));
}

// Con filas ocultas: el PDF dice cuántas, igual que el aviso en pantalla.
const h = await newPage();
await h.goto(BASE + '/comparativo?ejercicio=2026&periodo=7&vista=mensual&sinmov=ocultar');
await h.getByRole('table', { name: /Ingresos presupuestarios recaudados/ }).waitFor();
const shown = (await h.getByText(/\d+ conceptos? sin movimiento ocultos?/).first().innerText()).match(/(\d+) conceptos?/)[1];
await download(h, 'Exportar a PDF', 'ocultas.pdf');
const hiddenText = pdfText(OUT + 'ocultas.pdf');
check('Con filas ocultas: el PDF informa el mismo número que la pantalla', hiddenText === null || hiddenText.replace(/\s+/g, ' ').includes(`Filas ocultas: ${shown} conceptos sin movimiento`), `pantalla: ${shown}`);
await h.close();

// 4. Excel sigue funcionando con el mismo conjunto de datos
const xlsName = await download(p, 'Exportar a Excel', 'comparativo.xlsx');
const wb = new ExcelJS.Workbook();
await wb.xlsx.readFile(OUT + 'comparativo.xlsx');
const ws = wb.worksheets[0];
const col = ws.getColumn(1).values.slice(1).map(String);
const headerAt = col.indexOf('Concepto');
const xlsLabels = col.slice(headerAt + 1);
check('Excel sigue descargándose', xlsName.endsWith('.xlsx'));
check('Excel y PDF: mismas filas, en el mismo orden que la pantalla', JSON.stringify(xlsLabels) === JSON.stringify(screenLabels), `${xlsLabels.length} vs ${screenLabels.length}`);
check('Excel con el mismo contexto (sin movimiento ocultos)', col.some((v) => v === 'Conceptos sin movimiento: ocultos'));

// 5. Accesibilidad y móvil
await axe(p, 'comparativo con botones de exportación (claro)');
const m = await newPage({ viewport: { width: 360, height: 780 } });
await m.goto(BASE + '/comparativo?ejercicio=2026&periodo=7&vista=acumulado');
await m.getByRole('button', { name: 'Exportar a PDF' }).waitFor();
const overflow = await m.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
check('360px: botones visibles y sin scroll horizontal', overflow <= 0 && await m.getByRole('button', { name: 'Exportar a PDF' }).isVisible(), `${overflow}px`);
await axe(m, 'comparativo 360px');

check('Sin errores de consola', errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} comprobaciones pasan`);
process.exit(failed.length ? 1 : 0);
