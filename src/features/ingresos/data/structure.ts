import type { Geography, ReportLine } from '../model/types';

/**
 * Jerarquía ejecutiva REDUCIDA del comparativo (hojas mensuales del Excel, filas 9–145).
 * Nombres de rubro/tipo/clase tomados del clasificador público; claves con el formato observado
 * pero con valores SINTÉTICOS (no son las claves oficiales). Ver ASSUMPTIONS S-08.
 */
export interface LeafConfig {
  prefix: string;
  label: string;
  /** Ley estimada anual de ejemplo 2026, en pesos (ficticia). */
  annualEstimate: number;
  /** Número de conceptos de ejemplo bajo la clase. */
  concepts: number;
  /** Ingreso que no se registra por municipio (transferencias federales, financiamientos). */
  sinMunicipio?: boolean;
  /** Casos de borde deliberados del dataset. */
  edge?: 'sin-anio-anterior' | 'estimado-cero';
  /**
   * Concepto ESTACIONAL de ejemplo (S-32): solo tiene Ley, recaudación y devengado en estos meses; el resto del
   * año no tiene movimiento. Sirve para demostrar «Mostrar conceptos sin movimiento». Se genera con semilla propia.
   */
  months?: number[];
}

const leaf = (c: LeafConfig): ReportLine & { config: LeafConfig } => ({
  id: `l-${c.prefix}`,
  label: c.label,
  kind: 'clase',
  classificationPrefix: c.prefix,
  sinMunicipio: c.sinMunicipio,
  config: c,
});

