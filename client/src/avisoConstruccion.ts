import {
  DefinicionSala,
  EstadoSala,
  IdSala,
} from '../../shared/src/catalogoSalas';

/**
 * Representa el resultado tipado de evaluar la selección de una zona del campus,
 * distinguiendo si permite el ingreso inmediato o si permanece cerrada por obra.
 */
export type ResultadoEleccionSala = {
  readonly estado: EstadoSala;
  readonly sala: DefinicionSala;
};

/**
 * Define el ancho y el alto actuales del lienzo HTML5 en píxeles para centrar
 * el aviso visual de obra sin depender de coordenadas fijas del mapa completo.
 */
export interface DimensionesLienzo {
  readonly ancho: number;
  readonly alto: number;
}

/**
 * Agrupa los textos inmutables que se presentan al jugador cuando intenta entrar
 * a un recinto del campus que todavía no forma parte de las salas habilitadas.
 */
export interface DatosAvisoConstruccion {
  readonly visible: boolean;
  readonly nombreSala: string;
  readonly detalleSala: string;
  readonly mensajeEstado: string;
}

/**
 * Centraliza los colores y tipografías utilizados en Canvas 2D para destacar
 * el cartel de obra sobre el escenario sin alterar el estilo visual del cliente.
 */
interface PaletaAvisoConstruccion {
  readonly veloFondo: string;
  readonly fondoTarjeta: string;
  readonly bordeTarjeta: string;
  readonly franjaAmarilla: string;
  readonly franjaOscura: string;
  readonly fondoEtiqueta: string;
  readonly textoEtiqueta: string;
  readonly textoPrincipal: string;
  readonly textoSecundario: string;
  readonly fuenteEtiqueta: string;
  readonly fuenteTitulo: string;
  readonly fuenteDetalle: string;
}

/**
 * Establece el ancho máximo en píxeles de la tarjeta informativa que advierte
 * al estudiante cuando selecciona una zona no jugable dentro del campus.
 */
const anchoTarjetaAviso = 440;

/**
 * Fija la altura en píxeles de la tarjeta de advertencia para alojar la franja
 * preventiva, la etiqueta de estado y la descripción breve del recinto.
 */
const altoTarjetaAviso = 176;

/**
 * Determina el grosor vertical en píxeles de la banda diagonal superior que
 * identifica visualmente las zonas en desarrollo dentro del metaverso.
 */
const altoFranjaObra = 14;

/**
 * Define la separación horizontal en píxeles entre cada franja diagonal de la
 * cinta preventiva dibujada en el borde superior del aviso.
 */
const anchoPasoFranja = 24;

/**
 * Guarda la configuración cromática y tipográfica usada al trazar el cartel
 * de recinto no disponible directamente sobre el contexto 2D.
 */
const paletaAvisoConstruccion: PaletaAvisoConstruccion = {
  veloFondo: 'rgba(15, 23, 42, 0.45)',
  fondoTarjeta: '#1e293b',
  bordeTarjeta: '#f59e0b',
  franjaAmarilla: '#f59e0b',
  franjaOscura: '#0f172a',
  fondoEtiqueta: '#fef3c7',
  textoEtiqueta: '#92400e',
  textoPrincipal: '#f8fafc',
  textoSecundario: '#cbd5e1',
  fuenteEtiqueta: 'bold 12px sans-serif',
  fuenteTitulo: 'bold 18px sans-serif',
  fuenteDetalle: '13px sans-serif',
};

/**
 * Construye de forma inmutable el resultado de evaluar una sala del catálogo
 * para que el cliente procese igual las zonas jugables y las cerradas.
 */
export function crearResultadoEleccionSala(
  sala: DefinicionSala,
): ResultadoEleccionSala {
  return {
    estado: sala.estado,
    sala,
  };
}

/**
 * Mantiene intacta la sala elegida previamente por el jugador cuando el resultado
 * corresponde a una zona en construcción, cambiando solo ante una sala jugable.
 */
export function conservarEleccionAnteConstruccion(
  eleccionActual: IdSala | null,
  resultado: ResultadoEleccionSala,
): IdSala | null {
  if (resultado.estado === 'Construccion') {
    return eleccionActual;
  }
  return resultado.sala.id;
}

/**
 * Prepara los textos de visualización cuando el resultado está en construcción y
 * devuelve nulo si la sala está abierta para evitar mostrar alertas innecesarias.
 */
