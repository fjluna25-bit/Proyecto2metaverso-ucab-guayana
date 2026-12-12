import type { RespuestaDecision, ResultadoRonda } from "../../shared/src/motorDecisiones.js";
import { rondaCasaEstudiante } from "../../shared/src/casaEstudiante.js";
import type { SesionCliente } from "./acceso.js";
import { acreditarRecompensaPartida } from "./recompensaCliente.js";
import { entregarResultadoDeLaGuia, type EstadoSalaLocal } from "./salaCliente.js";

// El recorrido solo entrega evidencia del reto abierto por Mateo; el servidor califica las respuestas.
export async function acreditarRecorridoCafetin(
  estado: EstadoSalaLocal,
  resultado: ResultadoRonda,
  partidaId: string,
  sesion: Pick<SesionCliente, "usuarioId" | "ficha">,
  respuestas: readonly RespuestaDecision[],
  urlBase: string,
) {
  if (estado.salaId !== "casaEstudiante" ||
      estado.minijuegoAbierto?.salaId !== "casaEstudiante" ||
      estado.minijuegoAbierto.minijuegoId !== "bandejaSinDesperdicio") {
    throw new Error("Mateo no ha abierto el reto del cafetín.");
  }
  const conexion = entregarResultadoDeLaGuia(
    estado, resultado, partidaId,
    (evidencia) => acreditarRecompensaPartida({
      urlBase,
      usuarioId: sesion.usuarioId,
      ficha: sesion.ficha,
      partidaId: evidencia.partidaId,
      salaId: evidencia.salaId,
      rondaId: rondaCasaEstudiante.id,
      respuestas,
    }),
  );
  if (!conexion.conectado) throw new Error("La guía no abrió una partida verificable.");
  return conexion.respuesta;
}
