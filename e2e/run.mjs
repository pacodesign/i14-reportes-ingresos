// Ejecuta las pruebas en navegador de las 5 fases contra el build (`pnpm test:e2e`).
// Levanta `vite preview`, corre cada suite y guarda resultados en e2e/results/ (no versionado).
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { preview } from 'vite';

const here = fileURLToPath(new URL('.', import.meta.url));
const SUITES = ['fase1-shell', 'fase2-comparativo', 'fase3-resumen', 'fase4-exploracion', 'fase5-actualizacion', 'rango-periodo', 'momentos', 'municipios', 'sin-movimiento', 'graficas-resumen', 'orden-columnas', 'exportar-pdf'];
const only = process.argv.slice(2);

mkdirSync(here + 'shots', { recursive: true });
mkdirSync(here + 'results', { recursive: true });

const server = await preview({ root: fileURLToPath(new URL('..', import.meta.url)), preview: { port: 4173, strictPort: true }, logLevel: 'error' });
const BASE = 'http://localhost:4173';
const report = [];

for (const suite of SUITES.filter((s) => !only.length || only.some((o) => s.includes(o)))) {
  const out = await new Promise((resolve) => {
    let text = '';
    const child = spawn(process.execPath, [here + `${suite}.mjs`], { env: { ...process.env, BASE } });
    child.stdout.on('data', (d) => { text += d; process.stdout.write(d); });
    child.stderr.on('data', (d) => { text += d; process.stderr.write(d); });
    child.on('close', (code) => resolve({ text, code }));
  });
  const checks = [...out.text.matchAll(/^(PASA|FALLA)\s+· (.+?)(?: · (.*))?$/gm)].map((m) => ({ ok: m[1] === 'PASA', name: m[2], detail: m[3] ?? '' }));
  report.push({ suite, exitCode: out.code, passed: checks.filter((c) => c.ok).length, total: checks.length, checks });
  console.log(`\n== ${suite}: ${checks.filter((c) => c.ok).length}/${checks.length}${out.code ? ' (con fallas)' : ''}\n`);
}

await new Promise((r) => server.httpServer.close(r));
const stamp = new Date().toISOString();
writeFileSync(here + 'results/latest.json', JSON.stringify({ date: stamp, report }, null, 2));
const total = report.reduce((a, r) => a + r.total, 0);
const passed = report.reduce((a, r) => a + r.passed, 0);
console.log(`TOTAL: ${passed}/${total} comprobaciones · resultados en e2e/results/latest.json`);
process.exit(report.some((r) => r.exitCode !== 0) ? 1 : 0);
