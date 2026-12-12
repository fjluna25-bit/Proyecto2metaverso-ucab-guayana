import { equal, ok } from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { rondaCasaEstudiante } from "../../shared/src/casaEstudiante.js";
import { rondaComunicacionSocial } from "../../shared/src/comunicacionSocial.js";
import {
  rutaInicioSesion,
  rutaPerfil,
  rutaRecompensa,
  rutaRegistro,
  type RespuestaAcreditacion,
} from "../../shared/src/contratoServidor.js";
import { crearMensaje, textoAMensaje } from "../../shared/src/mensaje.js";
import { monedasPorPartidaCompletada } from "../../shared/src/recompensa.js";
import { abrirPersistencia } from "./persistencia.js";
import { crearServidor } from "./servidor.js";

// Respuestas acertadas del minijuego de Comunicación Social (ODS 16).
const respuestasComunicacionCorrectas = [
  { decisionId: "fuente", opcionId: "verificar" },
  { decisionId: "fecha", opcionId: "actualizar" },
  { decisionId: "contraste", opcionId: "versiones" },
  { decisionId: "evidencia", opcionId: "original" },
  { decisionId: "publicacion", opcionId: "transparencia" },
] as const;

// Respuestas acertadas del minijuego de Casa del Estudiante (ODS 12).
const respuestasCafetinCorrectas = [
  { decisionId: "porcion", opcionId: "porcionRealista" },
  { decisionId: "acompanamiento", opcionId: "ajustar" },
  { decisionId: "bebida", opcionId: "rellenar" },
  { decisionId: "residuos", opcionId: "separar" },
  { decisionId: "aprendizaje", opcionId: "ajustarProxima" },
] as const;

// Registra un estudiante por HTTP y devuelve su identificador y ficha activa.
async function registrarEstudiante(
  puerto: number,
  nombre: string,
  clave: string,
): Promise<{ usuarioId: number; ficha: string }> {
  const respuesta = await fetch(`http://127.0.0.1:${puerto}${rutaRegistro}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ nombre, clave }),
  });
  equal(respuesta.status, 201);
  const datos = (await respuesta.json()) as {
    cuenta: { usuarioId: number; ficha: string };
  };
  return datos.cuenta;
}

// Envía una solicitud HTTP de acreditación y devuelve el código HTTP y su carga.
async function solicitarAcreditacion(
  puerto: number,
  usuarioId: number,
  salaId: string,
  carga: Record<string, unknown>,
): Promise<{ status: number; resultado: RespuestaAcreditacion }> {
  const respuesta = await fetch(`http://127.0.0.1:${puerto}${rutaRecompensa}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(crearMensaje("monedas", String(usuarioId), salaId, carga)),
  });
  const mensaje = textoAMensaje(await respuesta.text());
  equal(mensaje?.tipo, "monedas");
  return {
    status: respuesta.status,
    resultado: mensaje?.carga as RespuestaAcreditacion,
  };
}

