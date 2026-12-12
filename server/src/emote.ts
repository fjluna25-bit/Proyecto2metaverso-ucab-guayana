import {
  esGestoEmote,
  type CargaEmote,
  type MensajeEmote,
} from "../../shared/src/contratoServidor.js";
import {
  conCarga,
  type Mensaje,
} from "../../shared/src/mensaje.js";
import type { ContextoChat } from "./chat.js";

/**
 * Lee solamente el gesto de la carga.
 * El sobre común ya fue validado por mensaje.ts.
 */
export function leerCargaEmote(carga: unknown): CargaEmote | null {
  if (carga === null || typeof carga !== "object") {
    return null;
  }

  const gesto = (carga as Record<string, unknown>).gesto;
  if (typeof gesto !== "string" || !esGestoEmote(gesto)) {
    return null;
  }

  return { gesto };
}

/**
 * Acepta saludar, bailar o sentarse solo si la conexión autenticada
 * está en la sala que declara. Devuelve una copia y no muta el mensaje.
 */
export function aceptarMensajeEmote(
  mensaje: Mensaje<unknown>,
  contexto: ContextoChat,
): MensajeEmote | null {
  if (mensaje.tipo !== "emote") {
    return null;
  }

  const { ficha, sesion, jugador } = contexto;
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

  const carga = leerCargaEmote(mensaje.carga);
  if (carga === null) {
    return null;
  }

  return {
    ...conCarga(mensaje, carga),
    tipo: "emote",
  };
}
