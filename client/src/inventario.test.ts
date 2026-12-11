import { deepEqual, equal } from "node:assert/strict";
import { test } from "node:test";
import { aparienciaInicial } from "../../shared/src/apariencia.js";
import { leerPerfilInventario } from "./inventario.js";

test("la vista acepta monedas, objetos y apariencia del perfil", () => {
  const perfil = { avatar: aparienciaInicial, monedas: 12, inventario: [{ id: "libro", nombre: "Libro", cantidad: 2 }] };
  deepEqual(leerPerfilInventario(perfil), perfil);
  deepEqual(leerPerfilInventario({ ...perfil, monedas: 0, inventario: [] }), { ...perfil, monedas: 0, inventario: [] });
  equal(leerPerfilInventario({ ...perfil, monedas: -1 }), null);
  equal(leerPerfilInventario({ ...perfil, inventario: [{ nombre: "Libro" }] }), null);
});
