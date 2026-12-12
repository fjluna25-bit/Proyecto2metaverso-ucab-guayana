import { equal, ok } from "node:assert/strict";
import { test } from "node:test";
import { crearMensaje, textoAMensaje } from "../../shared/src/mensaje.js";
import { rutaRegistro, rutaSalud, rutaSocket, rutaInicioSesion, rutaCerrarSesion, rutaPerfil } from "../../shared/src/contratoServidor.js";
import { abrirPersistencia } from "./persistencia.js";
import { aceptacionWebSocket } from "./marcoSocket.js";
import { crearServidor } from "./servidor.js";

// Falla la espera si el campus no contesta a tiempo.
function conTiempo<T>(promesa: Promise<T>, milisegundos: number): Promise<T> {
  return new Promise((resolver, rechazar) => {
    const reloj = setTimeout(() => rechazar(new Error("tiempo")), milisegundos);
    promesa.then(
      (valor) => {
        clearTimeout(reloj);
        resolver(valor);
      },
      (error: unknown) => {
        clearTimeout(reloj);
        rechazar(error);
      },
    );
  });
}

// Espera a que el socket del jugador quede abierto.
function esperarApertura(socket: WebSocket): Promise<void> {
  return new Promise((resolver, rechazar) => {
    socket.addEventListener("open", () => resolver(), { once: true });
    socket.addEventListener("error", () => rechazar(new Error("socket")), {
      once: true,
    });
  });
}

// Espera el cierre remoto para comprobar que el servidor rechazo la conexion.
function esperarCierre(socket: WebSocket): Promise<void> {
  return new Promise((resolver) => {
    socket.addEventListener("close", () => resolver(), { once: true });
  });
}

// Encola los textos del socket para leerlos en el orden en que llegaron.
function colaDeTextos(socket: WebSocket, incluirMovimiento = false): { tomar(): Promise<string> } {
  const pendientes: string[] = [];
  const esperas: Array<(texto: string) => void> = [];
  socket.addEventListener("message", (evento) => {
    const texto = String(evento.data);
    if (!incluirMovimiento && textoAMensaje(texto)?.tipo === "mover") return;
    const espera = esperas.shift();
    if (espera !== undefined) {
      espera(texto);
      return;
    }
    pendientes.push(texto);
  });
  return {
    tomar(): Promise<string> {
      const listo = pendientes.shift();
      if (listo !== undefined) {
        return Promise.resolve(listo);
      }
      return new Promise((resolver) => {
        esperas.push(resolver);
      });
    },
  };
}

