import { deepEqual, equal, ok } from "node:assert/strict";
import { test } from "node:test";
import { validarApariencia } from "./apariencia.js";

test("acepta color, ropa y accesorio sin mutar la entrada", () => {
  const entrada = { color: "#8D5524", ropa: "uniforme", accesorio: "mochila" };
  const copia = { color: entrada.color, ropa: entrada.ropa, accesorio: entrada.accesorio };
  const resultado = validarApariencia(entrada);
  deepEqual(entrada, copia);
  ok(resultado.ok);
  if (!resultado.ok) return;
  deepEqual(resultado.apariencia, {
    color: "#8d5524",
    ropa: "uniforme",
    accesorio: "mochila",
  });
});

test("rechaza color, ropa o accesorio fuera del catalogo", () => {
  const base = { color: "#f1c27d", ropa: "camiseta", accesorio: "ninguno" };
  const sinForma = validarApariencia(["#f1c27d", "camiseta", "ninguno"]);
  const color = validarApariencia({ ...base, color: "rojo" });
  const ropa = validarApariencia({ ...base, ropa: "Camiseta" });
  const accesorio = validarApariencia({ ...base, accesorio: "sombrero" });
  ok(!sinForma.ok && sinForma.error === "aparienciaInvalida");
  ok(!color.ok && color.error === "colorInvalido");
  ok(!ropa.ok && ropa.error === "ropaInvalida");
  ok(!accesorio.ok && accesorio.error === "accesorioInvalido");
  equal(validarApariencia(null).ok, false);
});
