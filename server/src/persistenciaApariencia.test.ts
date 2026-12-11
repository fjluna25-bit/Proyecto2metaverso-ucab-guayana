import { equal, ok } from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { test } from "node:test";
import { crearMensaje, textoAMensaje } from "../../shared/src/mensaje.js";
import {
  rutaApariencia,
  rutaInicioSesion,
  rutaPerfil,
  rutaRegistro,
} from "../../shared/src/contratoServidor.js";
import { abrirPersistencia } from "./persistencia.js";
import { crearServidor } from "./servidor.js";

// Registra un estudiante por HTTP y devuelve su identificador y ficha de sesión.
async function registrarEstudiante(
  puerto: number,
  nombre: string,
  clave: string,
): Promise<{ usuarioId: number; ficha: string }> {
  const respuesta = await fetch(`http://127.0.0.1:${puerto}${rutaRegistro}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ nombre, clave }),
  });
  equal(respuesta.status, 201);
  const datos = (await respuesta.json()) as {
    cuenta: { usuarioId: number; ficha: string };
  };
  return datos.cuenta;
}

test("persiste la apariencia tras reiniciar el servidor sin alterar el resto del perfil", async () => {
  mkdirSync("datos", { recursive: true });
  const rutaBaseDatos = `datos/prueba-reinicio-${Date.now()}-${Math.random().toString(36).slice(2)}.sqlite`;
  const inventarioInicial = [{ id: "termo", nombre: "Termo", cantidad: 1 }] as const;
  const puntajesIniciales = { reciclaje: 120 };
  let usuarioId = 0;

  const persistenciaInicial = abrirPersistencia(rutaBaseDatos);
  const servidorInicial = crearServidor({ persistencia: persistenciaInicial });
  try {
    const puertoInicial = await servidorInicial.escuchar(0);
    const cuenta = await registrarEstudiante(puertoInicial, "FrederyReinicio", "claveSegura42");
    usuarioId = cuenta.usuarioId;

    const perfilBase = persistenciaInicial.recuperarPerfil(usuarioId);
    ok(perfilBase !== null);
    if (perfilBase === null) return;
    persistenciaInicial.guardarPerfil(usuarioId, {
      avatar: perfilBase.avatar,
      inventario: inventarioInicial,
      monedas: 42,
      puntajes: puntajesIniciales,
    });

    const guardar = await fetch(`http://127.0.0.1:${puertoInicial}${rutaApariencia}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(
        crearMensaje("apariencia", String(usuarioId), "campus", {
          ficha: cuenta.ficha,
          color: "#3d2314",
          ropa: "uniforme",
          accesorio: "gafas",
        }),
      ),
    });
    equal(guardar.status, 200);
  } finally {
    await servidorInicial.cerrar();
    persistenciaInicial.cerrar();
  }

  const persistenciaReiniciada = abrirPersistencia(rutaBaseDatos);
  const servidorReiniciado = crearServidor({ persistencia: persistenciaReiniciada });
  try {
    const puertoReiniciado = await servidorReiniciado.escuchar(0);
    const sesion = await fetch(`http://127.0.0.1:${puertoReiniciado}${rutaInicioSesion}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ nombre: "FrederyReinicio", clave: "claveSegura42" }),
    });
    equal(sesion.status, 200);
    const cuentaReiniciada = (await sesion.json()) as { cuenta: { ficha: string } };

    const consultaPerfil = await fetch(`http://127.0.0.1:${puertoReiniciado}${rutaPerfil}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(
        crearMensaje("perfil", String(usuarioId), "campus", { ficha: cuentaReiniciada.cuenta.ficha }),
      ),
    });
    equal(consultaPerfil.status, 200);
    const mensaje = textoAMensaje(await consultaPerfil.text());
    equal(mensaje?.tipo, "perfil");
    equal(
      JSON.stringify(mensaje?.carga),
      JSON.stringify({
        avatar: { color: "#3d2314", ropa: "uniforme", accesorio: "gafas" },
        monedas: 42,
        inventario: inventarioInicial,
      }),
    );

    const perfilEnDisco = persistenciaReiniciada.recuperarPerfil(usuarioId);
    ok(perfilEnDisco !== null);
    if (perfilEnDisco === null) return;
    equal(JSON.stringify(perfilEnDisco.puntajes), JSON.stringify(puntajesIniciales));
  } finally {
    await servidorReiniciado.cerrar();
    persistenciaReiniciada.cerrar();
  }
});