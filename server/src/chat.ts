import type {
  CargaChat,
  MensajeChat,
} from "../../shared/src/contratoServidor.js";
import {
  conCarga,
  type Mensaje,
} from "../../shared/src/mensaje.js";
import {
  filtrarPalabras,
  type PalabrasProhibidas,
} from "../../shared/src/reglasPuras.js";
import type { JugadorEnSala } from "./presencia.js";
import type { SesionCampus } from "./sesion.js";

/**
 * Estado autenticado asociado a una conexion WebSocket.
 * La sesion debe provenir de la ficha presentada por esa misma conexion.
 */
export interface ContextoChat {
  readonly ficha: string | undefined;
  readonly sesion: SesionCampus | null;
  readonly jugador: JugadorEnSala | undefined;
}

/**
 * Lee solamente la carga especifica del chat.
 * El sobre comun ya fue validado por mensaje.ts.
 */
export function leerCargaChat(
  carga: unknown,
): CargaChat | null {
  if (
    carga === null ||
    typeof carga !== "object"
  ) {
    return null;
  }

  const texto =
    (carga as Record<string, unknown>).texto;

  if (
    typeof texto !== "string" ||
    texto.trim().length === 0
  ) {
    return null;
  }

  return {
    texto,
  };
}

/**
 * Valida que el chat pertenezca a la conexion autenticada y a su sala real.
 * Devuelve una copia filtrada sin mutar el mensaje recibido.
 */
export function aceptarMensajeChat(
  mensaje: Mensaje<unknown>,
  contexto: ContextoChat,
  palabrasProhibidas: PalabrasProhibidas,
): MensajeChat | null {
  if (mensaje.tipo !== "chat") {
    return null;
  }

  const {
    ficha,
    sesion,
    jugador,
  } = contexto;

  if (
    ficha === undefined ||
    ficha.trim().length === 0 ||
    sesion === null ||
    jugador === undefined
  ) {
    return null;
  }

  if (
    jugador.jugadorId !== sesion.usuarioId ||
    mensaje.origen !== jugador.jugadorId ||
    mensaje.salaId !== jugador.salaId
  ) {
    return null;
  }

  const carga =
    leerCargaChat(mensaje.carga);

  if (carga === null) {
    return null;
  }

  const cargaFiltrada: CargaChat = {
    texto: filtrarPalabras(
      carga.texto,
      palabrasProhibidas,
    ),
  };

  return {
    ...conCarga(
      mensaje,
      cargaFiltrada,
    ),
    tipo: "chat",
  };
}