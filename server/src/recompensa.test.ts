import { deepEqual, equal, ok } from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { rondaCasaEstudiante } from "../../shared/src/casaEstudiante.js";
import { rondaComunicacionSocial } from "../../shared/src/comunicacionSocial.js";
import { abrirPersistencia } from "./persistencia.js";

// Construye las cinco respuestas acertadas del minijuego de Comunicación Social.
const respuestasComunicacionCorrectas = [
  { decisionId: "fuente", opcionId: "verificar" },
  { decisionId: "fecha", opcionId: "actualizar" },
  { decisionId: "contraste", opcionId: "versiones" },
  { decisionId: "evidencia", opcionId: "original" },
  { decisionId: "publicacion", opcionId: "transparencia" },
] as const;

// Construye las cinco respuestas acertadas del minijuego de Casa del Estudiante.
const respuestasCafetinCorrectas = [
  { decisionId: "porcion", opcionId: "porcionRealista" },
  { decisionId: "acompanamiento", opcionId: "ajustar" },
  { decisionId: "bebida", opcionId: "rellenar" },
  { decisionId: "residuos", opcionId: "separar" },
  { decisionId: "aprendizaje", opcionId: "ajustarProxima" },
] as const;

test("valida respuestas distintas por sala, rechaza partidas incompletas y no suma monedas aún", () => {
  const persistencia = abrirPersistencia(":memory:");
  try {
    const usuario = persistencia.crearUsuario("Fredery", "hash-prueba");

    const incompleta = persistencia.registrarPartidaRecompensa(usuario.id, {
      partidaId: "partida-incompleta-1",
      salaId: "comunicacionSocial",
      rondaId: rondaComunicacionSocial.id,
      respuestas: respuestasComunicacionCorrectas.slice(0, 4),
      gano: true,
      monedas: 500,
    });
    equal(incompleta.ok, false);
    if (!incompleta.ok) equal(incompleta.error, "rondaIncompleta");

    const incorrecta = persistencia.registrarPartidaRecompensa(usuario.id, {
      partidaId: "partida-incorrecta-1",
      salaId: "casaEstudiante",
      rondaId: rondaCasaEstudiante.id,
      respuestas: [
        { decisionId: "porcion", opcionId: "llenarBandeja" },
        ...respuestasCafetinCorrectas.slice(1),
      ],
      gano: true,
    });
    equal(incorrecta.ok, false);
    if (!incorrecta.ok) equal(incorrecta.error, "rondaIncorrecta");

    const registroComunicacion = persistencia.registrarPartidaRecompensa(usuario.id, {
      partidaId: "partida-comunicacion-1",
      salaId: "comunicacionSocial",
      rondaId: rondaComunicacionSocial.id,
      respuestas: respuestasComunicacionCorrectas,
    });
    equal(registroComunicacion.ok, true);
    if (!registroComunicacion.ok) return;
    equal(registroComunicacion.partida.aciertos, 5);
    equal(registroComunicacion.partida.salaId, "comunicacionSocial");

    const registroCafetin = persistencia.registrarPartidaRecompensa(usuario.id, {
      partidaId: "partida-cafetin-1",
      salaId: "casaEstudiante",
      rondaId: rondaCasaEstudiante.id,
      respuestas: respuestasCafetinCorrectas,
    });
    equal(registroCafetin.ok, true);
    if (!registroCafetin.ok) return;
    equal(registroCafetin.partida.aciertos, 5);
    equal(registroCafetin.partida.salaId, "casaEstudiante");

    equal(persistencia.recuperarPerfil(usuario.id)?.monedas, 0);
  } finally {
    persistencia.cerrar();
  }
});

test("impide acreditar dos veces la misma partida incluso tras reabrir SQLite", () => {
  const directorioTemporal = mkdtempSync(join(tmpdir(), "campus-recompensa-"));
  const rutaBaseDatos = join(directorioTemporal, "campus.sqlite");
  let usuarioId = 0;

  const primeraPersistencia = abrirPersistencia(rutaBaseDatos);
  try {
    const usuario = primeraPersistencia.crearUsuario("Nadim", "hash-prueba");
    usuarioId = usuario.id;

    const primerIntento = primeraPersistencia.registrarPartidaRecompensa(usuarioId, {
      partidaId: "partida-unica-99",
      salaId: "comunicacionSocial",
      rondaId: rondaComunicacionSocial.id,
      respuestas: respuestasComunicacionCorrectas,
    });
    equal(primerIntento.ok, true);

    const segundoIntento = primeraPersistencia.registrarPartidaRecompensa(usuarioId, {
      partidaId: "  partida-unica-99  ",
      salaId: "comunicacionSocial",
      rondaId: rondaComunicacionSocial.id,
      respuestas: respuestasComunicacionCorrectas,
    });
    equal(segundoIntento.ok, false);
    if (!segundoIntento.ok) equal(segundoIntento.error, "partidaDuplicada");
  } finally {
    primeraPersistencia.cerrar();
  }

  const segundaPersistencia = abrirPersistencia(rutaBaseDatos);
  try {
    const intentoTrasReabrir = segundaPersistencia.registrarPartidaRecompensa(usuarioId, {
      partidaId: "partida-unica-99",
      salaId: "comunicacionSocial",
      rondaId: rondaComunicacionSocial.id,
      respuestas: respuestasComunicacionCorrectas,
    });
    equal(intentoTrasReabrir.ok, false);
    if (!intentoTrasReabrir.ok) equal(intentoTrasReabrir.error, "partidaDuplicada");

    const guardada = segundaPersistencia.consultarPartidaRecompensa("partida-unica-99");
    ok(guardada !== null);
    if (guardada === null) return;
    deepEqual(
      {
        partidaId: guardada.partidaId,
        usuarioId: guardada.usuarioId,
        salaId: guardada.salaId,
        rondaId: guardada.rondaId,
        aciertos: guardada.aciertos,
      },
      {
        partidaId: "partida-unica-99",
        usuarioId,
        salaId: "comunicacionSocial",
        rondaId: rondaComunicacionSocial.id,
        aciertos: 5,
      },
    );
    equal(segundaPersistencia.recuperarPerfil(usuarioId)?.monedas, 0);
  } finally {
    segundaPersistencia.cerrar();
    rmSync(directorioTemporal, { recursive: true, force: true });
  }
});