export const reportStructure: ReportLine = {
  id: 'total',
  label: 'Total de ingresos presupuestarios recaudados',
  kind: 'total',
  children: [
    {
      id: 'g-locales',
      label: 'Ingresos de fuentes locales',
      kind: 'grupo',
      children: [
        {
          id: 'r-1', label: 'Impuestos', kind: 'rubro', children: [
            { id: 't-1.1', label: 'Impuestos sobre los ingresos', kind: 'tipo', children: [
              leaf({ prefix: '1.1.01', label: 'Al comercio de libros, periódicos y revistas', annualEstimate: 420_000, concepts: 1 }),
              leaf({ prefix: '1.1.02', label: 'Sobre servicios de hospedaje', annualEstimate: 16_800_000, concepts: 2 }),
            ] },
            { id: 't-1.3', label: 'Impuestos sobre la producción, el consumo y las transacciones', kind: 'tipo', children: [
              leaf({ prefix: '1.3.01', label: 'Sobre la extracción de materiales del suelo y subsuelo', annualEstimate: 9_600_000, concepts: 1, edge: 'sin-anio-anterior' }),
            ] },
            { id: 't-1.5', label: 'Impuestos sobre nóminas y asimilables', kind: 'tipo', children: [
              leaf({ prefix: '1.5.01', label: 'Sobre nóminas', annualEstimate: 1_740_000_000, concepts: 2 }),
            ] },
            { id: 't-1.7', label: 'Accesorios de impuestos', kind: 'tipo', children: [
              leaf({ prefix: '1.7.01', label: 'Recargos', annualEstimate: 22_500_000, concepts: 1 }),
              leaf({ prefix: '1.7.02', label: 'Multas', annualEstimate: 3_100_000, concepts: 1 }),
            ] },
          ],
        },
        {
          id: 'r-4', label: 'Derechos', kind: 'rubro', children: [
            { id: 't-4.3', label: 'Derechos por prestación de servicios', kind: 'tipo', children: [
              leaf({ prefix: '4.3.01', label: 'Por servicios prestados por las autoridades del Registro Civil', annualEstimate: 41_000_000, concepts: 2 }),
              leaf({ prefix: '4.3.02', label: 'Por servicios del Registro Público de la Propiedad y del Comercio', annualEstimate: 63_000_000, concepts: 2 }),
              leaf({ prefix: '4.3.03', label: 'Por certificaciones y copias certificadas', annualEstimate: 12_400_000, concepts: 1 }),
              leaf({ prefix: '4.3.09', label: 'Derechos de temporada (ejemplo)', annualEstimate: 2_400_000, concepts: 1, months: [1, 2, 12] }),
            ] },
            { id: 't-4.5', label: 'Accesorios de derechos', kind: 'tipo', children: [
              leaf({ prefix: '4.5.01', label: 'Recargos', annualEstimate: 1_600_000, concepts: 1 }),
            ] },
          ],
        },
        {
          id: 'r-5', label: 'Productos', kind: 'rubro', children: [
            { id: 't-5.1', label: 'Productos', kind: 'tipo', children: [
              leaf({ prefix: '5.1.01', label: 'Intereses financieros', annualEstimate: 118_000_000, concepts: 2 }),
              leaf({ prefix: '5.1.02', label: 'Enajenación de bienes muebles e inmuebles', annualEstimate: 6_500_000, concepts: 1 }),
              leaf({ prefix: '5.1.09', label: 'Productos de temporada (ejemplo)', annualEstimate: 1_800_000, concepts: 1, months: [11, 12] }),
            ] },
          ],
        },
        {
          id: 'r-6', label: 'Aprovechamientos', kind: 'rubro', children: [
            { id: 't-6.1', label: 'Aprovechamientos', kind: 'tipo', children: [
              leaf({ prefix: '6.1.01', label: 'Multas', annualEstimate: 8_200_000, concepts: 1 }),
              leaf({ prefix: '6.1.02', label: 'Indemnizaciones', annualEstimate: 2_300_000, concepts: 1 }),
              leaf({ prefix: '6.1.05', label: 'Aprovechamientos de temporada (ejemplo)', annualEstimate: 900_000, concepts: 1, months: [4] }),
              leaf({ prefix: '6.1.09', label: 'Otros aprovechamientos', annualEstimate: 0, concepts: 1, edge: 'estimado-cero' }),
            ] },
          ],
        },
      ],
    },
    {
      id: 'g-federales',
      label: 'Participaciones, aportaciones, convenios, incentivos y fondos distintos de aportaciones',
      kind: 'grupo',
      children: [
        {
          id: 'r-8.1', label: 'Participaciones', kind: 'rubro', children: [
            leaf({ prefix: '8.1.01', label: 'Fondo General de Participaciones', annualEstimate: 14_200_000_000, concepts: 1, sinMunicipio: true }),
            leaf({ prefix: '8.1.02', label: 'Fondo de Fomento Municipal', annualEstimate: 910_000_000, concepts: 1, sinMunicipio: true }),
            leaf({ prefix: '8.1.03', label: 'Fondo de Fiscalización y Recaudación', annualEstimate: 720_000_000, concepts: 1, sinMunicipio: true }),
          ],
        },
        {
          id: 'r-8.2', label: 'Aportaciones', kind: 'rubro', children: [
            leaf({ prefix: '8.2.01', label: 'Nómina Educativa y Gasto Operativo (FONE)', annualEstimate: 6_480_000_000, concepts: 2, sinMunicipio: true }),
            leaf({ prefix: '8.2.02', label: 'Servicios de Salud (FASSA)', annualEstimate: 2_210_000_000, concepts: 2, sinMunicipio: true }),
            leaf({ prefix: '8.2.03', label: 'Infraestructura Social (FAIS)', annualEstimate: 1_530_000_000, concepts: 2, sinMunicipio: true }),
          ],
        },
      ],
    },
    {
      id: 'g-financiamientos',
      label: 'Financiamientos',
      kind: 'grupo',
      children: [
        {
          id: 'r-0', label: 'Ingresos derivados de Financiamientos', kind: 'rubro', children: [
            leaf({ prefix: '0.1.01', label: 'Financiamientos con fuente de pago de ingresos de libre disposición', annualEstimate: 1_200_000_000, concepts: 1, sinMunicipio: true }),
            leaf({ prefix: '0.1.02', label: 'Financiamientos con fuente de pago de transferencias federales etiquetadas', annualEstimate: 450_000_000, concepts: 1, sinMunicipio: true }),
          ],
        },
      ],
    },
  ],
};

/**
 * Los 13 municipios del Estado de Campeche (nombres públicos). El origen observado (PIVOT) trae
 * Delegaciones, no municipios: la dimensión y los IMPORTES por municipio son de ejemplo (S-12).
 * `weight` = participación ficticia en la recaudación local, solo para repartir el dataset sintético.
 */
