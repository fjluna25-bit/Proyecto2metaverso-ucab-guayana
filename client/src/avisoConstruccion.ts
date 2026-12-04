
import type { ResultadoSeleccionSala } from "./elegirSala.js";
import type {
  DefinicionSala,
  EstadoSala,
  IdSala,
} from "../../shared/src/catalogoSalas.js";

/**
 * Resultado tipado de evaluar la selección de una zona del campus.
 */
export type ResultadoEleccionSala = {
  readonly estado: EstadoSala;
  readonly sala: DefinicionSala;
};

/**
 * Estado visual inmutable del cartel de construcción.
 */
export interface EstadoAvisoConstruccion {
  readonly visible: boolean;
  readonly mensajePrincipal: string;
  readonly mensajeDetalle: string;
}

/**
 * Datos originales del aviso de construcción.
 */
export interface DatosAvisoConstruccion {
  readonly visible: boolean;
  readonly nombreSala: string;
  readonly detalleSala: string;
  readonly mensajeEstado: string;
}

/**
 * Dimensiones actuales del lienzo HTML5.
 */
export interface DimensionesLienzo {
  readonly ancho: number;
  readonly alto: number;
}

/**
 * Paleta visual del cartel.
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

const textoAvisoConstruccion = "En construcción";

const detalleAvisoConstruccion =
  "Esta zona del campus UCAB Guayana aún no está habilitada para jugar.";

const etiquetaEstadoObra = "Zona no disponible";

const anchoTarjetaAviso = 420;
const altoTarjetaAviso = 156;
const altoTarjetaAvisoOriginal = 176;

const altoFranjaObra = 14;
const anchoPasoFranja = 24;

/**
 * Configuración cromática y tipográfica.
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
 * ==========================================================
 * IMPLEMENTACIÓN ORIGINAL: SELECCIÓN DE SALAS
 * ==========================================================
 */

/**
 * Construye el resultado de evaluar una sala.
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
 * Conserva la última sala jugable cuando se selecciona
 * una zona que todavía está en construcción.
 */
export function conservarEleccionAnteConstruccion(
  eleccionActual: IdSala | null,
  resultado: ResultadoEleccionSala,
): IdSala | null {
  if (resultado.estado === "Construccion") {
    return eleccionActual;
  }

  return resultado.sala.id;
}

/**
 * Construye los datos originales del aviso.
 * Devuelve null cuando la sala está habilitada.
 */
export function construirDatosAvisoConstruccion(
  resultado: ResultadoEleccionSala,
): DatosAvisoConstruccion | null {
  if (resultado.estado !== "Construccion") {
    return null;
  }

  return {
    visible: true,
    nombreSala: resultado.sala.nombre,
    detalleSala: resultado.sala.detalle,
    mensajeEstado: "En construcción",
  };
}

/**
 * ==========================================================
 * IMPLEMENTACIÓN NUEVA: ESTADO VISUAL DEL AVISO
 * ==========================================================
 */

/**
 * Construye el estado inicial oculto del aviso.
 */
export function crearEstadoAvisoInicial(): EstadoAvisoConstruccion {
  return {
    visible: false,
    mensajePrincipal: "",
    mensajeDetalle: "",
  };
}

/**
 * Oculta el aviso de construcción.
 */
export function ocultarAvisoConstruccion(): EstadoAvisoConstruccion {
  return crearEstadoAvisoInicial();
}

/**
 * Actualiza el estado visual según el resultado de selección.
 */
export function actualizarAvisoConstruccion(
  estadoActual: EstadoAvisoConstruccion,
  resultado: ResultadoSeleccionSala,
): EstadoAvisoConstruccion {
  if (resultado.tipo === "entrar") {
    return estadoActual.visible
      ? ocultarAvisoConstruccion()
      : estadoActual;
  }

  return {
    visible: true,
    mensajePrincipal: textoAvisoConstruccion,
    mensajeDetalle: detalleAvisoConstruccion,
  };
}

/**
 * ==========================================================
 * DIBUJADO DEL CARTEL EN CANVAS 2D
 * ==========================================================
 */

/**
 * Dibuja la cinta diagonal preventiva.
 */
function dibujarFranjaObra(
  contexto: CanvasRenderingContext2D,
  izquierda: number,
  superior: number,
  ancho: number,
): void {
  contexto.save();
  contexto.beginPath();
  contexto.rect(
    izquierda,
    superior,
    ancho,
    altoFranjaObra,
  );
  contexto.clip();

  contexto.fillStyle = paletaAvisoConstruccion.franjaOscura;
  contexto.fillRect(
    izquierda,
    superior,
    ancho,
    altoFranjaObra,
  );

  contexto.fillStyle = paletaAvisoConstruccion.franjaAmarilla;

  const cantidadFranjas = Math.ceil(
    (ancho + altoFranjaObra) / anchoPasoFranja,
  );

  for (let indice = -1; indice <= cantidadFranjas; indice += 1) {
    const inicioFranja =
      izquierda + indice * anchoPasoFranja;

    contexto.beginPath();
    contexto.moveTo(
      inicioFranja,
      superior + altoFranjaObra,
    );
    contexto.lineTo(
      inicioFranja + altoFranjaObra,
      superior,
    );
    contexto.lineTo(
      inicioFranja + altoFranjaObra + 10,
      superior,
    );
    contexto.lineTo(
      inicioFranja + 10,
      superior + altoFranjaObra,
    );
    contexto.closePath();
    contexto.fill();
  }

  contexto.restore();
}

