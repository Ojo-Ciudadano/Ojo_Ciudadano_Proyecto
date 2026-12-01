import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';
import { Prisma, PrismaClient } from '../src/generated/prisma/client';
import {
  ESTADOS_INCIDENTE,
  type EstadoIncidente,
} from '../src/domain/estado/transiciones-incidente.constants';
import { esPrioridadValida } from '../src/domain/prioridad/prioridad.constants';

/**
 * Seed idempotente de incidentes demo georreferenciados en La Araucanía
 * (Issues #152 y #322).
 *
 * - Los catálogos de estados y categorías son SOLO LECTURA. No se crean ni
 *   modifican.
 * - Se valida que existan los 5 estados canónicos y las 8 categorías requeridas
 *   antes de cualquier escritura.
 * - La prioridad se deriva del `prioridadBase` de la categoría vigente en BD.
 * - Asocia los incidentes a los UUID fijos de los ciudadanos demo de #151.
 * - Usa UUID fijos y comparación campo a campo para no duplicar ni reescribir
 *   ubicaciones e incidentes en reejecuciones.
 * - Si faltan requisitos (catálogos o ciudadanos demo), aborta con exit code 1
 *   sin escribir ni alterar ningún registro.
 *
 * Issue #322 amplía el conjunto con 24 reportes ficticios en Temuco, Padre Las
 * Casas, Villarrica, Pucón, Lautaro y Nueva Imperial. Los puntos se agrupan por
 * ciudad/comuna y prioridad para facilitar la verificación de clústeres,
 * marcadores individuales y filtros combinados del mapa web.
 */

const REGION = 'La Araucanía';

/** UUID fijos de los ciudadanos demo definidos en el seed de auth (#151). */
const CIUDADANOS_DEMO = [
  'a1b2c3d4-0001-4000-8000-000000000001',
  'a1b2c3d4-0002-4000-8000-000000000002',
  'a1b2c3d4-0003-4000-8000-000000000003',
] as const;

/** Límites aproximados usados por el mapa web para acotar La Araucanía. */
const ARAUCANIA_BOUNDS = {
  latitudMinima: -39.7,
  latitudMaxima: -37.4,
  longitudMinima: -73.9,
  longitudMaxima: -71.0,
} as const;

/** Comunas reales y coherentes dentro de La Araucanía para las ubicaciones demo. */
const COMUNAS_VALIDAS = new Set([
  'Temuco',
  'Padre Las Casas',
  'Villarrica',
  'Pucón',
  'Lautaro',
  'Angol',
  'Nueva Imperial',
]);

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

interface EstadoDemo {
  nombre: EstadoIncidente;
  orden: number;
}

interface CategoriaDemo {
  nombre: string;
}

interface UbicacionDemo {
  id: string;
  latitud: number;
  longitud: number;
  direccionReferencia: string;
  comuna: string;
  region: string;
  sector: string;
}

interface IncidenteDemo {
  id: string;
  titulo: string;
  descripcion: string;
  categoria: string;
  estado: EstadoIncidente;
  ubicacionId: string;
  usuarioReportaId: string;
  fechaCreacion: string;
}

interface EstadoExistente {
  id: string;
  nombre: string;
  orden: number;
}

interface CategoriaExistente {
  id: string;
  nombre: string;
  prioridadBase: number;
}

type ResultadoEscritura = 'creado' | 'actualizado' | 'sin-cambios';

interface ResumenEscritura {
  creados: number;
  actualizados: number;
  sinCambios: number;
}

class SeedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SeedError';
  }
}

const ESTADOS_DEMO: readonly EstadoDemo[] = [
  { nombre: 'Nuevo', orden: 1 },
  { nombre: 'En revisión', orden: 2 },
  { nombre: 'En atención', orden: 3 },
  { nombre: 'Resuelto', orden: 4 },
  { nombre: 'Cerrado', orden: 5 },
];

const CATEGORIAS_DEMO: readonly CategoriaDemo[] = [
  { nombre: 'Alumbrado público' },
  { nombre: 'Baches y vialidad' },
  { nombre: 'Aseo y basura' },
  { nombre: 'Agua y alcantarillado' },
  { nombre: 'Áreas verdes y arbolado' },
  { nombre: 'Seguridad ciudadana' },
  { nombre: 'Accidente de tránsito' },
  { nombre: 'Incendio' },
];

