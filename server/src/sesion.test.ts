import { equal, ok } from "node:assert/strict";
import { test } from "node:test";
import { abrirPersistencia } from "./persistencia.js";
import { registrarUsuario } from "./registro.js";
import { crearGestorSesiones, duracionSesion, verificarClave } from "./sesion.js";

test("verifica claves, vence sesiones y revoca el cierre", () => {
  const base = abrirPersistencia(":memory:");
  try {
    const registro = registrarUsuario(base, { nombre: "Fabio", clave: "claveSegura42" });
    ok(registro.ok);
    const usuario = base.consultarUsuarioPorNombre("Fabio");
    ok(usuario !== null);
    equal(verificarClave("claveSegura42", usuario!.claveHash), true);
    equal(verificarClave("incorrecta", usuario!.claveHash), false);
    equal(verificarClave("claveSegura42", "scrypt$malformado"), false);
    let instante = 1000;
    const gestor = crearGestorSesiones(base, () => instante);
    equal(gestor.iniciar("ausente", "claveSegura42"), null);
    equal(gestor.iniciar("Fabio", "incorrecta"), null);
    const acceso = gestor.iniciar("Fabio", "claveSegura42");
    ok(acceso !== null);
    ok(gestor.consultar(acceso!.ficha) !== null);
    instante += duracionSesion;
    equal(gestor.consultar(acceso!.ficha), null);
    const siguiente = gestor.iniciar("Fabio", "claveSegura42")!;
    gestor.cerrar(siguiente.ficha);
    equal(gestor.consultar(siguiente.ficha), null);
  } finally { base.cerrar(); }
});
