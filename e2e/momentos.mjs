// Verificación del selector "Momento del ingreso": Recaudado sin cambios, rótulos coherentes, comparaciones pendientes.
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
const momentSelect = (p) => p.getByRole('combobox', { name: 'Momento del ingreso' });
const kpi = (p, name) => p.getByRole('heading', { name, exact: true }).locator('xpath=../..').locator('p').first().innerText();
/** Celda de la fila total del comparativo; `col` cuenta las columnas numéricas visibles. */
async function totalCell(p, plural, col) {
  const t = p.getByRole('table', { name: new RegExp(`Ingresos presupuestarios ${plural}`) });
  await t.waitFor();
  await settle(p);
  const cell = t.getByRole('row').filter({ has: p.getByRole('rowheader', { name: `Total de ingresos presupuestarios ${plural}` }) }).locator('td').nth(col);
  return (await cell.locator('button').count()) ? cell.locator('button').evaluate((b) => b.firstChild.textContent) : cell.innerText();
}

const p = await newPage();

// 1. Recaudado: predeterminado y sin cambios
await p.goto(BASE + '/resumen?ejercicio=2026&periodo=7&vista=acumulado');
await p.getByRole('table', { name: /Resumen por rubro/ }).waitFor();
check('Recaudado es el momento predeterminado', (await momentSelect(p).inputValue()) === 'recaudado' && !/momento=/.test(p.url()));
check('Recaudado: KPI "Recaudación" y "Ley de Ingresos estimada"', await p.getByRole('heading', { name: 'Recaudación', exact: true }).isVisible() && await p.getByRole('heading', { name: 'Ley de Ingresos estimada', exact: true }).isVisible());
const kpiRec = await kpi(p, 'Recaudación');
const options = await momentSelect(p).locator('option').evaluateAll((os) => os.map((o) => ({ v: o.value, t: o.textContent, d: o.disabled })).filter((o) => o.v));
check('Opciones: Estimado, Modificado, Devengado, Recaudado disponibles', options.filter((o) => !o.d).map((o) => o.v).join(',') === 'estimado,modificado,devengado,recaudado', options.map((o) => o.v).join(','));
check('Ampliación/Reducción, Ampliación y Reducción listadas como pendientes (deshabilitadas)', options.filter((o) => o.d).length === 3 && options.filter((o) => o.d).every((o) => /pendiente de validación/.test(o.t)));

// 2. Devengado en el Resumen
await momentSelect(p).selectOption('devengado');
await p.waitForURL(/momento=devengado/);
await settle(p);
check('URL con momento=devengado; los demás filtros se conservan', /periodo=7/.test(p.url()) && /vista=acumulado/.test(p.url()));
check('KPI "Devengado"; ningún KPI "Recaudación"', await p.getByRole('heading', { name: 'Devengado', exact: true }).isVisible() && (await p.getByRole('heading', { name: 'Recaudación', exact: true }).count()) === 0);
check('Aviso del momento: cifras de ejemplo, no provienen de Recaudado', await p.getByText(/no provienen de Recaudado ni de SIAF/).isVisible());
check('Avance: pendiente de validación (sin porcentaje)', (await kpi(p, 'Avance')).trim() === 'Pendiente', await kpi(p, 'Avance'));
const rubroHeaders = await p.getByRole('table', { name: /Resumen por rubro/ }).locator('thead').innerText();
check('Tabla por rubro sin rótulos de Recaudado', !/recaud|REC\b/i.test(rubroHeaders), rubroHeaders.replace(/\s+/g, ' '));
check('Resumen: fila total y descripción con el momento', await p.getByRole('table', { name: /Resumen por rubro/ }).getByRole('rowheader', { name: 'Total de ingresos presupuestarios devengados' }).isVisible() && !/recaudación/i.test(await p.locator('main header').first().innerText()));
check('Resumen textual de filtros con el momento', /Devengado/.test(await p.getByRole('group', { name: 'Filtros de consulta' }).locator('p').last().innerText()));
check('Sin bloque de no presupuestarios (solo acompaña a Recaudado)', (await p.getByText(/Ingresos no presupuestarios ·/).count()) === 0);
check('KPI Devengado ≠ KPI Recaudación (no se reutilizan cifras)', (await kpi(p, 'Devengado')) !== kpiRec, `${await kpi(p, 'Devengado')} vs ${kpiRec}`);
await axe(p, 'resumen devengado (claro)');
await p.screenshot({ path: OUT + 'momento-devengado-resumen.png', fullPage: true });

