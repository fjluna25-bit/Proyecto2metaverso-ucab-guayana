import { equal } from "node:assert/strict";
import { test } from "node:test";
import { evaluarComunicacionSocial, rondaComunicacionSocial } from "./comunicacionSocial.js";

test("el reto de noticias acepta cinco respuestas correctas sin modificar la entrada", () => {
  const respuestas = rondaComunicacionSocial.decisiones.map((decision) => ({
    decisionId: decision.id,
    opcionId: decision.idOpcionCorrecta,
  }));
  const copia = structuredClone(respuestas);
  const evaluacion = evaluarComunicacionSocial(respuestas);
  if (!evaluacion.ok) throw new Error("El guion debe ser válido.");
  equal(evaluacion.resultado.estado, "correcta");
  equal(evaluacion.resultado.aciertos, 5);
  equal(JSON.stringify(respuestas), JSON.stringify(copia));
});

test("el reto distingue una respuesta incorrecta de una ronda incompleta", () => {
  const respuestas = rondaComunicacionSocial.decisiones.map((decision) => ({
    decisionId: decision.id,
    opcionId: decision.opciones.find((opcion) => opcion.id !== decision.idOpcionCorrecta)!.id,
  }));
  const incorrecta = evaluarComunicacionSocial(respuestas);
  if (!incorrecta.ok) throw new Error("El guion debe ser válido.");
  equal(incorrecta.resultado.estado, "incorrecta");
  equal(incorrecta.resultado.aciertos, 0);
  const incompleta = evaluarComunicacionSocial(respuestas.slice(0, 4));
  if (!incompleta.ok) throw new Error("El guion debe ser válido.");
  equal(incompleta.resultado.estado, "incompleta");
  equal(incompleta.resultado.respondidas, 4);
});
