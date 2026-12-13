import { equal } from "node:assert/strict";
import { test } from "node:test";
import { rondaComunicacionSocial, evaluarComunicacionSocial } from "../../shared/src/comunicacionSocial.js";
import { rutaPerfil, rutaRegistro } from "../../shared/src/contratoServidor.js";
import { crearMensaje, textoAMensaje } from "../../shared/src/mensaje.js";
import { abrirPersistencia } from "../../server/src/persistencia.js";
import { crearServidor } from "../../server/src/servidor.js";
import { acreditarRecompensaPartida } from "./recompensaCliente.js";
import { crearEstadoSalaLocal, entregarResultadoDeLaGuia, establecerDestinoSala } from "./salaCliente.js";

test("la guía conecta las respuestas de Comunicación Social con el saldo persistido", async () => {
  const persistencia = abrirPersistencia(":memory:");
  const servidor = crearServidor({ persistencia });
  const puerto = await servidor.escuchar(0);
  const urlBase = `http://127.0.0.1:${puerto}`;
  try {
    const registro = await fetch(`${urlBase}${rutaRegistro}`, {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ nombre: "FabioRecorrido", clave: "claveSegura42" }),
    });
    const { cuenta } = await registro.json() as { cuenta: { usuarioId: number; ficha: string } };
    let sala = crearEstadoSalaLocal("comunicacionSocial");
    const guia = sala.npcs.find((npc) => npc.esGuia);
    if (guia === undefined) throw new Error("la sala no tiene guía");
    for (let indice = 0; indice < 4; indice += 1) sala = establecerDestinoSala(sala, guia.posicion);
    const respuestas = rondaComunicacionSocial.decisiones.map((decision) => ({
      decisionId: decision.id, opcionId: decision.idOpcionCorrecta,
    }));
    const evaluacion = evaluarComunicacionSocial(respuestas);
    if (!evaluacion.ok) throw new Error("La ronda debe ser válida.");
    const solicitud = {
      urlBase, usuarioId: cuenta.usuarioId, ficha: cuenta.ficha,
      partidaId: "recorrido-comunicacion-prueba", salaId: "comunicacionSocial" as const,
      rondaId: rondaComunicacionSocial.id, respuestas,
    };
    const conexion = entregarResultadoDeLaGuia(sala, evaluacion.resultado, solicitud.partidaId,
      () => acreditarRecompensaPartida(solicitud));
    if (!conexion.conectado) throw new Error("La guía debe abrir el reto.");
    const primera = await conexion.respuesta;
    equal(primera.ok, true);
    if (!primera.ok) throw new Error("La partida debe acreditarse.");
    equal(primera.monedasTotales, primera.monedasGanadas);
    const repetida = await acreditarRecompensaPartida(solicitud);
    equal(repetida.ok, false);
    if (!repetida.ok) equal(repetida.error, "partidaDuplicada");
    const perfil = await fetch(`${urlBase}${rutaPerfil}`, {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify(crearMensaje("perfil", String(cuenta.usuarioId), "campus", { ficha: cuenta.ficha })),
    });
    const mensaje = textoAMensaje(await perfil.text());
    equal((mensaje?.carga as { monedas: number }).monedas, primera.monedasTotales);
  } finally {
    await servidor.cerrar();
    persistencia.cerrar();
  }
});