// 3. Devengado en el Comparativo: persistencia, rótulos y comparaciones pendientes
await p.getByRole('link', { name: 'Comparativo de ingresos' }).click();
await p.waitForURL(/\/comparativo\?.*momento=devengado/);
check('El momento persiste al ir al Comparativo', await p.getByRole('heading', { name: 'Ingresos presupuestarios devengados Enero–julio de 2026' }).isVisible());
const devTotal = num(await totalCell(p, 'devengados', 2));
const tableText = await p.getByRole('table', { name: /Ingresos presupuestarios devengados/ }).innerText();
// «Fondo de Fiscalización y Recaudación» es nombre de concepto, no rótulo de momento.
check('Tabla sin "recaudado" en encabezados ni total', !/recaudad/i.test(tableText));
check('% contra año anterior y contra la Ley: "Pendiente", no porcentajes', (await totalCell(p, 'devengados', 4)) === 'Pendiente' && (await totalCell(p, 'devengados', 6)) === 'Pendiente');
const rec = await newPage();
await rec.goto(BASE + '/comparativo?ejercicio=2026&periodo=7&vista=acumulado');
const recTotal = num(await totalCell(rec, 'recaudados', 2));
check('Recaudado sin cambios en el Comparativo; Devengado es otra cifra', recTotal > 0 && devTotal > 0 && devTotal !== recTotal, `${devTotal} vs ${recTotal}`);
await rec.close();
check('KPI del Resumen = total del Comparativo (devengado)', `$${(devTotal / 1e6).toLocaleString('es-MX', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} M` === (await (async () => { const r = await newPage(); await r.goto(BASE + '/resumen?ejercicio=2026&periodo=7&vista=acumulado&momento=devengado'); await r.getByRole('table', { name: /Resumen por rubro/ }).waitFor(); await settle(r); const v = await kpi(r, 'Devengado'); await r.close(); return v; })()));

// Detalle de cifra y exportación
await p.getByRole('table', { name: /Ingresos presupuestarios devengados/ }).getByRole('row').filter({ has: p.getByRole('rowheader', { name: 'Total de ingresos presupuestarios devengados' }) }).locator('td').nth(2).locator('button').click();
const panel = p.getByRole('complementary', { name: 'Total de ingresos presupuestarios devengados' });
await panel.waitFor();
check('Detalle de cifra rotulado como devengado, sin rótulos de recaudación', /Ingresos devengados 2026/.test(await panel.innerText()) && !/recaudad|Recaudación/i.test(await panel.innerText()));
await p.keyboard.press('Escape');
const [dl] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Exportar a Excel' }).click()]);
await dl.saveAs(OUT + 'momento-devengado.xlsx');
const wb = new ExcelJS.Workbook();
await wb.xlsx.readFile(OUT + 'momento-devengado.xlsx');
const ws = wb.worksheets[0];
const head = [1, 2, 3, 4, 5, 6].map((r) => String(ws.getCell(`A${r}`).value)).join(' | ');
check('Exportación: título y momento del ingreso', /Ingresos presupuestarios devengados/.test(head) && /Momento del ingreso: Devengado/.test(head), head);
await p.reload();
await p.getByRole('table', { name: /Ingresos presupuestarios devengados/ }).waitFor();
check('El momento se conserva al recargar', (await momentSelect(p).inputValue()) === 'devengado');