const UBICACIONES_DEMO: readonly UbicacionDemo[] = [
  {
    id: 'd1520000-0000-4000-8000-000000000001',
    latitud: -38.7368,
    longitud: -72.6065,
    direccionReferencia: 'Av. Alemania 01234',
    comuna: 'Temuco',
    region: REGION,
    sector: 'Centro',
  },
  {
    id: 'd1520000-0000-4000-8000-000000000002',
    latitud: -38.7445,
    longitud: -72.618,
    direccionReferencia: 'Calle Las Heras 0456',
    comuna: 'Temuco',
    region: REGION,
    sector: 'Pedro de Valdivia',
  },
  {
    id: 'd1520000-0000-4000-8000-000000000003',
    latitud: -38.763,
    longitud: -72.598,
    direccionReferencia: 'Pasaje Los Aromos 0123',
    comuna: 'Padre Las Casas',
    region: REGION,
    sector: 'Centro',
  },
  {
    id: 'd1520000-0000-4000-8000-000000000004',
    latitud: -38.742,
    longitud: -72.595,
    direccionReferencia: 'Calle Caupolicán 0789',
    comuna: 'Temuco',
    region: REGION,
    sector: 'Santa Rosa',
  },
  {
    id: 'd1520000-0000-4000-8000-000000000005',
    latitud: -38.771,
    longitud: -72.585,
    direccionReferencia: 'Av. Balmaceda 0456',
    comuna: 'Padre Las Casas',
    region: REGION,
    sector: 'San Antonio',
  },
  {
    id: 'd1520000-0000-4000-8000-000000000006',
    latitud: -38.755,
    longitud: -72.625,
    direccionReferencia: 'Av. Los Poetas 0234',
    comuna: 'Temuco',
    region: REGION,
    sector: 'Amanecer',
  },
  {
    id: 'd1520000-0000-4000-8000-000000000007',
    latitud: -39.282,
    longitud: -72.227,
    direccionReferencia: 'Av. Pedro de Valdivia 0567',
    comuna: 'Villarrica',
    region: REGION,
    sector: 'Centro',
  },
  {
    id: 'd1520000-0000-4000-8000-000000000008',
    latitud: -37.798,
    longitud: -72.708,
    direccionReferencia: 'Camino El Vergel km 3',
    comuna: 'Angol',
    region: REGION,
    sector: 'El Vergel',
  },
  {
    id: 'd1520000-0000-4000-8000-000000000009',
    latitud: -38.744,
    longitud: -72.95,
    direccionReferencia: 'Calle Manuel Montt 0345',
    comuna: 'Nueva Imperial',
    region: REGION,
    sector: 'Centro',
  },
  {
    id: 'd1520000-0000-4000-8000-000000000010',
    latitud: -38.78,
    longitud: -72.665,
    direccionReferencia: 'Ruta S-40 km 12',
    comuna: 'Temuco',
    region: REGION,
    sector: 'Labranza',
  },
  // --- Issue #322: 24 reportes adicionales por ciudad/comuna y prioridad ---
  // Grupos de tres puntos separados ~35-80 m (T1-T3, V11-V13, L18-L20), pares
  // separados ~35-40 m (P15-P16, N22-N23) y puntos aislados a más de 1 km para
  // observar clústeres y marcadores individuales según el nivel de zoom. La
  // comuna y el sector de cada punto se contrastaron con OpenStreetMap; las
  // direcciones y su numeración son ficticias.
  {
    id: 'd3220000-0000-4000-8000-000000000001',
    latitud: -38.73585,
    longitud: -72.59055,
    direccionReferencia: 'Av. Prat 0234',
    comuna: 'Temuco',
    region: REGION,
    sector: 'Centro',
  },
  {
    id: 'd3220000-0000-4000-8000-000000000002',
    latitud: -38.7361,
    longitud: -72.59025,
    direccionReferencia: 'Calle Bulnes 0567',
    comuna: 'Temuco',
    region: REGION,
    sector: 'Centro',
  },
  {
    id: 'd3220000-0000-4000-8000-000000000003',
    latitud: -38.7357,
    longitud: -72.5909,
    direccionReferencia: 'Calle Claro Solar 0345',
    comuna: 'Temuco',
    region: REGION,
    sector: 'Centro',
  },
  {
    id: 'd3220000-0000-4000-8000-000000000004',
    latitud: -38.7251,
    longitud: -72.6258,
    direccionReferencia: 'Av. Javiera Carrera 0890',
    comuna: 'Temuco',
    region: REGION,
    sector: 'Pedro de Valdivia',
  },
  {
    id: 'd3220000-0000-4000-8000-000000000005',
    latitud: -38.728,
    longitud: -72.58,
    direccionReferencia: 'Calle Los Nogales 1234',
    comuna: 'Temuco',
    region: REGION,
    sector: 'Santa Elena',
  },
  {
    id: 'd3220000-0000-4000-8000-000000000006',
    latitud: -38.752,
    longitud: -72.605,
    direccionReferencia: 'Pasaje Los Canelos 0456',
    comuna: 'Temuco',
    region: REGION,
    sector: 'Amanecer',
  },
  {
    id: 'd3220000-0000-4000-8000-000000000007',
    latitud: -38.76742,
    longitud: -72.59563,
    direccionReferencia: 'Calle Balmaceda 0123',
    comuna: 'Padre Las Casas',
    region: REGION,
    sector: 'Centro',
  },
  {
    id: 'd3220000-0000-4000-8000-000000000008',
    latitud: -38.76715,
    longitud: -72.59535,
    direccionReferencia: 'Calle Maquehue 0456',
    comuna: 'Padre Las Casas',
    region: REGION,
    sector: 'Centro',
  },
  {
    id: 'd3220000-0000-4000-8000-000000000009',
    latitud: -38.7677,
    longitud: -72.59595,
    direccionReferencia: 'Calle Lautaro 0789',
    comuna: 'Padre Las Casas',
    region: REGION,
    sector: 'Centro',
  },
  {
    id: 'd3220000-0000-4000-8000-000000000010',
    latitud: -38.7755,
    longitud: -72.61,
    direccionReferencia: 'Av. Cautín 1122',
    comuna: 'Padre Las Casas',
    region: REGION,
    sector: 'San Antonio',
  },
  {
    id: 'd3220000-0000-4000-8000-000000000011',
    latitud: -39.27809,
    longitud: -72.22744,
    direccionReferencia: 'Calle A. Prat 0345',
    comuna: 'Villarrica',
    region: REGION,
    sector: 'Centro',
  },
  {
    id: 'd3220000-0000-4000-8000-000000000012',
    latitud: -39.27785,
    longitud: -72.22715,
    direccionReferencia: 'Calle Henríquez 0567',
    comuna: 'Villarrica',
    region: REGION,
    sector: 'Centro',
  },
  {
    id: 'd3220000-0000-4000-8000-000000000013',
    latitud: -39.27835,
    longitud: -72.22775,
    direccionReferencia: 'Calle Pedro Montt 0789',
    comuna: 'Villarrica',
    region: REGION,
    sector: 'Centro',
  },
  {
    id: 'd3220000-0000-4000-8000-000000000014',
    latitud: -39.29,
    longitud: -72.235,
    direccionReferencia: 'Camino Villarrica-Licanray km 4',
    comuna: 'Villarrica',
    region: REGION,
    sector: 'Alto Villarrica',
  },
  {
    id: 'd3220000-0000-4000-8000-000000000015',
    latitud: -39.27312,
    longitud: -71.97776,
    direccionReferencia: 'Calle Fresia 0234',
    comuna: 'Pucón',
    region: REGION,
    sector: 'Centro',
  },
  {
    id: 'd3220000-0000-4000-8000-000000000016',
    latitud: -39.27288,
    longitud: -71.9775,
    direccionReferencia: 'Calle Ansorena 0456',
    comuna: 'Pucón',
    region: REGION,
    sector: 'Centro',
  },
  {
    id: 'd3220000-0000-4000-8000-000000000017',
    latitud: -39.282,
    longitud: -71.99,
    direccionReferencia: 'Camino Pucón-Huife km 6',
    comuna: 'Pucón',
    region: REGION,
    sector: 'Quelhue',
  },
  {
    id: 'd3220000-0000-4000-8000-000000000018',
    latitud: -38.53431,
    longitud: -72.43505,
    direccionReferencia: 'Calle Manuel Rodríguez 0345',
    comuna: 'Lautaro',
    region: REGION,
    sector: 'Centro',
  },
  {
    id: 'd3220000-0000-4000-8000-000000000019',
    latitud: -38.53405,
    longitud: -72.43475,
    direccionReferencia: 'Calle Bernardo O\'Higgins 0567',
    comuna: 'Lautaro',
    region: REGION,
    sector: 'Centro',
  },
  {
    id: 'd3220000-0000-4000-8000-000000000020',
    latitud: -38.5346,
    longitud: -72.43535,
    direccionReferencia: 'Calle San Martín 0789',
    comuna: 'Lautaro',
    region: REGION,
    sector: 'Centro',
  },
  {
    id: 'd3220000-0000-4000-8000-000000000021',
    latitud: -38.525,
    longitud: -72.445,
    direccionReferencia: 'Ruta S-40 km 5',
    comuna: 'Lautaro',
    region: REGION,
    sector: 'Pillanlelbún',
  },
  {
    id: 'd3220000-0000-4000-8000-000000000022',
    latitud: -38.74531,
    longitud: -72.95199,
    direccionReferencia: 'Calle Manuel Montt 0234',
    comuna: 'Nueva Imperial',
    region: REGION,
    sector: 'Centro',
  },
  {
    id: 'd3220000-0000-4000-8000-000000000023',
    latitud: -38.74505,
    longitud: -72.9517,
    direccionReferencia: 'Calle Serrano 0456',
    comuna: 'Nueva Imperial',
    region: REGION,
    sector: 'Centro',
  },
  {
    id: 'd3220000-0000-4000-8000-000000000024',
    latitud: -38.755,
    longitud: -72.965,
    direccionReferencia: 'Camino Nueva Imperial-Carahue km 3',
    comuna: 'Nueva Imperial',
    region: REGION,
    sector: 'Las Ánimas',
  },
];

