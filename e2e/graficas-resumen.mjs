// Verificación de la visualización ejecutiva del Resumen (S-33): cifras iguales a las tablas, filtros, navegación y estados.
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import AxeBuilder from '@axe-core/playwright';

const BASE = process.env.BASE ?? 'http://localhost:4173';
const OUT = fileURLToPath(new URL('./shots/', import.meta.url)); // ruta real (con espacios), no URL codificada
const results = [];
const check = (name, ok, extra = '') => { results.push({ name, ok }); console.log(`${ok ? 'PASA ' : 'FALLA'} · ${name}${extra ? ' · ' + extra : ''}`); };
const num = (t) => Number(String(t).replace(/[^\d.\-]/g, ''));
const fmtM = (n) => `$${(n / 1e6).toLocaleString('es-MX', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} M`;
const errors = [];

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
const settle = (p) => p.waitForTimeout(300);
const open = async (p, qs) => { await p.goto(BASE + '/resumen?' + qs); await p.getByRole('table', { name: /Resumen por rubro|Resumen de/ }).waitFor(); await settle(p); };
const chart = (p, name) => p.getByRole('list', { name });
const unavailable = (p, title) => p.locator('section, article, div').filter({ has: p.getByRole('heading', { name: title }) }).last();

const p = await newPage();
await open(p, 'ejercicio=2026&periodo=7&vista=acumulado');

// 1. Las tres gráficas con ejercicio y periodo
check('Tres gráficas con ejercicio y periodo en el título', await p.getByRole('heading', { name: 'Ley estimada contra recaudado · Enero–julio de 2026' }).isVisible()
  && await p.getByRole('heading', { name: '2026 contra 2025 · Enero–julio de 2026' }).isVisible()
  && await p.getByRole('heading', { name: 'Distribución por rubro · Enero–julio de 2026' }).isVisible());
const dist = chart(p, /^Distribución de recaudado por rubro/);
check('Barras, no pastel: distribución con un renglón por rubro con cifras', (await dist.getByRole('listitem').count()) === 6);
check('Rubros sin cifras listados aparte, no como cero', (await p.getByText(/Sin información en el periodo \(no se grafican\): 2, 3, 7 y 9\./).count()) === 3);
check('Identificadas como datos de demostración', (await p.getByText('Datos de demostración').count()) >= 4);

// 2. Mismas cifras que tabla e indicadores
const tableActual = await p.getByRole('table', { name: /Resumen por rubro/ }).getByRole('row').filter({ has: p.getByRole('rowheader', { name: /^1 · Impuestos/ }) }).locator('td').nth(2).locator('button').evaluate((b) => b.firstChild.textContent);
const impLink = dist.getByRole('link', { name: /^1 · Impuestos:/ });
const impName = await impLink.textContent();
check('Distribución: Impuestos = tabla (en millones)', impName.includes(fmtM(num(tableActual))), `${impName} vs ${fmtM(num(tableActual))}`);
const kpi = await p.getByRole('heading', { name: 'Recaudación', exact: true }).locator('xpath=../..').locator('p').first().innerText();
check('Total de la distribución = KPI Recaudación', await p.getByText(new RegExp(`participación de cada rubro en el total \\(${kpi.replace(/[$.]/g, '\\$&')}\\)`)).isVisible(), kpi);
const est = chart(p, /^Ley estimada contra recaudado por rubro/);
const estName = await est.getByRole('link', { name: /^1 · Impuestos:/ }).textContent();
check('Nombre accesible con todas las cifras (equivalente textual)', /Ingresos estimados 2026, \$[\d,.]+ M; Ingresos recaudados 2026, \$[\d,.]+ M; Avance [\d.]+ %/.test(estName), estName);
const avanceTabla = await p.getByRole('table', { name: /^Avance por rubro/ }).getByRole('row').filter({ has: p.getByRole('rowheader', { name: /^1 · Impuestos/ }) }).locator('td').nth(0).innerText();
check('Avance de la gráfica = avance de la tabla', estName.includes(`Avance ${avanceTabla.trim()}`), `${avanceTabla} · ${estName}`);

// 3. Navegación al detalle conservando filtros
await p.goto(BASE + '/resumen?ejercicio=2026&periodo=7&vista=acumulado&geo=mun-carmen');
await p.getByRole('table', { name: /Resumen por rubro/ }).waitFor();
await settle(p);
await chart(p, /^Distribución de recaudado por rubro/).getByRole('link', { name: /^1 · Impuestos:/ }).click();
await p.waitForURL(/\/comparativo\?/);
check('Elegir un rubro lleva al comparativo filtrado, con los filtros', /rubro=r-1/.test(p.url()) && /periodo=7/.test(p.url()) && /vista=acumulado/.test(p.url()) && /geo=mun-carmen/.test(p.url()), p.url());

