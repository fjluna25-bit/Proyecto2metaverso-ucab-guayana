import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { pathToFileURL } from "node:url";
import { mkdirSync } from "node:fs";
import { mensajeATexto, textoAMensaje } from "../../shared/src/mensaje.js";
import {
  puertoServidor,
  rutaRegistro,
  rutaSalud,
  rutaSocket,
  type SolicitudRegistro,
} from "../../shared/src/contratoServidor.js";
import {
  abrirPersistencia,
  type RepositorioPersistencia,
} from "./persistencia.js";
import { registrarUsuario } from "./registro.js";
import {
  entrarJugador,
  estadoVacio,
  salirJugador,
  type EstadoPresencia,
  type ResultadoPresencia,
} from "./presencia.js";
import { abrirSocketTexto, type SocketTexto } from "./marcoSocket.js";

// Tope del JSON de alta, para no leer un cuerpo enorme en el proceso del campus.
const limiteCuerpo = 4096;

// Datos que el socket necesita para tratar la conexión como un estudiante.
interface SesionCampus {
  usuarioId: string;
  nombre: string;
}

// Dependencias con las que se arma el proceso HTTP del campus.
export interface OpcionesServidor {
  persistencia: RepositorioPersistencia;
}

// Servidor ya creado, todavía sin puerto hasta que se le pide escuchar.
export interface ServidorCampus {
  escuchar(puerto: number): Promise<number>;
  cerrar(): Promise<void>;
}

// Separa la ruta del query para comparar /registro y /campus.
function rutaDe(url: string | undefined): string {
  if (url === undefined) {
    return "";
  }
  const corte = url.indexOf("?");
  return corte === -1 ? url : url.slice(0, corte);
}

// Escribe JSON y evita que el navegador guarde un alta o una ficha.
function responder(respuesta: ServerResponse, estadoHttp: number, cuerpo: unknown): void {
  respuesta.writeHead(estadoHttp, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    connection: "close",
  });
  respuesta.end(JSON.stringify(cuerpo));
}

// Junta el cuerpo del alta y corta si pasa el tope.
function leerCuerpo(pedido: IncomingMessage): Promise<string | null> {
  return new Promise((resolver) => {
    const trozos: Uint8Array[] = [];
    let total = 0;
    let descartado = false;
    pedido.on("data", (trozo) => {
      total += trozo.length;
      if (total > limiteCuerpo) {
        descartado = true;
        resolver(null);
        return;
      }
      trozos.push(trozo);
    });
    pedido.on("end", () => {
      if (descartado) {
        return;
      }
      const junto = new Uint8Array(total);
      let cursor = 0;
      for (const trozo of trozos) {
        junto.set(trozo, cursor);
        cursor += trozo.length;
      }
      resolver(new TextDecoder().decode(junto));
    });
    pedido.on("error", () => resolver(null));
  });
}

// Acepta solo un objeto con nombre y clave en texto.
function leerSolicitud(texto: string): SolicitudRegistro | null {
  try {
    const valor: unknown = JSON.parse(texto);
    if (valor === null || typeof valor !== "object") {
      return null;
    }
    const campos = valor as Record<string, unknown>;
    if (typeof campos.nombre !== "string" || typeof campos.clave !== "string") {
      return null;
    }
    return { nombre: campos.nombre, clave: campos.clave };
  } catch {
    return null;
  }
}

// Lee la ficha que la conexión presenta al entrar a una sala.
function leerFicha(carga: unknown): string | null {
  if (carga === null || typeof carga !== "object") {
    return null;
  }
  const ficha = (carga as Record<string, unknown>).ficha;
  if (typeof ficha !== "string" || ficha.length === 0) {
    return null;
  }
  return ficha;
}