test("acredita monedas una sola vez por partida, rechaza concurrencia duplicada y persiste al reiniciar", async () => {
  const directorioTemporal = mkdtempSync(join(tmpdir(), "campus-acreditacion-"));
  const rutaBaseDatos = join(directorioTemporal, "campus.sqlite");
  let usuarioId = 0;

  const persistenciaInicial = abrirPersistencia(rutaBaseDatos);
  const servidorInicial = crearServidor({ persistencia: persistenciaInicial });
  try {
    const puerto = await servidorInicial.escuchar(0);
    const cuenta = await registrarEstudiante(puerto, "FrederyAcreditacion", "claveSegura42");
    usuarioId = cuenta.usuarioId;

    const incompleta = await solicitarAcreditacion(puerto, usuarioId, "comunicacionSocial", {
      ficha: cuenta.ficha,
      partidaId: "partida-incompleta-http",
      salaId: "comunicacionSocial",
      rondaId: rondaComunicacionSocial.id,
      respuestas: respuestasComunicacionCorrectas.slice(0, 3),
      monedas: 999,
    });
    equal(incompleta.status, 400);
    equal(incompleta.resultado.ok, false);
    if (!incompleta.resultado.ok) equal(incompleta.resultado.error, "rondaIncompleta");

    const [primeraSimultanea, segundaSimultanea] = await Promise.all([
      solicitarAcreditacion(puerto, usuarioId, "comunicacionSocial", {
        ficha: cuenta.ficha,
        partidaId: "partida-simultanea-ods16",
        salaId: "comunicacionSocial",
        rondaId: rondaComunicacionSocial.id,
        respuestas: respuestasComunicacionCorrectas,
      }),
      solicitarAcreditacion(puerto, usuarioId, "comunicacionSocial", {
        ficha: cuenta.ficha,
        partidaId: "partida-simultanea-ods16",
        salaId: "comunicacionSocial",
        rondaId: rondaComunicacionSocial.id,
        respuestas: respuestasComunicacionCorrectas,
      }),
    ]);

    const respuestasConcurrencia = [primeraSimultanea, segundaSimultanea];
    const aceptadas = respuestasConcurrencia.filter((item) => item.status === 200);
    const rechazadas = respuestasConcurrencia.filter((item) => item.status === 409);
    equal(aceptadas.length, 1);
    equal(rechazadas.length, 1);
    equal(aceptadas[0]?.resultado.ok, true);
    if (aceptadas[0]?.resultado.ok) {
      equal(aceptadas[0].resultado.monedasGanadas, monedasPorPartidaCompletada);
      equal(aceptadas[0].resultado.monedasTotales, monedasPorPartidaCompletada);
    }
    equal(rechazadas[0]?.resultado.ok, false);
    if (rechazadas[0] && !rechazadas[0].resultado.ok) {
      equal(rechazadas[0].resultado.error, "partidaDuplicada");
    }

    const cafetin = await solicitarAcreditacion(puerto, usuarioId, "casaEstudiante", {
      ficha: cuenta.ficha,
      partidaId: "partida-unica-ods12",
      salaId: "casaEstudiante",
      rondaId: rondaCasaEstudiante.id,
      respuestas: respuestasCafetinCorrectas,
    });
    equal(cafetin.status, 200);
    equal(cafetin.resultado.ok, true);
    if (cafetin.resultado.ok) {
      equal(cafetin.resultado.monedasTotales, monedasPorPartidaCompletada * 2);
    }

    const repeticionCafetin = await solicitarAcreditacion(puerto, usuarioId, "casaEstudiante", {
      ficha: cuenta.ficha,
      partidaId: "partida-unica-ods12",
      salaId: "casaEstudiante",
      rondaId: rondaCasaEstudiante.id,
      respuestas: respuestasCafetinCorrectas,
    });
    equal(repeticionCafetin.status, 409);
  } finally {
    await servidorInicial.cerrar();
    persistenciaInicial.cerrar();
  }

  const persistenciaReiniciada = abrirPersistencia(rutaBaseDatos);
  const servidorReiniciado = crearServidor({ persistencia: persistenciaReiniciada });
  try {
    const puertoReiniciado = await servidorReiniciado.escuchar(0);
    const sesion = await fetch(`http://127.0.0.1:${puertoReiniciado}${rutaInicioSesion}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ nombre: "FrederyAcreditacion", clave: "claveSegura42" }),
    });
    equal(sesion.status, 200);
    const cuentaReiniciada = (await sesion.json()) as { cuenta: { ficha: string } };

    const consultaPerfil = await fetch(`http://127.0.0.1:${puertoReiniciado}${rutaPerfil}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(
        crearMensaje("perfil", String(usuarioId), "campus", {
          ficha: cuentaReiniciada.cuenta.ficha,
        }),
      ),
    });
    equal(consultaPerfil.status, 200);
    const mensajePerfil = textoAMensaje(await consultaPerfil.text());
    equal(mensajePerfil?.tipo, "perfil");
    const cargaPerfil = mensajePerfil?.carga as { monedas: number } | undefined;
    ok(cargaPerfil !== undefined);
    if (cargaPerfil === undefined) throw new Error("El perfil no fue recibido.");
    equal(cargaPerfil.monedas, monedasPorPartidaCompletada * 2);
  } finally {
    await servidorReiniciado.cerrar();
    persistenciaReiniciada.cerrar();
    rmSync(directorioTemporal, { recursive: true, force: true });
  }
});
