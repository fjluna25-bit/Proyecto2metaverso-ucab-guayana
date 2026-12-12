import { equal } from "node:assert/strict";
import { test } from "node:test";
import { evaluarCasaEstudiante, rondaCasaEstudiante } from "./casaEstudiante.js";
import { rondaComunicacionSocial } from "./comunicacionSocial.js";

function respuestasCorrectas() {
  return rondaCasaEstudiante.decisiones.map((decision) => ({
    decisionId: decision.id,
    opcionId: decision.idOpcionCorrecta,
  }));
}

test("el reto del cafetín acepta cinco decisiones correctas sin mutar la entrada", () => {
  const respuestas = respuestasCorrectas();
  const antes = JSON.stringify(respuestas);
  const guionAntes = JSON.stringify(rondaCasaEstudiante);
  const evaluacion = evaluarCasaEstudiante(respuestas);
  if (!evaluacion.ok) throw new Error("El guion debe ser válido.");
  equal(evaluacion.resultado.estado, "correcta");
  equal(evaluacion.resultado.aciertos, 5);
  equal(evaluacion.resultado.respondidas, 5);
  equal(JSON.stringify(respuestas), antes);
  equal(JSON.stringify(rondaCasaEstudiante), guionAntes);
});

test("el reto del cafetín distingue una ronda incorrecta de una incompleta", () => {
  const respuestas = rondaCasaEstudiante.decisiones.map((decision) => ({
    decisionId: decision.id,
    opcionId: decision.opciones.find((opcion) => opcion.id !== decision.idOpcionCorrecta)!.id,
  }));
  const incorrecta = evaluarCasaEstudiante(respuestas);
  if (!incorrecta.ok) throw new Error("El guion debe ser válido.");
  equal(incorrecta.resultado.estado, "incorrecta");
  equal(incorrecta.resultado.aciertos, 0);
  equal(incorrecta.resultado.respondidas, 5);
  const incompleta = evaluarCasaEstudiante(respuestasCorrectas().slice(0, 4));
  if (!incompleta.ok) throw new Error("El guion debe ser válido.");
  equal(incompleta.resultado.estado, "incompleta");
  equal(incompleta.resultado.respondidas, 4);
  equal(incompleta.resultado.aciertos, 4);
});

test("las respuestas de Comunicación Social no completan el reto del cafetín", () => {
  const respuestas = rondaComunicacionSocial.decisiones.map((decision) => ({
    decisionId: decision.id,
    opcionId: decision.idOpcionCorrecta,
  }));
  const evaluacion = evaluarCasaEstudiante(respuestas);
  if (!evaluacion.ok) throw new Error("El guion debe ser válido.");
  equal(evaluacion.resultado.estado, "incompleta");
  equal(evaluacion.resultado.respondidas, 0);
});
