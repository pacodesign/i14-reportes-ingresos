import { fileURLToPath } from 'node:url';
// Verificación Fase 1: navegación, filtros persistentes, teclado, 360px, claro/oscuro, axe.
import { chromium } from 'playwright';
import AxeBuilder from '@axe-core/playwright';

const BASE = process.env.BASE ?? 'http://localhost:4173';
const OUT = fileURLToPath(new URL('./shots/', import.meta.url)); // ruta real (con espacios), no URL codificada
const results = [];
const check = (name, ok, extra = '') => { results.push({ name, ok, extra }); console.log(`${ok ? 'PASA ' : 'FALLA'} · ${name}${extra ? ' · ' + extra : ''}`); };

// Chrome instalado si existe; si no, el Chromium de Playwright (npx playwright install chromium).
const browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch());
const errors = [];

async function newPage(opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...opts });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  return page;
}

// 1. Redirección y rutas
let page = await newPage();
await page.goto(BASE + '/');
await page.waitForURL(/\/resumen\?/);
check('/ redirige a /resumen con filtros en la URL', /ejercicio=2026&periodo=7/.test(page.url()), page.url());
for (const [label, path, h1] of [
  ['Comparativo de ingresos', '/comparativo', 'Comparativo de ingresos'],
  ['Explorar ingresos', '/explorar', 'Explorar ingresos'],
  ['Actualizar información', '/actualizar', 'Actualizar información'],
  ['Resumen ejecutivo', '/resumen', 'Resumen ejecutivo'],
]) {
  await page.getByRole('navigation', { name: 'Navegación principal' }).getByRole('link', { name: label }).click();
  await page.waitForURL(new RegExp(path + '\\?ejercicio='));
  await page.getByRole('heading', { level: 1, name: h1 }).waitFor({ timeout: 3000 }).catch(() => {});
  const title = await page.getByRole('heading', { level: 1 }).innerText();
  const current = await page.getByRole('link', { name: label }).getAttribute('aria-current');
  check(`Navegar a ${path}`, title === h1 && current === 'page', `h1="${title}"`);
}
await page.screenshot({ path: OUT + 'resumen-claro-1440.png', fullPage: true });

// 2. Filtros persistentes entre pantallas y al recargar
await page.getByLabel('Ejercicio fiscal').selectOption('2025');
await page.getByRole('combobox', { name: /^Mes( de corte)?$/ }).selectOption('12');
await page.waitForURL(/ejercicio=2025&periodo=12/);
await page.getByRole('link', { name: 'Comparativo de ingresos' }).click();
await page.waitForURL(/\/comparativo\?/).catch(() => {});
check('Filtros se conservan al navegar', /ejercicio=2025&periodo=12/.test(page.url()) && (await page.getByRole('combobox', { name: /^Mes( de corte)?$/ }).inputValue()) === '12', page.url());
await page.reload();
check('Filtros se conservan al recargar', (await page.getByLabel('Ejercicio fiscal').inputValue()) === '2025' && (await page.getByRole('combobox', { name: /^Mes( de corte)?$/ }).inputValue()) === '12');
check('Resumen del periodo visible', (await page.getByText('Diciembre de 2025').first().isVisible()));
// Cambiar a 2026 con diciembre seleccionado → se ajusta al último mes disponible (septiembre)
await page.getByLabel('Ejercicio fiscal').selectOption('2026');
await page.waitForURL(/ejercicio=2026&periodo=12/);
check('Mes con estimado se conserva al cambiar de ejercicio', (await page.getByRole('combobox', { name: /^Mes( de corte)?$/ }).inputValue()) === '12');
// URL inválida → normaliza
await page.goto(BASE + '/explorar?ejercicio=1999&periodo=40');
await page.waitForURL(/ejercicio=2026&periodo=7/);
check('URL con valores inválidos se normaliza', true, page.url());
// Navegar desde el menú sin query conserva la última selección
await page.getByRole('combobox', { name: /^Mes( de corte)?$/ }).selectOption('3');
await page.waitForURL(/periodo=3/);
await page.goto(BASE + '/actualizar');
await page.waitForURL(/ejercicio=2026&periodo=3/);
check('Ruta sin filtros recupera la última selección (misma sesión)', true, page.url());

