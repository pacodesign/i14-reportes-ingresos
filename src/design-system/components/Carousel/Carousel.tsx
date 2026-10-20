import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { cx } from '../../utils/cx';
import { IconButton } from '../IconButton/IconButton';
import styles from './Carousel.module.css';

export interface CarouselItem {
  id: string;
  content: ReactNode;
}

export interface CarouselProps {
  items: CarouselItem[];
  'aria-label': string;
  /** Nombre de cada elemento para lectores de pantalla ("Trámite 2 de 5"). */
  itemLabel?: string;
  /** Texto de ayuda en móvil. */
  swipeHint?: string;
  className?: string;
}

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Slider horizontal de tarjetas (patrón WAI-ARIA carousel, sin autoplay).
 * Móvil: 1 tarjeta + la siguiente asomando, navegación con swipe (scroll-snap).
 * Tablet: 2 · Escritorio: 3 por vista, con flechas. Todas las tarjetas son alcanzables con teclado.
 */
export function Carousel({ items, itemLabel = 'Elemento', swipeHint = 'Desliza para ver más', className, ...aria }: CarouselProps) {
  const track = useRef<HTMLDivElement>(null);
  const [needsTabStop, setNeedsTabStop] = useState(false);
  const [range, setRange] = useState({ first: 0, last: 0, canPrev: false, canNext: false });
  const [announce, setAnnounce] = useState('');
  const count = items.length;

  const measure = useCallback(() => {
    const t = track.current;
    if (!t) return;
    const kids = [...t.children] as HTMLElement[];
    const left = t.scrollLeft;
    const right = left + t.clientWidth;
    // Visible = al menos 60 % de la tarjeta dentro del carril (la que solo asoma no cuenta).
    const visible = kids
      .map((k, i) => ({ i, l: k.offsetLeft - t.offsetLeft, w: k.offsetWidth }))
      .filter((k) => Math.min(k.l + k.w, right) - Math.max(k.l, left) >= k.w * 0.6);
    setRange({
      first: visible[0]?.i ?? 0,
      last: visible.at(-1)?.i ?? 0,
      canPrev: left > 4,
      canNext: right < t.scrollWidth - 4,
    });
  }, []);

  // Si las tarjetas no tienen controles, el carril debe poder enfocarse para desplazarlo con teclado.
  useEffect(() => {
    setNeedsTabStop(!track.current?.querySelector('a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])'));
  }, [items]);

  useEffect(() => {
    const t = track.current;
    if (!t) return;
    measure();
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(measure);
    };
    t.addEventListener('scroll', onScroll, { passive: true });
    const ro = new ResizeObserver(measure);
    ro.observe(t);
    return () => {
      t.removeEventListener('scroll', onScroll);
      ro.disconnect();
    };
  }, [measure, count]);

  const page = (dir: 1 | -1) => {
    const t = track.current;
    if (!t) return;
    const kids = [...t.children] as HTMLElement[];
    const target = kids[Math.min(count - 1, Math.max(0, dir === 1 ? range.last + 1 : range.first - (range.last - range.first + 1)))];
    if (!target) return;
    t.scrollTo({ left: target.offsetLeft - t.offsetLeft, behavior: reducedMotion() ? 'auto' : 'smooth' });
    const first = kids.indexOf(target);
    setAnnounce(`Mostrando desde ${itemLabel.toLowerCase()} ${first + 1} de ${count}`);
  };

  if (count === 0) return null;
  const overflow = range.canPrev || range.canNext;
  const shown = range.first === range.last ? `${range.first + 1} de ${count}` : `${range.first + 1}–${range.last + 1} de ${count}`;

  return (
    <div className={cx(styles.carousel, className)} role="region" aria-roledescription="carrusel" aria-label={aria['aria-label']}>
      {overflow && (
        <div className={styles.toolbar}>
          <span className={styles.position} aria-hidden="true">
            <span className={styles.hint}>{swipeHint} · </span>{shown}
          </span>
          <div className={styles.arrows}>
            <IconButton icon="chevron_left" label={`${itemLabel}s anteriores`} variant="outlined" size="small" disabled={!range.canPrev} onClick={() => page(-1)} />
            <IconButton icon="chevron_right" label={`${itemLabel}s siguientes`} variant="outlined" size="small" disabled={!range.canNext} onClick={() => page(1)} />
          </div>
        </div>
      )}
      <p className="ds-visually-hidden" aria-live="polite">{announce}</p>
      <div ref={track} className={styles.track} tabIndex={needsTabStop ? 0 : undefined} aria-label={needsTabStop ? `${aria['aria-label']} (usa las flechas del teclado para desplazar)` : undefined}>
        {items.map((it, i) => (
          <div key={it.id} className={styles.item} role="group" aria-roledescription="diapositiva" aria-label={`${itemLabel} ${i + 1} de ${count}`}>
            {it.content}
          </div>
        ))}
      </div>
    </div>
  );
}
