import { equal, ok } from "node:assert/strict";
import { test } from "node:test";
import {
  entrarJugador,
  estadoVacio,
  ocupantesDeSala,
  salirJugador,
} from "./presencia.js";

test("anuncia la entrada y la salida y aísla las salas", () => {
  const ana = entrarJugador(estadoVacio, {
    conexionId: "c1",
    jugadorId: "1",
    nombre: "Ana",
    salaId: "comunicacionSocial",
  });
  equal(ana.avisos.length, 1);
  equal(ana.avisos[0]?.mensaje.tipo, "entrarSala");
  equal(ocupantesDeSala(ana.estado, "comunicacionSocial").length, 1);

  const luis = entrarJugador(ana.estado, {
    conexionId: "c2",
    jugadorId: "2",
    nombre: "Luis",
    salaId: "comunicacionSocial",
  });
  equal(ocupantesDeSala(luis.estado, "comunicacionSocial").length, 2);
  ok(
    luis.avisos.some(
      (aviso) =>
        aviso.conexionId === "c1" &&
        aviso.mensaje.tipo === "entrarSala" &&
        aviso.mensaje.origen === "2",
    ),
  );

  const enCafetin = entrarJugador(luis.estado, {
    conexionId: "c3",
    jugadorId: "3",
    nombre: "Mia",
    salaId: "casaEstudiante",
  });
  ok(
    enCafetin.avisos.every(
      (aviso) => aviso.mensaje.salaId === "casaEstudiante",
    ),
  );
  equal(ocupantesDeSala(enCafetin.estado, "comunicacionSocial").length, 2);

  const obra = entrarJugador(enCafetin.estado, {
    conexionId: "c4",
    jugadorId: "4",
    nombre: "Leo",
    salaId: "biblioteca",
  });
  equal(obra.avisos.length, 0);
  equal(ocupantesDeSala(obra.estado, "biblioteca").length, 0);

  const salida = salirJugador(obra.estado, "c1");
  equal(ocupantesDeSala(salida.estado, "comunicacionSocial").length, 1);
  equal(salida.avisos.length, 1);
  equal(salida.avisos[0]?.mensaje.tipo, "salirSala");
  equal(salida.avisos[0]?.mensaje.origen, "1");
  equal(salida.avisos[0]?.conexionId, "c2");
  equal(ocupantesDeSala(salida.estado, "casaEstudiante").length, 1);
});
