// Verificación de la preferencia «Mostrar conceptos sin movimiento» (S-32): ocultar no cambia totales; cero, Sin información y N/D no se confunden.
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import AxeBuilder from '@axe-core/playwright';
import ExcelJS from 'exceljs';

const BASE = process.env.BASE ?? 'http://localhost:4173';
const OUT = fileURLToPath(new URL('./shots/', import.meta.url)); // ruta real (con espacios), no URL codificada
const results = [];
const check = (name, ok, extra = '') => { results.push({ name, ok }); console.log(`${ok ? 'PASA ' : 'FALLA'} · ${name}${extra ? ' · ' + extra : ''}`); };
const num = (t) => Number(String(t).replace(/[^\d.\-]/g, ''));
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
const settle = (p) => p.waitForTimeout(250);
const toggle = (p) => p.getByRole('switch', { name: 'Mostrar conceptos sin movimiento' });
const notice = (p) => p.getByText(/\d+ conceptos? sin movimiento ocultos?/).first();
/** Texto del aviso sin prefijos ocultos: «3 conceptos sin movimiento ocultos». */
const noticeText = async (p) => (await notice(p).innerText()).match(/\d+ conceptos? sin movimiento ocultos?/)[0];
const table = (p) => p.getByRole('table', { name: /Ingresos presupuestarios recaudados/ });
const rowOf = (p, name) => table(p).getByRole('row').filter({ has: p.getByRole('rowheader', { name }) });
const cell = (row, i) => row.locator('td').nth(i).locator('button').evaluate((b) => b.firstChild.textContent);
const SEASONAL = /^Productos de temporada \(ejemplo\)/;

const p = await newPage();
await p.goto(BASE + '/comparativo?ejercicio=2026&periodo=7&vista=mensual');
await table(p).waitFor();
await settle(p);

// 1. Por defecto se muestran todas, con la fila sin movimiento identificada
check('Por defecto: preferencia activada y sin aviso', (await toggle(p).isChecked()) && (await notice(p).count()) === 0 && !/sinmov=/.test(p.url()));
const seasonal = rowOf(p, SEASONAL);
check('Fila sin movimiento visible y marcada «Sin movimiento en el periodo»', /Sin movimiento en el periodo/.test(await seasonal.locator('th').innerText()));
check('Sus cifras dicen «Sin información» (no cero)', (await cell(seasonal, 0)) === 'Sin información' && (await cell(seasonal, 2)) === 'Sin información');
const zeroRow = rowOf(p, /^Otros aprovechamientos/);
check('Cero registrado se muestra como 0.00 y la fila no es «sin movimiento»', (await cell(zeroRow, 1)) === '0.00' && !/Sin movimiento/.test(await zeroRow.locator('th').innerText()));
const rowsAll = await table(p).locator('tbody tr').count();
const totalAll = await cell(rowOf(p, 'Total de ingresos presupuestarios recaudados'), 2);
const subAll = await cell(rowOf(p, /^Productos$/).first(), 2);

// 2. Ocultar
await toggle(p).focus();
await p.keyboard.press('Space'); // teclado
await p.waitForURL(/sinmov=ocultar/);
await settle(p);
const rowsHidden = await table(p).locator('tbody tr').count();
check('Teclado: Espacio desactiva la preferencia; URL con sinmov=ocultar', !(await toggle(p).isChecked()));
check('Se ocultan filas y el aviso dice cuántas', rowsHidden < rowsAll && (await noticeText(p)).startsWith(`${rowsAll - rowsHidden} `), `${rowsAll} → ${rowsHidden} · ${await noticeText(p)}`);
check('La fila sin movimiento ya no aparece', (await rowOf(p, SEASONAL).count()) === 0);
check('Ocultar no cambia el total ni el subtotal del rubro', (await cell(rowOf(p, 'Total de ingresos presupuestarios recaudados'), 2)) === totalAll && (await cell(rowOf(p, /^Productos$/).first(), 2)) === subAll);
await axe(p, 'comparativo con filas ocultas (claro)');

// 3. Nivel de detalle se conserva
await p.getByRole('button', { name: 'Concepto', exact: true }).click();
await settle(p);
check('Nivel de detalle: al añadir Concepto, la preferencia se conserva y el aviso se actualiza', /sinmov=ocultar/.test(p.url()) && num(await noticeText(p)) > rowsAll - rowsHidden && (await p.getByRole('button', { name: 'Concepto', exact: true }).getAttribute('aria-pressed')) === 'true', await noticeText(p));
const hiddenNow = num(await noticeText(p));

