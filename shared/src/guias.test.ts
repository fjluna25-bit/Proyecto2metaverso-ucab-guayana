import { equal } from "node:assert/strict";
import { test } from "node:test";
import {
  abrirMinijuegoDesdeGuia,
  conectarResultadoVerificable,
  guiaCasaEstudiante,
  guiaComunicacionSocial,
  guiaDeSala,
  type AperturaMinijuego,
  type EvidenciaAcreditacion,
} from "./guias.js";
import {
  decisionesPorRonda,
  evaluarRonda,
  type Decision,
  type ResultadoRonda,
  type RondaDecisiones,
} from "./motorDecisiones.js";

function decisionDePrueba(numero: number): Decision {
  return {
    id: `decision-${numero}`,
    enunciado: `Enunciado ${numero}`,
    opciones: [
      { id: `opcion-${numero}-a`, texto: "Primera" },
      { id: `opcion-${numero}-b`, texto: "Segunda" },
    ],
    idOpcionCorrecta: `opcion-${numero}-a`,
  };
}

function rondaDePrueba(): RondaDecisiones {
  return {
    id: "ronda-guia",
    decisiones: [1, 2, 3, 4, 5].map((numero) => decisionDePrueba(numero)),
  };
}

function resultadoDe(elegirCorrecta: boolean, completas: number): ResultadoRonda {
  const ronda = rondaDePrueba();
  const respuestas = ronda.decisiones.slice(0, completas).map((decision, indice) => ({
    decisionId: decision.id,
    opcionId: elegirCorrecta || indice !== 2 ? decision.idOpcionCorrecta : "opcion-3-b",
  }));
  const evaluacion = evaluarRonda(ronda, respuestas);
  if (!evaluacion.ok) {
    throw new Error("la ronda de prueba debe poder calificarse");
  }
  return evaluacion.resultado;
}

function aperturaDe(sala: "comunicacionSocial" | "casaEstudiante"): AperturaMinijuego {
  const guia = sala === "comunicacionSocial" ? guiaComunicacionSocial : guiaCasaEstudiante;
  const apertura = abrirMinijuegoDesdeGuia(sala, true, true, guia.indiceApertura);
  if (apertura === null) {
    throw new Error("el diálogo de apertura debe abrir el minijuego");
  }
  return apertura;
}

test("cada guía abre solo el minijuego de su sala", () => {
  equal(guiaDeSala("biblioteca"), null);
  equal(guiaComunicacionSocial.indiceApertura, guiaComunicacionSocial.dialogos.length - 1);
  equal(guiaCasaEstudiante.indiceApertura, guiaCasaEstudiante.dialogos.length - 1);
  equal(guiaComunicacionSocial.dialogos[0]?.includes("Comunicación Social"), true);
  equal(guiaCasaEstudiante.dialogos[0]?.includes("Casa del Estudiante"), true);

  equal(abrirMinijuegoDesdeGuia("comunicacionSocial", true, false, 2), null);
  equal(abrirMinijuegoDesdeGuia("comunicacionSocial", true, true, 1), null);
  equal(abrirMinijuegoDesdeGuia("comunicacionSocial", false, true, 2), null);

  const comunicacion = aperturaDe("comunicacionSocial");
  const cafetin = aperturaDe("casaEstudiante");
  equal(comunicacion.minijuegoId, "contrastarNoticia");
  equal(comunicacion.guiaId, "npc-valeria");
  equal(cafetin.minijuegoId, "bandejaSinDesperdicio");
  equal(cafetin.guiaId, "npc-mateo");
  equal(comunicacion.minijuegoId === cafetin.minijuegoId, false);
});

test("conecta una ronda verificable con la acreditación y no modifica el resultado", () => {
  const resultado = resultadoDe(true, decisionesPorRonda);
  const antes = JSON.stringify(resultado);
  const recibidas: EvidenciaAcreditacion[] = [];
  const conexion = conectarResultadoVerificable(
    aperturaDe("comunicacionSocial"),
    resultado,
    "  partida-ecs-1  ",
    (evidencia) => {
      recibidas.push(evidencia);
      return { aceptada: true };
    },
  );

  equal(conexion.conectado, true);
  if (!conexion.conectado) {
    return;
  }
  equal(recibidas.length, 1);
  equal(conexion.evidencia.partidaId, "partida-ecs-1");
  equal(conexion.evidencia.salaId, "comunicacionSocial");
  equal(conexion.evidencia.minijuegoId, "contrastarNoticia");
  equal(conexion.respuesta.aceptada, true);
  equal(JSON.stringify(resultado), antes);
  const detalle = resultado.detalles[0];
  if (detalle === undefined) {
    throw new Error("la ronda verificable trae cinco pasos");
  }
  (detalle as { acertada: boolean }).acertada = false;
  equal(conexion.evidencia.resultado.detalles[0]?.acertada, true);
});

test("no llama a la acreditación si la ronda, la partida o la guía no se pueden verificar", () => {
  const apertura = aperturaDe("casaEstudiante");
  let llamadas = 0;
  const acreditar = (): { aceptada: boolean } => {
    llamadas += 1;
    return { aceptada: true };
  };

  const incorrecta = conectarResultadoVerificable(
    apertura,
    resultadoDe(false, decisionesPorRonda),
    "partida-cafetin",
    acreditar,
  );
  const incompleta = conectarResultadoVerificable(
    apertura,
    resultadoDe(true, 4),
    "partida-cafetin",
    acreditar,
  );
  const sinPartida = conectarResultadoVerificable(apertura, resultadoDe(true, 5), "   ", acreditar);
  const ajena = conectarResultadoVerificable(
    { ...apertura, minijuegoId: "contrastarNoticia" },
    resultadoDe(true, 5),
    "partida-cafetin",
    acreditar,
  );
  const inconsistente = resultadoDe(true, 5);
  const primerDetalle = inconsistente.detalles[0];
  if (primerDetalle === undefined) {
    throw new Error("la ronda trae el primer paso");
  }
  const falsa: ResultadoRonda = {
    ...inconsistente,
    estado: "correcta",
    detalles: [{ ...primerDetalle, acertada: false }, ...inconsistente.detalles.slice(1)],
  };
  const rechazada = conectarResultadoVerificable(apertura, falsa, "partida-cafetin", acreditar);

  equal(llamadas, 0);
  equal(incorrecta.conectado, false);
  equal(incompleta.conectado, false);
  equal(sinPartida.conectado, false);
  equal(ajena.conectado, false);
  equal(rechazada.conectado, false);
  if (incorrecta.conectado || incompleta.conectado || sinPartida.conectado || ajena.conectado || rechazada.conectado) {
    return;
  }
  equal(incorrecta.motivo, "noVerificable");
  equal(incompleta.motivo, "noVerificable");
  equal(sinPartida.motivo, "partidaInvalida");
  equal(ajena.motivo, "guiaAjena");
  equal(rechazada.motivo, "noVerificable");
});