export function construirDatosAvisoConstruccion(
  resultado: ResultadoEleccionSala,
): DatosAvisoConstruccion | null {
  if (resultado.estado !== 'Construccion') {
    return null;
  }
  return {
    visible: true,
    nombreSala: resultado.sala.nombre,
    detalleSala: resultado.sala.detalle,
    mensajeEstado: 'En construcción',
  };
}

/**
 * Dibuja la cinta diagonal preventiva en la parte superior de la tarjeta sobre
 * Canvas 2D para señalar que el recinto seleccionado aún no está operativo.
 */
function dibujarFranjaObra(
  contexto: CanvasRenderingContext2D,
  izquierda: number,
  superior: number,
  ancho: number,
): void {
  contexto.save();
  contexto.beginPath();
  contexto.rect(izquierda, superior, ancho, altoFranjaObra);
  contexto.clip();
  contexto.fillStyle = paletaAvisoConstruccion.franjaOscura;
  contexto.fillRect(izquierda, superior, ancho, altoFranjaObra);
  contexto.fillStyle = paletaAvisoConstruccion.franjaAmarilla;
  const cantidadFranjas = Math.ceil((ancho + altoFranjaObra) / anchoPasoFranja);
  for (let indice = -1; indice <= cantidadFranjas; indice += 1) {
    const inicioFranja = izquierda + indice * anchoPasoFranja;
    contexto.beginPath();
    contexto.moveTo(inicioFranja, superior + altoFranjaObra);
    contexto.lineTo(inicioFranja + altoFranjaObra, superior);
    contexto.lineTo(inicioFranja + altoFranjaObra + 10, superior);
    contexto.lineTo(inicioFranja + 10, superior + altoFranjaObra);
    contexto.closePath();
    contexto.fill();
  }
  contexto.restore();
}

/**
 * Renderiza en Canvas 2D el cartel de «En construcción» cuando el resultado
 * evaluado corresponde a una sala cerrada, sin modificar la elección de sala.
 */
export function dibujarAvisoConstruccion(
  contexto: CanvasRenderingContext2D,
  resultado: ResultadoEleccionSala,
  dimensiones: DimensionesLienzo,
): boolean {
  const datosAviso = construirDatosAvisoConstruccion(resultado);
  if (datosAviso === null) {
    return false;
  }
  const anchoTarjeta = Math.min(
    anchoTarjetaAviso,
    Math.max(260, dimensiones.ancho - 32),
  );
  const izquierda = Math.round((dimensiones.ancho - anchoTarjeta) / 2);
  const superior = Math.round((dimensiones.alto - altoTarjetaAviso) / 2);
  const anchoTexto = anchoTarjeta - 48;
  contexto.save();
  contexto.fillStyle = paletaAvisoConstruccion.veloFondo;
  contexto.fillRect(0, 0, dimensiones.ancho, dimensiones.alto);
  contexto.fillStyle = paletaAvisoConstruccion.fondoTarjeta;
  contexto.fillRect(izquierda, superior, anchoTarjeta, altoTarjetaAviso);
  contexto.strokeStyle = paletaAvisoConstruccion.bordeTarjeta;
  contexto.lineWidth = 2;
  contexto.strokeRect(izquierda, superior, anchoTarjeta, altoTarjetaAviso);
  dibujarFranjaObra(contexto, izquierda, superior, anchoTarjeta);
  contexto.fillStyle = paletaAvisoConstruccion.fondoEtiqueta;
  contexto.fillRect(izquierda + 24, superior + 28, 128, 24);
  contexto.fillStyle = paletaAvisoConstruccion.textoEtiqueta;
  contexto.font = paletaAvisoConstruccion.fuenteEtiqueta;
  contexto.fillText(datosAviso.mensajeEstado, izquierda + 36, superior + 44);
  contexto.fillStyle = paletaAvisoConstruccion.textoPrincipal;
  contexto.font = paletaAvisoConstruccion.fuenteTitulo;
  contexto.fillText(
    datosAviso.nombreSala,
    izquierda + 24,
    superior + 82,
    anchoTexto,
  );
  contexto.fillStyle = paletaAvisoConstruccion.textoSecundario;
  contexto.font = paletaAvisoConstruccion.fuenteDetalle;
  contexto.fillText(
    datosAviso.detalleSala,
    izquierda + 24,
    superior + 112,
    anchoTexto,
  );
  contexto.fillText(
    'Zona no habilitada todavía. Se conserva tu selección de sala actual.',
    izquierda + 24,
    superior + 144,
    anchoTexto,
  );
  contexto.restore();
  return true;
}
