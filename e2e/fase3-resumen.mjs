import { fileURLToPath } from 'node:url';
// Verificación Fase 3: resumen ejecutivo = mismas cifras que el comparativo.
import { chromium } from 'playwright';
import AxeBuilder from '@axe-core/playwright';

const BASE = process.env.BASE ?? 'http://localhost:4173';
const OUT = fileURLToPath(new URL('./shots/', import.meta.url)); // ruta real (con espacios), no URL codificada
const results = [];
const check = (name, ok, extra = '') => { results.push({ name, ok }); console.log(`${ok ? 'PASA ' : 'FALLA'} · ${name}${extra ? ' · ' + extra : ''}`); };
const num = (t) => Number(String(t).replace(/[^\d.\-]/g, ''));
const fmtM = (n) => `$${(n / 1e6).toLocaleString('es-MX', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} M`;
const fmtP = (n) => `${n.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} %`;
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
const btnText = (loc) => loc.locator('button').first().evaluate((b) => b.firstChild.textContent);
/** Lee filas del comparativo: { label → [colTexts] } */
async function comparativoRows(p, url) {
  await p.goto(url);
  const t = p.getByRole('table', { name: /Ingresos presupuestarios recaudados/ });
  await t.waitFor();
  return t.locator('tbody tr').evaluateAll((trs) => Object.fromEntries(trs.map((tr) => [
    tr.querySelector('th').textContent.trim(),
    [...tr.querySelectorAll('td button')].map((b) => b.firstChild.textContent),
  ])));
}
const kpi = (p, label) => p.getByRole('heading', { name: label, exact: true }).locator('xpath=../..');
const kpiValue = async (p, label) => (await kpi(p, label).locator('p').first().innerText()).trim();

let p = await newPage();
const comp = await comparativoRows(p, BASE + '/comparativo?ejercicio=2026&periodo=7&vista=acumulado');
const T = 'Total de ingresos presupuestarios recaudados';
const [prior, est, act] = comp[T].slice(0, 3).map(num);

await p.goto(BASE + '/resumen?ejercicio=2026&periodo=7&vista=acumulado');
const table = p.getByRole('table', { name: /Resumen por rubro/ });
await table.waitFor();
check('KPI Recaudación = total del comparativo', (await kpiValue(p, 'Recaudación')) === fmtM(act), `${await kpiValue(p, 'Recaudación')} vs ${fmtM(act)}`);
check('KPI Ley estimada = total del comparativo', (await kpiValue(p, 'Ley de Ingresos estimada')) === fmtM(est));
check('KPI Avance del periodo = recaudado ÷ estimado × 100', (await kpiValue(p, 'Avance')) === fmtP((act / est) * 100), `${await kpiValue(p, 'Avance')}`);
check('KPI Contra 2025 = "% vs. 2025" del comparativo', (await kpiValue(p, 'Contra 2025')) === `${comp[T][4]} %`, `${await kpiValue(p, 'Contra 2025')} vs ${comp[T][4]}`);

// Avance anual = recaudado acumulado ÷ LI enero–diciembre (del comparativo a diciembre)
const dic = await comparativoRows(p, BASE + '/comparativo?ejercicio=2026&periodo=12&vista=acumulado');
const annualLI = num(dic[T][1]);
await p.goto(BASE + '/resumen?ejercicio=2026&periodo=7&vista=acumulado');
await table.waitFor();
const secondary = await kpi(p, 'Avance').getByText(/^Anual/).locator('..').innerText();
check('KPI Avance anual = acumulado ÷ LI anual', secondary.includes(fmtP((act / annualLI) * 100)), `${secondary} vs ${fmtP((act / annualLI) * 100)}`);

// Desglose por rubro = filas del comparativo y Σ = total
const rows = await table.locator('tbody tr').evaluateAll((trs) => trs.map((tr) => ({
  label: tr.querySelector('th').innerText.split('\n')[0].trim(),
  cells: [...tr.querySelectorAll('td')].map((td) => (td.querySelector('button') ? td.querySelector('button').firstChild.textContent : td.innerText.split('\n')[0])),
})));
const rubros = rows.slice(0, -1);
check('Desglose: 5 rubros + total', rubros.length === 5 && rows.at(-1).label === T, rows.map((r) => r.label).join(' | '));
check('Desglose: cada rubro = su fila del comparativo', rubros.every((r) => comp[r.label] && r.cells[0] === comp[r.label][2] && r.cells[1] === comp[r.label][1]));
const sum = rubros.reduce((a, r) => a + num(r.cells[0]), 0);
check('Desglose: Σ rubros = total', Math.abs(sum - act) < 0.011, `${sum} vs ${act}`);
await p.screenshot({ path: OUT + 'f3-resumen-1440.png', fullPage: true });