// Pide un alta y devuelve el estado HTTP y el texto, para ver que no viaja la clave.
async function pedirRegistro(
  puerto: number,
  cuerpo: { nombre: string; clave: string },
): Promise<{ estado: number; texto: string }> {
  const respuesta = await fetch(`http://127.0.0.1:${puerto}${rutaRegistro}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(cuerpo),
  });
  return { estado: respuesta.status, texto: await respuesta.text() };
}

test("la prueba del socket coincide con el ejemplo del protocolo", () => {
  equal(
    aceptacionWebSocket("dGhlIHNhbXBsZSBub25jZQ=="),
    "s3pPLMBiTxaQ9kYGzzhZRbK+xOo=",
  );
});

test("el chat autenticado se filtra y solo llega a la sala actual", async () => {
  const persistencia = abrirPersistencia(":memory:");
  const servidor = crearServidor({ persistencia, palabrasProhibidas: ["prohibida"] });
  const puerto = await servidor.escuchar(0);
  const sockets: WebSocket[] = [];
  const recibidos: string[][] = [[], [], []];
  try {
    const cuentas: Array<{ usuarioId: number; ficha: string }> = [];
    for (const [indice, nombre] of ["Ana", "Luis", "Fabio"].entries()) {
      const alta = await pedirRegistro(puerto, { nombre, clave: "claveSegura42" });
      const cuenta = (JSON.parse(alta.texto) as { cuenta: { usuarioId: number; ficha: string } }).cuenta;
      cuentas.push(cuenta);
      const socket = new WebSocket(`ws://127.0.0.1:${puerto}${rutaSocket}`);
      sockets.push(socket);
      await conTiempo(esperarApertura(socket), 2000);
      const textos = colaDeTextos(socket);
      socket.addEventListener("message", (evento) => {
        const mensaje = textoAMensaje(String(evento.data));
        if (mensaje?.tipo === "chat") recibidos[indice]!.push(String(evento.data));
      });
      socket.send(JSON.stringify(crearMensaje("entrarSala", String(cuenta.usuarioId),
        indice === 2 ? "casaEstudiante" : "comunicacionSocial", { ficha: cuenta.ficha })));
      await conTiempo(textos.tomar(), 2000);
    }
    const origen = String(cuentas[0]!.usuarioId);
    const enviar = (jugador: string, sala: string, texto: string) => sockets[0]!.send(
      JSON.stringify(crearMensaje("chat", jugador, sala, { texto })),
    );
    enviar(String(cuentas[1]!.usuarioId), "comunicacionSocial", "suplantado");
    enviar(origen, "casaEstudiante", "sala falsa");
    enviar(origen, "comunicacionSocial", "  ");
    enviar(origen, "comunicacionSocial", "palabra PROHIBIDA aquí");
    // El eco confirma que los mensajes anteriores ya pasaron por el mismo socket.
    await conTiempo(new Promise<void>((resolver) => {
      sockets[1]!.addEventListener("message", (evento) => {
        if (textoAMensaje(String(evento.data))?.tipo === "chat") resolver();
      });
    }), 2000);
    await new Promise((resolver) => setTimeout(resolver, 100));
    equal(recibidos[0]!.length, 1);
    equal(recibidos[1]!.length, 1);
    equal(recibidos[2]!.length, 0);
    equal(recibidos[0]![0], recibidos[1]![0]);
    equal(JSON.stringify(textoAMensaje(recibidos[0]![0]!)?.carga), JSON.stringify({ texto: "palabra ********* aquí" }));
    const cierre = esperarCierre(sockets[0]!);
    await fetch(`http://127.0.0.1:${puerto}${rutaCerrarSesion}`, {
      method: "POST", body: JSON.stringify({ ficha: cuentas[0]!.ficha }),
    });
    enviar(origen, "comunicacionSocial", "sesión revocada");
    await conTiempo(cierre, 2000);
    equal(recibidos[1]!.length, 1);
  } finally {
    for (const socket of sockets) socket.close();
    await servidor.cerrar();
    persistencia.cerrar();
  }
});