const INCIDENTES_DEMO: readonly IncidenteDemo[] = [
  {
    id: 'e1520000-0000-4000-8000-000000000001',
    titulo: 'Luminaria intermitente en Av. Alemania',
    descripcion:
      'La luminaria frente al número 01234 parpadea durante la noche y deja a oscuras el paso peatonal.',
    categoria: 'Alumbrado público',
    estado: 'En revisión',
    ubicacionId: 'd1520000-0000-4000-8000-000000000001',
    usuarioReportaId: 'a1b2c3d4-0001-4000-8000-000000000001',
    fechaCreacion: '2026-11-02T12:15:00.000Z',
  },
  {
    id: 'e1520000-0000-4000-8000-000000000002',
    titulo: 'Bache profundo en calle Las Heras',
    descripcion:
      'Bache de aproximadamente 40 cm de diámetro en la calzada, con riesgo para ciclistas y vehículos menores.',
    categoria: 'Baches y vialidad',
    estado: 'En atención',
    ubicacionId: 'd1520000-0000-4000-8000-000000000002',
    usuarioReportaId: 'a1b2c3d4-0002-4000-8000-000000000002',
    fechaCreacion: '2026-11-01T14:40:00.000Z',
  },
  {
    id: 'e1520000-0000-4000-8000-000000000003',
    titulo: 'Microbasural en pasaje Los Aromos',
    descripcion:
      'Acumulación de bolsas y escombros en la esquina del pasaje, con presencia de roedores.',
    categoria: 'Aseo y basura',
    estado: 'Nuevo',
    ubicacionId: 'd1520000-0000-4000-8000-000000000003',
    usuarioReportaId: 'a1b2c3d4-0003-4000-8000-000000000003',
    fechaCreacion: '2026-10-31T11:05:00.000Z',
  },
  {
    id: 'e1520000-0000-4000-8000-000000000004',
    titulo: 'Fuga de agua en calle Caupolicán',
    descripcion:
      'Fuga constante en la vereda que está erosionando el pavimento y afectando el suministro de los vecinos.',
    categoria: 'Agua y alcantarillado',
    estado: 'En atención',
    ubicacionId: 'd1520000-0000-4000-8000-000000000004',
    usuarioReportaId: 'a1b2c3d4-0001-4000-8000-000000000001',
    fechaCreacion: '2026-10-30T16:20:00.000Z',
  },
  {
    id: 'e1520000-0000-4000-8000-000000000005',
    titulo: 'Árbol con riesgo de caída en plaza San Antonio',
    descripcion:
      'Árbol de gran altura con ramas secas sobre el sector de juegos infantiles; se solicitó poda o retiro.',
    categoria: 'Áreas verdes y arbolado',
    estado: 'Resuelto',
    ubicacionId: 'd1520000-0000-4000-8000-000000000005',
    usuarioReportaId: 'a1b2c3d4-0002-4000-8000-000000000002',
    fechaCreacion: '2026-10-29T13:00:00.000Z',
  },
  {
    id: 'e1520000-0000-4000-8000-000000000006',
    titulo: 'Robo con intimidación en parada de buses',
    descripcion:
      'Reporte de robo con intimidación en la parada de Av. Los Poetas; se solicita patrullaje preventivo.',
    categoria: 'Seguridad ciudadana',
    estado: 'Cerrado',
    ubicacionId: 'd1520000-0000-4000-8000-000000000006',
    usuarioReportaId: 'a1b2c3d4-0003-4000-8000-000000000003',
    fechaCreacion: '2026-10-28T23:10:00.000Z',
  },
  {
    id: 'e1520000-0000-4000-8000-000000000007',
    titulo: 'Colisión vehicular en Av. Pedro de Valdivia',
    descripcion:
      'Colisión entre dos vehículos en la intersección, con un ocupante lesionado y congestión vehicular.',
    categoria: 'Accidente de tránsito',
    estado: 'En revisión',
    ubicacionId: 'd1520000-0000-4000-8000-000000000007',
    usuarioReportaId: 'a1b2c3d4-0001-4000-8000-000000000001',
    fechaCreacion: '2026-10-27T18:45:00.000Z',
  },
  {
    id: 'e1520000-0000-4000-8000-000000000008',
    titulo: 'Incendio de pastizal en sector El Vergel',
    descripcion:
      'Incendio de pastizal en un terreno rural, controlado por Bomberos; se solicita revisión de focos secundarios.',
    categoria: 'Incendio',
    estado: 'Resuelto',
    ubicacionId: 'd1520000-0000-4000-8000-000000000008',
    usuarioReportaId: 'a1b2c3d4-0002-4000-8000-000000000002',
    fechaCreacion: '2026-10-26T20:30:00.000Z',
  },
  {
    id: 'e1520000-0000-4000-8000-000000000009',
    titulo: 'Recolección de basura atrasada en calle Manuel Montt',
    descripcion:
      'Los contenedores de la cuadra llevan cuatro días sin recolección y presentan malos olores.',
    categoria: 'Aseo y basura',
    estado: 'Nuevo',
    ubicacionId: 'd1520000-0000-4000-8000-000000000009',
    usuarioReportaId: 'a1b2c3d4-0003-4000-8000-000000000003',
    fechaCreacion: '2026-10-25T10:00:00.000Z',
  },
  {
    id: 'e1520000-0000-4000-8000-000000000010',
    titulo: 'Poste de alumbrado dañado en Ruta S-40',
    descripcion:
      'Poste inclinado y sin luminaria en el kilómetro 12; el sector queda sin iluminación durante la noche.',
    categoria: 'Alumbrado público',
    estado: 'Cerrado',
    ubicacionId: 'd1520000-0000-4000-8000-000000000010',
    usuarioReportaId: 'a1b2c3d4-0001-4000-8000-000000000001',
    fechaCreacion: '2026-10-24T15:30:00.000Z',
  },
  // --- Issue #322: 24 reportes ficticios distribuidos por ciudad y comuna ---
  // La prioridad no se declara aquí: se deriva del prioridadBase de cada
  // categoría vigente en la BD. La selección de categorías cubre los niveles
  // 1-5 (Baja, Baja, Media, Alta y Crítica) y las cuatro representaciones
  // visuales del mapa web.
  {
    id: 'e3220000-0000-4000-8000-000000000001',
    titulo: '[Demo] Microbasural en Av. Prat',
    descripcion:
      'Acumulación de bolsas y restos de poda en la vereda, con malos olores y presencia de vectores.',
    categoria: 'Aseo y basura',
    estado: 'Nuevo',
    ubicacionId: 'd3220000-0000-4000-8000-000000000001',
    usuarioReportaId: 'a1b2c3d4-0001-4000-8000-000000000001',
    fechaCreacion: '2026-11-20T09:10:00.000Z',
  },
  {
    id: 'e3220000-0000-4000-8000-000000000002',
    titulo: '[Demo] Luminaria apagada en calle Bulnes',
    descripcion:
      'Dos luminarias consecutivas no encienden desde hace una semana y dejan oscuro el cruce peatonal.',
    categoria: 'Alumbrado público',
    estado: 'En revisión',
    ubicacionId: 'd3220000-0000-4000-8000-000000000002',
    usuarioReportaId: 'a1b2c3d4-0002-4000-8000-000000000002',
    fechaCreacion: '2026-11-19T20:30:00.000Z',
  },
  {
    id: 'e3220000-0000-4000-8000-000000000003',
    titulo: '[Demo] Amago de incendio en local comercial de Claro Solar',
    descripcion:
      'Humo visible en un local de la cuadra; Bomberos controló la emergencia y se solicita revisión de la instalación eléctrica.',
    categoria: 'Incendio',
    estado: 'En atención',
    ubicacionId: 'd3220000-0000-4000-8000-000000000003',
    usuarioReportaId: 'a1b2c3d4-0003-4000-8000-000000000003',
    fechaCreacion: '2026-11-19T18:05:00.000Z',
  },
  {
    id: 'e3220000-0000-4000-8000-000000000004',
    titulo: '[Demo] Bache en Av. Javiera Carrera',
    descripcion:
      'Bache de gran tamaño en la pista derecha, con acumulación de agua y riesgo para vehículos menores.',
    categoria: 'Baches y vialidad',
    estado: 'Resuelto',
    ubicacionId: 'd3220000-0000-4000-8000-000000000004',
    usuarioReportaId: 'a1b2c3d4-0001-4000-8000-000000000001',
    fechaCreacion: '2026-11-18T11:20:00.000Z',
  },
  {
    id: 'e3220000-0000-4000-8000-000000000005',
    titulo: '[Demo] Robo a transeúnte en sector Santa Elena',
    descripcion:
      'Reporte de robo a transeúnte en la vía pública; se solicita patrullaje preventivo en el sector.',
    categoria: 'Seguridad ciudadana',
    estado: 'Nuevo',
    ubicacionId: 'd3220000-0000-4000-8000-000000000005',
    usuarioReportaId: 'a1b2c3d4-0002-4000-8000-000000000002',
    fechaCreacion: '2026-11-17T22:45:00.000Z',
  },
  {
    id: 'e3220000-0000-4000-8000-000000000006',
    titulo: '[Demo] Poda pendiente de árbol en Pasaje Los Canelos',
    descripcion:
      'Árbol con ramas bajas que obstruyen el paso peatonal y el tendido eléctrico; se solicita poda.',
    categoria: 'Áreas verdes y arbolado',
    estado: 'Cerrado',
    ubicacionId: 'd3220000-0000-4000-8000-000000000006',
    usuarioReportaId: 'a1b2c3d4-0003-4000-8000-000000000003',
    fechaCreacion: '2026-11-16T14:00:00.000Z',
  },
  {
    id: 'e3220000-0000-4000-8000-000000000007',
    titulo: '[Demo] Fuga de agua en calle Balmaceda',
    descripcion:
      'Fuga en la vereda que erosiona el pavimento y mantiene acumulación de agua frente a las viviendas.',
    categoria: 'Agua y alcantarillado',
    estado: 'En revisión',
    ubicacionId: 'd3220000-0000-4000-8000-000000000007',
    usuarioReportaId: 'a1b2c3d4-0001-4000-8000-000000000001',
    fechaCreacion: '2026-11-15T08:35:00.000Z',
  },
  {
    id: 'e3220000-0000-4000-8000-000000000008',
    titulo: '[Demo] Basura acumulada en calle Maquehue',
    descripcion:
      'Contenedores desbordados y bolsas en la esquina; los vecinos reportan cuatro días sin recolección.',
    categoria: 'Aseo y basura',
    estado: 'Nuevo',
    ubicacionId: 'd3220000-0000-4000-8000-000000000008',
    usuarioReportaId: 'a1b2c3d4-0002-4000-8000-000000000002',
    fechaCreacion: '2026-11-14T17:10:00.000Z',
  },
  {
    id: 'e3220000-0000-4000-8000-000000000009',
    titulo: '[Demo] Poste de alumbrado inclinado en calle Lautaro',
    descripcion:
      'Poste inclinado tras el último temporal, con riesgo de caída sobre la calzada y luminaria sin funcionar.',
    categoria: 'Alumbrado público',
    estado: 'En atención',
    ubicacionId: 'd3220000-0000-4000-8000-000000000009',
    usuarioReportaId: 'a1b2c3d4-0003-4000-8000-000000000003',
    fechaCreacion: '2026-11-13T21:25:00.000Z',
  },
  {
    id: 'e3220000-0000-4000-8000-000000000010',
    titulo: '[Demo] Colisión vehicular en Av. Cautín',
    descripcion:
      'Colisión por alcance entre dos vehículos; no hay lesionados graves y se solicita señalización del punto.',
    categoria: 'Accidente de tránsito',
    estado: 'Resuelto',
    ubicacionId: 'd3220000-0000-4000-8000-000000000010',
    usuarioReportaId: 'a1b2c3d4-0001-4000-8000-000000000001',
    fechaCreacion: '2026-11-12T07:50:00.000Z',
  },
  {
    id: 'e3220000-0000-4000-8000-000000000011',
    titulo: '[Demo] Bache profundo en Calle A. Prat',
    descripcion:
      'Bache profundo en la calzada que afecta la circulación y ha dañado neumáticos de vehículos particulares.',
    categoria: 'Baches y vialidad',
    estado: 'Nuevo',
    ubicacionId: 'd3220000-0000-4000-8000-000000000011',
    usuarioReportaId: 'a1b2c3d4-0002-4000-8000-000000000002',
    fechaCreacion: '2026-11-11T12:40:00.000Z',
  },
  {
    id: 'e3220000-0000-4000-8000-000000000012',
    titulo: '[Demo] Patrullaje preventivo en calle Henríquez',
    descripcion:
      'Vecinos reportan intentos de robo en locales nocturnos; se solicita mayor presencia policial.',
    categoria: 'Seguridad ciudadana',
    estado: 'En revisión',
    ubicacionId: 'd3220000-0000-4000-8000-000000000012',
    usuarioReportaId: 'a1b2c3d4-0003-4000-8000-000000000003',
    fechaCreacion: '2026-11-10T23:15:00.000Z',
  },
  {
    id: 'e3220000-0000-4000-8000-000000000013',
    titulo: '[Demo] Árbol caído en Calle Pedro Montt',
    descripcion:
      'Árbol caído sobre la vereda tras el viento; se solicitó retiro de ramas y limpieza del sector.',
    categoria: 'Áreas verdes y arbolado',
    estado: 'Cerrado',
    ubicacionId: 'd3220000-0000-4000-8000-000000000013',
    usuarioReportaId: 'a1b2c3d4-0001-4000-8000-000000000001',
    fechaCreacion: '2026-11-09T15:05:00.000Z',
  },
  {
    id: 'e3220000-0000-4000-8000-000000000014',
    titulo: '[Demo] Incendio de pastizal en Alto Villarrica',
    descripcion:
      'Incendio de pastizal en un terreno cercano al camino; Bomberos controló el fuego y se vigilan focos secundarios.',
    categoria: 'Incendio',
    estado: 'En atención',
    ubicacionId: 'd3220000-0000-4000-8000-000000000014',
    usuarioReportaId: 'a1b2c3d4-0002-4000-8000-000000000002',
    fechaCreacion: '2026-11-08T19:30:00.000Z',
  },
  {
    id: 'e3220000-0000-4000-8000-000000000015',
    titulo: '[Demo] Fuga de agua en Calle Fresia',
    descripcion:
      'Fuga constante en la vía pública con pérdida de agua potable; se solicita reparación de la matriz.',
    categoria: 'Agua y alcantarillado',
    estado: 'Nuevo',
    ubicacionId: 'd3220000-0000-4000-8000-000000000015',
    usuarioReportaId: 'a1b2c3d4-0003-4000-8000-000000000003',
    fechaCreacion: '2026-11-07T10:00:00.000Z',
  },
  {
    id: 'e3220000-0000-4000-8000-000000000016',
    titulo: '[Demo] Luminaria intermitente en Calle Ansorena',
    descripcion:
      'Luminaria que parpadea durante la noche frente a un paradero y dificulta la visibilidad de los peatones.',
    categoria: 'Alumbrado público',
    estado: 'Resuelto',
    ubicacionId: 'd3220000-0000-4000-8000-000000000016',
    usuarioReportaId: 'a1b2c3d4-0001-4000-8000-000000000001',
    fechaCreacion: '2026-11-06T18:20:00.000Z',
  },
  {
    id: 'e3220000-0000-4000-8000-000000000017',
    titulo: '[Demo] Accidente de tránsito en Camino Pucón-Huife',
    descripcion:
      'Volcamiento lateral de un vehículo menor en la ruta; ocupantes fuera de riesgo y tránsito restringido.',
    categoria: 'Accidente de tránsito',
    estado: 'En revisión',
    ubicacionId: 'd3220000-0000-4000-8000-000000000017',
    usuarioReportaId: 'a1b2c3d4-0002-4000-8000-000000000002',
    fechaCreacion: '2026-11-05T16:45:00.000Z',
  },
  {
    id: 'e3220000-0000-4000-8000-000000000018',
    titulo: '[Demo] Robo en parada de Calle Manuel Rodríguez',
    descripcion:
      'Reporte de robo con intimidación en el paradero; se solicita patrullaje y cámaras en el sector.',
    categoria: 'Seguridad ciudadana',
    estado: 'En atención',
    ubicacionId: 'd3220000-0000-4000-8000-000000000018',
    usuarioReportaId: 'a1b2c3d4-0003-4000-8000-000000000003',
    fechaCreacion: '2026-11-04T20:55:00.000Z',
  },
  {
    id: 'e3220000-0000-4000-8000-000000000019',
    titulo: "[Demo] Microbasural en Calle Bernardo O'Higgins",
    descripcion:
      'Escombros y bolsas acumuladas en un sitio eriazo; presencia de roedores y malos olores.',
    categoria: 'Aseo y basura',
    estado: 'Cerrado',
    ubicacionId: 'd3220000-0000-4000-8000-000000000019',
    usuarioReportaId: 'a1b2c3d4-0001-4000-8000-000000000001',
    fechaCreacion: '2026-11-03T09:25:00.000Z',
  },
  {
    id: 'e3220000-0000-4000-8000-000000000020',
    titulo: '[Demo] Fuga de alcantarillado en Calle San Martín',
    descripcion:
      'Aguas servidas afloran en la calzada y generan malos olores; se solicita revisión de la red.',
    categoria: 'Agua y alcantarillado',
    estado: 'Nuevo',
    ubicacionId: 'd3220000-0000-4000-8000-000000000020',
    usuarioReportaId: 'a1b2c3d4-0002-4000-8000-000000000002',
    fechaCreacion: '2026-11-02T13:35:00.000Z',
  },
  {
    id: 'e3220000-0000-4000-8000-000000000021',
    titulo: '[Demo] Incendio de vivienda en Pillanlelbún',
    descripcion:
      'Incendio en una vivienda de material ligero, controlado por Bomberos; se solicita evaluación de daños.',
    categoria: 'Incendio',
    estado: 'Resuelto',
    ubicacionId: 'd3220000-0000-4000-8000-000000000021',
    usuarioReportaId: 'a1b2c3d4-0003-4000-8000-000000000003',
    fechaCreacion: '2026-11-01T17:40:00.000Z',
  },
  {
    id: 'e3220000-0000-4000-8000-000000000022',
    titulo: '[Demo] Bache en Calle Manuel Montt',
    descripcion:
      'Bache en la intersección que acumula agua y dificulta el cruce de peatones.',
    categoria: 'Baches y vialidad',
    estado: 'En revisión',
    ubicacionId: 'd3220000-0000-4000-8000-000000000022',
    usuarioReportaId: 'a1b2c3d4-0001-4000-8000-000000000001',
    fechaCreacion: '2026-10-31T11:15:00.000Z',
  },
  {
    id: 'e3220000-0000-4000-8000-000000000023',
    titulo: '[Demo] Poda de árbol en Calle Serrano',
    descripcion:
      'Árbol con ramas secas sobre el tendido eléctrico; se solicita poda preventiva.',
    categoria: 'Áreas verdes y arbolado',
    estado: 'Nuevo',
    ubicacionId: 'd3220000-0000-4000-8000-000000000023',
    usuarioReportaId: 'a1b2c3d4-0002-4000-8000-000000000002',
    fechaCreacion: '2026-10-30T14:50:00.000Z',
  },
  {
    id: 'e3220000-0000-4000-8000-000000000024',
    titulo: '[Demo] Robo en sector Las Ánimas',
    descripcion:
      'Reporte de robo en un inmueble del sector; se solicita patrullaje preventivo y orientación a vecinos.',
    categoria: 'Seguridad ciudadana',
    estado: 'En atención',
    ubicacionId: 'd3220000-0000-4000-8000-000000000024',
    usuarioReportaId: 'a1b2c3d4-0003-4000-8000-000000000003',
    fechaCreacion: '2026-10-29T21:05:00.000Z',
  },
];

