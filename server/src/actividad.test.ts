import { equal, ok } from "node:assert/strict";
import { test } from "node:test";
import { crearGestorActividad } from "./actividad.js";
import { abrirPersistencia } from "./persistencia.js";

function crearRelojManual() {
  let monotono = 1000;
  let instante = Date.parse("2026-12-08T12:00:00.000Z");
  return {
    reloj: {
      ahoraMonotono: () => monotono,
      ahoraIso: () => new Date(instante).toISOString(),
    },
    avanzar(milisegundos: number): void {
      monotono += milisegundos;
      instante += milisegundos;
    },
  };
}

test("registra entrada y calcula duracion con reloj monotono", () => {
  const persistencia = abrirPersistencia(":memory:");
  try {
    const usuario = persistencia.crearUsuario("Ana", "hash-prueba");
    const tiempo = crearRelojManual();
    const actividad = crearGestorActividad(persistencia, tiempo.reloj);
    const id = actividad.registrarEntrada("conexion-1", usuario.id, "comunicacionSocial");

    const abiertas = persistencia.consultarActividadesPorUsuario(usuario.id);
    equal(abiertas.length, 1);
    const registroAbierto = abiertas[0];
    if (registroAbierto === undefined) throw new Error("No se creo la actividad abierta.");
    equal(registroAbierto.id, id);
    equal(registroAbierto.salidaEn, null);
    equal(registroAbierto.duracionMs, null);

    tiempo.avanzar(2750);
    const cerrada = actividad.registrarSalida("conexion-1");
    if (cerrada === null) throw new Error("No se cerro la actividad.");
    equal(cerrada.duracionMs, 2750);
    equal(cerrada.salaId, "comunicacionSocial");
    equal(cerrada.entradaEn, "2026-12-08T12:00:00.000Z");
    equal(cerrada.salidaEn, "2026-12-08T12:00:02.750Z");
    equal(actividad.registrarSalida("conexion-1"), null);
  } finally {
    persistencia.cerrar();
  }
});

test("cierra el tramo anterior cuando una conexion cambia de sala", () => {
  const persistencia = abrirPersistencia(":memory:");
  try {
    const usuario = persistencia.crearUsuario("Luis", "hash-prueba");
    const tiempo = crearRelojManual();
    const actividad = crearGestorActividad(persistencia, tiempo.reloj);
    actividad.registrarEntrada("conexion-1", usuario.id, "comunicacionSocial");
    tiempo.avanzar(400);
    actividad.registrarEntrada("conexion-1", usuario.id, "casaEstudiante");

    const registros = persistencia.consultarActividadesPorUsuario(usuario.id);
    equal(registros.length, 2);
    const primero = registros[0];
    const segundo = registros[1];
    if (primero === undefined) throw new Error("Falta la primera actividad.");
    if (segundo === undefined) throw new Error("Falta la segunda actividad.");
    equal(primero.salaId, "comunicacionSocial");
    equal(primero.duracionMs, 400);
    equal(segundo.salaId, "casaEstudiante");
    equal(segundo.salidaEn, null);

    tiempo.avanzar(600);
    actividad.cerrarTodas();
    const finalizados = persistencia.consultarActividadesPorUsuario(usuario.id);
    const ultimo = finalizados[1];
    if (ultimo === undefined) throw new Error("Falta la actividad finalizada.");
    equal(ultimo.duracionMs, 600);
    ok(ultimo.salidaEn !== null);
  } finally {
    persistencia.cerrar();
  }
});