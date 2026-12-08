import { deepEqual, equal } from "node:assert/strict";
import { test } from "node:test";
import { siguientePaso } from "./movimiento.js";
import { destinoDesdeClic, actualizarPosiciones } from "../../client/src/movimiento.js";
import { crearMensaje } from "./mensaje.js";

test("el movimiento limita el avance sin modificar el origen", () => {
  const origen = { x: 0, y: 0 };
  const destino = { x: 3, y: 4 };
  deepEqual(siguientePaso(origen, destino, 0), origen);
  deepEqual(siguientePaso(origen, destino, 5), destino);
  deepEqual(siguientePaso(origen, destino, 10), destino);
  deepEqual(siguientePaso(origen, destino, 2.5), { x: 1.5, y: 2 });
  deepEqual(origen, { x: 0, y: 0 });
  equal(siguientePaso(origen, destino, 0) === origen, false);
});

test("el cliente convierte clics y conserva solo posiciones de la sala", () => {
  const rectangulo = { left: 10, top: 20, width: 480, height: 270 } as DOMRect;
  deepEqual(destinoDesdeClic(250, 155, rectangulo), { x: 480, y: 270 });
  const texto = JSON.stringify(crearMensaje("mover", "1", "casaEstudiante", { x: 25, y: 30 }));
  deepEqual(actualizarPosiciones({}, texto, "casaEstudiante"), { "1": { x: 25, y: 30 } });
  deepEqual(actualizarPosiciones({}, texto, "comunicacionSocial"), {});
});