// 3. Etiqueta de prototipo, segmentado, side panel, 404
check('Etiqueta "Prototipo · Datos de demostración" visible', await page.getByText('Prototipo · Datos de demostración').isVisible());
await page.goto(BASE + '/comparativo');
await page.getByText('Mensual', { exact: true }).click();
await page.waitForTimeout(100);
check('Segmentado cambia la vista', await page.getByText(/Mensual: Marzo de 2026/).first().isVisible());
await page.goto(BASE + '/explorar');
const opener = page.getByRole('table').first().locator('tbody tr').first().locator('td button').first();
await opener.click();
const panelFocused = await page.evaluate(() => document.activeElement?.textContent);
check('SidePanel: foco al título al abrir', panelFocused === 'Impuestos', panelFocused ?? '');
await page.keyboard.press('Escape');
check('SidePanel: Esc cierra y devuelve el foco', await opener.evaluate((el) => el === document.activeElement));
await page.goto(BASE + '/no-existe');
check('Ruta inexistente muestra 404', await page.getByRole('heading', { name: 'No encontramos esta página' }).isVisible());

// 4. Teclado: skip link y foco en main tras navegar
await page.goto(BASE + '/resumen');
await page.keyboard.press('Tab');
const first = await page.evaluate(() => document.activeElement?.textContent);
check('Primer Tab = "Saltar al contenido"', first === 'Saltar al contenido');
await page.getByRole('link', { name: 'Comparativo de ingresos' }).focus();
await page.keyboard.press('Enter');
await page.waitForURL(/comparativo/);
await page.waitForTimeout(100);
check('Tras navegar, el foco va a <main>', await page.evaluate(() => document.activeElement?.id === 'contenido'));

// 5. Axe en claro y oscuro, escritorio
async function axe(p, label) {
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(450); // fin de la transición de color del body (300 ms)
  const r = await new AxeBuilder({ page: p }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  check(`axe WCAG 2.1 AA · ${label}`, r.violations.length === 0, r.violations.map((v) => `${v.id}(${v.nodes.length}): ${v.nodes[0]?.target}`).join(' | '));
}
for (const scheme of ['light', 'dark']) {
  const p = await newPage({ colorScheme: scheme });
  for (const path of ['/resumen', '/comparativo', '/explorar', '/actualizar', '/no-existe']) {
    await p.goto(BASE + path);
    await p.waitForTimeout(150);
    await axe(p, `${scheme} ${path}`);
  }
  await p.goto(BASE + '/explorar');
  await p.getByRole('table').first().locator('tbody tr').first().locator('td button').first().click();
  await axe(p, `${scheme} /explorar con SidePanel abierto`);
  await p.screenshot({ path: OUT + `explorar-panel-${scheme}.png` });
  await p.goto(BASE + '/comparativo');
  await p.screenshot({ path: OUT + `comparativo-${scheme}-1440.png`, fullPage: true });
  await p.goto(BASE + '/ui-kit#components');
  await p.waitForTimeout(200);
  await axe(p, `${scheme} /ui-kit componentes`);
  await p.close();
}

// 6. 360px y 800px: sin scroll horizontal, menú en Drawer
for (const width of [360, 800]) {
  const p = await newPage({ viewport: { width, height: 780 } });
  for (const path of ['/resumen', '/comparativo', '/explorar', '/actualizar']) {
    await p.goto(BASE + path);
    await p.waitForTimeout(100);
    const overflow = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    check(`Sin scroll horizontal a ${width}px · ${path}`, overflow <= 0, `exceso ${overflow}px`);
  }
  await p.getByRole('button', { name: 'Abrir menú de navegación' }).click();
  await p.getByRole('dialog', { name: 'Menú de navegación' }).getByRole('link', { name: 'Explorar ingresos' }).click();
  await p.waitForURL(/explorar/);
  check(`Drawer navega a ${width}px`, !(await p.getByRole('dialog', { name: 'Menú de navegación' }).isVisible()));
  await p.goto(BASE + '/comparativo');
  await p.screenshot({ path: OUT + `comparativo-${width}.png`, fullPage: true });
  if (width === 360) await axe(p, '360px /comparativo');
  await p.close();
}

check('Sin errores de consola', errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} comprobaciones pasan`);
process.exit(failed.length ? 1 : 0);
