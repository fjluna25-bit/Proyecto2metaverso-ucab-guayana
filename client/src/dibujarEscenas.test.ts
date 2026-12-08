import { deepEqual, ok } from "node:assert/strict";
import { test } from "node:test";
import { altoSala, anchoSala } from "../../shared/src/dimensionesSalas.js";
import {
  dibujarCasaEstudiante,
  dibujarComunicacionSocial,
} from "./dibujarEscenas.js";

// Lienzo de prueba que recuerda rectángulos y textos pintados.
function lienzoFalso(): {
  contexto: CanvasRenderingContext2D;
  rectangulos: number[][];
  textos: string[];
} {
  const rectangulos: number[][] = [];
  const textos: string[] = [];
  const contexto = {
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    font: "",
    textAlign: "left",
    textBaseline: "alphabetic",
    save() {
      return undefined;
    },
    restore() {
      return undefined;
    },
    fillRect(x: number, y: number, ancho: number, alto: number) {
      rectangulos.push([x, y, ancho, alto]);
    },
    strokeRect() {
      return undefined;
    },
    fillText(texto: string) {
      textos.push(texto);
    },
  } as unknown as CanvasRenderingContext2D;
  return { contexto, rectangulos, textos };
}

test("dibuja las escenas de comunicacion social y de la casa del estudiante", () => {
  const comunicacion = lienzoFalso();
  dibujarComunicacionSocial(comunicacion.contexto);
  deepEqual(comunicacion.rectangulos[0], [0, 0, anchoSala, altoSala]);
  ok(comunicacion.textos.includes("Escuela de Comunicación Social"));
  ok(comunicacion.textos.includes("Redacción"));
  ok(comunicacion.textos.includes("Cabina"));
  ok(comunicacion.textos.includes("Estudio"));

  const cafetin = lienzoFalso();
  dibujarCasaEstudiante(cafetin.contexto);
  deepEqual(cafetin.rectangulos[0], [0, 0, anchoSala, altoSala]);
  ok(cafetin.textos.includes("Casa del Estudiante"));
  ok(cafetin.textos.includes("Barra"));
  ok(cafetin.textos.includes("Mesas"));
  ok(cafetin.textos.includes("Fila"));
});
