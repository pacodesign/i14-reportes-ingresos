// Verificación de S-34: orden institucional de rubros (1–9 y 0 al final) y columnas del Resumen homologadas con el Comparativo.
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import AxeBuilder from '@axe-core/playwright';
import ExcelJS from 'exceljs';

const BASE = process.env.BASE ?? 'http://localhost:4173';
const OUT = fileURLToPath(new URL('./shots/', import.meta.url)); // ruta real (con espacios), no URL codificada
const results = [];
const check = (name, ok, extra = '') => { results.push({ name, ok }); console.log(`${ok ? 'PASA ' : 'FALLA'} · ${name}${extra ? ' · ' + extra : ''}`); };
const errors = [];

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
const settle = (p) => p.waitForTimeout(300);
const codes = (heads) => heads.map((h) => h.match(/^(\d) ·/)?.[1]).filter(Boolean);
const resumenTable = (p) => p.getByRole('table', { name: /^Resumen por rubro/ });
const avanceTable = (p) => p.getByRole('table', { name: /^Avance por rubro/ });
/** Texto visible de una celda (sin el contexto oculto del botón de detalle). */
const textOf = async (cell) => ((await cell.locator('button').count()) ? cell.locator('button').evaluate((b) => b.firstChild.textContent) : cell.innerText());
const cellOf = (table, rubro, i) => textOf(table.getByRole('row').filter({ has: table.page().getByRole('rowheader', { name: new RegExp(`^${rubro} ·`) }) }).locator('td').nth(i));

const p = await newPage();
await p.goto(BASE + '/resumen?ejercicio=2026&periodo=7&vista=acumulado');
await resumenTable(p).waitFor();
await settle(p);

// 1. Orden institucional
const heads = await resumenTable(p).locator('tbody th').allInnerTexts();
check('Resumen: rubros 1 → 9 y el 0 al final', codes(heads).join(',') === '1,2,3,4,5,6,7,8,9,0', codes(heads).join(','));
check('Resumen: la fila final sigue siendo el total', /^Total de ingresos presupuestarios recaudados/.test(heads.at(-1)));
check('Avance por rubro: mismo orden', codes(await avanceTable(p).locator('tbody th').allInnerTexts()).join(',') === '1,2,3,4,5,6,7,8,9,0');
const distribution = await p.getByRole('list', { name: /^Distribución de recaudado por rubro/ }).getByRole('listitem').allInnerTexts();
check('Gráfica de distribución: 0 al final', codes(distribution).join(',') === '1,4,5,6,8,0', codes(distribution).join(','));

// 2. Columnas homologadas con el Comparativo
const cols = (await resumenTable(p).locator('thead th').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim());
check('Secuencia: recaudados 2025 · estimados 2026 · recaudados 2026 · diferencia · % vs. 2025', JSON.stringify(cols) === JSON.stringify(['Rubro', 'Ingresos recaudados 2025', 'Ingresos estimados 2026', 'Ingresos recaudados 2026', 'Ampliaciones / reducciones REC 2026/REC 2025', '% vs. 2025']), cols.join(' | '));
check('El estimado precede al recaudado 2026', cols.indexOf('Ingresos estimados 2026') < cols.indexOf('Ingresos recaudados 2026'));
const resumen1 = await Promise.all([1, 2, 3, 4].map((i) => cellOf(resumenTable(p), '1', i - 1)));
check('Rubros sin datos muestran su estado («Sin información»), no cero', (await cellOf(resumenTable(p), '2', 0)) === 'Sin información');
const avCols = (await avanceTable(p).locator('thead th').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim());
check('Avances conservados: Avance del periodo y Avance anual (LI 2026)', avCols.includes('Avance del periodo') && avCols.includes('Avance anual (LI 2026)'), avCols.join(' | '));
check('1440px: la tabla del resumen cabe sin desplazamiento horizontal', await resumenTable(p).evaluate((t) => { const s = t.parentElement; return s.scrollWidth <= s.clientWidth + 1; }));

// Mismas cifras que el Comparativo (rubro 1 en el comparativo filtrado)
await resumenTable(p).getByRole('link', { name: /^1 · Impuestos/ }).click();
await p.waitForURL(/\/comparativo\?.*rubro=r-1/);
const ct = p.getByRole('table', { name: /Ingresos presupuestarios recaudados/ });
await ct.waitFor();
await settle(p);
const compRow = ct.locator('tbody tr').first().locator('td'); // con filtro de rubro, la raíz es el rubro
const comp1 = await Promise.all([0, 1, 2, 3].map((i) => textOf(compRow.nth(i))));
check('Navegación al detalle conserva filtros y las cifras coinciden con el Comparativo', /periodo=7/.test(p.url()) && /vista=acumulado/.test(p.url()) && JSON.stringify(resumen1) === JSON.stringify(comp1), `${resumen1} vs ${comp1}`);

