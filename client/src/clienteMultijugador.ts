import type { IdSala } from "../../shared/src/catalogoSalas.js";
import { rutaSocket } from "../../shared/src/contratoServidor.js";
import {
  crearMensaje,
  mensajeATexto,
} from "../../shared/src/mensaje.js";
import type { Punto } from "../../shared/src/movimiento.js";
import type { SesionCliente } from "./acceso.js";
import { origenServidor } from "./acceso.js";
import { actualizarPosiciones } from "./movimiento.js";

export interface ControlMultijugador {
  enviarPosicion(posicion: Punto, forzar?: boolean): void;
  cerrar(): void;
}

type AlActualizarPosiciones = (
  posiciones: Readonly<Record<string, Punto>>,
) => void;

type AlCambiarEstado = (mensaje: string) => void;

const intervaloEnvioMs = 50;

function mismaPosicion(
  primera: Punto | null,
  segunda: Punto,
): boolean {
  return (
    primera !== null &&
    primera.x === segunda.x &&
    primera.y === segunda.y
  );
}

function obtenerUrlSocket(): string {
  const url = new URL(rutaSocket, origenServidor);
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
  return url.toString();
}

export function conectarSala(
  sesion: SesionCliente,
  salaId: IdSala,
  obtenerPosicionActual: () => Punto,
  alActualizar: AlActualizarPosiciones,
  alCambiarEstado: AlCambiarEstado,
): ControlMultijugador {
  const socket = new WebSocket(obtenerUrlSocket());

  let posiciones: Readonly<Record<string, Punto>> = {};
  let ultimaPosicionEnviada: Punto | null = null;
  let ultimoEnvio = 0;
  let cerradoManualmente = false;
  let errorDeConexion = false;

  socket.addEventListener("open", () => {
    if (cerradoManualmente) return;

    const entrada = crearMensaje(
      "entrarSala",
      String(sesion.usuarioId),
      salaId,
      { ficha: sesion.ficha },
    );

    socket.send(mensajeATexto(entrada));

    const posicionInicial = obtenerPosicionActual();
    const movimientoInicial = crearMensaje(
      "mover",
      String(sesion.usuarioId),
      salaId,
      { x: posicionInicial.x, y: posicionInicial.y },
    );

    socket.send(mensajeATexto(movimientoInicial));
    ultimaPosicionEnviada = {
      x: posicionInicial.x,
      y: posicionInicial.y,
    };
    ultimoEnvio = Date.now();

    alCambiarEstado("Conectado. Esperando a otros estudiantes.");
  });

  socket.addEventListener("message", (evento: MessageEvent) => {
    if (cerradoManualmente || typeof evento.data !== "string") return;

    posiciones = actualizarPosiciones(
      posiciones,
      evento.data,
      salaId,
    );

    alActualizar(posiciones);
  });

  socket.addEventListener("error", () => {
    if (cerradoManualmente) return;

    errorDeConexion = true;
    alCambiarEstado("No se pudo conectar con el servidor multijugador.");
  });

  socket.addEventListener("close", () => {
    posiciones = {};
    alActualizar(posiciones);

    if (cerradoManualmente) return;

    alCambiarEstado(
      errorDeConexion
        ? "No se pudo mantener la conexion multijugador."
        : "La conexion multijugador se cerro.",
    );
  });

  return {
    enviarPosicion(posicion: Punto, forzar = false): void {
      if (
        cerradoManualmente ||
        socket.readyState !== WebSocket.OPEN ||
        mismaPosicion(ultimaPosicionEnviada, posicion)
      ) {
        return;
      }

      const ahora = Date.now();

      if (
        !forzar &&
        ultimoEnvio > 0 &&
        ahora - ultimoEnvio < intervaloEnvioMs
      ) {
        return;
      }

      const movimiento = crearMensaje(
        "mover",
        String(sesion.usuarioId),
        salaId,
        { x: posicion.x, y: posicion.y },
      );

      try {
        socket.send(mensajeATexto(movimiento));
        ultimaPosicionEnviada = {
          x: posicion.x,
          y: posicion.y,
        };
        ultimoEnvio = ahora;
      } catch {
        alCambiarEstado("No se pudo enviar el movimiento al servidor.");
      }
    },

    cerrar(): void {
      if (cerradoManualmente) return;

      cerradoManualmente = true;

      if (
        socket.readyState === WebSocket.CONNECTING ||
        socket.readyState === WebSocket.OPEN
      ) {
        socket.close(1000, "Salida de sala");
      }
    },
  };
}