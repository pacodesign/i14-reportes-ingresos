// Verificación de la selección múltiple de municipios: uno, varios o todos; resumen legible; coherencia entre módulos.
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
const munBtn = (p) => p.getByRole('button', { name: /^Municipio:/ });
const panel = (p) => p.getByRole('region', { name: 'Municipio' });
const summary = (p) => p.getByRole('group', { name: 'Filtros de consulta' }).locator('p').last().innerText();
const cellAmount = (cell) => cell.locator('button').evaluate((b) => b.firstChild.textContent);
async function compTotal(p) {
  const t = p.getByRole('table', { name: /Ingresos presupuestarios recaudados/ });
  await t.waitFor();
  await settle(p);
  return num(await cellAmount(t.getByRole('row').filter({ has: p.getByRole('rowheader', { name: 'Total de ingresos presupuestarios recaudados' }) }).locator('td').nth(2)));
}

const p = await newPage();
await p.goto(BASE + '/resumen?ejercicio=2026&periodo=7&vista=acumulado');
await p.getByRole('table', { name: /Resumen por rubro/ }).waitFor();

// 1. Todos por defecto, explícito
await munBtn(p).click();
check('Sin selección: «Todos los municipios» marcado y visible en el campo', (await panel(p).getByRole('checkbox', { name: 'Todos los municipios' }).isChecked()) && (await munBtn(p).innerText()).includes('Todos los municipios'));
check('Sin «Elegir todos» (marcar los 13 no equivale a Todos)', (await panel(p).getByRole('button', { name: 'Elegir todos' }).count()) === 0);

// 2. Carmen y Escárcega
await panel(p).getByText('Carmen', { exact: true }).click();
await panel(p).getByText('Escárcega', { exact: true }).click();
await p.waitForURL(/geo=mun-carmen(%2C|,)mun-escarcega/);
await settle(p);
check('Carmen y Escárcega se conservan juntos', /geo=mun-carmen(%2C|,)mun-escarcega(&|$)/.test(p.url()));
check('«Todos los municipios» se desmarca al elegir', !(await panel(p).getByRole('checkbox', { name: 'Todos los municipios' }).isChecked()));
check('Aviso en el panel: la cifra es la suma de los elegidos', await panel(p).getByText(/suma de los municipios elegidos/).isVisible());
await axe(p, 'panel de municipios abierto');
await p.keyboard.press('Escape');
check('Esc cierra y devuelve el foco al campo', (await panel(p).count()) === 0 && (await munBtn(p).evaluate((el) => el === document.activeElement)));
check('Campo compacto: «Carmen, Escárcega»', (await munBtn(p).innerText()).includes('Carmen, Escárcega'));
check('Resumen de filtros: «suma de 2 municipios: Carmen y Escárcega»', (await summary(p)).includes('suma de 2 municipios: Carmen y Escárcega'), await summary(p));
check('Aviso de la consulta con la suma de los elegidos', await p.getByText(/Las cifras agregadas son la suma de Carmen y Escárcega/).isVisible());
const kpiRec = await p.getByRole('heading', { name: 'Recaudación', exact: true }).locator('xpath=../..').locator('p').first().innerText();

// 3. Navegación y coherencia
await p.getByRole('link', { name: 'Comparativo de ingresos' }).click();
await p.waitForURL(/\/comparativo\?.*geo=mun-carmen(%2C|,)mun-escarcega/);
const both = await compTotal(p);
check('El filtro se mantiene al navegar al Comparativo', both > 0);
check('Subtítulo de la tabla: «Suma de Carmen y Escárcega»', await p.getByText(/Suma de Carmen y Escárcega/).first().isVisible());
check('KPI del Resumen = total del Comparativo', kpiRec === fmtM(both), `${kpiRec} vs ${fmtM(both)}`);

const other = await newPage();
await other.goto(BASE + '/comparativo?ejercicio=2026&periodo=7&vista=acumulado&geo=mun-carmen');
const carmen = await compTotal(other);
await other.goto(BASE + '/comparativo?ejercicio=2026&periodo=7&vista=acumulado&geo=mun-escarcega');
const escarcega = await compTotal(other);
await other.goto(BASE + '/comparativo?ejercicio=2026&periodo=7&vista=acumulado&geo=mun-carmen,mun-carmen,mun-escarcega,mun-inexistente');
const dirty = await compTotal(other);
await other.waitForURL(/geo=mun-carmen(%2C|,)mun-escarcega(&|$)/, { timeout: 3000 }).catch(() => {});
check('URL con municipios repetidos o desconocidos se depura (sin duplicar)', /geo=mun-carmen(%2C|,)mun-escarcega(&|$)/.test(other.url()) && dirty === both, other.url());
await other.close();
check('Sin cifras duplicadas: Carmen + Escárcega = total de la selección', Math.abs(both - (carmen + escarcega)) < 0.011, `${both} vs ${carmen + escarcega}`);