function mensajeDeError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function nuevoResumen(): ResumenEscritura {
  return { creados: 0, actualizados: 0, sinCambios: 0 };
}

function registrarResultado(
  resumen: ResumenEscritura,
  resultado: ResultadoEscritura,
): void {
  if (resultado === 'creado') {
    resumen.creados += 1;
  } else if (resultado === 'actualizado') {
    resumen.actualizados += 1;
  } else {
    resumen.sinCambios += 1;
  }
}

function formatearResumen(resumen: ResumenEscritura): string {
  return `creados=${resumen.creados}, actualizados=${resumen.actualizados}, sin cambios=${resumen.sinCambios}`;
}

function validarUuid(valor: string, contexto: string): void {
  if (!UUID_REGEX.test(valor)) {
    throw new SeedError(`${contexto}: "${valor}" no es un UUID válido.`);
  }
}

function validarDefinicionesDemo(): void {
  const estados = new Set<string>();
  for (const estado of ESTADOS_DEMO) {
    if (estados.has(estado.nombre)) {
      throw new SeedError(`Estado demo duplicado: "${estado.nombre}".`);
    }
    if (!ESTADOS_INCIDENTE.includes(estado.nombre)) {
      throw new SeedError(
        `Estado demo no reconocido por el dominio: "${estado.nombre}".`,
      );
    }
    if (!Number.isInteger(estado.orden) || estado.orden <= 0) {
      throw new SeedError(
        `El estado "${estado.nombre}" tiene un orden inválido: ${estado.orden}.`,
      );
    }
    estados.add(estado.nombre);
  }

  for (const nombre of ESTADOS_INCIDENTE) {
    if (!estados.has(nombre)) {
      throw new SeedError(`Falta el estado canónico "${nombre}" en el seed.`);
    }
  }

  const categorias = new Set<string>();
  for (const categoria of CATEGORIAS_DEMO) {
    if (categorias.has(categoria.nombre)) {
      throw new SeedError(`Categoría demo duplicada: "${categoria.nombre}".`);
    }
    categorias.add(categoria.nombre);
  }

  const ubicaciones = new Set<string>();
  for (const ubicacion of UBICACIONES_DEMO) {
    validarUuid(ubicacion.id, 'Ubicación demo');
    if (ubicaciones.has(ubicacion.id)) {
      throw new SeedError(`Ubicación demo duplicada: "${ubicacion.id}".`);
    }
    if (
      !Number.isFinite(ubicacion.latitud) ||
      !Number.isFinite(ubicacion.longitud)
    ) {
      throw new SeedError(
        `La ubicación "${ubicacion.id}" tiene coordenadas no numéricas.`,
      );
    }
    if (
      ubicacion.latitud < ARAUCANIA_BOUNDS.latitudMinima ||
      ubicacion.latitud > ARAUCANIA_BOUNDS.latitudMaxima ||
      ubicacion.longitud < ARAUCANIA_BOUNDS.longitudMinima ||
      ubicacion.longitud > ARAUCANIA_BOUNDS.longitudMaxima
    ) {
      throw new SeedError(
        `La ubicación "${ubicacion.id}" (${ubicacion.latitud}, ${ubicacion.longitud}) está fuera de los límites de La Araucanía.`,
      );
    }
    if (ubicacion.region !== REGION) {
      throw new SeedError(
        `La ubicación "${ubicacion.id}" debe pertenecer a ${REGION}.`,
      );
    }
    if (!COMUNAS_VALIDAS.has(ubicacion.comuna)) {
      throw new SeedError(
        `La ubicación "${ubicacion.id}" debe pertenecer a una comuna real y coherente de La Araucanía (Temuco, Padre Las Casas, Villarrica, Pucón, Lautaro, Angol, Nueva Imperial): "${ubicacion.comuna}".`,
      );
    }
    if (
      !ubicacion.direccionReferencia.trim() ||
      !ubicacion.comuna.trim() ||
      !ubicacion.sector.trim()
    ) {
      throw new SeedError(
        `La ubicación "${ubicacion.id}" tiene campos de dirección vacíos.`,
      );
    }
    ubicaciones.add(ubicacion.id);
  }

  const ciudadanos = new Set<string>(CIUDADANOS_DEMO);
  const incidentes = new Set<string>();
  for (const incidente of INCIDENTES_DEMO) {
    validarUuid(incidente.id, 'Incidente demo');
    if (incidentes.has(incidente.id)) {
      throw new SeedError(`Incidente demo duplicado: "${incidente.id}".`);
    }
    if (!incidente.titulo.trim() || !incidente.descripcion.trim()) {
      throw new SeedError(
        `El incidente "${incidente.id}" no tiene título o descripción.`,
      );
    }
    if (!categorias.has(incidente.categoria)) {
      throw new SeedError(
        `El incidente "${incidente.id}" referencia la categoría inexistente "${incidente.categoria}".`,
      );
    }
    if (!estados.has(incidente.estado)) {
      throw new SeedError(
        `El incidente "${incidente.id}" referencia el estado no reconocido "${incidente.estado}".`,
      );
    }
    if (!ubicaciones.has(incidente.ubicacionId)) {
      throw new SeedError(
        `El incidente "${incidente.id}" referencia la ubicación inexistente "${incidente.ubicacionId}".`,
      );
    }
    if (!ciudadanos.has(incidente.usuarioReportaId)) {
      throw new SeedError(
        `El incidente "${incidente.id}" referencia al ciudadano no demo "${incidente.usuarioReportaId}".`,
      );
    }
    if (Number.isNaN(new Date(incidente.fechaCreacion).getTime())) {
      throw new SeedError(
        `El incidente "${incidente.id}" tiene una fechaCreacion inválida: "${incidente.fechaCreacion}".`,
      );
    }
    incidentes.add(incidente.id);
  }
}

