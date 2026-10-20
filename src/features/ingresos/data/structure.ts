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
  /** Transferencia federal: no se registra por delegación. */
  federal?: boolean;
  /** Casos de borde deliberados del dataset. */
  edge?: 'sin-anio-anterior' | 'estimado-cero';
}

const leaf = (c: LeafConfig): ReportLine & { config: LeafConfig } => ({
  id: `l-${c.prefix}`,
  label: c.label,
  kind: 'clase',
  classificationPrefix: c.prefix,
  federal: c.federal,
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
            ] },
            { id: 't-4.5', label: 'Accesorios de derechos', kind: 'tipo', children: [
              leaf({ prefix: '4.5.01', label: 'Recargos', annualEstimate: 1_600_000, concepts: 1 }),
            ] },
          ],
        },
        {
          id: 'r-6', label: 'Aprovechamientos', kind: 'rubro', children: [
            { id: 't-6.1', label: 'Aprovechamientos', kind: 'tipo', children: [
              leaf({ prefix: '6.1.01', label: 'Multas', annualEstimate: 8_200_000, concepts: 1 }),
              leaf({ prefix: '6.1.02', label: 'Indemnizaciones', annualEstimate: 2_300_000, concepts: 1 }),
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
            leaf({ prefix: '8.1.01', label: 'Fondo General de Participaciones', annualEstimate: 14_200_000_000, concepts: 1, federal: true }),
            leaf({ prefix: '8.1.02', label: 'Fondo de Fomento Municipal', annualEstimate: 910_000_000, concepts: 1, federal: true }),
            leaf({ prefix: '8.1.03', label: 'Fondo de Fiscalización y Recaudación', annualEstimate: 720_000_000, concepts: 1, federal: true }),
          ],
        },
        {
          id: 'r-8.2', label: 'Aportaciones', kind: 'rubro', children: [
            leaf({ prefix: '8.2.01', label: 'Nómina Educativa y Gasto Operativo (FONE)', annualEstimate: 6_480_000_000, concepts: 2, federal: true }),
            leaf({ prefix: '8.2.02', label: 'Servicios de Salud (FASSA)', annualEstimate: 2_210_000_000, concepts: 2, federal: true }),
            leaf({ prefix: '8.2.03', label: 'Infraestructura Social (FAIS)', annualEstimate: 1_530_000_000, concepts: 2, federal: true }),
          ],
        },
      ],
    },
  ],
};

/** Delegaciones SINTÉTICAS (el origen tiene la tabla Delegaciones; estos nombres no son reales). */
export const geographies: Geography[] = [
  { id: 'del-a', label: 'Delegación Ejemplo A', kind: 'delegacion', abbreviation: 'DEA', mock: true },
  { id: 'del-b', label: 'Delegación Ejemplo B', kind: 'delegacion', abbreviation: 'DEB', mock: true },
];

export function leafConfigs(line: ReportLine = reportStructure): LeafConfig[] {
  const own = (line as ReportLine & { config?: LeafConfig }).config;
  return own ? [own] : (line.children ?? []).flatMap((c) => leafConfigs(c));
}

/** Rubros del reporte (nivel "rubro" de la jerarquía ejecutiva) para el filtro. */
export function rubroLines(line: ReportLine = reportStructure): ReportLine[] {
  if (line.kind === 'rubro') return [line];
  return (line.children ?? []).flatMap((c) => rubroLines(c));
}
