import { deepEqual, equal } from "node:assert/strict";
import { test } from "node:test";
import {
  decisionesPorRonda,
  evaluarRonda,
  type Decision,
  type RespuestaDecision,
  type RondaDecisiones,
} from "./motorDecisiones.js";

function decisionDePrueba(numero: number, idOpcionCorrecta?: string): Decision {
  const correcta = idOpcionCorrecta ?? `opcion-${numero}-a`;
  return {
    id: `decision-${numero}`,
    enunciado: `Enunciado ${numero}`,
    opciones: [
      { id: `opcion-${numero}-a`, texto: "Primera alternativa" },
      { id: `opcion-${numero}-b`, texto: "Segunda alternativa" },
    ],
    idOpcionCorrecta: correcta,
  };
}

function rondaDePrueba(): RondaDecisiones {
  return {
    id: "ronda-prueba",
    decisiones: [1, 2, 3, 4, 5].map((numero) => decisionDePrueba(numero)),
  };
}

function responder(
  ronda: RondaDecisiones,
  elegir: (decision: Decision, indice: number) => string,
): RespuestaDecision[] {
  return ronda.decisiones.map((decision, indice) => ({
    decisionId: decision.id,
    opcionId: elegir(decision, indice),
  }));
}

test("califica como correcta una ronda con las cinco respuestas acertadas", () => {
  const ronda = rondaDePrueba();
  const respuestas = responder(ronda, (decision) => decision.idOpcionCorrecta);
  const rondaAntes = JSON.stringify(ronda);
  const respuestasAntes = JSON.stringify(respuestas);

  const evaluacion = evaluarRonda(ronda, respuestas);

  equal(evaluacion.ok, true);
  if (!evaluacion.ok) {
    return;
  }
  equal(evaluacion.resultado.estado, "correcta");
  equal(evaluacion.resultado.aciertos, decisionesPorRonda);
  equal(evaluacion.resultado.respondidas, decisionesPorRonda);
  equal(
    evaluacion.resultado.detalles.every((detalle) => detalle.respondida && detalle.acertada),
    true,
  );
  equal(JSON.stringify(ronda), rondaAntes);
  equal(JSON.stringify(respuestas), respuestasAntes);
});

test("califica como incorrecta una ronda completa con una respuesta fallida", () => {
  const ronda = rondaDePrueba();
  const respuestas = responder(ronda, (decision, indice) => {
    if (indice === 2) {
      return "opcion-3-b";
    }
    return decision.idOpcionCorrecta;
  });
  const respuestasAntes = JSON.stringify(respuestas);

  const evaluacion = evaluarRonda(ronda, respuestas);

  equal(evaluacion.ok, true);
  if (!evaluacion.ok) {
    return;
  }
  equal(evaluacion.resultado.estado, "incorrecta");
  equal(evaluacion.resultado.aciertos, 4);
  equal(evaluacion.resultado.respondidas, decisionesPorRonda);
  deepEqual(evaluacion.resultado.detalles[2], {
    decisionId: "decision-3",
    respondida: true,
    acertada: false,
  });
  equal(JSON.stringify(respuestas), respuestasAntes);
});

test("califica como incompleta una ronda a la que le falta una respuesta", () => {
  const ronda = rondaDePrueba();
  const respuestas = responder(ronda, (decision) => decision.idOpcionCorrecta).slice(0, 4);

  const evaluacion = evaluarRonda(ronda, respuestas);

  equal(evaluacion.ok, true);
  if (!evaluacion.ok) {
    return;
  }
  equal(evaluacion.resultado.estado, "incompleta");
  equal(evaluacion.resultado.aciertos, 4);
  equal(evaluacion.resultado.respondidas, 4);
  deepEqual(evaluacion.resultado.detalles[4], {
    decisionId: "decision-5",
    respondida: false,
    acertada: false,
  });
});

test("rechaza un guion que no trae cinco decisiones validas", () => {
  const corta: RondaDecisiones = {
    id: "ronda-corta",
    decisiones: [1, 2, 3, 4].map((numero) => decisionDePrueba(numero)),
  };
  const sinAcierto: RondaDecisiones = {
    id: "ronda-sin-acierto",
    decisiones: [1, 2, 3, 4, 5].map((numero) =>
      decisionDePrueba(numero, numero === 1 ? "opcion-ajena" : undefined),
    ),
  };

  const guionCorto = evaluarRonda(corta, []);
  const guionSinAcierto = evaluarRonda(sinAcierto, []);
  equal(guionCorto.ok, false);
  equal(guionSinAcierto.ok, false);
  if (guionCorto.ok || guionSinAcierto.ok) {
    return;
  }
  equal(guionCorto.error, "rondaInvalida");
  equal(guionSinAcierto.error, "rondaInvalida");
});
