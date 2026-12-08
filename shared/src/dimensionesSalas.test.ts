import { equal, ok } from "node:assert/strict";
import { test } from "node:test";
import {
  altoSala,
  anchoSala,
  escenaCabeEnLienzo,
  escenaCasaEstudiante,
  escenaComunicacionSocial,
} from "./dimensionesSalas.js";

test("publica las medidas de las dos salas y sus rincones", () => {
  equal(anchoSala, 960);
  equal(altoSala, 540);
  ok(escenaCabeEnLienzo(escenaComunicacionSocial));
  ok(escenaCabeEnLienzo(escenaCasaEstudiante));
  equal(
    escenaComunicacionSocial.zonas.map((zona) => zona.nombre).join(","),
    "Redacción,Cabina,Estudio",
  );
  equal(
    escenaCasaEstudiante.zonas.map((zona) => zona.nombre).join(","),
    "Barra,Mesas,Fila",
  );
  equal(escenaComunicacionSocial.ancho, anchoSala);
  equal(escenaCasaEstudiante.alto, altoSala);
});