// 4. Responden a filtros
await open(p, 'ejercicio=2026&periodo=7&vista=mensual');
check('Vista mensual: títulos con «Julio de 2026»', await p.getByRole('heading', { name: 'Distribución por rubro · Julio de 2026' }).isVisible());
const impMensual = await chart(p, /^Distribución de recaudado por rubro/).getByRole('link', { name: /^1 · Impuestos:/ }).textContent();
check('Las cifras cambian con el periodo', impMensual !== impName);
await open(p, 'ejercicio=2026&periodo=7&vista=acumulado&rubro=r-1');
check('Con rubro: la distribución es por concepto del rubro', await p.getByRole('heading', { name: 'Distribución por concepto · Enero–julio de 2026' }).isVisible() && (await chart(p, /^Distribución de recaudado por concepto/).getByRole('listitem').filter({ hasText: /Impuestos sobre nóminas/ }).count()) === 1);

// 5. Solo comparaciones compatibles
await open(p, 'ejercicio=2026&periodo=7&vista=acumulado&geo=mun-carmen');
check('Municipio: sin Ley por municipio → «Comparación no disponible» con qué hacer', (await p.getByRole('heading', { name: 'Comparación no disponible' }).count()) === 1 && await p.getByText(/Quita el filtro de municipio/).isVisible());
check('Municipio: contra el año anterior sí se grafica', (await chart(p, /^Recaudado 2026 contra 2025/).getByRole('listitem').count()) > 0);
await open(p, 'ejercicio=2026&periodo=7&vista=acumulado&momento=devengado');
check('Devengado: comparaciones pendientes (no se grafican)', (await p.getByRole('heading', { name: 'Comparación no disponible' }).count()) === 2 && (await p.getByText(/Cambia el momento del ingreso a Recaudado/).count()) === 2);
check('Devengado: la distribución usa sus propias cifras', await p.getByText(/Ingresos devengados 2026: participación/).isVisible());
await open(p, 'ejercicio=2026&periodo=9&vista=rango&inicio=6');
check('Periodo parcial: comparaciones no disponibles; distribución lo indica', (await p.getByRole('heading', { name: 'Comparación no disponible' }).count()) === 2 && await p.getByText(/Periodo parcial: solo los meses con información, hasta julio/).isVisible());
await open(p, 'ejercicio=2026&periodo=9&vista=mensual');
check('Mes sin captura: ninguna gráfica vacía como resultado', (await p.getByRole('heading', { name: 'Comparación no disponible' }).count()) === 3 && (await p.getByRole('list', { name: /^Distribución/ }).count()) === 0);

// 6. Teclado, oscuro y móvil
await open(p, 'ejercicio=2026&periodo=7&vista=acumulado');
await chart(p, /^Ley estimada contra recaudado/).getByRole('link').first().focus();
check('Teclado: cada barra es un enlace enfocable', await chart(p, /^Ley estimada contra recaudado/).getByRole('link').first().evaluate((el) => el === document.activeElement));
await axe(p, 'resumen con gráficas (claro)');
const d = await newPage({ colorScheme: 'dark' });
await open(d, 'ejercicio=2026&periodo=7&vista=acumulado');
await axe(d, 'resumen con gráficas (oscuro)');
await d.getByRole('heading', { name: /^Ley estimada contra/ }).scrollIntoViewIfNeeded();
await d.screenshot({ path: OUT + 'graficas-oscuro.png' });
const m = await newPage({ viewport: { width: 360, height: 780 } });
await open(m, 'ejercicio=2026&periodo=7&vista=acumulado');
const overflow = await m.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
check('360px sin scroll horizontal', overflow <= 0, `${overflow}px`);
const narrowBar = await chart(m, /^Distribución de recaudado/).getByRole('listitem').last().boundingBox();
check('360px: las barras caben en la pantalla', narrowBar.x >= 0 && narrowBar.x + narrowBar.width <= 360, JSON.stringify(narrowBar));
await axe(m, 'resumen con gráficas 360px');
await m.screenshot({ path: OUT + 'graficas-360.png', fullPage: true });

check('Sin errores de consola', errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} comprobaciones pasan`);
process.exit(failed.length ? 1 : 0);
