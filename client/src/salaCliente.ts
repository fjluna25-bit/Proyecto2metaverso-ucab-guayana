import type { IdSala } from "../../shared/src/catalogoSalas.js";
import {
  altoSala,
  anchoSala,
  escenaCasaEstudiante,
  escenaComunicacionSocial,
  type EscenaSala,
} from "../../shared/src/dimensionesSalas.js";
import type { Punto } from "../../shared/src/movimiento.js";
import { dibujarEscena } from "./dibujarEscenas.js";
import {
  destinoDesdeClic,
  siguientePaso,
} from "./movimiento.js";

/**
 * Conserva el estado inmutable del avatar dentro de una sala jugable.
 */
export interface EstadoSalaLocal {
  readonly salaId: IdSala;
  readonly posicion: Punto;
  readonly destino: Punto;
}

/**
 * Define cuántos píxeles avanza el avatar en cada actualización visual.
 */
const avanceAvatar = 6;

/**
 * Define el radio visible del avatar local sobre Canvas 2D.
 */
const radioAvatar = 14;

/**
 * Define el color principal utilizado para distinguir al jugador local.
 */
const colorAvatar = "#2563eb";
const colorAvatarRemoto = "#dc2626";

/**
 * Define el borde del avatar para mantener contraste con las escenas.
 */
const bordeAvatar = "#ffffff";

/**
 * Localiza la escena correspondiente a una de las dos salas habilitadas.
 */
export function buscarEscenaSala(
  salaId: IdSala,
): EscenaSala | null {
  if (salaId === "comunicacionSocial") {
    return escenaComunicacionSocial;
  }

  if (salaId === "casaEstudiante") {
    return escenaCasaEstudiante;
  }

  return null;
}

/**
 * Comprueba si una zona dispone de una escena jugable implementada.
 */
export function salaTieneEscena(
  salaId: IdSala,
): boolean {
  return buscarEscenaSala(salaId) !== null;
}

/**
 * Crea el estado inicial del jugador en el centro de la sala seleccionada.
 */
export function crearEstadoSalaLocal(
  salaId: IdSala,
): EstadoSalaLocal {
  if (!salaTieneEscena(salaId)) {
    throw new Error("La sala indicada no tiene una escena disponible.");
  }

  const posicionInicial: Punto = {
    x: anchoSala / 2,
    y: altoSala / 2,
  };

  return {
    salaId,
    posicion: posicionInicial,
    destino: posicionInicial,
  };
}

/**
 * Reemplaza únicamente el destino del avatar sin modificar el estado anterior.
 */
export function establecerDestinoSala(
  estado: EstadoSalaLocal,
  destino: Punto,
): EstadoSalaLocal {
  return {
    ...estado,
    destino: {
      x: destino.x,
      y: destino.y,
    },
  };
}

/**
 * Calcula la siguiente posición local utilizando la lógica compartida
 * de movimiento sin modificar el origen ni rebasar el destino.
 */
export function avanzarSalaLocal(
  estado: EstadoSalaLocal,
): EstadoSalaLocal {
  return {
    ...estado,
    posicion: siguientePaso(
      estado.posicion,
      estado.destino,
      avanceAvatar,
    ),
  };
}

/**
 * Convierte un clic visible del canvas en un destino interior de la sala.
 */
export function obtenerDestinoSalaDesdeEvento(
  evento: MouseEvent,
  canvas: HTMLCanvasElement,
): Punto {
  return destinoDesdeClic(
    evento.clientX,
    evento.clientY,
    canvas.getBoundingClientRect(),
  );
}

/**
 * Dibuja el avatar del jugador sobre la escena actual.
 */
function dibujarAvatar(
  contexto: CanvasRenderingContext2D,
  posicion: Punto,
  color: string = colorAvatar,
): void {
  contexto.save();

  contexto.beginPath();
  contexto.arc(
    posicion.x,
    posicion.y,
    radioAvatar,
    0,
    Math.PI * 2,
  );

  contexto.fillStyle = color;
  contexto.fill();

  contexto.strokeStyle = bordeAvatar;
  contexto.lineWidth = 3;
  contexto.stroke();

  contexto.restore();
}

/**
 * Redibuja la escena correspondiente y coloca encima el avatar local.
 */
export function dibujarSalaLocal(
  contexto: CanvasRenderingContext2D,
  estado: EstadoSalaLocal,
  posicionesRemotas: Readonly<Record<string, Punto>> = {},
  jugadorLocalId?: string,
): void {
  const escena = buscarEscenaSala(estado.salaId);

  if (escena === null) {
    throw new Error("No existe una escena para la sala seleccionada.");
  }

  contexto.clearRect(
    0,
    0,
    escena.ancho,
    escena.alto,
  );

  dibujarEscena(contexto, escena);
  dibujarAvatar(contexto, estado.posicion);

  for (const [jugadorId, posicion] of Object.entries(posicionesRemotas)) {
    if (jugadorId === jugadorLocalId) continue;
    dibujarAvatar(contexto, posicion, colorAvatarRemoto);
  }
}

/**
 * Comprueba si el avatar ya alcanzó el destino seleccionado.
 */
export function avatarEnDestino(
  estado: EstadoSalaLocal,
): boolean {
  return (
    estado.posicion.x === estado.destino.x &&
    estado.posicion.y === estado.destino.y
  );
}