// 3. Orden en Comparativo, Explorar, filtro y Excel
await p.goto(BASE + '/comparativo?ejercicio=2026&periodo=7&vista=acumulado');
await ct.waitFor();
await settle(p);
const compHeads = await ct.locator('tbody th').allInnerTexts();
check('Comparativo: Financiamientos al final', /Financiamientos/.test(compHeads.filter((h) => !/^Total/.test(h)).at(-1)), compHeads.slice(-3).join(' | '));
const rubroOpts = await p.getByRole('combobox', { name: 'Rubro' }).locator('option').allInnerTexts();
check('Filtro de rubro: Ingresos derivados de Financiamientos al final', rubroOpts.at(-1) === 'Ingresos derivados de Financiamientos', rubroOpts.join(' | '));
const [dl] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Exportar a Excel' }).click()]);
await dl.saveAs(OUT + 'orden.xlsx');
const wb = new ExcelJS.Workbook();
await wb.xlsx.readFile(OUT + 'orden.xlsx');
const xlsRows = wb.worksheets[0].getColumn(1).values.filter((v) => typeof v === 'string');
check('Excel: Financiamientos al final', /Financiamientos/.test(xlsRows.at(-1)), xlsRows.at(-1));
await p.goto(BASE + '/explorar?ejercicio=2026&periodo=7&vista=acumulado&nodo=raiz');
await p.locator('main table').first().waitFor();
await settle(p);
const exHeads = (await p.locator('main table').first().locator('tbody th').allInnerTexts()).map((h) => h.split('\n')[0]);
check('Explorar (raíz): Ingresos derivados de Financiamientos al final, antes del total', /Financiamientos/.test(exHeads.at(-2)) && /^Total/.test(exHeads.at(-1)), exHeads.join(' | '));

// 4. Filtros: rango, mensual, momento y sin movimiento
await p.goto(BASE + '/resumen?ejercicio=2026&periodo=6&vista=rango&inicio=3&momento=devengado&sinmov=ocultar');
await resumenTable(p).waitFor();
await settle(p);
const devCols = (await resumenTable(p).locator('thead th').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim());
const devHeads = codes(await resumenTable(p).locator('tbody th').allInnerTexts());
check('Devengado + rango + sin movimiento: rótulos del momento, mismo orden y 0 al final', devCols[1] === 'Ingresos devengados 2025' && devCols[3] === 'Ingresos devengados 2026' && devHeads.join(',') === '1,4,5,6,8,0', `${devCols.join(' | ')} · ${devHeads}`);
check('Devengado: la variación vs. 2025 queda «Pendiente»', (await cellOf(resumenTable(p), '1', 4)) === 'Pendiente');
check('Avance por rubro respeta la preferencia de sin movimiento', codes(await avanceTable(p).locator('tbody th').allInnerTexts()).join(',') === '1,4,5,6,8,0');
await p.goto(BASE + '/resumen?ejercicio=2026&periodo=7&vista=acumulado&momento=estimado');
await resumenTable(p).waitFor();
const estCols = (await resumenTable(p).locator('thead th').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim());
check('Estimado: la Ley no se repite contra sí misma (se omite la columna de estimado)', estCols.length === 5 && estCols.filter((c) => /estimados 2026/.test(c)).length === 1, estCols.join(' | '));

// 5. Oscuro y móvil
const d = await newPage({ colorScheme: 'dark' });
await d.goto(BASE + '/resumen?ejercicio=2026&periodo=7&vista=acumulado');
await resumenTable(d).waitFor();
await axe(d, 'resumen homologado (oscuro)');
const m = await newPage({ viewport: { width: 360, height: 780 } });
await m.goto(BASE + '/resumen?ejercicio=2026&periodo=7&vista=mensual');
await resumenTable(m).waitFor();
const overflow = await m.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
check('360px: sin scroll horizontal de la página (la tabla se desplaza dentro de su contenedor)', overflow <= 0, `${overflow}px`);
await axe(m, 'resumen homologado 360px');
await m.screenshot({ path: OUT + 'orden-columnas-360.png', fullPage: true });

check('Sin errores de consola', errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} comprobaciones pasan`);
process.exit(failed.length ? 1 : 0);