// 4. Estimado: la Ley no se compara consigo misma
await momentSelect(p).selectOption('estimado');
await p.waitForURL(/momento=estimado/);
const estHeaders = await p.getByRole('table', { name: /Ingresos presupuestarios estimados/ }).locator('thead th').allInnerTexts();
check('Estimado: sin columnas contra la Ley (Concepto + 4 columnas)', estHeaders.length === 5, estHeaders.join(' | ').replace(/\s+/g, ' '));
check('Estimado: diciembre sí tiene cifra (Ley calendarizada)', await (async () => {
  await p.getByRole('combobox', { name: 'Mes de corte' }).selectOption('12');
  await p.waitForURL(/periodo=12/);
  return num(await totalCell(p, 'estimados', 1)) > 0 && (await p.getByText('Periodo parcial', { exact: true }).count()) === 0;
})());
await p.goto(BASE + '/comparativo?ejercicio=2026&periodo=7&vista=acumulado&momento=estimado&geo=mun-campeche');
const estMun = await totalCell(p, 'estimados', 1);
check('Estimado por municipio: no aplica (N/D), nunca $0', !/\d/.test(estMun) && await p.getByText(/se registra para todo el Estado/).isVisible(), estMun);
await p.goto(BASE + '/resumen?ejercicio=2026&periodo=7&vista=acumulado&momento=estimado');
await p.getByRole('table', { name: /Resumen por rubro/ }).waitFor();
check('Resumen con Estimado: sin KPI duplicado de la Ley estimada', (await p.getByRole('heading', { name: 'Ley de Ingresos estimada', exact: true }).count()) === 0 && (await kpi(p, 'Avance')).trim() === 'No aplica');

// 5. Modificado
await p.goto(BASE + '/comparativo?ejercicio=2026&periodo=7&vista=acumulado&momento=modificado');
const modTotal = await totalCell(p, 'modificados', 2);
check('Modificado: título y total propios; comparaciones pendientes', /\d/.test(modTotal) && (await totalCell(p, 'modificados', 6)) === 'Pendiente' && await p.getByText(/Ley estimada \+ modificaciones de ejemplo/).isVisible());

// 6. Exploración: movimientos solo donde existen
await p.goto(BASE + '/explorar?ejercicio=2026&periodo=7&vista=acumulado&momento=devengado&nodo=1.1.02.01.00');
await p.getByText('Último nivel del clasificador').first().waitFor();
await settle(p);
const main = await p.locator('main').innerText();
check('Explorar devengado: movimientos de ejemplo del devengado', /4 Ley de Ingresos Devengada/.test(main) && /DEV-DEMO/.test(main) && !/5 Ley de Ingresos Recaudada/.test(main));
await momentSelect(p).selectOption('estimado');
await p.waitForURL(/momento=estimado/);
await settle(p);
check('Explorar estimado: "Sin movimientos para este momento"', await p.getByText('Sin movimientos para este momento').isVisible());

// 7. Compatibilidad: enlace sin momento = Recaudado
await p.goto(BASE + '/comparativo?ejercicio=2026&periodo=7&vista=acumulado');
check('Enlace sin "momento" abre Recaudado aunque la sesión tuviera otro', (await momentSelect(p).inputValue()) === 'recaudado' && num(await totalCell(p, 'recaudados', 2)) === recTotal);

// 8. Oscuro y 360px
const d = await newPage({ colorScheme: 'dark' });
await d.goto(BASE + '/comparativo?ejercicio=2026&periodo=7&vista=acumulado&momento=devengado');
await totalCell(d, 'devengados', 2);
await axe(d, 'comparativo devengado (oscuro)');
await d.screenshot({ path: OUT + 'momento-devengado-oscuro.png' });
const m = await newPage({ viewport: { width: 360, height: 780 } });
await m.goto(BASE + '/resumen?ejercicio=2026&periodo=7&vista=acumulado&momento=modificado');
await m.getByRole('table', { name: /Resumen por rubro/ }).waitFor();
const overflow = await m.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
check('360px sin scroll horizontal', overflow <= 0, `${overflow}px`);
await axe(m, 'resumen modificado 360px');
await m.screenshot({ path: OUT + 'momento-360.png' });

check('Sin errores de consola', errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} comprobaciones pasan`);
process.exit(failed.length ? 1 : 0);
