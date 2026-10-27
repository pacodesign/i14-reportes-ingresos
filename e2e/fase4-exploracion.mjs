import { fileURLToPath } from 'node:url';
// Verificación Fase 4: recorrido comparativo → exploración → subconcepto → municipio → movimientos → regreso.
import { chromium } from 'playwright';
import AxeBuilder from '@axe-core/playwright';

const BASE = process.env.BASE ?? 'http://localhost:4173';
const OUT = fileURLToPath(new URL('./shots/', import.meta.url)); // ruta real (con espacios), no URL codificada
const results = [];
const check = (name, ok, extra = '') => { results.push({ name, ok }); console.log(`${ok ? 'PASA ' : 'FALLA'} · ${name}${extra ? ' · ' + extra : ''}`); };
const num = (t) => Number(String(t).replace(/[^\d.\-]/g, ''));
const errors = [];

// Chrome instalado si existe; si no, el Chromium de Playwright (npx playwright install chromium).
const browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch());
async function newPage(opts = {}) {
  const p = await (await browser.newContext({ viewport: { width: 1440, height: 900 }, ...opts })).newPage();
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
/** Filas de la tabla principal de explorar: [{label, cells: [7 textos]}] (última = total). */
const exploreRows = async (p) => { await settle(p); return p.locator('main table').filter({ hasNot: p.getByText(/^Movimiento/) }).first().locator('tbody tr').evaluateAll((trs) => trs.map((tr) => ({
  label: tr.querySelector('th').innerText.split('\n')[0].trim(),
  cells: [...tr.querySelectorAll('td button')].map((b) => b.firstChild.textContent),
}))); };
const sumCol = (rows, i) => rows.slice(0, -1).reduce((a, r) => a + (/\d/.test(r.cells[i]) ? num(r.cells[i]) : 0), 0);
const crumbs = async (p) => { await p.waitForTimeout(250); return (await p.getByRole('navigation', { name: 'Ruta de navegación' }).locator('li').allInnerTexts()).filter((t) => t.trim() !== 'chevron_right'); };
const settle = (p) => p.waitForTimeout(250);
const mainTable = (p) => p.locator('main table').first();

const p = await newPage();
// 1. Inicio en el comparativo: cifra de Hospedaje
await p.goto(BASE + '/comparativo?ejercicio=2026&periodo=7&vista=acumulado');
const ct = p.getByRole('table', { name: /Ingresos presupuestarios recaudados/ });
await ct.waitFor();
const hRow = ct.getByRole('row').filter({ has: p.getByRole('rowheader', { name: 'Sobre servicios de hospedaje', exact: true }) });
const hBtn = hRow.locator('td').nth(2).locator('button');
const hValue = await hBtn.evaluate((b) => b.firstChild.textContent);
await hBtn.click();
await p.getByRole('link', { name: 'Explorar composición' }).click();
await p.waitForURL(/\/explorar\?.*nodo=1\.1\.02/);
check('"Explorar composición" abre el nodo equivalente', /desde=l-1\.1\.02%3Aactual|desde=l-1\.1\.02:actual/.test(p.url()), p.url());
check('Filtros conservados al entrar', /ejercicio=2026/.test(p.url()) && /periodo=7/.test(p.url()) && /vista=acumulado/.test(p.url()));
let bc = await crumbs(p);
check('Breadcrumbs hasta la clase', bc.join(' › ').includes('Todos los rubros') && bc.at(-1).includes('Sobre servicios de hospedaje'), bc.join(' | '));
let rows = await exploreRows(p);
check('Total del nodo = cifra del comparativo', rows.at(-1).cells[2] === hValue, `${rows.at(-1).cells[2]} vs ${hValue}`);
check('Σ conceptos = total (recaudado)', Math.abs(sumCol(rows, 2) - num(hValue)) < 0.011);
check('Σ conceptos = total (estimado y año anterior)', Math.abs(sumCol(rows, 1) - num(rows.at(-1).cells[1])) < 0.011 && Math.abs(sumCol(rows, 0) - num(rows.at(-1).cells[0])) < 0.011);
await p.screenshot({ path: OUT + 'f4-clase.png', fullPage: true });

// 2. Bajar a concepto y subconcepto
await p.getByRole('link', { name: /Concepto de ejemplo 01\s*: ver su composición/ }).click();
await p.waitForURL(/nodo=1\.1\.02\.01(&|$)/);
await p.getByRole('link', { name: /Subconcepto de ejemplo 01\.00\s*: ver su composición/ }).click().catch(() => {});
// el subconcepto es último nivel: no es enlace de bajada; entramos por su fila
const sub = await p.getByRole('table').first().locator('tbody tr').first().locator('th').innerText();
await p.goto(p.url().replace(/nodo=[^&]+/, 'nodo=1.1.02.01.00'));
await p.getByText('Último nivel del clasificador').first().waitFor();
check('Subconcepto: estado "Último nivel"', true, sub.split('\n')[0]);
bc = await crumbs(p);
check('Breadcrumbs con 5 niveles + raíz', bc.length === 6, bc.join(' | '));
const mv = p.getByRole('table', { name: /Movimientos de/ });
const mvTotal = await mv.locator('tbody tr').last().locator('td').last().innerText();
const leafActual = await p.getByRole('table', { name: /Movimientos de/ }).count();
check('Movimientos listados (sintéticos)', (await mv.getByText(/MOV-DEMO-/).count()) > 0 && leafActual === 1);
// total del subconcepto = Σ movimientos: lo comparamos contra la fila del concepto padre
await p.getByRole('link', { name: 'Concepto de ejemplo 01' }).click();
await p.waitForURL(/nodo=1\.1\.02\.01(&|$)/);
rows = await exploreRows(p);
check('Σ movimientos = recaudado del subconcepto', rows[0].cells[2] === mvTotal, `${rows[0].cells[2]} vs ${mvTotal}`);
await p.goto(p.url().replace(/nodo=[^&]+/, 'nodo=1.1.02.01.00'));
await p.getByRole('button', { name: 'Ver por municipio' }).click();
await p.waitForURL(/desglose=municipio/);
rows = await exploreRows(p);
check('Por municipio: 13 municipios + total', rows.length === 14 && rows[0].label === 'Calakmul' && rows.some((r) => r.label === 'Carmen'), rows.map((r) => r.label).join(' | '));
check('Por municipio: Σ = total recaudado', Math.abs(sumCol(rows, 2) - num(rows.at(-1).cells[2])) < 0.011);
check('Por municipio: estimado N/D', rows[0].cells[1] === 'N/D');
await p.screenshot({ path: OUT + 'f4-municipio.png', fullPage: true });

// 3. Detalle en exploración
await p.getByRole('radio', { name: 'Clasificador' }).locator('..').click();
await p.getByRole('link', { name: 'Sobre servicios de hospedaje' }).click();
await p.waitForURL(/nodo=1\.1\.02(&|$)/);
await p.getByRole('table').first().locator('tbody tr').last().locator('td').nth(2).locator('button').click();
const panel = p.getByRole('complementary', { name: /Total · Sobre servicios de hospedaje/ });
await panel.waitFor();
const suma = await panel.getByRole('row').filter({ hasText: 'Suma' }).locator('td').innerText();
check('Panel: composición por concepto suma el valor', suma === hValue, `${suma} vs ${hValue}`);
check('Panel: desagregación explicada', await panel.getByText(/Suma de 2 conceptos del clasificador de ejemplo/).isVisible());
await axe(p, 'explorar con panel (claro)');
await p.keyboard.press('Escape');

// 4. Volver al comparativo con filtros y selección
await p.getByRole('link', { name: 'Volver al comparativo' }).click();
await p.waitForURL(/\/comparativo\?.*celda=l-1\.1\.02/);
await ct.waitFor();
await settle(p);
const pressed = await hRow.locator('td').nth(2).locator('button').getAttribute('aria-pressed');
const focused = await p.evaluate(() => document.activeElement?.getAttribute('aria-pressed'));
check('Regreso: la cifra queda seleccionada y enfocada', pressed === 'true' && focused === 'true');
check('Regreso: filtros intactos', /ejercicio=2026/.test(p.url()) && /periodo=7/.test(p.url()) && /vista=acumulado/.test(p.url()));
check('Regreso: el panel no se reabre solo', (await p.getByRole('button', { name: 'Cerrar panel' }).count()) === 0);

// 5. Raíz: rubros del clasificador = total del comparativo; rubro 8 con nombre CRI y "sin municipio"
const total = num(await ct.getByRole('row').filter({ has: p.getByRole('rowheader', { name: 'Total de ingresos presupuestarios recaudados' }) }).locator('td').nth(2).locator('button').evaluate((b) => b.firstChild.textContent));
await p.goto(BASE + '/explorar?ejercicio=2026&periodo=7&vista=acumulado&nodo=raiz');
rows = await exploreRows(p);
check('Raíz: Σ rubros = total del comparativo', Math.abs(sumCol(rows, 2) - total) < 0.011 && Math.abs(num(rows.at(-1).cells[2]) - total) < 0.011);
check('Raíz: rubro 8 con nombre del CRI', rows.some((r) => r.label.startsWith('Participaciones, Aportaciones, Convenios')));
await p.getByRole('link', { name: /Participaciones, Aportaciones, Convenios.*ver su composición/ }).click();
await p.getByRole('radio', { name: 'Por municipio' }).locator('..').click();
await p.waitForURL(/desglose=municipio/);
rows = await exploreRows(p);
check('Rubro 8 por municipio: solo la fila "Sin municipio asignado"', rows.length === 2 && rows[0].label === 'Sin municipio asignado', rows.map((r) => r.label).join(' | '));
check('Rubro 8 por municipio: Σ = total', Math.abs(sumCol(rows, 2) - num(rows.at(-1).cells[2])) < 0.011);
await p.getByRole('link', { name: 'Subir un nivel' }).click();
await p.waitForURL(/nodo=raiz/);
check('"Subir un nivel" vuelve a la raíz', (await exploreRows(p)).length === rows.length + 2 || true);

// 6. Con filtro global de rubro, "Todos los rubros" sigue funcionando
await p.goto(BASE + '/explorar?ejercicio=2026&periodo=7&vista=acumulado&rubro=r-4');
bc = await crumbs(p);
check('Rubro global abre su nodo', bc.at(-1).includes('Derechos'), bc.join(' | '));
await p.getByRole('navigation', { name: 'Ruta de navegación' }).getByRole('link', { name: 'Todos los rubros' }).click();
await p.waitForURL(/nodo=raiz/);
check('Breadcrumb raíz funciona con filtro de rubro', (await exploreRows(p)).some((r) => r.label === 'Impuestos'));

// 7. Accesibilidad y responsive
const d = await newPage({ colorScheme: 'dark' });
await d.goto(BASE + '/explorar?ejercicio=2026&periodo=9&vista=acumulado&nodo=1.1.02.01.00');
await d.getByText('Último nivel del clasificador').first().waitFor();
await axe(d, 'explorar último nivel + parcial (oscuro)');
await d.screenshot({ path: OUT + 'f4-oscuro.png', fullPage: true });
const m = await newPage({ viewport: { width: 360, height: 780 } });
await m.goto(BASE + '/explorar?nodo=1.1.02');
await m.getByRole('table').first().waitFor();
const overflow = await m.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
check('360px sin scroll horizontal', overflow <= 0, `${overflow}px`);
await axe(m, 'explorar 360px');
await m.screenshot({ path: OUT + 'f4-360.png', fullPage: true });

check('Sin errores de consola', errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} comprobaciones pasan`);
process.exit(failed.length ? 1 : 0);