/**
 * Verifica en la base de auth-usuarios que los tres ciudadanos demo existan y
 * tengan el rol CIUDADANO. Se ejecuta antes de cualquier escritura en incidentes.
 */
async function validarCiudadanosDemo(): Promise<void> {
  const connectionString = process.env.DATABASE_URL_AUTH;
  if (!connectionString) {
    throw new SeedError(
      'DATABASE_URL_AUTH no está definida. Este seed valida los ciudadanos demo de la Issue #151 en la base de auth-usuarios; define la variable en web/backend/.env y ejecuta primero el seed de auth-usuarios. Si falla alguna validación, el seed aborta sin escribir ni alterar registros en la base de incidentes.',
    );
  }

  const authPool = new Pool({ connectionString });

  try {
    const { rows } = await authPool.query<{
      id: string;
      roles: string[] | null;
    }>(
      `SELECT u.id, array_agg(r.nombre) AS roles
         FROM usuario u
         LEFT JOIN usuario_rol ur ON ur.usuario_id = u.id
         LEFT JOIN rol r ON r.id = ur.rol_id
        WHERE u.id = ANY($1::uuid[])
        GROUP BY u.id`,
      [[...CIUDADANOS_DEMO]],
    );

    const rolesPorId = new Map(
      rows.map((fila) => [fila.id, fila.roles ?? []]),
    );

    const faltantes = CIUDADANOS_DEMO.filter((id) => !rolesPorId.has(id));
    if (faltantes.length > 0) {
      throw new SeedError(
        `Faltan ciudadanos demo en auth-usuarios: ${faltantes.join(', ')}. Ejecuta "cd web/backend/apps/auth-usuarios && npx prisma db seed" (Issue #151) antes de este seed. El seed aborta sin escribir ni alterar registros en la base de incidentes.`,
      );
    }

    const sinRolCiudadano = CIUDADANOS_DEMO.filter(
      (id) => !rolesPorId.get(id)?.includes('CIUDADANO'),
    );
    if (sinRolCiudadano.length > 0) {
      throw new SeedError(
        `Los siguientes ciudadanos demo no tienen el rol CIUDADANO: ${sinRolCiudadano.join(', ')}. Vuelve a ejecutar el seed de auth-usuarios (#151). El seed aborta sin escribir ni alterar registros en la base de incidentes.`,
      );
    }
  } catch (error) {
    if (error instanceof SeedError) {
      throw error;
    }
    throw new SeedError(
      `No se pudieron validar los ciudadanos demo en auth-usuarios: ${mensajeDeError(error)}. Verifica DATABASE_URL_AUTH y que el seed de #151 se haya ejecutado. El seed aborta sin escribir ni alterar registros en la base de incidentes.`,
    );
  } finally {
    await authPool.end().catch(() => undefined);
  }
}