test("los emotes autenticados solo llegan a la sala actual", async () => {
  const persistencia = abrirPersistencia(":memory:");
  const servidor = crearServidor({ persistencia });
  const puerto = await servidor.escuchar(0);
  const sockets: WebSocket[] = [];
  const recibidos: string[][] = [[], [], []];
  try {
    const cuentas: Array<{ usuarioId: number; ficha: string }> = [];
    for (const [indice, nombre] of ["Ana", "Luis", "Fabio"].entries()) {
      const alta = await pedirRegistro(puerto, { nombre, clave: "claveSegura42" });
      const cuenta = (JSON.parse(alta.texto) as { cuenta: { usuarioId: number; ficha: string } }).cuenta;
      cuentas.push(cuenta);
      const socket = new WebSocket(`ws://127.0.0.1:${puerto}${rutaSocket}`);
      sockets.push(socket);
      await conTiempo(esperarApertura(socket), 2000);
      const textos = colaDeTextos(socket);
      socket.addEventListener("message", (evento) => {
        const mensaje = textoAMensaje(String(evento.data));
        if (mensaje?.tipo === "emote") recibidos[indice]!.push(String(evento.data));
      });
      socket.send(JSON.stringify(crearMensaje("entrarSala", String(cuenta.usuarioId),
        indice === 2 ? "casaEstudiante" : "comunicacionSocial", { ficha: cuenta.ficha })));
      await conTiempo(textos.tomar(), 2000);
    }
    const origen = String(cuentas[0]!.usuarioId);
    const enviar = (jugador: string, sala: string, gesto: string) => sockets[0]!.send(
      JSON.stringify(crearMensaje("emote", jugador, sala, { gesto })),
    );
    enviar(String(cuentas[1]!.usuarioId), "comunicacionSocial", "saludar");
    enviar(origen, "casaEstudiante", "bailar");
    enviar(origen, "comunicacionSocial", "correr");
    enviar(origen, "comunicacionSocial", "saludar");
    enviar(origen, "comunicacionSocial", "bailar");
    enviar(origen, "comunicacionSocial", "sentarse");
    await conTiempo(new Promise<void>((resolver) => {
      const revisar = () => {
        if (recibidos[1]!.length >= 3) resolver();
      };
      sockets[1]!.addEventListener("message", revisar);
      revisar();
    }), 2000);
    await new Promise((resolver) => setTimeout(resolver, 100));
    equal(recibidos[0]!.length, 3);
    equal(recibidos[1]!.length, 3);
    equal(recibidos[2]!.length, 0);
    equal(recibidos[0]!.join("\n"), recibidos[1]!.join("\n"));
    equal(
      recibidos[1]!.map((texto) => JSON.stringify(textoAMensaje(texto)?.carga)).join(","),
      '{"gesto":"saludar"},{"gesto":"bailar"},{"gesto":"sentarse"}',
    );
    const cierre = esperarCierre(sockets[0]!);
    await fetch(`http://127.0.0.1:${puerto}${rutaCerrarSesion}`, {
      method: "POST", body: JSON.stringify({ ficha: cuentas[0]!.ficha }),
    });
    enviar(origen, "comunicacionSocial", "saludar");
    await conTiempo(cierre, 2000);
    equal(recibidos[1]!.length, 3);
  } finally {
    for (const socket of sockets) socket.close();
    await servidor.cerrar();
    persistencia.cerrar();
  }
});

test("el inventario corresponde a la sesión y rechaza fichas inválidas o revocadas", async () => {
  const persistencia = abrirPersistencia(":memory:");
  const servidor = crearServidor({ persistencia });
  const puerto = await servidor.escuchar(0);
  try {
    const alta = await pedirRegistro(puerto, { nombre: "Fabio", clave: "claveSegura42" });
    const cuenta = (JSON.parse(alta.texto) as { cuenta: { usuarioId: number; ficha: string } }).cuenta;
    const perfil = persistencia.recuperarPerfil(cuenta.usuarioId);
    if (perfil === null) throw new Error("Falta el perfil inicial");
    persistencia.guardarPerfil(cuenta.usuarioId, { ...perfil, monedas: 17, inventario: [{ id: "libro", nombre: "Libro", cantidad: 2 }] });
    // El origen declarado no autoriza acceder al perfil de otra cuenta.
    const consultar = (ficha: string) => fetch(`http://127.0.0.1:${puerto}${rutaPerfil}`, {
      method: "POST",
      body: JSON.stringify(crearMensaje("perfil", "999", "campus", { ficha })),
    });
    const respuesta = await consultar(cuenta.ficha);
    equal(respuesta.status, 200);
    const mensaje = textoAMensaje(await respuesta.text());
    equal(mensaje?.tipo, "perfil");
    equal(JSON.stringify(mensaje?.carga), JSON.stringify({ avatar: perfil.avatar, monedas: 17, inventario: [{ id: "libro", nombre: "Libro", cantidad: 2 }] }));
    equal((await consultar("invalida")).status, 401);
    await fetch(`http://127.0.0.1:${puerto}${rutaCerrarSesion}`, { method: "POST", body: JSON.stringify({ ficha: cuenta.ficha }) });
    equal((await consultar(cuenta.ficha)).status, 401);
  } finally {
    await servidor.cerrar();
    persistencia.cerrar();
  }
});

