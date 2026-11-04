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
// Orden institucional (S-34): 1 → 9 y el 0 al final. Columnas como el comparativo: año anterior · estimado · recaudado · diferencia · %.
const ORDER = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];
check('Desglose: 10 rubros presupuestarios del CRI (1–9 y 0 al final) + total', rubros.length === 10 && rubros.every((r, i) => r.label.startsWith(`${ORDER[i]} · `)) && rows.at(-1).label === T, rows.map((r) => r.label).join(' | '));
// Equivalencia con el comparativo: el rubro 8 es el grupo de participaciones y aportaciones.
const compLabel = (l) => (l.startsWith('8 · ') ? 'Participaciones, aportaciones, convenios, incentivos y fondos distintos de aportaciones' : l.replace(/^\d · /, ''));
const withData = rubros.filter((r) => r.cells[2] !== 'Sin información');
check('Desglose: cada rubro con datos = su fila del comparativo', withData.length === 6 && withData.every((r) => comp[compLabel(r.label)] && [0, 1, 2, 3].every((i) => r.cells[i] === comp[compLabel(r.label)][i])), withData.map((r) => r.label.slice(0, 3)).join(' '));
check('Desglose: rubros 2, 3, 7 y 9 en "Sin información"', ['2', '3', '7', '9'].every((c) => rubros.find((r) => r.label.startsWith(`${c} · `)).cells[2] === 'Sin información'));
const sum = rubros.reduce((a, r) => a + (/\d/.test(r.cells[2]) ? num(r.cells[2]) : 0), 0);
check('Desglose: Σ rubros = total', Math.abs(sum - act) < 0.011, `${sum} vs ${act}`);
const nbTable = p.getByRole('table', { name: /Ingresos no presupuestarios/ });
const nb = await nbTable.locator('tbody tr').evaluateAll((trs) => trs.map((tr) => ({ label: tr.querySelector('th').innerText.trim(), cells: [...tr.querySelectorAll('td')].map((td) => td.innerText.split('\n')[0]) })));
check('No presupuestarios: A–D + total, en bloque aparte', nb.length === 5 && ['A', 'B', 'C', 'D'].every((c, i) => nb[i].label.startsWith(`${c} · `)), nb.map((r) => r.label.slice(0, 1)).join(' '));
check('No presupuestarios: Σ = su total y estimado N/D', Math.abs(nb.slice(0, 4).reduce((a, r) => a + num(r.cells[2]), 0) - num(nb[4].cells[2])) < 0.011 && nb[0].cells[1] === 'N/D');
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

// Parcial y municipio
await p.goto(BASE + '/resumen?ejercicio=2026&periodo=9&vista=acumulado');
await p.getByRole('table', { name: /Resumen por rubro/ }).waitFor();
check('Septiembre acumulado: aviso parcial', await p.getByText(/está registrada hasta/).isVisible());
check('Parcial: avance del periodo N/D', (await kpiValue(p, 'Avance')) === 'N/D');
const sec2 = await kpi(p, 'Avance').getByText(/^Anual/).locator('..').innerText();
check('Parcial: avance anual sí se muestra', /\d/.test(sec2), sec2);
await p.screenshot({ path: OUT + 'f3-parcial.png' });
await p.goto(BASE + '/resumen?ejercicio=2026&periodo=7&vista=acumulado&geo=mun-campeche');
await p.getByRole('table', { name: /Resumen por rubro/ }).waitFor();
check('Municipio: estimado y avance N/D con aviso', (await kpiValue(p, 'Ley de Ingresos estimada')) === 'N/D' && (await kpiValue(p, 'Avance')) === 'N/D' && (await p.getByText('Consulta por municipio').isVisible()));
await p.getByRole('button', { name: /^Municipio:/ }).click();
const munOpts = await p.getByRole('region', { name: 'Municipio' }).getByRole('checkbox').evaluateAll((els) => els.map((e) => e.closest('label').lastElementChild.textContent.trim()));
check('Filtro "Municipio" (multiselect): «Todos los municipios» + los 13 municipios de Campeche', munOpts.length === 14 && munOpts[0] === 'Todos los municipios' && munOpts.includes('Campeche') && munOpts.includes('Carmen') && munOpts.includes('Dzitbalché'), munOpts.join(', '));
await p.keyboard.press('Escape');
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