/**
 * Carga los catálogos existentes desde la base de datos (SOLO LECTURA).
 * No se crean ni modifican estados ni categorías.
 */
async function cargarCatalogos(
  prisma: PrismaClient,
): Promise<{
  estados: Map<string, EstadoExistente>;
  categorias: Map<string, CategoriaExistente>;
}> {
  const [estadosDb, categoriasDb] = await Promise.all([
    prisma.estado.findMany({ orderBy: { orden: 'asc' } }),
    prisma.categoria.findMany({ orderBy: { nombre: 'asc' } }),
  ]);

  const estados = new Map<string, EstadoExistente>();
  for (const estado of estadosDb) {
    estados.set(estado.nombre, {
      id: estado.id,
      nombre: estado.nombre,
      orden: estado.orden,
    });
  }

  const categorias = new Map<string, CategoriaExistente>();
  for (const categoria of categoriasDb) {
    categorias.set(categoria.nombre, {
      id: categoria.id,
      nombre: categoria.nombre,
      prioridadBase: categoria.prioridadBase,
    });
  }

  return { estados, categorias };
}

/**
 * Valida que existan todos los catálogos requeridos en la base de datos.
 * Si falta alguno, aborta con exit code 1 sin escribir ni alterar registros.
 */
function validarCatalogosExistentes(
  estados: Map<string, EstadoExistente>,
  categorias: Map<string, CategoriaExistente>,
): void {
  const estadosFaltantes: string[] = [];
  for (const nombre of ESTADOS_INCIDENTE) {
    if (!estados.has(nombre)) {
      estadosFaltantes.push(nombre);
    }
  }
  if (estadosFaltantes.length > 0) {
    throw new SeedError(
      `Faltan estados canónicos en la base de incidentes: ${estadosFaltantes.join(', ')}. Se requieren los 5 estados (${ESTADOS_INCIDENTE.join(', ')}). Los catálogos se tratan como SOLO LECTURA; créalos/migrálos previamente. El seed aborta sin escribir ni alterar registros.`,
    );
  }

  const categoriasFaltantes: string[] = [];
  for (const categoria of CATEGORIAS_DEMO) {
    if (!categorias.has(categoria.nombre)) {
      categoriasFaltantes.push(categoria.nombre);
    } else {
      const existente = categorias.get(categoria.nombre)!;
      if (!esPrioridadValida(existente.prioridadBase)) {
        throw new SeedError(
          `La categoría "${categoria.nombre}" tiene prioridadBase ${existente.prioridadBase} inválido en la base de datos; debe estar entre 1 y 5. El seed aborta sin escribir ni alterar registros.`,
        );
      }
    }
  }
  if (categoriasFaltantes.length > 0) {
    throw new SeedError(
      `Faltan las 8 categorías requeridas en la base de incidentes: ${categoriasFaltantes.join(', ')}. Se requieren (${CATEGORIAS_DEMO.map((c) => c.nombre).join(', ')}). Los catálogos se tratan como SOLO LECTURA; créalos/migrálos previamente. El seed aborta sin escribir ni alterar registros.`,
    );
  }
}

