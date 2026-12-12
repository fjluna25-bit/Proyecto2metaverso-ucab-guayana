import {
  rutaRecompensa,
  type CargaRecompensa,
  type RespuestaAcreditacion,
} from "../../shared/src/contratoServidor.js";
import { crearMensaje, textoAMensaje } from "../../shared/src/mensaje.js";
import type { RespuestaDecision } from "../../shared/src/motorDecisiones.js";
import type { SalaRecompensa } from "../../shared/src/recompensa.js";

// Datos necesarios para solicitar la acreditación al completar un minijuego.
export interface SolicitudAcreditacionPartida {
  readonly urlBase: string;
  readonly usuarioId: number;
  readonly ficha: string;
  readonly partidaId: string;
  readonly salaId: SalaRecompensa;
  readonly rondaId: string;
  readonly respuestas: readonly RespuestaDecision[];
}

// Genera un identificador único por partida jugada en la sala indicada.
export function crearPartidaId(salaId: SalaRecompensa): string {
  const aleatorio = Math.random().toString(36).slice(2, 10);
  return `${salaId}-${Date.now()}-${aleatorio}`;
}

// Comprueba si una carga devuelta por el servidor corresponde a una acreditación válida.
function leerRespuestaAcreditacion(carga: unknown): RespuestaAcreditacion | null {
  if (typeof carga !== "object" || carga === null) {
    return null;
  }
  const datos = carga as Record<string, unknown>;
  if (datos["ok"] === false && typeof datos["error"] === "string") {
    return {
      ok: false,
      error: datos["error"] as Extract<RespuestaAcreditacion, { ok: false }>["error"],
    };
  }
  if (
    datos["ok"] === true &&
    typeof datos["partidaId"] === "string" &&
    (datos["salaId"] === "comunicacionSocial" || datos["salaId"] === "casaEstudiante") &&
    typeof datos["rondaId"] === "string" &&
    typeof datos["aciertos"] === "number" &&
    typeof datos["monedasGanadas"] === "number" &&
    typeof datos["monedasTotales"] === "number"
  ) {
    return {
      ok: true,
      partidaId: datos["partidaId"],
      salaId: datos["salaId"],
      rondaId: datos["rondaId"],
      aciertos: datos["aciertos"],
      monedasGanadas: datos["monedasGanadas"],
      monedasTotales: datos["monedasTotales"],
    };
  }
  return null;
}

// Envía la evidencia verificable al servidor para acreditar monedas una sola vez.
export async function acreditarRecompensaPartida(
  solicitud: SolicitudAcreditacionPartida,
): Promise<RespuestaAcreditacion> {
  const carga: CargaRecompensa = {
    ficha: solicitud.ficha,
    partidaId: solicitud.partidaId,
    salaId: solicitud.salaId,
    rondaId: solicitud.rondaId,
    respuestas: solicitud.respuestas,
  };
  const respuesta = await fetch(`${solicitud.urlBase}${rutaRecompensa}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(
      crearMensaje("monedas", String(solicitud.usuarioId), solicitud.salaId, carga),
    ),
  });
  const mensaje = textoAMensaje(await respuesta.text());
  if (mensaje === null || mensaje.tipo !== "monedas") {
    return { ok: false, error: "solicitudInvalida" };
  }
  return leerRespuestaAcreditacion(mensaje.carga) ?? { ok: false, error: "solicitudInvalida" };
}