export const geographies: Array<Geography & { weight: number }> = [
  { id: 'mun-calakmul', label: 'Calakmul', abbreviation: 'CLK', weight: 2 },
  { id: 'mun-calkini', label: 'Calkiní', abbreviation: 'CKN', weight: 4 },
  { id: 'mun-campeche', label: 'Campeche', abbreviation: 'CAM', weight: 30 },
  { id: 'mun-candelaria', label: 'Candelaria', abbreviation: 'CDL', weight: 3 },
  { id: 'mun-carmen', label: 'Carmen', abbreviation: 'CAR', weight: 27 },
  { id: 'mun-champoton', label: 'Champotón', abbreviation: 'CHP', weight: 7 },
  { id: 'mun-dzitbalche', label: 'Dzitbalché', abbreviation: 'DZB', weight: 2 },
  { id: 'mun-escarcega', label: 'Escárcega', abbreviation: 'ESC', weight: 6 },
  { id: 'mun-hecelchakan', label: 'Hecelchakán', abbreviation: 'HCK', weight: 3 },
  { id: 'mun-hopelchen', label: 'Hopelchén', abbreviation: 'HPL', weight: 4 },
  { id: 'mun-palizada', label: 'Palizada', abbreviation: 'PLZ', weight: 2 },
  { id: 'mun-seybaplaya', label: 'Seybaplaya', abbreviation: 'SBP', weight: 2 },
  { id: 'mun-tenabo', label: 'Tenabo', abbreviation: 'TNB', weight: 2 },
].map((g) => ({ ...g, kind: 'municipio' as const, mock: true as const }));

/** Rubros del Clasificador por Rubros de Ingresos (CRI), en el orden del catálogo (S-27). */
export interface CriRubro { code: string; label: string; presupuestario: boolean }
export const CRI_RUBROS: CriRubro[] = [
  { code: '0', label: 'Ingresos derivados de Financiamientos', presupuestario: true },
  { code: '1', label: 'Impuestos', presupuestario: true },
  { code: '2', label: 'Cuotas y Aportaciones de Seguridad Social', presupuestario: true },
  { code: '3', label: 'Contribución de Mejoras', presupuestario: true },
  { code: '4', label: 'Derechos', presupuestario: true },
  { code: '5', label: 'Productos', presupuestario: true },
  { code: '6', label: 'Aprovechamientos', presupuestario: true },
  { code: '7', label: 'Ingresos por Venta de Bienes, Prestación de Servicios y Otros Ingresos', presupuestario: true },
  { code: '8', label: 'Participaciones, Aportaciones, Convenios, Incentivos derivados de la Colaboración Fiscal y Fondos Distintos de Aportaciones', presupuestario: true },
  { code: '9', label: 'Transferencias, Asignaciones, Subsidios y Subvenciones, Pensiones y Jubilaciones', presupuestario: true },
  { code: 'A', label: 'Fondos Ajenos', presupuestario: false },
  { code: 'B', label: 'Fondos de Terceros', presupuestario: false },
  { code: 'C', label: 'Retenciones', presupuestario: false },
  { code: 'D', label: 'Deudores Diversos', presupuestario: false },
];

/**
 * ORDEN INSTITUCIONAL de presentación de los rubros presupuestarios (validación DGI 2026-10-28, S-34):
 * 1 → 9 y el rubro 0 (Ingresos derivados de Financiamientos) al final. Solo presentación: no cambia claves,
 * el catálogo `CRI_RUBROS` ni la jerarquía ejecutiva (que ya termina en Financiamientos).
 */
export const institutionalRank = (code: string) => (code === '0' ? 10 : Number(code));
export const byInstitutionalOrder = <T>(code: (x: T) => string) => (a: T, b: T) => institutionalRank(code(a)) - institutionalRank(code(b));

/** Línea del comparativo equivalente a cada rubro CRI (el 8 es un grupo ejecutivo; 2, 3, 7 y 9 no tienen línea). */
export const CRI_TO_LINE: Record<string, string> = { '0': 'r-0', '1': 'r-1', '4': 'r-4', '5': 'r-5', '6': 'r-6', '8': 'g-federales' };

/**
 * Ingresos NO presupuestarios de ejemplo (cobros, momento "7 Cobros de Ingresos No Presupuestarios"
 * del origen). Fuera del comparativo y de la Ley de Ingresos; anual ficticio por rubro (S-28).
 */
export const NON_BUDGET_ANNUAL: Record<string, number> = { A: 640_000_000, B: 210_000_000, C: 380_000_000, D: 95_000_000 };

export function leafConfigs(line: ReportLine = reportStructure): LeafConfig[] {
  const own = (line as ReportLine & { config?: LeafConfig }).config;
  return own ? [own] : (line.children ?? []).flatMap((c) => leafConfigs(c));
}

/** Rubros del reporte (nivel "rubro" de la jerarquía ejecutiva) para el filtro. */
export function rubroLines(line: ReportLine = reportStructure): ReportLine[] {
  if (line.kind === 'rubro') return [line];
  return (line.children ?? []).flatMap((c) => rubroLines(c));
}
