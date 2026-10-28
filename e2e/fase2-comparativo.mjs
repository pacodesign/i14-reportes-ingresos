import { fileURLToPath } from 'node:url';
// Verificación Fase 2: comparativo, filtros, vista, detalle, exportación, accesibilidad.
import { chromium } from 'playwright';
import AxeBuilder from '@axe-core/playwright';
import ExcelJS from 'exceljs';

const BASE = process.env.BASE ?? 'http://localhost:4173';
const OUT = fileURLToPath(new URL('./shots/', import.meta.url)); // ruta real (con espacios), no URL codificada
const results = [];
const check = (name, ok, extra = '') => { results.push({ name, ok }); console.log(`${ok ? 'PASA ' : 'FALLA'} · ${name}${extra ? ' · ' + extra : ''}`); };
const num = (t) => Number(t.replace(/[^\d.\-−]/g, '').replace('−', '-'));
const errors = [];

// Chrome instalado si existe; si no, el Chromium de Playwright (npx playwright install chromium).
const browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch());
async function newPage(opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true, ...opts });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  return p;
}
const table = (p) => p.getByRole('table', { name: /Ingresos presupuestarios recaudados/ });
const row = (p, label) => table(p).getByRole('row').filter({ has: p.getByRole('rowheader', { name: label, exact: true }) }).first();
const cellText = async (p, label, colIndex) => (await row(p, label).locator('td').nth(colIndex).innerText()).split('\n')[0].split(',')[0] === '' ? '' : (await row(p, label).locator('td').nth(colIndex).locator('button').evaluate((b) => b.firstChild.textContent));
async function axe(p, label) {
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(450);
  const r = await new AxeBuilder({ page: p }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  check(`axe · ${label}`, r.violations.length === 0, r.violations.map((v) => `${v.id}(${v.nodes.length}): ${v.nodes[0]?.target}`).join(' | '));
}

let p = await newPage();
await p.goto(BASE + '/comparativo');
await p.waitForURL(/ejercicio=2026&periodo=7/);
await table(p).waitFor();
check('Por defecto: 2026, julio, acumulado', await p.getByRole('heading', { name: 'Ingresos presupuestarios recaudados Enero–julio de 2026' }).isVisible());

// Reconciliación en pantalla: total = fuentes locales + federales (recaudado 2026, columna 3 = índice 2)
const total = num(await cellText(p, 'Total de ingresos presupuestarios recaudados', 2));
const loc = num(await cellText(p, 'Ingresos de fuentes locales', 2));
const fed = num(await cellText(p, 'Participaciones, aportaciones, convenios, incentivos y fondos distintos de aportaciones', 2));
const fin = num(await cellText(p, 'Financiamientos', 2));
check('Total = Σ grupos en pantalla', Math.abs(total - (loc + fed + fin)) < 0.011, `${total} vs ${loc + fed + fin}`);
const hdrs = await table(p).locator('thead th').allInnerTexts();
check('Columnas en orden y nombres del comparativo', hdrs[1] === 'Ingresos recaudados 2025' && hdrs[2] === 'Ingresos estimados 2026' && hdrs[3] === 'Ingresos recaudados 2026' && /Ampliaciones \/ reducciones REC 2026\/REC 2025/.test(hdrs[4]), hdrs.join(' | '));
check('Estimado cero → % vs LI = N/D', (await cellText(p, 'Otros aprovechamientos', 6)) === 'N/D');
check('Sin año anterior → "Sin información"', (await cellText(p, 'Sobre la extracción de materiales del suelo y subsuelo', 0)) === 'Sin información');
await p.screenshot({ path: OUT + 'f2-comparativo-1440.png', fullPage: true });

// Vista mensual (URL) y consistencia
await p.getByText('Mensual', { exact: true }).click();
await p.waitForURL(/vista=mensual/);
const monthlyTitle = await p.getByRole('heading', { name: 'Ingresos presupuestarios recaudados Julio de 2026' }).waitFor({ timeout: 3000 }).then(() => true, () => false);
check('Vista mensual cambia título y URL', monthlyTitle);
await p.reload();
check('Vista se conserva al recargar', await p.getByRole('radio', { name: 'Mensual' }).isChecked());

// Mes sin recaudación (septiembre) mensual → sin información
await p.getByRole('combobox', { name: /^Mes( de corte)?$/ }).selectOption('9');
await p.waitForURL(/periodo=9/);
check('Septiembre mensual: banner "Sin recaudación registrada"', await p.getByText('Sin recaudación registrada').isVisible());
check('Septiembre mensual: recaudado = "Sin información"', (await cellText(p, 'Total de ingresos presupuestarios recaudados', 2)) === 'Sin información');
// Acumulado septiembre → parcial
await p.getByText('Acumulado', { exact: true }).click();
await p.waitForURL(/vista=acumulado/);
check('Acumulado a septiembre: aviso de periodo parcial', await p.getByText(/está registrada hasta/).waitFor({ timeout: 3000 }).then(() => true, () => false));
check('Parcial: % vs LI = N/D', (await cellText(p, 'Total de ingresos presupuestarios recaudados', 6)) === 'N/D');
await p.screenshot({ path: OUT + 'f2-parcial.png' });

// Rubro
await p.getByRole('combobox', { name: /^Mes( de corte)?$/ }).selectOption('7');
await p.getByRole('combobox', { name: 'Rubro' }).selectOption({ label: 'Impuestos' });
await p.waitForURL(/rubro=r-1/);
const firstLabel = await table(p).locator('tbody tr').first().locator('th').innerText();
check('Filtro de rubro: la tabla inicia en Impuestos', firstLabel === 'Impuestos', firstLabel);
await p.getByRole('link', { name: 'Resumen ejecutivo' }).click();
await p.waitForURL(/resumen\?.*rubro=r-1/);
await p.getByRole('link', { name: 'Comparativo de ingresos' }).click();
await p.waitForURL(/comparativo\?.*rubro=r-1/);
check('Rubro se conserva al navegar', (await p.getByRole('combobox', { name: 'Rubro' }).inputValue()) === 'r-1');
await p.getByRole('combobox', { name: 'Rubro' }).selectOption('');

// Municipio (multiselect)
const munBtn = p.getByRole('button', { name: /^Municipio:/ });
check('Municipio: muestra "Todos los municipios" sin selección', (await munBtn.innerText()).includes('Todos los municipios'));
await munBtn.click();
const munPanel = p.getByRole('region', { name: 'Municipio' });
check('Municipio: «Todos los municipios» (marcado) + los 13 municipios', (await munPanel.getByRole('checkbox').count()) === 14 && (await munPanel.getByRole('checkbox', { name: 'Todos los municipios' }).isChecked()));
await munPanel.getByText('Campeche', { exact: true }).click(); // clic en la etiqueta, como un usuario
await p.waitForURL(/geo=mun-campeche(&|$)/);
await munPanel.getByText('Carmen', { exact: true }).click(); // clic en la etiqueta, como un usuario
await p.waitForURL(/geo=mun-campeche%2Cmun-carmen|geo=mun-campeche,mun-carmen/);
await p.keyboard.press('Escape');
check('Municipio: Esc cierra y devuelve el foco al botón', (await munPanel.count()) === 0 && (await munBtn.evaluate((el) => el === document.activeElement)));
check('Municipio: resumen "Campeche, Carmen"', (await munBtn.innerText()).includes('Campeche, Carmen'));
check('Municipio: aviso de suma y estimado N/D', (await p.getByText(/Las cifras agregadas son la suma de Campeche y Carmen/).isVisible()) && (await cellText(p, 'Total de ingresos presupuestarios recaudados', 1)) === 'N/D');
const both = num(await cellText(p, 'Ingresos de fuentes locales', 2));
await munBtn.click();
await munPanel.getByText('Carmen', { exact: true }).click(); // clic en la etiqueta, como un usuario
await p.waitForURL(/geo=mun-campeche(&|$)/);
const camp = num(await cellText(p, 'Ingresos de fuentes locales', 2));
await munPanel.getByText('Campeche', { exact: true }).click(); // clic en la etiqueta, como un usuario
await munPanel.getByText('Carmen', { exact: true }).click(); // clic en la etiqueta, como un usuario
await p.waitForURL(/geo=mun-carmen(&|$)/);
const carm = num(await cellText(p, 'Ingresos de fuentes locales', 2));
check('Municipio: dos municipios = suma de cada uno', Math.abs(both - (camp + carm)) < 0.011, `${both} vs ${camp + carm}`);
await munPanel.getByText('Todos los municipios', { exact: true }).click();
await p.keyboard.press('Escape');
await p.waitForURL((u) => !u.search.includes('geo='));

// Nivel de detalle (chips, selección múltiple)
const chip = (name) => p.getByRole('group', { name: 'Nivel de detalle' }).getByRole('button', { name, exact: true });
check('Chips: Rubro, Tipo y Clase activos por defecto', (await chip('Rubro').getAttribute('aria-pressed')) === 'true' && (await chip('Clase').getAttribute('aria-pressed')) === 'true' && (await chip('Concepto').getAttribute('aria-pressed')) === 'false');
await chip('Tipo').click();
await chip('Clase').click();
const nRows = await table(p).locator('tbody tr').count();
check('Solo "Rubro": total + 3 grupos + 7 rubros', nRows === 1 + 3 + 7, `${nRows} filas`);
await chip('Concepto').click();
await chip('Subconcepto').click();
const kinds = await table(p).locator('tbody tr th').allInnerTexts();
check('Rubro + Concepto + Subconcepto: aparecen conceptos y subconceptos de ejemplo', kinds.some((t) => t.startsWith('Concepto de ejemplo')) && kinds.some((t) => t.startsWith('Subconcepto de ejemplo')));
await chip('Tipo').click();
await chip('Clase').click();
await chip('Subconcepto').click();
// Con Clase y Concepto visibles: hospedaje = Σ de sus conceptos en pantalla
const hosp = table(p).getByRole('row').filter({ has: p.getByRole('rowheader', { name: 'Sobre servicios de hospedaje', exact: true }) });
const hospVal = num(await hosp.locator('td').nth(2).locator('button').evaluate((b) => b.firstChild.textContent));
const conceptVals = await hosp.evaluate((tr) => {
  const out = []; let n = tr.nextElementSibling;
  while (n && n.querySelector('th')?.textContent.startsWith('Concepto de ejemplo')) { out.push(n.querySelectorAll('td button')[2].firstChild.textContent); n = n.nextElementSibling; }
  return out;
});
check('Clase = Σ conceptos en pantalla', conceptVals.length === 2 && Math.abs(conceptVals.reduce((a, t) => a + num(t), 0) - hospVal) < 0.011, `${conceptVals.join(' + ')} vs ${hospVal}`);
await chip('Concepto').click();

// Detalle de cifra
const btn = row(p, 'Sobre servicios de hospedaje').locator('td').nth(2).locator('button');
const value = await btn.evaluate((b) => b.firstChild.textContent);
await btn.click();
const panel = p.getByRole('complementary', { name: 'Sobre servicios de hospedaje' });
await panel.waitFor();
check('Panel abre con el concepto y foco en el título', await p.evaluate(() => document.activeElement?.textContent === 'Sobre servicios de hospedaje'));
const sumaTxt = await panel.getByRole('row').filter({ hasText: 'Suma' }).locator('td').innerText();
check('Panel: composición suma el valor de la celda', num(sumaTxt) === num(value), `${sumaTxt} vs ${value}`);
check('Panel: procedencia sintética', await panel.getByText(/MOV-DEMO-/).isVisible());
check('Celda seleccionada con aria-pressed', (await btn.getAttribute('aria-pressed')) === 'true');
await axe(p, 'comparativo con panel abierto (claro)');
await p.screenshot({ path: OUT + 'f2-panel.png' });
await p.keyboard.press('Escape');
check('Esc cierra el panel y devuelve el foco a la cifra', await btn.evaluate((el) => el === document.activeElement));
check('Filtros intactos tras cerrar el panel', /ejercicio=2026&periodo=7/.test(p.url()));

// Exportación XLSX
const [dl] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Exportar a Excel' }).click()]);
const file = OUT + 'export.xlsx';
await dl.saveAs(file);
check('Descarga con extensión .xlsx', dl.suggestedFilename().endsWith('.xlsx'), dl.suggestedFilename());
const wb = new ExcelJS.Workbook();
await wb.xlsx.readFile(file);
const ws = wb.worksheets[0];
check('XLSX marcado DEMOSTRACIÓN', String(ws.getCell('A1').value).startsWith('DEMOSTRACIÓN'));
const hdr = ws.getRows(1, ws.rowCount).find((r) => r.getCell(1).value === 'Concepto');
const first = ws.getRow(hdr.number + 1);
check('XLSX: total recaudado = pantalla', Math.abs(Number(first.getCell(4).value) - total) < 0.011, `${first.getCell(4).value} vs ${total}`);
const visibleRows = await table(p).locator('tbody tr').count();
check('XLSX: mismas filas que la pantalla', ws.rowCount - hdr.number === visibleRows, `${ws.rowCount - hdr.number} vs ${visibleRows}`);

// Accesibilidad y responsive
await axe(p, 'comparativo (claro)');
const d = await newPage({ colorScheme: 'dark' });
await d.goto(BASE + '/comparativo?ejercicio=2026&periodo=9&vista=acumulado');
await table(d).waitFor();
await axe(d, 'comparativo parcial (oscuro)');
await d.screenshot({ path: OUT + 'f2-oscuro.png' });
await d.goto(BASE + '/ui-kit#components');
await axe(d, 'UI Kit (oscuro, paleta neutra)');
await d.screenshot({ path: OUT + 'f2-uikit-oscuro.png', fullPage: false });
const m = await newPage({ viewport: { width: 360, height: 780 } });
await m.goto(BASE + '/comparativo');
await table(m).waitFor();
const overflow = await m.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
check('360px sin scroll horizontal de página', overflow <= 0, `${overflow}px`);
await axe(m, 'comparativo 360px');
await m.screenshot({ path: OUT + 'f2-360.png' });

check('Sin errores de consola', errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} comprobaciones pasan`);
process.exit(failed.length ? 1 : 0);
