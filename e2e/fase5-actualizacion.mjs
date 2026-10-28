import { fileURLToPath } from 'node:url';
// Verificación Fase 5: actualización simulada y flujo D (actualizar → disponibilidad → consulta).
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
const status = (p) => p.locator('dt', { hasText: 'Estado' }).locator('xpath=following-sibling::dd[1]').innerText();
const totalActual = async (p) => {
  const t = p.getByRole('table', { name: /Ingresos presupuestarios recaudados/ });
  await t.waitFor();
  await p.waitForTimeout(200);
  return t.getByRole('row').filter({ has: p.getByRole('rowheader', { name: 'Total de ingresos presupuestarios recaudados' }) }).locator('td').nth(2).locator('button').evaluate((b) => b.firstChild.textContent);
};
const processBtn = (p) => p.getByRole('button', { name: /Procesar información|Procesando/ });

const p = await newPage();
// Estado inicial
await p.goto(BASE + '/actualizar?ejercicio=2026&periodo=8&vista=mensual');
await p.getByText(/no se conecta a SIAF/).waitFor();
check('Aviso permanente de simulación', await p.getByText(/no se conecta a SIAF ni modifica registros/).isVisible());
check('Agosto 2026: estado Pendiente', (await status(p)).includes('Pendiente'));
check('Agosto marcado como "Siguiente"', await p.locator('li', { hasText: 'Agosto' }).getByText('Siguiente').isVisible());
check('Mes en el filtro marcado "sin recaudación"', (await p.getByRole('combobox', { name: /^Mes( de corte)?$/ }).locator('option:checked').innerText()).includes('sin recaudación'));

// No se salta periodos
await p.getByRole('combobox', { name: /^Mes( de corte)?$/ }).selectOption('9');
await p.waitForURL(/periodo=9/);
check('Septiembre: botón deshabilitado y motivo', (await processBtn(p).isDisabled()) && (await p.getByText(/Primero procesa agosto 2026/).isVisible()));
await p.getByRole('combobox', { name: /^Mes( de corte)?$/ }).selectOption('8');
await p.waitForURL(/periodo=8/);

// Escenario con error
await p.getByRole('combobox', { name: 'Escenario de simulación' }).selectOption('clave-no-reconocida');
await processBtn(p).click();
check('Estados intermedios: Procesando', (await status(p)).includes('Procesando'));
await p.getByText(/No se pudo preparar agosto 2026/).waitFor({ timeout: 10000 });
check('Error simulado: estado "Error (simulado)"', (await status(p)).includes('Error'));
check('Error simulado: falla el reconocimiento del clasificador', await p.getByRole('listitem').filter({ hasText: 'Reconocimiento del clasificador' }).getByText('Error', { exact: true }).isVisible());
check('Error simulado: dice qué hacer', await p.getByText(/procesar de nuevo con el escenario/).isVisible());
await p.screenshot({ path: OUT + 'f5-error.png', fullPage: true });
await axe(p, 'actualizar con error (claro)');

// Escenario correcto, con teclado
await p.getByRole('combobox', { name: 'Escenario de simulación' }).selectOption('correcto');
await processBtn(p).focus();
await p.keyboard.press('Enter');
await p.getByText('Agosto 2026 disponible').waitFor({ timeout: 10000 });
check('Procesar con teclado → disponible', (await status(p)).includes('Disponible'));
const checks = await p.getByRole('list', { name: 'Comprobaciones (simuladas)' }).getByRole('listitem').filter({ hasText: /Correcto/ }).count();
check('Cinco comprobaciones en "Correcto"', checks === 5, `${checks}`);
const banner = await p.getByText(/Se incorporaron \d+ movimientos sintéticos/).innerText();
const processedTotal = num(banner.match(/por ([\d,.]+?) pesos/)[1]);
check('Historial con 2 procesamientos (error y disponible)', (await p.getByRole('list', { name: 'Historial de procesamientos' }).getByRole('listitem').count()) === 2);
check('Filtro de mes ya sin "sin recaudación"', !(await p.getByRole('combobox', { name: /^Mes( de corte)?$/ }).locator('option:checked').innerText()).includes('sin recaudación'));
await p.screenshot({ path: OUT + 'f5-disponible.png', fullPage: true });

// Flujo D: disponibilidad → consulta
await p.getByRole('link', { name: 'Ver comparativo' }).click();
await p.waitForURL(/\/comparativo\?.*periodo=8/);
const aug = await totalActual(p);
check('Comparativo agosto (mensual) = total procesado', Math.abs(num(aug) - processedTotal) < 0.011, `${aug} vs ${processedTotal}`);
await p.getByRole('radio', { name: 'Acumulado' }).locator('..').click();
await p.waitForURL(/vista=acumulado/);
await totalActual(p);
const parciales = await p.getByText(/está registrada hasta/).count();
check('Acumulado a agosto ya no es parcial', parciales === 0, `${parciales} avisos · ${p.url()}`);
await p.getByRole('link', { name: 'Resumen ejecutivo' }).click();
await p.getByRole('table', { name: /Resumen por rubro/ }).waitFor();
const avance = await p.getByRole('heading', { name: 'Avance', exact: true }).locator('xpath=../..').locator('p').first().innerText();
check('Resumen: avance del periodo determinado', /\d/.test(avance), avance);
await p.goto(BASE + '/explorar?ejercicio=2026&periodo=8&vista=mensual&nodo=raiz');
await p.locator('main table').first().waitFor();
await p.waitForTimeout(200);
const rootTotal = await p.locator('main table').first().locator('tbody tr').last().locator('td').nth(2).locator('button').evaluate((b) => b.firstChild.textContent);
check('Exploración: raíz de agosto = total procesado', Math.abs(num(rootTotal) - processedTotal) < 0.011);
await p.reload();
await p.locator('main table').first().waitFor();
check('Se conserva al recargar (sesión)', !(await p.getByRole('combobox', { name: /^Mes( de corte)?$/ }).locator('option:checked').innerText()).includes('sin recaudación'));

// Restablecer
await p.getByRole('link', { name: 'Actualizar información' }).click();
await p.getByRole('button', { name: 'Restablecer datos de demostración' }).click();
await p.getByRole('dialog').getByRole('button', { name: 'Restablecer' }).click();
await p.getByText('Sin procesamientos en esta sesión').waitFor();
check('Restablecer: historial vacío y agosto pendiente', (await status(p)).includes('Pendiente'));
await p.goto(BASE + '/comparativo?ejercicio=2026&periodo=8&vista=mensual');
check('Restablecer: agosto vuelve a "Sin información"', (await totalActual(p)) === 'Sin información');

// Accesibilidad y responsive
const d = await newPage({ colorScheme: 'dark' });
await d.goto(BASE + '/actualizar?ejercicio=2026&periodo=8');
await d.getByText(/no se conecta a SIAF/).waitFor();
await d.getByRole('button', { name: 'Procesar información' }).click();
await d.getByText('Agosto 2026 disponible').waitFor({ timeout: 10000 });
await axe(d, 'actualizar disponible (oscuro)');
await d.screenshot({ path: OUT + 'f5-oscuro.png', fullPage: true });
const m = await newPage({ viewport: { width: 360, height: 780 } });
await m.goto(BASE + '/actualizar');
await m.getByText(/no se conecta a SIAF/).waitFor();
const overflow = await m.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
check('360px sin scroll horizontal', overflow <= 0, `${overflow}px`);
await axe(m, 'actualizar 360px');

check('Sin errores de consola', errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} comprobaciones pasan`);
process.exit(failed.length ? 1 : 0);
