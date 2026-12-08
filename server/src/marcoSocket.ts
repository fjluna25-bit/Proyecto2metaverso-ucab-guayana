import { createHash } from "node:crypto";
import type { IncomingMessage, SocketCrudo } from "node:http";

// GUID fijo del protocolo WebSocket. No identifica a ningún estudiante.
const marcaWebSocket = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";

// Tope de un mensaje de sala. Por encima de esto se cierra el socket.
const limiteMensaje = 65535;

// Canal de texto ya aceptado, listo para los mensajes del campus.
export interface SocketTexto {
  enviarTexto(texto: string): void;
  cerrar(): void;
}

// Calcula la prueba que el protocolo exige antes de hablar con el jugador.
export function aceptacionWebSocket(clave: string): string {
  return createHash("sha1").update(clave + marcaWebSocket).digest("base64");
}

// Lee un encabezado HTTP. Node entrega los nombres en minúsculas.
function encabezado(pedido: IncomingMessage, nombre: string): string | null {
  const valor = pedido.headers[nombre];
  if (typeof valor === "string" && valor.length > 0) {
    return valor;
  }
  if (Array.isArray(valor)) {
    const primero = valor[0];
    if (typeof primero === "string" && primero.length > 0) {
      return primero;
    }
  }
  return null;
}

// Arma un marco de servidor, sin máscara, como pide el protocolo.
function marco(opcode: number, datos: Uint8Array): Uint8Array {
  const longitud = datos.length;
  const encabezado =
    longitud < 126
      ? new Uint8Array([0x80 | opcode, longitud])
      : new Uint8Array([
          0x80 | opcode,
          126,
          (longitud >> 8) & 0xff,
          longitud & 0xff,
        ]);
  const salida = new Uint8Array(encabezado.length + longitud);
  salida.set(encabezado);
  salida.set(datos, encabezado.length);
  return salida;
}

// Acepta el cambio de protocolo y entrega el texto de los marcos del jugador.
export function abrirSocketTexto(
  pedido: IncomingMessage,
  socket: SocketCrudo,
  cabeza: Uint8Array,
  alTexto: (texto: string) => void,
  alCerrar: () => void,
): SocketTexto | null {
  const clave = encabezado(pedido, "sec-websocket-key");
  if (clave === null || encabezado(pedido, "sec-websocket-version") !== "13") {
    socket.destroy();
    return null;
  }

  socket.write(
    [
      "HTTP/1.1 101 Switching Protocols",
      "Upgrade: websocket",
      "Connection: Upgrade",
      `Sec-WebSocket-Accept: ${aceptacionWebSocket(clave)}`,
      "",
      "",
    ].join("\r\n"),
  );

  let pendiente: Uint8Array<ArrayBufferLike> = new Uint8Array(0);
  let fragmentos: Uint8Array<ArrayBufferLike> = new Uint8Array(0);
  let opcodeMensaje = 0;
  let termino = false;

  // Cierra el canal una sola vez y avisa al campus para limpiar la presencia.
  function terminar(): void {
    if (termino) {
      return;
    }
    termino = true;
    socket.destroy();
    alCerrar();
  }

  // Envía un marco de control o de texto mientras el socket siga abierto.
  function enviar(opcode: number, datos: Uint8Array): void {
    if (termino) {
      return;
    }
    socket.write(marco(opcode, datos));
  }

  // Junta un fragmento de texto hasta tener el mensaje completo de la sala.
  function tomarTexto(
    opcode: number,
    datos: Uint8Array<ArrayBufferLike>,
    fin: boolean,
  ): void {
    if (opcode === 0x1) {
      opcodeMensaje = opcode;
      fragmentos = datos;
    } else if (opcode === 0x0 && opcodeMensaje === 0x1) {
      const junto = new Uint8Array(fragmentos.length + datos.length);
      junto.set(fragmentos);
      junto.set(datos, fragmentos.length);
      fragmentos = junto;
    } else {
      terminar();
      return;
    }
    if (!fin) {
      return;
    }
    if (fragmentos.length > limiteMensaje) {
      terminar();
      return;
    }
    const texto = new TextDecoder().decode(fragmentos);
    fragmentos = new Uint8Array(0);
    opcodeMensaje = 0;
    alTexto(texto);
  }

  // Interpreta los bytes que ya llegaron y deja el resto para el próximo trozo.
  function consumir(): void {
    while (!termino && pendiente.length >= 2) {
      const byte0 = pendiente[0];
      const byte1 = pendiente[1];
      if (byte0 === undefined || byte1 === undefined) {
        return;
      }
      const fin = (byte0 & 0x80) !== 0;
      const opcode = byte0 & 0x0f;
      const enmascarado = (byte1 & 0x80) !== 0;
      let longitud = byte1 & 0x7f;
      let offset = 2;
      if (longitud === 127) {
        terminar();
        return;
      }
      if (longitud === 126) {
        if (pendiente.length < 4) {
          return;
        }
        const alto = pendiente[2];
        const bajo = pendiente[3];
        if (alto === undefined || bajo === undefined) {
          return;
        }
        longitud = (alto << 8) | bajo;
        offset = 4;
      }
      if (!enmascarado) {
        terminar();
        return;
      }
      if (pendiente.length < offset + 4 + longitud) {
        return;
      }
      const datos = new Uint8Array(longitud);
      for (let indice = 0; indice < longitud; indice += 1) {
        const crudo = pendiente[offset + 4 + indice];
        const mascara = pendiente[offset + (indice % 4)];
        if (crudo === undefined || mascara === undefined) {
          terminar();
          return;
        }
        datos[indice] = crudo ^ mascara;
      }
      pendiente = pendiente.slice(offset + 4 + longitud);
      if (opcode === 0x8) {
        enviar(0x8, new Uint8Array(0));
        terminar();
        return;
      }
      if (opcode === 0x9) {
        enviar(0xa, datos);
        continue;
      }
      if (opcode === 0xa) {
        continue;
      }
      if (opcode === 0x1 || opcode === 0x0) {
        tomarTexto(opcode, datos, fin);
        continue;
      }
      terminar();
      return;
    }
  }

  // Acumula bytes del socket y trata de leer el próximo marco.
  function recibir(trozo: Uint8Array): void {
    if (termino || trozo.length === 0) {
      return;
    }
    const junto = new Uint8Array(pendiente.length + trozo.length);
    junto.set(pendiente);
    junto.set(trozo, pendiente.length);
    pendiente = junto;
    if (pendiente.length > limiteMensaje * 2) {
      terminar();
      return;
    }
    consumir();
  }

  socket.on("data", recibir);
  socket.on("close", terminar);
  socket.on("error", terminar);
  if (cabeza.length > 0) {
    recibir(cabeza);
  }

  return {
    // Manda un JSON del campus como marco de texto.
    enviarTexto(texto: string): void {
      enviar(0x1, new TextEncoder().encode(texto));
    },
    // Pide el cierre del socket y con eso la salida de la sala.
    cerrar(): void {
      enviar(0x8, new Uint8Array(0));
      terminar();
    },
  };
}
