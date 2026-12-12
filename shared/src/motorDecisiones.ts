// Las dos salas jugables cierran su minijuego con esta misma cantidad de pasos.
export const decisionesPorRonda = 5;

// Alternativa que el estudiante puede marcar en un paso del minijuego.
export interface OpcionDecision {
  readonly id: string;
  readonly texto: string;
}

// Un paso del guion: la pregunta, sus alternativas y la que el campus da por acertada.
export interface Decision {
  readonly id: string;
  readonly enunciado: string;
  readonly opciones: readonly OpcionDecision[];
  readonly idOpcionCorrecta: string;
}

// Guion compartido. Comunicación Social y el cafetín lo llenan con su propio tema.
export interface RondaDecisiones {
  readonly id: string;
  readonly decisiones: readonly Decision[];
}

// Marca del estudiante en un paso, todavía sin calificar.
export interface RespuestaDecision {
  readonly decisionId: string;
  readonly opcionId: string;
}

// Cierre de la ronda: las cinco acertadas, alguna fallida o todavía sin terminar.
export type EstadoRonda = "correcta" | "incorrecta" | "incompleta";

// Dictamen de un paso, en el orden del guion, para mostrar el cierre sin volver a calificar.
export interface DetalleDecision {
  readonly decisionId: string;
  readonly respondida: boolean;
  readonly acertada: boolean;
}

// Resumen que la sala muestra al terminar el minijuego. No acredita monedas.
export interface ResultadoRonda {
  readonly estado: EstadoRonda;
  readonly aciertos: number;
  readonly respondidas: number;
  readonly detalles: readonly DetalleDecision[];
}

// El guion no se puede calificar porque no cumple el contrato de cinco decisiones.
export type ErrorMotor = "rondaInvalida";

// Calificación lista para la sala, o el rechazo del guion antes de mirar las respuestas.
export type EvaluacionRonda =
  | { readonly ok: true; readonly resultado: ResultadoRonda }
  | { readonly ok: false; readonly error: ErrorMotor };

// Rechaza un texto vacío. Un identificador o un enunciado en blanco no identifican el paso.
function textoVisible(texto: string): boolean {
  return texto.trim().length > 0;
}

// Exige al menos dos alternativas distintas y que la acertada sea una de ellas.
function opcionesValidas(
  opciones: readonly OpcionDecision[],
  idOpcionCorrecta: string,
): boolean {
  if (opciones.length < 2) {
    return false;
  }

  const identificadores = new Set<string>();
  for (const opcion of opciones) {
    if (!textoVisible(opcion.id) || !textoVisible(opcion.texto)) {
      return false;
    }
    if (identificadores.has(opcion.id)) {
      return false;
    }
    identificadores.add(opcion.id);
  }

  return identificadores.has(idOpcionCorrecta);
}

// Comprueba que el guion traiga exactamente cinco pasos identificables y calificables.
function guionValido(ronda: RondaDecisiones): boolean {
  if (!textoVisible(ronda.id) || ronda.decisiones.length !== decisionesPorRonda) {
    return false;
  }

  const identificadores = new Set<string>();
  for (const decision of ronda.decisiones) {
    if (!textoVisible(decision.id) || !textoVisible(decision.enunciado)) {
      return false;
    }
    if (identificadores.has(decision.id)) {
      return false;
    }
    if (!opcionesValidas(decision.opciones, decision.idOpcionCorrecta)) {
      return false;
    }
    identificadores.add(decision.id);
  }

  return true;
}

// Conserva la última marca de cada paso por si el estudiante corrige antes de cerrar.
function ultimaRespuestaPorDecision(
  respuestas: readonly RespuestaDecision[],
): ReadonlyMap<string, string> {
  const marcas = new Map<string, string>();
  for (const respuesta of respuestas) {
    marcas.set(respuesta.decisionId, respuesta.opcionId);
  }
  return marcas;
}

// Reconoce una alternativa real del paso. Una marca ajena no cuenta como respuesta.
function opcionExiste(decision: Decision, opcionId: string): boolean {
  for (const opcion of decision.opciones) {
    if (opcion.id === opcionId) {
      return true;
    }
  }
  return false;
}

// Califica la ronda sin modificar el guion ni las respuestas recibidas.
export function evaluarRonda(
  ronda: RondaDecisiones,
  respuestas: readonly RespuestaDecision[],
): EvaluacionRonda {
  if (!guionValido(ronda)) {
    return { ok: false, error: "rondaInvalida" };
  }

  const marcas = ultimaRespuestaPorDecision(respuestas);
  const detalles: DetalleDecision[] = [];
  let aciertos = 0;
  let respondidas = 0;

  for (const decision of ronda.decisiones) {
    const opcionId = marcas.get(decision.id);
    const respondida = opcionId !== undefined && opcionExiste(decision, opcionId);
    const acertada = respondida && opcionId === decision.idOpcionCorrecta;
    if (respondida) {
      respondidas += 1;
    }
    if (acertada) {
      aciertos += 1;
    }
    detalles.push({
      decisionId: decision.id,
      respondida,
      acertada,
    });
  }

  const estado: EstadoRonda =
    respondidas < decisionesPorRonda
      ? "incompleta"
      : aciertos === decisionesPorRonda
        ? "correcta"
        : "incorrecta";

  return {
    ok: true,
    resultado: {
      estado,
      aciertos,
      respondidas,
      detalles,
    },
  };
}
