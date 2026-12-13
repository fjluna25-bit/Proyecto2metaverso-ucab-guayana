import { equal } from "node:assert/strict";
import { test } from "node:test";
import { evaluarCasaEstudiante, rondaCasaEstudiante } from "../../shared/src/casaEstudiante.js";
import { evaluarComunicacionSocial, rondaComunicacionSocial } from "../../shared/src/comunicacionSocial.js";
import { rutaPerfil, rutaRegistro } from "../../shared/src/contratoServidor.js";
import { crearMensaje, textoAMensaje } from "../../shared/src/mensaje.js";
import { monedasPorPartidaCompletada } from "../../shared/src/recompensa.js";
import { abrirPersistencia } from "../../server/src/persistencia.js";
import { crearServidor } from "../../server/src/servidor.js";
import { acreditarRecorridoCafetin } from "./recorridoCafetin.js";
import { acreditarRecompensaPartida, crearPartidaId } from "./recompensaCliente.js";
import { avanzarSalaLocal, crearEstadoSalaLocal, establecerDestinoSala, entregarResultadoDeLaGuia, type EstadoSalaLocal } from "./salaCliente.js";

function posicionDelGuia(estado: EstadoSalaLocal) {
  const guia = estado.npcs.find((npc) => npc.esGuia);
  if (guia === undefined) {
    throw new Error("la sala no tiene guía");
  }
  return guia.posicion;
}

function abrirGuia(estado: EstadoSalaLocal): EstadoSalaLocal {
  for (let indice = 0; indice < 4; indice += 1) {
    estado = establecerDestinoSala(estado, posicionDelGuia(estado));
  }
  return estado;
}