// Levanta HTTP y WebSocket en un mismo proceso y ata cada socket a un estudiante.
export function crearServidor(opciones: OpcionesServidor): ServidorCampus {
  const sesiones = new Map<string, SesionCampus>();
  const conexiones = new Map<string, SocketTexto>();
  let estado: EstadoPresencia = estadoVacio;
  let siguienteConexion = 0;

  // Aplica un cambio de presencia y reparte los avisos a las conexiones vivas.
  function aplicar(resultado: ResultadoPresencia): void {
    estado = resultado.estado;
    for (const conexionId of resultado.conexionesACerrar) {
      const conexion = conexiones.get(conexionId);
      conexiones.delete(conexionId);
      conexion?.cerrar();
    }
    for (const aviso of resultado.avisos) {
      if (resultado.conexionesACerrar.includes(aviso.conexionId)) {
        continue;
      }
      conexiones.get(aviso.conexionId)?.enviarTexto(mensajeATexto(aviso.mensaje));
    }
  }

  // Al caer el socket, saca al estudiante de la sala y avisa a los que quedan.
  function alCerrar(conexionId: string): void {
    if (!conexiones.has(conexionId) && estado[conexionId] === undefined) {
      return;
    }
    conexiones.delete(conexionId);
    aplicar(salirJugador(estado, conexionId));
  }

  // Entra a la sala solo si la ficha corresponde al estudiante que dice ser.
  function alTexto(conexionId: string, texto: string): void {
    const mensaje = textoAMensaje(texto);
    if (mensaje === null || mensaje.tipo !== "entrarSala") {
      return;
    }
    const ficha = leerFicha(mensaje.carga);
    const sesion = ficha === null ? undefined : sesiones.get(ficha);
    if (sesion === undefined || sesion.usuarioId !== mensaje.origen) {
      conexiones.get(conexionId)?.cerrar();
      return;
    }
    aplicar(
      entrarJugador(estado, {
        conexionId,
        jugadorId: sesion.usuarioId,
        nombre: sesion.nombre,
        salaId: mensaje.salaId,
      }),
    );
  }

  const http = createServer((pedido, respuesta) => {
    void atenderHttp(pedido, respuesta);
  });

  // Responde el alta, la salud del proceso o un 404. El socket no pasa por aquí.
  async function atenderHttp(
    pedido: IncomingMessage,
    respuesta: ServerResponse,
  ): Promise<void> {
    const ruta = rutaDe(pedido.url);
    if (pedido.method === "GET" && ruta === rutaSalud) {
      responder(respuesta, 200, { estado: "ok" });
      return;
    }
    if (pedido.method !== "POST" || ruta !== rutaRegistro) {
      responder(respuesta, 404, { ok: false, error: "solicitudInvalida" });
      return;
    }
    const texto = await leerCuerpo(pedido);
    const solicitud = texto === null ? null : leerSolicitud(texto);
    if (solicitud === null) {
      responder(respuesta, 400, { ok: false, error: "solicitudInvalida" });
      return;
    }
    const resultado = registrarUsuario(opciones.persistencia, solicitud);
    if (!resultado.ok) {
      const estadoHttp = resultado.error === "usuarioDuplicado" ? 409 : 400;
      responder(respuesta, estadoHttp, resultado);
      return;
    }
    sesiones.set(resultado.cuenta.ficha, {
      usuarioId: String(resultado.cuenta.usuarioId),
      nombre: resultado.cuenta.nombre,
    });
    responder(respuesta, 201, resultado);
  }

  http.on("upgrade", (pedido, socket, cabeza) => {
    if (rutaDe(pedido.url) !== rutaSocket) {
      socket.destroy();
      return;
    }
    siguienteConexion += 1;
    const conexionId = `conexion-${siguienteConexion}`;
    const canal = abrirSocketTexto(
      pedido,
      socket,
      cabeza,
      (texto) => alTexto(conexionId, texto),
      () => alCerrar(conexionId),
    );
    if (canal === null) {
      return;
    }
    conexiones.set(conexionId, canal);
  });

  return {
    // Abre el puerto. Cero pide uno libre, útil para las pruebas.
    escuchar(puerto: number): Promise<number> {
      return new Promise((resolver, rechazar) => {
        http.on("error", rechazar);
        http.listen(puerto, () => {
          const direccion = http.address();
          if (direccion === null || typeof direccion === "string") {
            rechazar(new Error("sin puerto"));
            return;
          }
          resolver(direccion.port);
        });
      });
    },

    // Cierra los sockets, limpia la presencia y suelta el puerto.
    cerrar(): Promise<void> {
      for (const conexion of [...conexiones.values()]) {
        conexion.cerrar();
      }
      return new Promise((resolver) => {
        http.close(() => resolver());
        http.closeAllConnections();
      });
    },
  };
}

// Arranca el campus solo cuando este archivo es el programa principal.
function esArranqueDirecto(): boolean {
  const argumento = process.argv[1];
  if (argumento === undefined) {
    return false;
  }
  return import.meta.url === pathToFileURL(argumento).href;
}

if (esArranqueDirecto()) {
  mkdirSync("datos", { recursive: true });
  const persistencia = abrirPersistencia("datos/campus.sqlite");
  const servidor = crearServidor({ persistencia });
  void servidor.escuchar(puertoServidor).then(
    (puerto) => {
      console.log(`Campus en http://127.0.0.1:${puerto}`);
    },
    (error: unknown) => {
      console.error(error);
    },
  );
}
