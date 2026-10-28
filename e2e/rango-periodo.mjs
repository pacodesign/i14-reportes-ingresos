// Verificación del rango personalizado de meses (marzo–junio) sin romper mensual ni acumulado.
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import AxeBuilder from '@axe-core/playwright';
import ExcelJS from 'exceljs';

const BASE = process.env.BASE ?? 'http://localhost:4173';
const OUT = fileURLToPath(new URL('./shots/', import.meta.url)); // ruta real (con espacios), no URL codificada
const results = [];
const check = (name, ok, extra = '') => { results.push({ name, ok }); console.log(`${ok ? 'PASA ' : 'FALLA'} · ${name}${extra ? ' · ' + extra : ''}`); };
const num = (t) => Number(String(t).replace(/[^\d.\-]/g, ''));
const fmtM = (n) => `$${(n / 1e6).toLocaleString('es-MX', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} M`;
const errors = [];

// Chrome instalado si existe; si no, el Chromium de Playwright (npx playwright install chromium).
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
const vista = (p, name) => p.getByRole('group', { name: 'Vista', exact: true }).getByText(name, { exact: true }).click();
const filtersSummary = (p) => p.getByRole('group', { name: 'Filtros de consulta' }).locator('p').last().innerText();
const compTotal = async (p) => {
  const t = p.getByRole('table', { name: /Ingresos presupuestarios recaudados/ });
  await t.waitFor();
  await settle(p);
  return t.getByRole('row').filter({ has: p.getByRole('rowheader', { name: 'Total de ingresos presupuestarios recaudados' }) }).locator('td').nth(2).locator('button').evaluate((b) => b.firstChild.textContent);
};

const p = await newPage();
// 1. Elegir marzo–junio desde el resumen, con rubro y municipio ya elegidos
await p.goto(BASE + '/resumen?ejercicio=2026&periodo=7&vista=acumulado&geo=mun-campeche');
await p.getByRole('table', { name: /Resumen por rubro/ }).waitFor();
await vista(p, 'Rango');
await p.waitForURL(/vista=rango/);
check('Rango por defecto: el trimestre que termina en el mes de corte', /inicio=5/.test(p.url()) && /periodo=7/.test(p.url()), p.url());
await p.getByRole('combobox', { name: 'Mes inicial' }).selectOption('3');
await p.waitForURL(/inicio=3/);
await p.getByRole('combobox', { name: 'Mes final' }).selectOption('6');
await p.waitForURL(/periodo=6/);
check('Marzo–junio seleccionable; URL con vista=rango&inicio=3&periodo=6', /vista=rango/.test(p.url()) && /inicio=3/.test(p.url()) && /periodo=6/.test(p.url()));
check('Los demás filtros se conservan (municipio)', /geo=mun-campeche/.test(p.url()));
await settle(p);
check('Resumen textual junto a los filtros', (await filtersSummary(p)).startsWith('Rango · Marzo–junio de 2026'), await filtersSummary(p));
check('Encabezado de la página refleja el rango', /Rango · Marzo–junio de 2026/.test(await p.locator('main header').first().innerText()));
const disabledFinal = await p.getByRole('combobox', { name: 'Mes final' }).locator('option[disabled]').allInnerTexts();
check('Mes final: los meses anteriores al inicial no se pueden elegir', disabledFinal.join(',') === 'Enero,Febrero', disabledFinal.join(','));
await p.getByRole('combobox', { name: 'Municipio' }).count(); // (MultiSelect: botón, no combobox)

// 2. Rango invertido: elegir agosto como inicial con junio como final → se corrige y se explica
await p.getByRole('combobox', { name: 'Mes inicial' }).selectOption('8');
await p.waitForURL(/inicio=8/);
check('Rango invertido se corrige (final = inicial) con mensaje entendible', /periodo=8/.test(p.url()) && (await p.getByText(/Ajustamos el mes final a agosto/).isVisible()));
await p.getByRole('combobox', { name: 'Mes inicial' }).selectOption('3');
await p.getByRole('combobox', { name: 'Mes final' }).selectOption('6');
await p.waitForURL(/inicio=3.*periodo=6|periodo=6.*inicio=3/);
await p.getByRole('button', { name: /^Municipio:/ }).click();
await p.getByRole('region', { name: 'Municipio' }).getByText('Todos los municipios', { exact: true }).click();
await p.keyboard.press('Escape');
await p.waitForURL((u) => !u.search.includes('geo='));
check('El mensaje de ajuste desaparece al volver a un rango válido', (await p.getByText(/Ajustamos el mes final/).count()) === 0);
await axe(p, 'resumen con rango (claro)');
await p.screenshot({ path: OUT + 'rango-resumen.png', fullPage: true });

// 3. Coherencia entre módulos
const kpiRec = await p.getByRole('heading', { name: 'Recaudación', exact: true }).locator('xpath=../..').locator('p').first().innerText();
await p.getByRole('link', { name: 'Comparativo de ingresos' }).click();
await p.waitForURL(/\/comparativo\?.*inicio=3/);
check('El rango persiste al ir al Comparativo', /vista=rango/.test(p.url()) && /periodo=6/.test(p.url()));
check('Título de la tabla con el rango', await p.getByRole('heading', { name: 'Ingresos presupuestarios recaudados Marzo–junio de 2026' }).isVisible());
const rangeTotal = num(await compTotal(p));
check('KPI Recaudación del Resumen = total del Comparativo', kpiRec === fmtM(rangeTotal), `${kpiRec} vs ${fmtM(rangeTotal)}`);
// Rango = acumulado a junio − acumulado a febrero (suma de meses, supuesto demostrativo)
const q = new URL(p.url()).searchParams;
const other = await newPage();
await other.goto(BASE + '/comparativo?ejercicio=2026&periodo=6&vista=acumulado');
const toJun = num(await compTotal(other));
await other.goto(BASE + '/comparativo?ejercicio=2026&periodo=2&vista=acumulado');
const toFeb = num(await compTotal(other));
check('Marzo–junio = acumulado a junio − acumulado a febrero', Math.abs(rangeTotal - (toJun - toFeb)) < 0.011, `${rangeTotal} vs ${toJun - toFeb}`);
await other.close();

