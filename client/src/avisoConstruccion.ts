import type { ResultadoSeleccionSala } from "./elegirSala";

/**
 * Representa el estado visual inmutable del cartel de obra en el mapa del
 * campus UCAB Guayana para mostrar, reemplazar u ocultar el aviso.
 */
export interface EstadoAvisoConstruccion {
  readonly visible: boolean;
  readonly mensajePrincipal: string;
  readonly mensajeDetalle: string;
}

/**
 * Define el ancho y el alto actuales del lienzo HTML5 en píxeles para centrar
 * el cartel de obra sin depender de coordenadas fijas del mapa del campus.
 */
export interface DimensionesLienzo {
  readonly ancho: number;
  readonly alto: number;
}

/**
 * Centraliza los colores y tipografías utilizados en Canvas 2D para destacar
 * el cartel de zona en obra sin alterar el estilo visual del cliente.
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
 * Texto principal exigido por la especificación del metaverso para indicar
 * que una sala del campus aún no está disponible para jugar.
 */
const textoAvisoConstruccion = "En construcción";

/**
 * Mensaje secundario que explica al estudiante por qué todavía no puede
 * ingresar a la zona seleccionada en el mapa de la UCAB Guayana.
 */
const detalleAvisoConstruccion =
  "Esta zona del campus UCAB Guayana aún no está habilitada para jugar.";

/**
 * Etiqueta superior de estado que acompaña al cartel preventivo en el mapa.
 */
const etiquetaEstadoObra = "Zona no disponible";

/**
 * Establece el ancho máximo en píxeles de la tarjeta informativa que advierte
 * al jugador cuando selecciona un recinto cerrado dentro del campus.
 */
const anchoTarjetaAviso = 420;

/**
 * Fija la altura en píxeles de la tarjeta de advertencia para alojar la franja
 * preventiva, la etiqueta de estado, el título y la descripción breve.
 */
const altoTarjetaAviso = 156;

/**
 * Determina el grosor vertical en píxeles de la banda diagonal superior que
 * identifica visualmente las zonas en desarrollo dentro del metaverso.
 */
const altoFranjaObra = 14;

/**
 * Define la separación horizontal en píxeles entre cada franja diagonal de la
 * cinta preventiva dibujada en el borde superior del cartel.
 */
const anchoPasoFranja = 24;

/**
 * Guarda la configuración cromática y tipográfica usada al trazar el cartel
 * de recinto en construcción directamente sobre el contexto 2D.
 */
const paletaAvisoConstruccion: PaletaAvisoConstruccion = {
  veloFondo: "rgba(15, 23, 42, 0.45)",
  fondoTarjeta: "#1e293b",
  bordeTarjeta: "#f59e0b",
  franjaAmarilla: "#f59e0b",
  franjaOscura: "#0f172a",
  fondoEtiqueta: "#fef3c7",
  textoEtiqueta: "#92400e",
  textoPrincipal: "#f8fafc",
  textoSecundario: "#cbd5e1",
  fuenteEtiqueta: "bold 12px sans-serif",
  fuenteTitulo: "bold 20px sans-serif",
  fuenteDetalle: "13px sans-serif",
};

/**
 * Construye el estado inicial oculto del aviso antes de que el jugador
 * seleccione alguna zona en el mapa del campus UCAB Guayana.
 */
export function crearEstadoAvisoInicial(): EstadoAvisoConstruccion {
  return {
    visible: false,
    mensajePrincipal: "",
    mensajeDetalle: "",
  };
}

/**
 * Devuelve un estado inmutable para ocultar el aviso cuando el jugador cierra
 * el cartel o ingresa a una de las salas habilitadas del campus.
 */
export function ocultarAvisoConstruccion(): EstadoAvisoConstruccion {
  return crearEstadoAvisoInicial();
}

/**
 * Actualiza de forma inmutable el estado del aviso según el resultado recibido:
 * muestra o reemplaza «En construcción» si no es jugable, o lo oculta si lo es.
 */
export function actualizarAvisoConstruccion(
  estadoActual: EstadoAvisoConstruccion,
  resultado: ResultadoSeleccionSala,
): EstadoAvisoConstruccion {
  if (resultado.tipo === "entrar") {
    return estadoActual.visible ? ocultarAvisoConstruccion() : estadoActual;
  }

  return {
    visible: true,
    mensajePrincipal: textoAvisoConstruccion,
    mensajeDetalle: detalleAvisoConstruccion,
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
 * Renderiza en Canvas 2D el cartel «En construcción» cuando el estado está
 * visible y omite el dibujo si se seleccionó una sala jugable.
 */
export function dibujarAvisoConstruccion(
  contexto: CanvasRenderingContext2D,
  estado: EstadoAvisoConstruccion,
  dimensiones: DimensionesLienzo,
): boolean {
  if (!estado.visible) {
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
  contexto.fillRect(izquierda + 24, superior + 28, 148, 24);
  contexto.fillStyle = paletaAvisoConstruccion.textoEtiqueta;
  contexto.font = paletaAvisoConstruccion.fuenteEtiqueta;
  contexto.fillText(etiquetaEstadoObra, izquierda + 34, superior + 44);

  contexto.fillStyle = paletaAvisoConstruccion.textoPrincipal;
  contexto.font = paletaAvisoConstruccion.fuenteTitulo;
  contexto.fillText(
    estado.mensajePrincipal,
    izquierda + 24,
    superior + 86,
    anchoTexto,
  );

  contexto.fillStyle = paletaAvisoConstruccion.textoSecundario;
  contexto.font = paletaAvisoConstruccion.fuenteDetalle;
  contexto.fillText(
    estado.mensajeDetalle,
    izquierda + 24,
    superior + 120,
    anchoTexto,
  );
  contexto.restore();
  return true;
}