test("registra por HTTP y anuncia entrada y salida por el mismo proceso", async () => {
  const persistencia = abrirPersistencia(":memory:");
  const servidor = crearServidor({ persistencia });
  const puerto = await servidor.escuchar(0);
  const claveAna = "clave1234";
  const sockets: WebSocket[] = [];
  try {
    const salud = await fetch(`http://127.0.0.1:${puerto}${rutaSalud}`);
    equal(salud.status, 200);

    const alta = await pedirRegistro(puerto, { nombre: "Ana", clave: claveAna });
    equal(alta.estado, 201);
    ok(!alta.texto.includes(claveAna));
    ok(!alta.texto.includes("claveHash"));
    ok(!alta.texto.includes("clave_hash"));
    const cuentaAna = JSON.parse(alta.texto) as {
      ok: boolean;
      cuenta: { usuarioId: number; nombre: string; ficha: string };
    };
    equal(cuentaAna.ok, true);
    equal(cuentaAna.cuenta.nombre, "Ana");

    const duplicado = await pedirRegistro(puerto, {
      nombre: "Ana",
      clave: "otraClave9",
    });
    equal(duplicado.estado, 409);
    const invalido = await pedirRegistro(puerto, { nombre: "A", clave: "123" });
    equal(invalido.estado, 400);

    const altaLuis = await pedirRegistro(puerto, {
      nombre: "Luis",
      clave: "campus2026",
    });
    equal(altaLuis.estado, 201);
    const cuentaLuis = JSON.parse(altaLuis.texto) as {
      ok: boolean;
      cuenta: { usuarioId: number; nombre: string; ficha: string };
    };

    const ana = new WebSocket(`ws://127.0.0.1:${puerto}${rutaSocket}`);
    const luis = new WebSocket(`ws://127.0.0.1:${puerto}${rutaSocket}`);
    sockets.push(ana, luis);
    await conTiempo(Promise.all([esperarApertura(ana), esperarApertura(luis)]), 2000);
    const textosAna = colaDeTextos(ana);
    const textosLuis = colaDeTextos(luis);

    const propiaAna = textosAna.tomar();
    ana.send(
      JSON.stringify(
        crearMensaje("entrarSala", String(cuentaAna.cuenta.usuarioId), "comunicacionSocial", {
          ficha: cuentaAna.cuenta.ficha,
        }),
      ),
    );
    const textoAna = await conTiempo(propiaAna, 2000);
    equal(textoAMensaje(textoAna)?.tipo, "entrarSala");

    const avisoParaAna = textosAna.tomar();
    const propiaLuis = textosLuis.tomar();
    const companeroDeLuis = textosLuis.tomar();
    luis.send(
      JSON.stringify(
        crearMensaje("entrarSala", String(cuentaLuis.cuenta.usuarioId), "comunicacionSocial", {
          ficha: cuentaLuis.cuenta.ficha,
        }),
      ),
    );
    const entradaLuis = textoAMensaje(await conTiempo(avisoParaAna, 2000));
    equal(entradaLuis?.tipo, "entrarSala");
    equal(entradaLuis?.origen, String(cuentaLuis.cuenta.usuarioId));
    equal(textoAMensaje(await conTiempo(propiaLuis, 2000))?.origen, String(cuentaLuis.cuenta.usuarioId));
    equal(textoAMensaje(await conTiempo(companeroDeLuis, 2000))?.origen, String(cuentaAna.cuenta.usuarioId));

    const salida = textosLuis.tomar();
    ana.close();
    const avisoSalida = textoAMensaje(await conTiempo(salida, 2000));
    equal(avisoSalida?.tipo, "salirSala");
    equal(avisoSalida?.origen, String(cuentaAna.cuenta.usuarioId));
    ok(persistencia.consultarUsuarioPorNombre("Ana") !== null);
    ok(persistencia.consultarUsuarioPorNombre("Luis") !== null);
  } finally {
    for (const socket of sockets) {
      socket.close();
    }
    await servidor.cerrar();
    persistencia.cerrar();
  }
});

