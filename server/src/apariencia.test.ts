import { deepEqual, equal, ok } from "node:assert/strict";
import { test } from "node:test";
import { aparienciaInicial, type AparienciaAvatar } from "../../shared/src/apariencia.js";
import { abrirPersistencia } from "./persistencia.js";

test("guarda y recupera la apariencia sin tocar el resto del perfil", () => {
  const persistencia = abrirPersistencia(":memory:");
  try {
    const usuario = persistencia.crearUsuario("Ana", "hash-prueba");
    const inicial = persistencia.recuperarApariencia(usuario.id);
    ok(inicial.ok);
    if (inicial.ok) deepEqual(inicial.apariencia, aparienciaInicial);

    const perfil = persistencia.recuperarPerfil(usuario.id);
    ok(perfil !== null);
    if (perfil === null) return;
    const inventario = [{ id: "cafe", nombre: "Cafe", cantidad: 2 }] as const;
    const puntajes = { noticia: 3 };
    persistencia.guardarPerfil(usuario.id, {
      avatar: perfil.avatar,
      inventario,
      monedas: 15,
      puntajes,
    });

    const entrada = {
      color: "#8D5524",
      ropa: "uniforme",
      accesorio: "gafas",
      monedas: 999,
      inventario: [],
      puntajes: {},
    };
    const guardada = persistencia.guardarApariencia(usuario.id, entrada);
    ok(guardada.ok);
    if (!guardada.ok) return;
    deepEqual(guardada.apariencia, {
      color: "#8d5524",
      ropa: "uniforme",
      accesorio: "gafas",
    });
    equal(entrada.color, "#8D5524");
    deepEqual(persistencia.recuperarApariencia(usuario.id), guardada);

    const despues = persistencia.recuperarPerfil(usuario.id);
    ok(despues !== null);
    if (despues === null) return;
    deepEqual(despues.inventario, inventario);
    equal(despues.monedas, 15);
    deepEqual(despues.puntajes, puntajes);
    deepEqual(despues.avatar, guardada.apariencia);

    const rechazo = persistencia.guardarApariencia(usuario.id, {
      color: "rojo",
      ropa: "uniforme",
      accesorio: "gafas",
    });
    ok(!rechazo.ok);
    if (!rechazo.ok) equal(rechazo.error, "colorInvalido");
    deepEqual(persistencia.recuperarApariencia(usuario.id), guardada);
    equal(persistencia.recuperarPerfil(usuario.id)?.monedas, 15);

    const ajena = persistencia.guardarApariencia(99, aparienciaInicial);
    ok(!ajena.ok);
    if (!ajena.ok) equal(ajena.error, "perfilInexistente");
    equal(persistencia.consultarUsuarioPorId(99), null);
  } finally {
    persistencia.cerrar();
  }
});

test("no recupera una apariencia que no pasa la validacion", () => {
  const persistencia = abrirPersistencia(":memory:");
  try {
    const usuario = persistencia.crearUsuario("Luis", "hash-prueba");
    const perfil = persistencia.recuperarPerfil(usuario.id);
    ok(perfil !== null);
    if (perfil === null) return;
    persistencia.guardarPerfil(usuario.id, {
      avatar: { color: "rojo", ropa: "camiseta", accesorio: "ninguno" } as unknown as AparienciaAvatar,
      inventario: perfil.inventario,
      monedas: 4,
      puntajes: { ods: 1 },
    });
    const leida = persistencia.recuperarApariencia(usuario.id);
    ok(!leida.ok);
    if (!leida.ok) equal(leida.error, "colorInvalido");
    equal(persistencia.recuperarPerfil(usuario.id)?.monedas, 4);
  } finally {
    persistencia.cerrar();
  }
});
