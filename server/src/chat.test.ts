import {
  equal,
  ok,
} from "node:assert/strict";
import { test } from "node:test";
import { crearMensaje } from "../../shared/src/mensaje.js";
import {
  aceptarMensajeChat,
  type ContextoChat,
} from "./chat.js";

function contextoValido(): ContextoChat {
  return {
    ficha: "ficha-valida",
    sesion: {
      usuarioId: "7",
      nombre: "Andres",
      venceEn: Date.now() + 60_000,
    },
    jugador: {
      conexionId: "conexion-1",
      jugadorId: "7",
      nombre: "Andres",
      salaId: "comunicacionSocial",
    },
  };
}

test(
  "filtra el chat sin mutar el mensaje original",
  () => {
    const original =
      crearMensaje(
        "chat",
        "7",
        "comunicacionSocial",
        {
          texto:
            "Una palabra bloqueada y otra PALABRA.",
        },
      );

    const antes =
      JSON.stringify(original);

    const aceptado =
      aceptarMensajeChat(
        original,
        contextoValido(),
        [
          "palabra",
          "bloqueada",
        ],
      );

    if (aceptado === null) {
      throw new Error(
        "El chat valido fue rechazado.",
      );
    }

    equal(
      aceptado.tipo,
      "chat",
    );
    equal(
      aceptado.origen,
      "7",
    );
    equal(
      aceptado.salaId,
      "comunicacionSocial",
    );
    equal(
      aceptado.carga.texto,
      "Una ******* ********* y otra *******.",
    );

    ok(
      aceptado !== original,
    );
    equal(
      JSON.stringify(original),
      antes,
    );
    equal(
      original.carga.texto,
      "Una palabra bloqueada y otra PALABRA.",
    );
  },
);

test(
  "rechaza chat sin ficha, con sesion invalida o desde otra sala",
  () => {
    const mensaje =
      crearMensaje(
        "chat",
        "7",
        "comunicacionSocial",
        {
          texto: "hola",
        },
      );

    const base =
      contextoValido();

    equal(
      aceptarMensajeChat(
        mensaje,
        {
          ...base,
          ficha: undefined,
        },
        [],
      ),
      null,
    );

    equal(
      aceptarMensajeChat(
        mensaje,
        {
          ...base,
          sesion: null,
        },
        [],
      ),
      null,
    );

    const jugador =
      base.jugador;

    if (jugador === undefined) {
      throw new Error(
        "Falta jugador en el contexto de prueba.",
      );
    }

    equal(
      aceptarMensajeChat(
        mensaje,
        {
          ...base,
          jugador: {
            ...jugador,
            salaId: "casaEstudiante",
          },
        },
        [],
      ),
      null,
    );

    equal(
      aceptarMensajeChat(
        crearMensaje(
          "chat",
          "99",
          "comunicacionSocial",
          {
            texto: "hola",
          },
        ),
        base,
        [],
      ),
      null,
    );
  },
);

test(
  "rechaza una carga de chat vacia o que no contiene texto",
  () => {
    const base =
      contextoValido();

    equal(
      aceptarMensajeChat(
        crearMensaje(
          "chat",
          "7",
          "comunicacionSocial",
          {
            texto: "   ",
          },
        ),
        base,
        [],
      ),
      null,
    );

    equal(
      aceptarMensajeChat(
        crearMensaje(
          "chat",
          "7",
          "comunicacionSocial",
          {
            texto: 123,
          },
        ),
        base,
        [],
      ),
      null,
    );
  },
);