import { equal, ok } from "node:assert/strict";
import { test } from "node:test";
import { crearMensaje } from "../../shared/src/mensaje.js";
import { aceptarMensajeEmote } from "./emote.js";
import type { ContextoChat } from "./chat.js";

function contextoValido(): ContextoChat {
  return {
    ficha: "ficha-valida",
    sesion: {
      usuarioId: "7",
      nombre: "Ana",
      venceEn: Date.now() + 60_000,
    },
    jugador: {
      conexionId: "conexion-1",
      jugadorId: "7",
      nombre: "Ana",
      salaId: "comunicacionSocial",
    },
  };
}

test("acepta saludar, bailar y sentarse sin mutar el mensaje original", () => {
  const base = contextoValido();
  for (const gesto of ["saludar", "bailar", "sentarse"] as const) {
    const original = crearMensaje("emote", "7", "comunicacionSocial", { gesto });
    const antes = JSON.stringify(original);
    const aceptado = aceptarMensajeEmote(original, base);
    if (aceptado === null) {
      throw new Error("El emote valido fue rechazado.");
    }
    equal(aceptado.tipo, "emote");
    equal(aceptado.origen, "7");
    equal(aceptado.salaId, "comunicacionSocial");
    equal(aceptado.carga.gesto, gesto);
    ok(aceptado !== original);
    equal(JSON.stringify(original), antes);
  }
});

test("rechaza un emote sin ficha, de otra sala, suplantado o con gesto desconocido", () => {
  const mensaje = crearMensaje("emote", "7", "comunicacionSocial", { gesto: "saludar" });
  const base = contextoValido();
  const jugador = base.jugador;
  if (jugador === undefined) {
    throw new Error("Falta jugador en el contexto de prueba.");
  }

  equal(aceptarMensajeEmote(mensaje, { ...base, ficha: undefined }), null);
  equal(aceptarMensajeEmote(mensaje, { ...base, sesion: null }), null);
  equal(
    aceptarMensajeEmote(mensaje, {
      ...base,
      jugador: { ...jugador, salaId: "casaEstudiante" },
    }),
    null,
  );
  equal(
    aceptarMensajeEmote(
      crearMensaje("emote", "99", "comunicacionSocial", { gesto: "bailar" }),
      base,
    ),
    null,
  );
  equal(
    aceptarMensajeEmote(
      crearMensaje("emote", "7", "comunicacionSocial", { gesto: "correr" }),
      base,
    ),
    null,
  );
  equal(
    aceptarMensajeEmote(
      crearMensaje("chat", "7", "comunicacionSocial", { texto: "hola" }),
      base,
    ),
    null,
  );
});