// 4. Exportación
const [dl] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Exportar a Excel' }).click()]);
await dl.saveAs(OUT + 'sin-movimiento.xlsx');
const wb = new ExcelJS.Workbook();
await wb.xlsx.readFile(OUT + 'sin-movimiento.xlsx');
const meta = wb.worksheets[0].getColumn(1).values.slice(1, 14).map(String).join(' | ');
const exported = wb.worksheets[0].getColumn(1).values.filter((v) => typeof v === 'string' && /temporada \(ejemplo\)/.test(v));
check('Excel: exporta lo visible e informa las filas ocultas', new RegExp(`Filas ocultas: ${hiddenNow} conceptos sin movimiento`).test(meta) && !exported.some((v) => /Productos de temporada/.test(v)), meta);

// 5. Coherencia en Resumen y Explorar
await p.getByRole('link', { name: 'Resumen ejecutivo' }).click();
await p.waitForURL(/\/resumen\?.*sinmov=ocultar/);
await p.getByRole('table', { name: /Resumen por rubro/ }).waitFor();
await settle(p);
const resumenHeads = await p.getByRole('table', { name: /Resumen por rubro/ }).locator('tbody th').allInnerTexts();
check('Resumen: la preferencia persiste; rubros 2, 3, 7 y 9 ocultos con aviso', !(await toggle(p).isChecked()) && !resumenHeads.some((h) => /^(2|3|7|9) ·/.test(h)) && (await noticeText(p)) === '4 conceptos sin movimiento ocultos', resumenHeads.length + ' filas');
await p.goto(BASE + '/explorar?ejercicio=2026&periodo=7&vista=mensual&sinmov=ocultar&nodo=5.1');
await p.locator('main table').first().waitFor();
await settle(p);
const exHeads = await p.locator('main table').first().locator('tbody th').allInnerTexts();
check('Explorar: el estacional se oculta; el nodo conserva su total', !exHeads.some((h) => /temporada/.test(h)) && exHeads.at(-1).startsWith('Total') && (await noticeText(p)) === '1 concepto sin movimiento oculto');

// 6. Restaurar
await p.getByRole('button', { name: 'Mostrar todos' }).click();
await p.waitForURL((u) => !u.search.includes('sinmov='));
await settle(p);
check('«Mostrar todos» restaura las filas y quita el aviso', (await p.locator('main table').first().locator('tbody th').allInnerTexts()).some((h) => /temporada/.test(h)) && (await notice(p).count()) === 0 && (await toggle(p).isChecked()));
await p.goto(BASE + '/comparativo?ejercicio=2026&periodo=7&vista=mensual');
await table(p).waitFor();
check('Volver a mostrar restaura la jerarquía completa', (await table(p).locator('tbody tr').count()) === rowsAll);

// 7. N/D no se oculta
await p.goto(BASE + '/comparativo?ejercicio=2026&periodo=7&vista=mensual&geo=mun-carmen&sinmov=ocultar');
await table(p).waitFor();
await settle(p);
const fgp = rowOf(p, /^Fondo General de Participaciones/);
check('Con municipio: filas N/D (no se registran por municipio) se quedan visibles', (await fgp.count()) === 1 && (await cell(fgp, 2)) === 'N/D');

// 8. Oscuro y 360 px
const d = await newPage({ colorScheme: 'dark' });
await d.goto(BASE + '/comparativo?ejercicio=2026&periodo=7&vista=mensual&sinmov=ocultar');
await table(d).waitFor();
await axe(d, 'comparativo con filas ocultas (oscuro)');
await d.screenshot({ path: OUT + 'sin-movimiento-oscuro.png' });
const m = await newPage({ viewport: { width: 360, height: 780 } });
await m.goto(BASE + '/resumen?ejercicio=2026&periodo=7&vista=mensual&sinmov=ocultar');
await m.getByRole('table', { name: /Resumen por rubro/ }).waitFor();
const overflow = await m.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
check('360px sin scroll horizontal', overflow <= 0, `${overflow}px`);
await axe(m, 'resumen con filas ocultas 360px');
await m.screenshot({ path: OUT + 'sin-movimiento-360.png', fullPage: true });

check('Sin errores de consola', errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} comprobaciones pasan`);
process.exit(failed.length ? 1 : 0);
