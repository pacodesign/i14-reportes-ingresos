import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import {
  BentoGrid, Button, Dialog, EmptyState, InlineMessage, LinearProgress, MessageBanner, Select, Tag, Text, Tile, Timeline, useSnackbar, type TagTone,
} from '@ds/index';
import { PageHeader } from '../../app/PageHeader';
import { sectionById } from '../../app/navigation';
import { useGlobalFilters } from '../../features/filters/FiltersProvider';
import { monthName, writeFilters } from '../../features/filters/model/filters';
import { useDataset } from '../../features/ingresos/DatasetProvider';
import { ProcessingChecks } from '../../features/ingresos/components/ProcessingChecks';
import {
  canProcess, nextProcessableMonth, periodAvailability, processPeriod, SOURCE_LABEL,
  type PeriodAvailability, type ProcessingRun, type ProcessingScenario,
} from '../../features/ingresos/model/actualizacion';
import { formatAmount } from '../../features/ingresos/model/format';
import { usePageTitle } from '../../shared/usePageTitle';
import styles from '../pages.module.css';
import ing from '../../features/ingresos/components/ingresos.module.css';

const section = sectionById('actualizar');

type Phase = 'inactivo' | 'procesando' | 'validando' | 'resultado';
const AVAILABILITY: Record<PeriodAvailability, { label: string; tone: TagTone; icon: string }> = {
  disponible: { label: 'Disponible', tone: 'success', icon: 'check_circle' },
  pendiente: { label: 'Pendiente', tone: 'neutral', icon: 'schedule' },
  'sin-origen': { label: 'Sin datos en la fuente', tone: 'neutral', icon: 'block' },
};
const SCENARIOS: Array<{ value: ProcessingScenario; label: string }> = [
  { value: 'correcto', label: 'Procesamiento correcto' },
  { value: 'clave-no-reconocida', label: 'Error: clave de clasificador no reconocida' },
];
const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Actualización SIMULADA (Fase 5): no se conecta a SIAF ni modifica registros; no define la integración. */
export function ActualizarPage() {
  usePageTitle(section.label);
  const { dataset, pool, runs, process, reset } = useDataset();
  const { filters } = useGlobalFilters();
  const [params] = useSearchParams();
  const snackbar = useSnackbar();
  const [scenario, setScenario] = useState<ProcessingScenario>('correcto');
  const [phase, setPhase] = useState<Phase>('inactivo');
  const [progress, setProgress] = useState(0);
  const [shownChecks, setShownChecks] = useState(0);
  const [preview, setPreview] = useState<ProcessingRun | null>(null);
  const [result, setResult] = useState<ProcessingRun | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const { fiscalYear: year, month } = filters;
  // Al cambiar de periodo se descarta el resultado mostrado (el historial se conserva).
  const shownFor = useRef(`${year}-${month}`);
  useEffect(() => {
    const key = `${year}-${month}`;
    if (key === shownFor.current) return;
    shownFor.current = key;
    if (phase === 'resultado') { setPhase('inactivo'); setResult(null); setPreview(null); }
  }, [year, month, phase]);
  const label = `${monthName(month).toLowerCase()} ${year}`;
  const availability = periodAvailability(dataset, pool, year, month);
  const allowed = canProcess(dataset, pool, year, month);
  const next = nextProcessableMonth(dataset, pool, year);
  const busy = phase === 'procesando' || phase === 'validando';
  const status = busy ? phase : phase === 'resultado' && result ? result.status : availability;
  const statusTag = useMemo(() => {
    if (status === 'procesando') return { label: 'Procesando', tone: 'info' as TagTone, icon: 'progress_activity' };
    if (status === 'validando') return { label: 'Validando', tone: 'info' as TagTone, icon: 'fact_check' };
    if (status === 'error') return { label: 'Error (simulado)', tone: 'error' as TagTone, icon: 'error' };
    return AVAILABILITY[status as PeriodAvailability];
  }, [status]);

  const consultHref = (path: string, r: ProcessingRun) => `${path}?${writeFilters(params, { ...filters, fiscalYear: r.fiscalYear, month: r.month, rubroId: undefined, geographyIds: undefined })}`;

  const start = () => {
    if (!allowed.ok || busy) return;
    // Vista previa determinista para mostrar las comprobaciones; el resultado se confirma al final.
    const pre = processPeriod(dataset, pool, year, month, scenario).run;
    setPreview(pre);
    setResult(null);
    setPhase('procesando');
    setProgress(0);
    setShownChecks(0);
    const fast = reducedMotion();
    const step = fast ? 0 : 1;
    const at = (ms: number, fn: () => void) => timers.current.push(window.setTimeout(fn, ms * step));
    [25, 50, 75, 100].forEach((v, i) => at(250 * (i + 1), () => setProgress(v)));
    at(1100, () => setPhase('validando'));
    pre.checks.forEach((_, i) => at(1100 + 300 * (i + 1), () => setShownChecks(i + 1)));
    at(1100 + 300 * (pre.checks.length + 1), () => {
      const run = process(year, month, scenario);
      setResult(run);
      setPhase('resultado');
      snackbar(run.status === 'disponible' ? `${monthName(run.month)} ${run.fiscalYear} ya está disponible para consulta (simulado).` : 'El procesamiento simulado terminó con un error.');
    });
  };

  const doReset = () => {
    timers.current.forEach(clearTimeout);
    reset();
    setPhase('inactivo');
    setResult(null);
    setPreview(null);
    setConfirmReset(false);
    snackbar('Se restablecieron los datos de demostración.');
  };

  const checks = result?.checks ?? preview?.checks ?? [];
  const showChecks = phase !== 'inactivo' && checks.length > 0;

  return (
    <>
      <PageHeader title={section.label} description={section.description} />
      <BentoGrid>
        <Tile span={12} padding="dense">
          <MessageBanner level="informacion" title="Simulación">
            Esta pantalla no se conecta a SIAF ni modifica registros, y no define cómo será la integración real. Procesar un periodo incorpora movimientos sintéticos de demostración solo durante esta sesión del navegador.
          </MessageBanner>
        </Tile>

        <Tile span={7} title="Periodo a preparar" subtitle="El ejercicio y el periodo se eligen en los filtros de arriba.">
          <dl className={ing.defs}>
            <dt>Ejercicio y periodo</dt><dd>{monthName(month)} {year}</dd>
            <dt>Fuente</dt><dd>{SOURCE_LABEL} <Tag label="Simulada" icon="science" /></dd>
            <dt>Estado</dt><dd aria-live="polite"><Tag label={statusTag.label} tone={statusTag.tone} icon={statusTag.icon} /></dd>
          </dl>
          <Select
            label="Escenario de simulación"
            value={scenario}
            onChange={(e) => setScenario((e.target.value || 'correcto') as ProcessingScenario)}
            options={SCENARIOS}
            placeholder="Elige un escenario"
            supportingText="Permite demostrar un procesamiento correcto o uno con error, de forma repetible."
            disabled={busy}
          />
          <div className={styles.stack}>
            <div className={styles.inline}>
              <Button icon="sync" onClick={start} disabled={!allowed.ok || busy}>{busy ? 'Procesando…' : 'Procesar información'}</Button>
            </div>
            {!allowed.ok && !busy && phase !== 'resultado' && <InlineMessage level="informacion">{allowed.reason}</InlineMessage>}
          </div>

          {phase !== 'inactivo' && (
            <div className={styles.stack} aria-live="polite">
              {phase === 'procesando' && <LinearProgress value={progress} label={`Procesando ${label}`} />}
              {phase === 'procesando' && <Text variant="body-small" color="on-surface-variant">Leyendo movimientos de la fuente simulada… {progress} %</Text>}
              {showChecks && <ProcessingChecks checks={checks} pendingFrom={phase === 'validando' ? shownChecks : undefined} />}
              {phase === 'resultado' && result?.status === 'disponible' && (
                <MessageBanner
                  level="informacion"
                  title={`${monthName(result.month)} ${result.fiscalYear} disponible`}
                  action={
                    <>
                      <Button variant="text" size="small" href={consultHref('/resumen', result)}>Ver resumen</Button>
                      <Button variant="text" size="small" href={consultHref('/comparativo', result)}>Ver comparativo</Button>
                    </>
                  }
                >
                  Se incorporaron {result.movementCount} movimientos sintéticos por {formatAmount(result.total!)} pesos. Ya puedes consultarlos.
                </MessageBanner>
              )}
              {phase === 'resultado' && result?.status === 'error' && (
                <MessageBanner level="bloqueo" title={`No se pudo preparar ${monthName(result.month).toLowerCase()} ${result.fiscalYear} (simulado)`}>
                  {result.warnings[0]}
                </MessageBanner>
              )}
            </div>
          )}
        </Tile>

        <Tile span={5} variant="tonal" title={`Disponibilidad ${year}`} subtitle="Recaudación por mes en el dataset de demostración.">
          <ul className={ing.months}>
            {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => {
              const a = AVAILABILITY[periodAvailability(dataset, pool, year, m)];
              return (
                <li key={m} className={ing.monthItem}>
                  <Text variant="body-medium" as="span">{monthName(m)}</Text>
                  <Tag label={m === next ? 'Siguiente' : a.label} tone={m === next ? 'info' : a.tone} icon={m === next ? 'arrow_forward' : a.icon} />
                </li>
              );
            })}
          </ul>
        </Tile>

        <Tile
          span={12}
          title="Historial de esta sesión"
          subtitle="Procesamientos simulados, del más reciente al más antiguo."
          actions={<Button variant="outlined" size="small" icon="restart_alt" onClick={() => setConfirmReset(true)} disabled={busy || runs.length === 0}>Restablecer datos de demostración</Button>}
        >
          {runs.length ? (
            <Timeline
              aria-label="Historial de procesamientos"
              items={runs.map((r) => ({
                id: r.id,
                title: `${monthName(r.month)} ${r.fiscalYear} · ${r.status === 'disponible' ? 'disponible' : 'error (simulado)'}`,
                time: new Date(r.startedAt).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' }),
                dateTime: r.startedAt,
                description: r.status === 'disponible'
                  ? `${r.movementCount} movimientos · ${formatAmount(r.total!)} pesos · ${r.sourceLabel}`
                  : r.checks.filter((c) => !c.ok).map((c) => `${c.label}: ${c.detail}`).join(' '),
                icon: r.status === 'disponible' ? 'check_circle' : 'error',
                emphasis: r.status === 'disponible',
                meta: <Tag label={r.status === 'disponible' ? 'Disponible' : 'Error'} tone={r.status === 'disponible' ? 'success' : 'error'} />,
              }))}
            />
          ) : (
            <EmptyState headingLevel={3} icon="history" title="Sin procesamientos en esta sesión" description="Elige el siguiente periodo pendiente en los filtros y pulsa «Procesar información»." />
          )}
        </Tile>
      </BentoGrid>

      <Dialog
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        icon="restart_alt"
        headline="¿Restablecer los datos de demostración?"
        actions={
          <>
            <Button variant="text" onClick={() => setConfirmReset(false)}>Cancelar</Button>
            <Button variant="text" onClick={doReset}>Restablecer</Button>
          </>
        }
      >
        Se quitarán los periodos procesados en esta sesión y el historial. La recaudación volverá a estar disponible hasta julio 2026.
      </Dialog>
    </>
  );
}