// Detalle de cifra y exportación
const tb = p.getByRole('table', { name: /Ingresos presupuestarios recaudados/ });
await tb.getByRole('row').filter({ has: p.getByRole('rowheader', { name: 'Total de ingresos presupuestarios recaudados' }) }).locator('td').nth(2).locator('button').click();
const panel = p.getByRole('complementary', { name: 'Total de ingresos presupuestarios recaudados' });
await panel.waitFor();
check('Detalle de cifra con el rango', /Marzo–junio de 2026/.test(await panel.innerText()) && /Rango/.test(await panel.innerText()));
await p.keyboard.press('Escape');
const [dl] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Exportar a Excel' }).click()]);
await dl.saveAs(OUT + 'rango.xlsx');
const wb = new ExcelJS.Workbook();
await wb.xlsx.readFile(OUT + 'rango.xlsx');
const ws = wb.worksheets[0];
const head = [1, 2, 3, 4, 5].map((r) => String(ws.getCell(`A${r}`).value)).join(' | ');
check('Exportación: hoja y título con el rango', ws.name === 'MAR-JUN 2026 DEMO' && /Marzo–junio de 2026/.test(head) && /Vista: rango/.test(head), `${ws.name} · ${head}`);

await p.getByRole('link', { name: 'Explorar ingresos' }).click();
await p.waitForURL(/\/explorar\?.*inicio=3/);
await p.locator('main table').first().waitFor();
await settle(p);
const rootTotal = await p.locator('main table').first().locator('tbody tr').last().locator('td').nth(2).locator('button').evaluate((b) => b.firstChild.textContent);
check('El rango persiste en Explorar y la raíz = total del Comparativo', Math.abs(num(rootTotal) - rangeTotal) < 0.011 && /Marzo–junio de 2026/.test(await p.locator('main header').first().innerText()));
await p.reload();
await p.locator('main table').first().waitFor();
check('El rango se conserva al recargar', (await p.getByRole('radio', { name: 'Rango' }).isChecked()) && (await p.getByRole('combobox', { name: 'Mes inicial' }).inputValue()) === '3');

// 4. Cobertura: rango con meses sin captura
await p.goto(BASE + '/comparativo?ejercicio=2026&periodo=9&vista=rango&inicio=6');
await compTotal(p);
check('Junio–septiembre: aviso de cobertura (recaudación de junio a julio), comparaciones N/D', await p.getByText(/Se muestra lo recaudado de junio a julio/).isVisible());
await p.goto(BASE + '/comparativo?ejercicio=2026&periodo=10&vista=rango&inicio=8');
check('Agosto–octubre (sin captura): "Sin información", no ceros', (await compTotal(p)) === 'Sin información');

// 5. Las modalidades previas siguen funcionando
await p.goto(BASE + '/comparativo?ejercicio=2026&periodo=9&vista=acumulado');
await compTotal(p);
check('Enero–septiembre sigue funcionando como acumulado', await p.getByRole('heading', { name: 'Ingresos presupuestarios recaudados Enero–septiembre de 2026' }).isVisible() && !/inicio=/.test(p.url()));
await vista(p, 'Mensual');
await p.waitForURL(/vista=mensual/);
check('Septiembre sigue funcionando como consulta mensual', await p.getByRole('heading', { name: 'Ingresos presupuestarios recaudados Septiembre de 2026' }).waitFor({ timeout: 3000 }).then(() => true, () => false));
await p.goto(BASE + '/comparativo?ejercicio=2026&periodo=6');
await compTotal(p);
check('Enlace anterior sin "vista" abre como acumulado', /vista=acumulado/.test(p.url()) && (await p.getByRole('radio', { name: 'Acumulado' }).isChecked()));
await p.goto(BASE + '/comparativo?ejercicio=2026&periodo=3&vista=rango&inicio=6');
await compTotal(p);
check('URL con rango invertido se ordena (marzo–junio)', /inicio=3/.test(p.url()) && /periodo=6/.test(p.url()));

// 6. Accesibilidad y responsive
const d = await newPage({ colorScheme: 'dark' });
await d.goto(BASE + '/comparativo?ejercicio=2026&periodo=6&vista=rango&inicio=3');
await compTotal(d);
await axe(d, 'comparativo con rango (oscuro)');
await d.screenshot({ path: OUT + 'rango-comparativo-oscuro.png' });
const m = await newPage({ viewport: { width: 360, height: 780 } });
await m.goto(BASE + '/resumen?ejercicio=2026&periodo=6&vista=rango&inicio=3');
await m.getByRole('table', { name: /Resumen por rubro/ }).waitFor();
const overflow = await m.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
check('360px sin scroll horizontal', overflow <= 0, `${overflow}px`);
await axe(m, 'resumen con rango 360px');
await m.screenshot({ path: OUT + 'rango-360.png' });

check('Sin errores de consola', errors.length === 0, errors.slice(0, 3).join(' | '));
void q;
await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} comprobaciones pasan`);
process.exit(failed.length ? 1 : 0);