test("sesión y movimiento se mantienen dentro de la sala autenticada", async () => {
  const persistencia = abrirPersistencia(":memory:");
  const servidor = crearServidor({ persistencia });
  const puerto = await servidor.escuchar(0);
  const sockets: WebSocket[] = [];
  // Busca un aviso concreto entre las entradas y posiciones iniciales de la sala.
  async function esperarMovimiento(cola: { tomar(): Promise<string> }, jugador: string): Promise<void> {
    while (true) {
      const mensaje = textoAMensaje(await conTiempo(cola.tomar(), 2000));
      if (mensaje?.tipo === "mover" && mensaje.origen === jugador && JSON.stringify(mensaje.carga) === '{"x":100,"y":120}') return;
    }
  }
  try {
    const cuentas: Array<{ usuarioId: number; ficha: string }> = [];
    for (const nombre of ["Ana", "Luis", "Fabio"]) {
      const alta = await pedirRegistro(puerto, { nombre, clave: "claveSegura42" });
      cuentas.push((JSON.parse(alta.texto) as { cuenta: { usuarioId: number; ficha: string } }).cuenta);
    }
    const pedirSesion = (nombre: string, clave: string) => fetch(`http://127.0.0.1:${puerto}${rutaInicioSesion}`, { method: "POST", body: JSON.stringify({ nombre, clave }) });
    equal((await pedirSesion("Ana", "incorrecta")).status, 401);
    equal((await pedirSesion("Ausente", "incorrecta")).status, 401);
    const acceso = await pedirSesion("Ana", "claveSegura42");
    equal(acceso.status, 200);
    const cuentaSesion = (await acceso.json() as { cuenta: { ficha: string } }).cuenta;
    const colas: Array<{ tomar(): Promise<string> }> = [];
    for (let indice = 0; indice < cuentas.length; indice++) {
      const cuenta = cuentas[indice]!;
      const socket = new WebSocket(`ws://127.0.0.1:${puerto}${rutaSocket}`);
      sockets.push(socket);
      await conTiempo(esperarApertura(socket), 2000);
      colas.push(colaDeTextos(socket, true));
      const sala = indice === 2 ? "casaEstudiante" : "comunicacionSocial";
      socket.send(JSON.stringify(crearMensaje("entrarSala", String(cuenta.usuarioId), sala, { ficha: indice === 0 ? cuentaSesion.ficha : cuenta.ficha })));
      await conTiempo(colas[indice]!.tomar(), 2000);
    }
    const movimientosAjenos: string[] = [];
    sockets[2]!.addEventListener("message", (evento) => movimientosAjenos.push(String(evento.data)));
    const primerId = String(cuentas[0]!.usuarioId);
    sockets[0]!.send(JSON.stringify(crearMensaje("mover", primerId, "casaEstudiante", { x: 100, y: 120 })));
    sockets[0]!.send(JSON.stringify(crearMensaje("mover", String(cuentas[1]!.usuarioId), "comunicacionSocial", { x: 100, y: 120 })));
    sockets[0]!.send(JSON.stringify(crearMensaje("mover", primerId, "comunicacionSocial", { x: 100, y: 120 })));
    await esperarMovimiento(colas[1]!, primerId);
    sockets[2]!.send(JSON.stringify(crearMensaje("mover", String(cuentas[2]!.usuarioId), "casaEstudiante", { x: 100, y: 120 })));
    await esperarMovimiento(colas[2]!, String(cuentas[2]!.usuarioId));
    await new Promise((resolver) => setTimeout(resolver, 100));
    equal(movimientosAjenos.some((texto) => textoAMensaje(texto)?.origen === primerId), false);
    const cierre = await fetch(`http://127.0.0.1:${puerto}${rutaCerrarSesion}`, { method: "POST", body: JSON.stringify({ ficha: cuentaSesion.ficha }) });
    equal(cierre.status, 200);
    equal((await fetch(`http://127.0.0.1:${puerto}${rutaCerrarSesion}`, { method: "POST", body: JSON.stringify({ ficha: cuentaSesion.ficha }) })).status, 401);
  } finally {
    for (const socket of sockets) socket.close();
    await servidor.cerrar();
    persistencia.cerrar();
  }
});