/**
 * ==========================================================
 * RENDERIZADO COMPATIBLE CON AMBAS IMPLEMENTACIONES
 * ==========================================================
 */

/**
 * Renderiza utilizando el nuevo estado visual.
 */
export function dibujarAvisoConstruccion(
  contexto: CanvasRenderingContext2D,
  estado: EstadoAvisoConstruccion,
  dimensiones: DimensionesLienzo,
): boolean;

/**
 * Renderiza utilizando el resultado original de selección.
 */
export function dibujarAvisoConstruccion(
  contexto: CanvasRenderingContext2D,
  resultado: ResultadoEleccionSala,
  dimensiones: DimensionesLienzo,
): boolean;

/**
 * Implementación compartida de ambas firmas.
 */
export function dibujarAvisoConstruccion(
  contexto: CanvasRenderingContext2D,
  origen: EstadoAvisoConstruccion | ResultadoEleccionSala,
  dimensiones: DimensionesLienzo,
): boolean {
  const esResultadoOriginal = !("visible" in origen);

  let estado: EstadoAvisoConstruccion;
  let etiqueta = etiquetaEstadoObra;

  if (esResultadoOriginal) {
    const datosAviso =
      construirDatosAvisoConstruccion(origen);

    if (datosAviso === null) {
      return false;
    }

    estado = {
      visible: datosAviso.visible,
      mensajePrincipal: datosAviso.nombreSala,
      mensajeDetalle: datosAviso.detalleSala,
    };

    etiqueta = datosAviso.mensajeEstado;
  } else {
    estado = origen;
  }

  if (!estado.visible) {
    return false;
  }

  const altoTarjeta = esResultadoOriginal
    ? altoTarjetaAvisoOriginal
    : altoTarjetaAviso;

  const anchoTarjeta = Math.min(
    anchoTarjetaAviso,
    Math.max(260, dimensiones.ancho - 32),
  );

  const izquierda = Math.round(
    (dimensiones.ancho - anchoTarjeta) / 2,
  );

  const superior = Math.round(
    (dimensiones.alto - altoTarjeta) / 2,
  );

  const anchoTexto = anchoTarjeta - 48;

  contexto.save();

  contexto.fillStyle = paletaAvisoConstruccion.veloFondo;
  contexto.fillRect(
    0,
    0,
    dimensiones.ancho,
    dimensiones.alto,
  );

  contexto.fillStyle = paletaAvisoConstruccion.fondoTarjeta;
  contexto.fillRect(
    izquierda,
    superior,
    anchoTarjeta,
    altoTarjeta,
  );

  contexto.strokeStyle = paletaAvisoConstruccion.bordeTarjeta;
  contexto.lineWidth = 2;

  contexto.strokeRect(
    izquierda,
    superior,
    anchoTarjeta,
    altoTarjeta,
  );

  dibujarFranjaObra(
    contexto,
    izquierda,
    superior,
    anchoTarjeta,
  );

  // Etiqueta superior.
  contexto.fillStyle = paletaAvisoConstruccion.fondoEtiqueta;

  contexto.fillRect(
    izquierda + 24,
    superior + 28,
    148,
    24,
  );

  contexto.fillStyle = paletaAvisoConstruccion.textoEtiqueta;
  contexto.font = paletaAvisoConstruccion.fuenteEtiqueta;

  contexto.fillText(
    etiqueta,
    izquierda + 34,
    superior + 44,
  );

  // Título principal.
  contexto.fillStyle = paletaAvisoConstruccion.textoPrincipal;
  contexto.font = paletaAvisoConstruccion.fuenteTitulo;

  contexto.fillText(
    estado.mensajePrincipal,
    izquierda + 24,
    superior + 86,
    anchoTexto,
  );

  // Descripción.
  contexto.fillStyle = paletaAvisoConstruccion.textoSecundario;
  contexto.font = paletaAvisoConstruccion.fuenteDetalle;

  contexto.fillText(
    estado.mensajeDetalle,
    izquierda + 24,
    superior + 120,
    anchoTexto,
  );

  // Mensaje adicional de la implementación original.
  if (esResultadoOriginal) {
    contexto.fillText(
      "Zona no habilitada todavía. Se conserva tu selección de sala actual.",
      izquierda + 24,
      superior + 144,
      anchoTexto,
    );
  }

  contexto.restore();

  return true;
}