/**
 * Comprueba que las categorías usadas por los incidentes demo cubran los
 * niveles de prioridad 1-5. La prioridad se deriva de `prioridadBase`, así que
 * la validación opera sobre los catálogos vigentes en la BD (solo lectura) y
 * nunca modifica sus valores. Si falta un nivel, conviene ajustar las
 * categorías de los incidentes demo o revisar los catálogos, no alterar la
 * prioridad de una categoría para forzar la cobertura.
 */
function validarCoberturaPrioridades(
  categorias: Map<string, CategoriaExistente>,
): void {
  const nivelesCubiertos = new Set<number>();
  const detalle: string[] = [];

  for (const nombre of new Set(INCIDENTES_DEMO.map((i) => i.categoria))) {
    const categoria = categorias.get(nombre);
    if (categoria && esPrioridadValida(categoria.prioridadBase)) {
      nivelesCubiertos.add(categoria.prioridadBase);
      detalle.push(`${nombre}=${categoria.prioridadBase}`);
    }
  }

  const faltantes = [1, 2, 3, 4, 5].filter((n) => !nivelesCubiertos.has(n));
  if (faltantes.length > 0) {
    throw new SeedError(
      `La cobertura de prioridades del seed está incompleta: faltan los niveles ${faltantes.join(', ')}. Se derivan de prioridadBase de las categorías usadas (${detalle.join(', ')}). Ajusta las categorías de los incidentes demo o verifica los catálogos; no se modifican catálogos automáticamente. El seed aborta sin escribir ni alterar registros.`,
    );
  }
}