const [dl] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Exportar a Excel' }).click()]);
await dl.saveAs(OUT + 'municipios.xlsx');
const wb = new ExcelJS.Workbook();
await wb.xlsx.readFile(OUT + 'municipios.xlsx');
const meta = wb.worksheets[0].getColumn(1).values.slice(1, 12).map(String).join(' | ');
check('Exportación: municipios elegidos y que es su suma', /Municipio: suma de Carmen y Escárcega/.test(meta), meta);

// Exploración: cada municipio por separado; la última fila es la suma
await p.getByRole('link', { name: 'Explorar ingresos' }).click();
await p.waitForURL(/\/explorar\?.*geo=/);
await p.getByRole('group', { name: 'Desglose', exact: true }).getByText('Por municipio', { exact: true }).click();
await p.waitForURL(/desglose=municipio/);
await settle(p);
const table = p.locator('main table').first();
const heads = await table.locator('tbody th').allInnerTexts();
check('Desglose: solo Carmen y Escárcega como filas independientes, más el total', heads.length === 3 && /Carmen/.test(heads[0]) && /Escárcega/.test(heads[1]), heads.join(' | '));
const rows = table.locator('tbody tr');
const [r1, r2, rt] = [num(await cellAmount(rows.nth(0).locator('td').nth(2))), num(await cellAmount(rows.nth(1).locator('td').nth(2))), num(await cellAmount(rows.nth(2).locator('td').nth(2)))];
check('Desglose coherente: Carmen + Escárcega = total = Comparativo', Math.abs(r1 + r2 - rt) < 0.011 && Math.abs(rt - both) < 0.011, `${r1}+${r2}=${rt} vs ${both}`);
check('Se explica por qué no aparece «Sin municipio asignado»', await p.getByText(/no aparece porque no forma parte de los municipios elegidos/).isVisible());

// 4. Retirar uno y volver a Todos
await munBtn(p).click();
await panel(p).getByText('Escárcega', { exact: true }).click();
await p.waitForURL(/geo=mun-carmen(&|$)/);
check('Retirar un municipio individualmente', /geo=mun-carmen(&|$)/.test(p.url()));
await panel(p).getByText('Todos los municipios', { exact: true }).click();
await p.waitForURL((u) => !u.search.includes('geo='));
await p.keyboard.press('Escape');
await settle(p);
check('Regresar a «Todos los municipios»', (await munBtn(p).innerText()).includes('Todos los municipios') && (await summary(p)).includes('todos los municipios'));
const allHeads = await p.locator('main table').first().locator('tbody th').allInnerTexts();
check('Con Todos: el desglose muestra «Sin municipio asignado» como fila propia', allHeads.some((h) => /Sin municipio asignado/.test(h)) && allHeads.length === 15, `${allHeads.length} filas`);

// 5. Muchos municipios: el campo no se satura; el nombre accesible lleva la lista
await p.goto(BASE + '/comparativo?ejercicio=2026&periodo=7&vista=acumulado&geo=mun-campeche,mun-carmen,mun-champoton,mun-escarcega,mun-calkini');
await compTotal(p);
check('5 municipios: campo «5 municipios»; resumen con «y 1 más»', (await munBtn(p).innerText()).includes('5 municipios') && /suma de 5 municipios: .+ y 1 más/.test(await summary(p)), await summary(p));
check('5 municipios: el nombre accesible incluye la lista completa', await p.getByRole('button', { name: /^Municipio: 5 municipios \(.*Calkiní.*Escárcega.*\)$/ }).count() === 1, await munBtn(p).textContent());

// 6. Teclado
await munBtn(p).focus();
await p.keyboard.press('Enter');
await settle(p);
await p.keyboard.press('Space'); // foco en la primera casilla: «Todos los municipios»
await p.waitForURL((u) => !u.search.includes('geo='));
check('Teclado: Enter abre, Espacio en «Todos» restablece', !p.url().includes('geo='));
await p.keyboard.press('Escape');

// 7. Móvil 360 px y oscuro
const m = await newPage({ viewport: { width: 360, height: 780 }, colorScheme: 'dark' });
await m.goto(BASE + '/resumen?ejercicio=2026&periodo=7&vista=acumulado&geo=mun-carmen,mun-escarcega');
await m.getByRole('table', { name: /Resumen por rubro/ }).waitFor();
await munBtn(m).click();
const box = await panel(m).boundingBox();
const overflow = await m.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
check('360px: el panel cabe en pantalla y sin scroll horizontal', box.x >= 0 && box.x + box.width <= 360 && overflow <= 0, `${JSON.stringify(box)} · ${overflow}px`);
await axe(m, 'panel de municipios 360px (oscuro)');
await m.screenshot({ path: OUT + 'municipios-360.png' });

check('Sin errores de consola', errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} comprobaciones pasan`);
process.exit(failed.length ? 1 : 0);
