import {
  evaluarCasaEstudiante,
  rondaCasaEstudiante,
} from "./casaEstudiante.js";
import {
  evaluarComunicacionSocial,
  rondaComunicacionSocial,
} from "./comunicacionSocial.js";
import {
  decisionesPorRonda,
  type EvaluacionRonda,
  type RespuestaDecision,
} from "./motorDecisiones.js";

// Salas jugables que pueden emitir evidencia de un minijuego ODS completado.
export const salasConRecompensa = [
  "comunicacionSocial",
  "casaEstudiante",
] as const;

// Cantidad fija de monedas acreditadas al completar las cinco decisiones válidas.
export const monedasPorPartidaCompletada = 25;
// Longitud máxima permitida para el identificador único de cada partida.
const longitudMaximaPartidaId = 120;

// Identifica una de las dos salas habilitadas para otorgar recompensa.
export type SalaRecompensa = (typeof salasConRecompensa)[number];

// Evidencia que el cliente presenta al servidor tras completar las cinco decisiones.
export interface EvidenciaRecompensa {
  readonly partidaId: string;
  readonly salaId: SalaRecompensa;
  readonly rondaId: string;
  readonly respuestas: readonly RespuestaDecision[];
}

// Evidencia verificada por el servidor lista para registrarse en la base de datos.
export interface EvidenciaValidada {
  readonly partidaId: string;
  readonly salaId: SalaRecompensa;
  readonly rondaId: string;
  readonly aciertos: number;
}

// Motivos por los que el servidor rechaza la evidencia o el registro de la partida.
export type ErrorRecompensa =
  | "evidenciaInvalida"
  | "salaInvalida"
  | "rondaInvalida"
  | "rondaIncompleta"
  | "rondaIncorrecta"
  | "partidaDuplicada"
  | "usuarioInexistente";

// Resultado de comprobar la evidencia presentada antes de persistir la partida.
export type ResultadoValidacionRecompensa =
  | { readonly ok: true; readonly evidencia: EvidenciaValidada }
  | { readonly ok: false; readonly error: ErrorRecompensa };

// Comprueba si un valor recibido por red corresponde a un objeto plano.
function esRegistro(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === "object" && valor !== null && !Array.isArray(valor);
}

// Verifica si la sala indicada pertenece al conjunto de salas jugables del equipo.
function esSalaRecompensa(valor: string): valor is SalaRecompensa {
  return (salasConRecompensa as readonly string[]).includes(valor);
}

// Limpia y valida el identificador único asignado a la partida jugada.
function normalizarPartidaId(valor: unknown): string | null {
  if (typeof valor !== "string") {
    return null;
  }
  const limpio = valor.trim();
  if (limpio.length === 0 || limpio.length > longitudMaximaPartidaId) {
    return null;
  }
  return limpio;
}

// Extrae y valida la lista de respuestas enviadas por el estudiante sin mutarlas.
function leerRespuestas(valor: unknown): readonly RespuestaDecision[] | null {
  if (!Array.isArray(valor) || valor.length < decisionesPorRonda) {
    return null;
  }
  const respuestas: RespuestaDecision[] = [];
  for (const item of valor) {
    if (!esRegistro(item)) {
      return null;
    }
    const decisionId = item["decisionId"];
    const opcionId = item["opcionId"];
    if (typeof decisionId !== "string" || typeof opcionId !== "string") {
      return null;
    }
    respuestas.push({ decisionId, opcionId });
  }
  return respuestas;
}

// Evalúa las respuestas con el guion oficial de la sala sin confiar en el cliente.
function evaluarSegunSala(
  salaId: SalaRecompensa,
  rondaId: string,
  respuestas: readonly RespuestaDecision[],
): EvaluacionRonda | null {
  if (salaId === "comunicacionSocial") {
    if (rondaId !== rondaComunicacionSocial.id) {
      return null;
    }
    return evaluarComunicacionSocial(respuestas);
  }
  if (rondaId !== rondaCasaEstudiante.id) {
    return null;
  }
  return evaluarCasaEstudiante(respuestas);
}

// Valida la evidencia de una partida y exige que las cinco decisiones estén acertadas.
export function validarEvidenciaRecompensa(
  entrada: unknown,
): ResultadoValidacionRecompensa {
  if (!esRegistro(entrada)) {
    return { ok: false, error: "evidenciaInvalida" };
  }

  const partidaId = normalizarPartidaId(entrada["partidaId"]);
  if (partidaId === null) {
    return { ok: false, error: "evidenciaInvalida" };
  }

  const salaId = entrada["salaId"];
  if (typeof salaId !== "string" || !esSalaRecompensa(salaId)) {
    return { ok: false, error: "salaInvalida" };
  }

  const rondaId = entrada["rondaId"];
  if (typeof rondaId !== "string") {
    return { ok: false, error: "rondaInvalida" };
  }

  const respuestas = leerRespuestas(entrada["respuestas"]);
  if (respuestas === null) {
    return { ok: false, error: "rondaIncompleta" };
  }

  const evaluacion = evaluarSegunSala(salaId, rondaId, respuestas);
  if (evaluacion === null || !evaluacion.ok) {
    return { ok: false, error: "rondaInvalida" };
  }

  if (evaluacion.resultado.estado === "incompleta") {
    return { ok: false, error: "rondaIncompleta" };
  }

  if (evaluacion.resultado.estado !== "correcta") {
    return { ok: false, error: "rondaIncorrecta" };
  }

  return {
    ok: true,
    evidencia: {
      partidaId,
      salaId,
      rondaId,
      aciertos: evaluacion.resultado.aciertos,
    },
  };
}