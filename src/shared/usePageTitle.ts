import { useEffect } from 'react';

/** Título del documento por página (WCAG 2.4.2). */
export function usePageTitle(title: string | undefined) {
  useEffect(() => {
    if (title) document.title = `${title} · Reportes Ejecutivos de Ingresos · DGI`;
  }, [title]);
}