async function asegurarUbicaciones(
  tx: Prisma.TransactionClient,
): Promise<{ porId: Map<string, string>; resumen: ResumenEscritura }> {
  const porId = new Map<string, string>();
  const resumen = nuevoResumen();

  for (const ubicacion of UBICACIONES_DEMO) {
    const existente = await tx.ubicacion.findUnique({
      where: { id: ubicacion.id },
    });

    if (!existente) {
      await tx.ubicacion.create({ data: ubicacion });
      porId.set(ubicacion.id, ubicacion.id);
      registrarResultado(resumen, 'creado');
      continue;
    }

    const requiereActualizacion =
      existente.latitud !== ubicacion.latitud ||
      existente.longitud !== ubicacion.longitud ||
      existente.direccionReferencia !== ubicacion.direccionReferencia ||
      existente.comuna !== ubicacion.comuna ||
      existente.region !== ubicacion.region ||
      existente.sector !== ubicacion.sector;

    if (requiereActualizacion) {
      const { id, ...datos } = ubicacion;
      await tx.ubicacion.update({
        where: { id },
        data: datos,
      });
      registrarResultado(resumen, 'actualizado');
    } else {
      registrarResultado(resumen, 'sin-cambios');
    }

    porId.set(ubicacion.id, ubicacion.id);
  }

  return { porId, resumen };
}

async function asegurarIncidentes(
  tx: Prisma.TransactionClient,
  estados: Map<string, EstadoExistente>,
  categorias: Map<string, CategoriaExistente>,
): Promise<ResumenEscritura> {
  const resumen = nuevoResumen();

  for (const incidente of INCIDENTES_DEMO) {
    const categoria = categorias.get(incidente.categoria);
    if (!categoria) {
      throw new SeedError(
        `No se encontró la categoría "${incidente.categoria}" en los catálogos vigentes de la base de incidentes (solo lectura).`,
      );
    }

    const estado = estados.get(incidente.estado);
    if (!estado) {
      throw new SeedError(
        `No se encontró el estado "${incidente.estado}" en los catálogos vigentes de la base de incidentes (solo lectura).`,
      );
    }

    // La prioridad inicial se deriva directamente del prioridadBase de la
    // categoría vigente existente en la BD.
    const nivelPrioridad = categoria.prioridadBase;
    if (!esPrioridadValida(nivelPrioridad)) {
      throw new SeedError(
        `La categoría vigente "${categoria.nombre}" no tiene una prioridad base válida (${nivelPrioridad}).`,
      );
    }

    const datos = {
      titulo: incidente.titulo,
      descripcion: incidente.descripcion,
      categoriaId: categoria.id,
      estadoId: estado.id,
      ubicacionId: incidente.ubicacionId,
      usuarioReportaId: incidente.usuarioReportaId,
      nivelPrioridad,
      fechaCreacion: new Date(incidente.fechaCreacion),
    };

    const existente = await tx.incidente.findUnique({
      where: { id: incidente.id },
    });

    if (!existente) {
      await tx.incidente.create({
        data: { id: incidente.id, ...datos },
      });
      registrarResultado(resumen, 'creado');
      continue;
    }

    const requiereActualizacion =
      existente.titulo !== datos.titulo ||
      existente.descripcion !== datos.descripcion ||
      existente.categoriaId !== datos.categoriaId ||
      existente.estadoId !== datos.estadoId ||
      existente.ubicacionId !== datos.ubicacionId ||
      existente.usuarioReportaId !== datos.usuarioReportaId ||
      existente.nivelPrioridad !== datos.nivelPrioridad ||
      existente.fechaCreacion.getTime() !== datos.fechaCreacion.getTime();

    if (requiereActualizacion) {
      await tx.incidente.update({
        where: { id: incidente.id },
        data: datos,
      });
      registrarResultado(resumen, 'actualizado');
    } else {
      registrarResultado(resumen, 'sin-cambios');
    }
  }

  return resumen;
}

async function ejecutarSeed(): Promise<void> {
  validarDefinicionesDemo();

  const connectionString = process.env.DATABASE_URL_INCIDENTES;
  if (!connectionString) {
    throw new SeedError(
      'DATABASE_URL_INCIDENTES no está definida. Configúrala en web/backend/.env antes de ejecutar el seed.',
    );
  }

  // Validación previa y de solo lectura: usuarios demo y catálogos vigentes.
  // Si falta algún requisito, se aborta sin escribir ni alterar registros.
  await validarCiudadanosDemo();

  const pool = new Pool({ connectionString });
  const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

  try {
    // Los catálogos se consultan como SOLO LECTURA (sin crear/modificar).
    const catalogos = await cargarCatalogos(prisma);
    validarCatalogosExistentes(catalogos.estados, catalogos.categorias);
    validarCoberturaPrioridades(catalogos.categorias);

    const resultado = await prisma.$transaction(
      async (tx) => {
        const ubicaciones = await asegurarUbicaciones(tx);
        const incidentes = await asegurarIncidentes(
          tx,
          catalogos.estados,
          catalogos.categorias,
        );

        return { ubicaciones, incidentes };
      },
      { maxWait: 10000, timeout: 60000 },
    );

    console.log('');
    console.log('Seed de incidentes demo (#152 / #322) completado');
    console.log(`  Estados vigentes (solo lectura): ${ESTADOS_INCIDENTE.length}`);
    console.log(
      `  Categorías vigentes (solo lectura): ${CATEGORIAS_DEMO.length}`,
    );
    console.log(
      `  Ubicaciones definidas en el seed: ${UBICACIONES_DEMO.length} (${formatearResumen(resultado.ubicaciones.resumen)})`,
    );
    console.log(
      `  Incidentes definidos en el seed: ${INCIDENTES_DEMO.length} (${formatearResumen(resultado.incidentes)})`,
    );
    console.log(
      '  Cobertura de prioridad 1-5 validada sobre prioridadBase de las categorías',
    );
    console.log(
      `  Ciudadanos demo validados en auth-usuarios: ${CIUDADANOS_DEMO.length}`,
    );
    console.log('');
  } finally {
    await prisma.$disconnect().catch(() => undefined);
    await pool.end().catch(() => undefined);
  }
}

ejecutarSeed().catch((error: unknown) => {
  if (error instanceof SeedError) {
    console.error(`\n[seed incidentes #152/#322] ${error.message}\n`);
  } else {
    console.error('\n[seed incidentes #152/#322] Error inesperado:', error);
  }
  process.exitCode = 1;
});
