/** Secciones del MVP (guía I-14 §3). Sin permisos en esta etapa: todas visibles. */
export interface AppSection {
  id: string;
  href: string;
  label: string;
  icon: string;
  /** Para qué sirve la pantalla (se usa en encabezados y estados iniciales). */
  description: string;
}

export const appSections: AppSection[] = [
  { id: 'resumen', href: '/resumen', label: 'Resumen ejecutivo', icon: 'space_dashboard', description: 'Cómo vamos: Ley estimada, recaudación, avance y comparación con el ejercicio anterior.' },
  { id: 'comparativo', href: '/comparativo', label: 'Comparativo de ingresos', icon: 'table_chart', description: 'Recaudación contra Ley de Ingresos estimada y contra el ejercicio anterior, mensual o acumulado.' },
  { id: 'explorar', href: '/explorar', label: 'Explorar ingresos', icon: 'account_tree', description: 'De qué se compone una cifra: rubro, tipo, clase, concepto y subconcepto, y su desglose por delegación.' },
  { id: 'actualizar', href: '/actualizar', label: 'Actualizar información', icon: 'sync', description: 'Preparar la información de un periodo para su consulta (simulación).' },
];

export const sectionById = (id: string) => appSections.find((s) => s.id === id)!;

export const activeSectionId = (pathname: string) =>
  appSections.find((s) => pathname === s.href || pathname.startsWith(`${s.href}/`))?.id;
