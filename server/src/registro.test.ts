import { equal, ok } from "node:assert/strict";
import { test } from "node:test";
import { abrirPersistencia, type DatosPerfil, type RepositorioPersistencia } from "./persistencia.js";
import { registrarUsuario } from "./registro.js";

// Repositorio que falla si un alta inválida intenta escribir en SQLite.
function persistenciaCerrada(): RepositorioPersistencia {
  return {
    consultarUsuarioPorNombre() {
      return null;
    },
    consultarUsuarioPorId() {
      return null;
    },
    crearUsuario(nombreUsuario: string) {
      throw new Error(`no debia guardar ${nombreUsuario}`);
    },
    guardarPerfil(usuarioId: number, perfil: DatosPerfil) {
      throw new Error(`no debia guardar ${usuarioId} ${perfil.monedas}`);
    },
    recuperarPerfil() {
      return null;
    },
    guardarApariencia() {
      throw new Error("no debia guardar la apariencia");
    },
    recuperarApariencia() {
      return { ok: false, error: "perfilInexistente" };
    },
    registrarEntradaSala() {
      throw new Error("no debia registrar actividad en una persistencia cerrada");
    },
    registrarSalidaSala() {
      throw new Error("no debia cerrar actividad en una persistencia cerrada");
    },
    consultarActividadesPorUsuario() {
      return [];
    },
    registrarPartidaRecompensa() {
      throw new Error("no debía registrar una partida");
    },
    consultarPartidaRecompensa() {
      return null;
    },
    acreditarRecompensa() {
      throw new Error("no debía acreditar monedas");
    },
    cerrar() {
      return undefined;
    },
  };
}

test("guarda el registro con hash y sin la clave", () => {
  const persistencia = abrirPersistencia(":memory:");
  const clave = "clave1234";
  const alta = registrarUsuario(persistencia, { nombre: "Ana", clave });
  ok(alta.ok);
  if (!alta.ok) {
    return;
  }
  equal(alta.cuenta.nombre, "Ana");
  equal(alta.cuenta.usuarioId, 1);
  ok(!("clave" in alta.cuenta));
  const guardado = persistencia.consultarUsuarioPorNombre("Ana");
  ok(guardado !== null);
  if (guardado === null) {
    return;
  }
  ok(guardado.claveHash.startsWith("scrypt$"));
  ok(!guardado.claveHash.includes(clave));
  const otra = registrarUsuario(persistencia, { nombre: "Luis", clave });
  ok(otra.ok);
  const segundo = persistencia.consultarUsuarioPorNombre("Luis");
  ok(segundo !== null && segundo.claveHash !== guardado.claveHash);
  persistencia.cerrar();
});

test("rechaza un registro invalido", () => {
  const persistencia = persistenciaCerrada();
  const nombreCorto = registrarUsuario(persistencia, {
    nombre: "A",
    clave: "clave1234",
  });
  const claveCorta = registrarUsuario(persistencia, {
    nombre: "Ana",
    clave: "corta",
  });
  ok(!nombreCorto.ok);
  ok(!claveCorta.ok);
  if (!nombreCorto.ok) {
    equal(nombreCorto.error, "nombreInvalido");
  }
  if (!claveCorta.ok) {
    equal(claveCorta.error, "claveInvalida");
  }
});

test("rechaza un usuario duplicado", () => {
  const persistencia = abrirPersistencia(":memory:");
  const clave = "clave1234";
  ok(registrarUsuario(persistencia, { nombre: "Ana", clave }).ok);
  const repetido = registrarUsuario(persistencia, {
    nombre: "ana",
    clave: "otraClave9",
  });
  ok(!repetido.ok);
  if (!repetido.ok) {
    equal(repetido.error, "usuarioDuplicado");
  }
  const guardado = persistencia.consultarUsuarioPorNombre("Ana");
  ok(guardado !== null && guardado.id === 1 && !guardado.claveHash.includes(clave));
  persistencia.cerrar();
});
