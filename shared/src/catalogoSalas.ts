/**
 * Identifica de forma única cada una de las quince zonas del campus universitario
 * para enrutar conexiones de red, validar accesos y gestionar el selector del campus.
 */
export type IdSala =
  | 'plazaBibliotecaJardin'
  | 'biblioteca'
  | 'cajaNegra'
  | 'canchas'
  | 'casaEstudiante'
  | 'anfiteatro'
  | 'constanzaVerolini'
  | 'moduloAr'
  | 'moduloA2'
  | 'moduloA4'
  | 'escuelaIngenieriaInformatica'
  | 'padelEstacionamiento'
  | 'escuelaIngenieriaIndustrial'
  | 'comunicacionSocial'
  | 'desarrolloEstudiantil';

/**
 * Clasifica la disponibilidad operativa de cada recinto del campus para determinar
 * si permite el ingreso de avatares o si debe mostrarse bloqueado durante el recorrido.
 */
export type EstadoSala = 'Jugable' | 'Construccion';

/**
 * Estructura inmutable que describe los metadatos descriptivos y el estado de apertura
 * de cada espacio académico o recreativo registrado dentro del mundo virtual.
 */
export interface DefinicionSala {
  readonly id: IdSala;
  readonly nombre: string;
  readonly detalle: string;
  readonly estado: EstadoSala;
}

/**
 * Fija el límite exacto de recintos oficiales del campus registrados en el sistema
 * para validar la integridad de la colección al iniciar el cliente y el servidor.
 */
export const totalZonasCampus = 15;

/**
 * Almacena el registro maestro e inmutable de todas las zonas del campus UCAB Guayana,
 * habilitando únicamente las dos salas asignadas al equipo y dejando las demás en obra.
 */
export const catalogoSalas: readonly DefinicionSala[] = [
  {
    id: 'plazaBibliotecaJardin',
    nombre: 'Plaza de Biblioteca + Jardín',
    detalle: 'Área abierta de encuentro frente al edificio central de biblioteca.',
    estado: 'Construccion',
  },
  {
    id: 'biblioteca',
    nombre: 'Biblioteca',
    detalle: 'Salas de lectura, consulta bibliográfica y estudio silencioso.',
    estado: 'Construccion',
  },
  {
    id: 'cajaNegra',
    nombre: 'Caja Negra',
    detalle: 'Espacio escénico para presentaciones culturales y artes escénicas.',
    estado: 'Construccion',
  },
  {
    id: 'canchas',
    nombre: 'Canchas',
    detalle: 'Complejo deportivo de fútbol campo, cancha múltiple y sintéticas.',
    estado: 'Construccion',
  },
  {
    id: 'casaEstudiante',
    nombre: 'Casa del Estudiante',
    detalle: 'Cafetín y punto de convivencia estudiantil activo del metaverso.',
    estado: 'Jugable',
  },
  {
    id: 'anfiteatro',
    nombre: 'Anfiteatro',
    detalle: 'Graderías al aire libre para eventos institucionales y actos.',
    estado: 'Construccion',
  },
  {
    id: 'constanzaVerolini',
    nombre: 'Constanza Verolini',
    detalle: 'Lobby principal y auditorio para conferencias y ponencias.',
    estado: 'Construccion',
  },
  {
    id: 'moduloAr',
    nombre: 'Módulo AR',
    detalle: 'Bloque de aulas académicas y espacios docentes generales.',
    estado: 'Construccion',
  },
  {
    id: 'moduloA2',
    nombre: 'Módulo A2',
    detalle: 'Edificio de salones de clase y actividades académicas regulares.',
    estado: 'Construccion',
  },
  {
    id: 'moduloA4',
    nombre: 'Módulo A4',
    detalle: 'Pabellón universitario destinado a cátedras y seminarios.',
    estado: 'Construccion',
  },
  {
    id: 'escuelaIngenieriaInformatica',
    nombre: 'Escuela de Ing. Informática',
    detalle: 'Oficinas y laboratorios de bases de datos, circuitos y móviles.',
    estado: 'Construccion',
  },
  {
    id: 'padelEstacionamiento',
    nombre: 'Pádel UCAB + Estacionamiento de Visitantes',
    detalle: 'Pistas de pádel universitarias y zona de acceso vehicular.',
    estado: 'Construccion',
  },
  {
    id: 'escuelaIngenieriaIndustrial',
    nombre: 'Escuela de Ing. Industrial',
    detalle: 'Sede académica y espacios de formación en procesos industriales.',
    estado: 'Construccion',
  },
  {
    id: 'comunicacionSocial',
    nombre: 'Escuela de Comunicación Social',
    detalle: 'Recinto activo dedicado a medios, producción y periodismo.',
    estado: 'Jugable',
  },
  {
    id: 'desarrolloEstudiantil',
    nombre: 'Desarrollo Estudiantil',
    detalle: 'Coordinación de bienestar, agrupaciones y apoyo integral al alumno.',
    estado: 'Construccion',
  },
];

/**
 * Filtra y devuelve únicamente los recintos habilitados para el ingreso de jugadores,
 * permitiendo al servidor y al cliente validar destinos permitidos sin mutar el registro.
 */
export function obtenerSalasJugables(): readonly DefinicionSala[] {
  return catalogoSalas.filter((sala) => sala.estado === 'Jugable');
}

/**
 * Localiza la ficha descriptiva de una zona específica a partir de su identificador único
 * para mostrar su información en la interfaz o verificar su estado antes de conectar.
 */
export function buscarSalaPorId(idSala: IdSala): DefinicionSala | undefined {
  return catalogoSalas.find((sala) => sala.id === idSala);
}

/**
 * Comprueba si el identificador recibido corresponde a una sala abierta al público,
 * evitando que un jugador acceda por red a zonas marcadas en obra.
 */
export function esSalaJugable(idSala: IdSala): boolean {
  const salaEncontrada = buscarSalaPorId(idSala);
  return salaEncontrada !== undefined && salaEncontrada.estado === 'Jugable';
}