// Detalle desde KPI y desde celda
await kpi(p, 'Recaudación').getByRole('button', { name: /Ver detalle/ }).click();
const panel = p.getByRole('complementary', { name: T });
await panel.waitFor();
check('KPI "Ver detalle" abre el panel del total', await panel.isVisible());
await axe(p, 'resumen con panel (claro)');
await p.keyboard.press('Escape');
check('Esc devuelve el foco al botón del KPI', await p.evaluate(() => /Ver detalle/.test(document.activeElement?.textContent ?? '')));
const cell = table.locator('tbody tr').filter({ hasText: 'Derechos' }).locator('td').first().locator('button');
await cell.click();
check('Cifra del desglose abre su detalle', await p.getByRole('complementary', { name: 'Derechos' }).isVisible());
await p.keyboard.press('Escape');

// Rubro → comparativo filtrado, vista conservada
await p.getByRole('radio', { name: 'Mensual' }).locator('..').click();
await p.waitForURL(/vista=mensual/);
await table.getByRole('link', { name: /Impuestos\s*: ver en el comparativo/ }).click();
await p.waitForURL(/comparativo\?.*rubro=r-1/);
check('Rubro abre el comparativo filtrado y con vista mensual', /vista=mensual/.test(p.url()) && (await p.getByRole('radio', { name: 'Mensual' }).isChecked()));
// Vista se conserva al navegar por el menú
await p.getByRole('link', { name: 'Resumen ejecutivo' }).click();
await p.waitForURL(/resumen\?.*vista=mensual/);
check('Vista y rubro se conservan al volver por el menú', /rubro=r-1/.test(p.url()));
await p.getByRole('table', { name: /Resumen de Impuestos/ }).waitFor();
const tipos = await p.getByRole('table', { name: /Resumen de Impuestos/ }).locator('tbody th').allInnerTexts();
check('Filtro de rubro: desglose por tipos', tipos[0].startsWith('Impuestos sobre los ingresos') && tipos.at(-1).startsWith('Impuestos'), tipos.join(' | '));
await p.getByRole('button', { name: 'Ver comparativo completo' }).or(p.getByRole('link', { name: 'Ver comparativo completo' })).click();
await p.waitForURL(/comparativo\?.*rubro=r-1/);
check('CTA "Ver comparativo completo" conserva filtros', /vista=mensual/.test(p.url()));

// Parcial y delegación
await p.goto(BASE + '/resumen?ejercicio=2026&periodo=9&vista=acumulado');
await p.getByRole('table', { name: /Resumen por rubro/ }).waitFor();
check('Septiembre acumulado: aviso parcial', await p.getByText('Periodo parcial').isVisible());
check('Parcial: avance del periodo N/D', (await kpiValue(p, 'Avance')) === 'N/D');
const sec2 = await kpi(p, 'Avance').getByText(/^Anual/).locator('..').innerText();
check('Parcial: avance anual sí se muestra', /\d/.test(sec2), sec2);
await p.screenshot({ path: OUT + 'f3-parcial.png' });
await p.goto(BASE + '/resumen?ejercicio=2026&periodo=7&vista=acumulado&geo=del-a');
await p.getByRole('table', { name: /Resumen por rubro/ }).waitFor();
check('Delegación: estimado y avance N/D con aviso', (await kpiValue(p, 'Ley de Ingresos estimada')) === 'N/D' && (await kpiValue(p, 'Avance')) === 'N/D' && (await p.getByText('Consulta por delegación').isVisible()));
await p.goto(BASE + '/resumen?ejercicio=2026&periodo=9&vista=mensual');
await p.getByRole('table', { name: /Resumen por rubro/ }).waitFor();
check('Mes sin captura: recaudación "Sin información"', (await kpiValue(p, 'Recaudación')) === 'Sin información');

// Accesibilidad y responsive
const d = await newPage({ colorScheme: 'dark' });
await d.goto(BASE + '/resumen?ejercicio=2026&periodo=7&vista=acumulado');
await d.getByRole('table', { name: /Resumen por rubro/ }).waitFor();
await axe(d, 'resumen (oscuro)');
await d.screenshot({ path: OUT + 'f3-oscuro.png', fullPage: true });
await d.goto(BASE + '/ui-kit#components');
await axe(d, 'UI Kit (oscuro)');
const m = await newPage({ viewport: { width: 360, height: 780 } });
await m.goto(BASE + '/resumen');
await m.getByRole('table', { name: /Resumen por rubro/ }).waitFor();
const overflow = await m.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
check('360px sin scroll horizontal', overflow <= 0, `${overflow}px`);
await axe(m, 'resumen 360px');
await m.screenshot({ path: OUT + 'f3-360.png', fullPage: true });

check('Sin errores de consola', errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} comprobaciones pasan`);
process.exit(failed.length ? 1 : 0);