test("el recorrido del cafetín abre solo su juego, acredita una vez y conserva el saldo de ambos retos", async () => {
  const persistencia = abrirPersistencia(":memory:");
  const servidor = crearServidor({ persistencia });
  const puerto = await servidor.escuchar(0);
  const urlBase = `http://127.0.0.1:${puerto}`;
  try {
    const alta = await fetch(`${urlBase}${rutaRegistro}`, {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ nombre: "AndresRecorrido", clave: "claveSegura42" }),
    });
    equal(alta.status, 201);
    const { cuenta } = await alta.json() as { cuenta: { usuarioId: number; ficha: string } };
    async function saldo(): Promise<number> {
      const perfil = await fetch(`${urlBase}${rutaPerfil}`, {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify(crearMensaje("perfil", String(cuenta.usuarioId), "campus", { ficha: cuenta.ficha })),
      });
      equal(perfil.status, 200);
      const mensaje = textoAMensaje(await perfil.text());
      if (mensaje?.tipo !== "perfil") throw new Error("No se recibió el perfil.");
      return (mensaje.carga as { monedas: number }).monedas;
    }
    const inicial = await saldo();
    const cerrada = crearEstadoSalaLocal("casaEstudiante");
    const movida = avanzarSalaLocal(establecerDestinoSala(cerrada, { x: 20, y: 20 }));
    equal(movida.minijuegoAbierto, null);
    equal(movida.posicion.x === cerrada.posicion.x && movida.posicion.y === cerrada.posicion.y, false);
    const cafetin = abrirGuia(movida);
    const comunicacion = abrirGuia(crearEstadoSalaLocal("comunicacionSocial"));
    equal(cafetin.minijuegoAbierto?.guiaId, "npc-mateo");
    equal(cafetin.minijuegoAbierto?.minijuegoId, "bandejaSinDesperdicio");
    equal(comunicacion.minijuegoAbierto?.minijuegoId, "contrastarNoticia");

    const respuestas = rondaCasaEstudiante.decisiones.map((decision) => ({
      decisionId: decision.id, opcionId: decision.idOpcionCorrecta,
    }));
    const evaluacion = evaluarCasaEstudiante(respuestas);
    const incompleta = evaluarCasaEstudiante(respuestas.slice(0, 4));
    const incorrectas = rondaCasaEstudiante.decisiones.map((decision) => ({
      decisionId: decision.id,
      opcionId: decision.opciones.find((opcion) => opcion.id !== decision.idOpcionCorrecta)!.id,
    }));
    const incorrecta = evaluarCasaEstudiante(incorrectas);
    if (!evaluacion.ok || !incompleta.ok || !incorrecta.ok) throw new Error("Guion inválido.");
    const partidaId = crearPartidaId("casaEstudiante");
    const acreditar = (sala: EstadoSalaLocal, resultado = evaluacion.resultado) =>
      acreditarRecorridoCafetin(sala, resultado, partidaId, cuenta, respuestas, urlBase);
    equal(await acreditar(cerrada).then(() => false, () => true), true);
    equal(await acreditar(comunicacion).then(() => false, () => true), true);
    equal(await acreditar(cafetin, incompleta.resultado).then(() => false, () => true), true);
    equal(await acreditar(cafetin, incorrecta.resultado).then(() => false, () => true), true);
    equal(await saldo(), inicial);

    const solicitud = { urlBase, usuarioId: cuenta.usuarioId, ficha: cuenta.ficha,
      partidaId, salaId: "casaEstudiante" as const, rondaId: rondaCasaEstudiante.id, respuestas };
    // Ni siquiera una solicitud directa con una ronda ajena o incompleta debe sumar monedas.
    const ajena = await acreditarRecompensaPartida({ ...solicitud, rondaId: rondaComunicacionSocial.id });
    equal(ajena.ok, false);
    if (!ajena.ok) equal(ajena.error, "rondaInvalida");
    const parcial = await acreditarRecompensaPartida({ ...solicitud, respuestas: respuestas.slice(0, 4) });
    equal(parcial.ok, false);
    if (!parcial.ok) equal(parcial.error, "rondaIncompleta");
    const fallida = await acreditarRecompensaPartida({ ...solicitud, respuestas: incorrectas });
    equal(fallida.ok, false);
    if (!fallida.ok) equal(fallida.error, "rondaIncorrecta");
    equal(await saldo(), inicial);

    const resultados = await Promise.all([acreditar(cafetin), acreditar(cafetin)]);
    const aceptadas = resultados.filter((resultado) => resultado.ok);
    equal(aceptadas.length, 1);
    equal(resultados.filter((resultado) => !resultado.ok && resultado.error === "partidaDuplicada").length, 1);
    const aceptada = aceptadas[0];
    if (aceptada === undefined || !aceptada.ok) throw new Error("Falta la recompensa.");
    equal(aceptada.monedasGanadas, monedasPorPartidaCompletada);
    equal(await saldo(), inicial + monedasPorPartidaCompletada);
    const repetida = await acreditar(cafetin);
    equal(repetida.ok, false);
    if (!repetida.ok) equal(repetida.error, "partidaDuplicada");

    const respuestasNoticias = rondaComunicacionSocial.decisiones.map((decision) => ({
      decisionId: decision.id, opcionId: decision.idOpcionCorrecta,
    }));
    const noticias = evaluarComunicacionSocial(respuestasNoticias);
    if (!noticias.ok) throw new Error("Guion de noticias inválido.");
    const conexion = entregarResultadoDeLaGuia(comunicacion, noticias.resultado, crearPartidaId("comunicacionSocial"),
      (evidencia) => acreditarRecompensaPartida({ urlBase, usuarioId: cuenta.usuarioId, ficha: cuenta.ficha,
        partidaId: evidencia.partidaId, salaId: evidencia.salaId, rondaId: rondaComunicacionSocial.id, respuestas: respuestasNoticias }));
    if (!conexion.conectado) throw new Error("La guía de noticias no abrió su juego.");
    equal((await conexion.respuesta).ok, true);
    equal(await saldo(), inicial + 2 * monedasPorPartidaCompletada);
    equal(crearEstadoSalaLocal("casaEstudiante").minijuegoAbierto, null);
  } finally {
    await servidor.cerrar();
    persistencia.cerrar();
  }
});