test("exige ficha valida y registra la duracion de permanencia en una sala", async () => {
  const persistencia = abrirPersistencia(":memory:");
  let monotono = 1000;
  let instante = Date.parse("2026-12-08T12:00:00.000Z");
  const servidor = crearServidor({
    persistencia,
    relojActividad: {
      ahoraMonotono: () => monotono,
      ahoraIso: () => new Date(instante).toISOString(),
    },
  });
  const puerto = await servidor.escuchar(0);
  const sockets: WebSocket[] = [];

  try {
    const alta = await pedirRegistro(puerto, { nombre: "Carla", clave: "claveSegura42" });
    equal(alta.estado, 201);
    const cuenta = JSON.parse(alta.texto) as {
      cuenta: { usuarioId: number; ficha: string };
    };
    const usuarioId = cuenta.cuenta.usuarioId;

    const sinFicha = new WebSocket(`ws://127.0.0.1:${puerto}${rutaSocket}`);
    sockets.push(sinFicha);
    await conTiempo(esperarApertura(sinFicha), 2000);
    const cierreSinFicha = esperarCierre(sinFicha);
    sinFicha.send(JSON.stringify(crearMensaje(
      "entrarSala",
      String(usuarioId),
      "comunicacionSocial",
      {},
    )));
    await conTiempo(cierreSinFicha, 2000);
    equal(persistencia.consultarActividadesPorUsuario(usuarioId).length, 0);

    const fichaInvalida = new WebSocket(`ws://127.0.0.1:${puerto}${rutaSocket}`);
    sockets.push(fichaInvalida);
    await conTiempo(esperarApertura(fichaInvalida), 2000);
    const cierreFichaInvalida = esperarCierre(fichaInvalida);
    fichaInvalida.send(JSON.stringify(crearMensaje(
      "entrarSala",
      String(usuarioId),
      "comunicacionSocial",
      { ficha: "ficha-inexistente" },
    )));
    await conTiempo(cierreFichaInvalida, 2000);
    equal(persistencia.consultarActividadesPorUsuario(usuarioId).length, 0);

    const valido = new WebSocket(`ws://127.0.0.1:${puerto}${rutaSocket}`);
    sockets.push(valido);
    await conTiempo(esperarApertura(valido), 2000);
    const textos = colaDeTextos(valido);
    const entrada = textos.tomar();
    valido.send(JSON.stringify(crearMensaje(
      "entrarSala",
      String(usuarioId),
      "comunicacionSocial",
      { ficha: cuenta.cuenta.ficha },
    )));
    equal(textoAMensaje(await conTiempo(entrada, 2000))?.tipo, "entrarSala");

    const abiertas = persistencia.consultarActividadesPorUsuario(usuarioId);
    equal(abiertas.length, 1);
    const registroAbierto = abiertas[0];
    if (registroAbierto === undefined) throw new Error("No se registro la entrada a la sala.");
    equal(registroAbierto.salidaEn, null);

    monotono += 2750;
    instante += 2750;
    const cierreValido = esperarCierre(valido);
    valido.close();
    await conTiempo(cierreValido, 2000);

    const actividades = persistencia.consultarActividadesPorUsuario(usuarioId);
    equal(actividades.length, 1);
    const registroFinal = actividades[0];
    if (registroFinal === undefined) throw new Error("No se registro la salida de la sala.");
    equal(registroFinal.salaId, "comunicacionSocial");
    equal(registroFinal.duracionMs, 2750);
    equal(registroFinal.entradaEn, "2026-12-08T12:00:00.000Z");
    equal(registroFinal.salidaEn, "2026-12-08T12:00:02.750Z");
  } finally {
    for (const socket of sockets) socket.close();
    await servidor.cerrar();
    persistencia.cerrar();
  }
});
