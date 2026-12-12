// Tipos mínimos de Node para el servidor del campus, sin instalar @types/node.

// Argumentos con los que se arrancó el proceso del campus.
declare const process: {
  readonly argv: readonly string[];
};

declare module "node:http" {
  // Petición HTTP que trae el alta o el pedido de cambio a WebSocket.
  export interface IncomingMessage {
    method: string | undefined;
    url: string | undefined;
    headers: Record<string, string | string[] | undefined>;
    on(evento: "data", fn: (trozo: Uint8Array<ArrayBufferLike>) => void): void;
    on(evento: "end", fn: () => void): void;
    on(evento: "error", fn: () => void): void;
  }

  // Respuesta HTTP del registro y de la ruta que confirma que el campus sigue en pie.
 export interface ServerResponse {
  setHeader(nombre: string, valor: string): void;
  writeHead(
    estado: number,
    encabezados?: Record<string, string>,
  ): void;
  end(cuerpo?: string): void;
}

  // Canal que queda abierto cuando el jugador pasa de HTTP al socket de la sala.
  export interface SocketCrudo {
    write(datos: Uint8Array<ArrayBufferLike> | string): void;
    on(evento: "data", fn: (trozo: Uint8Array<ArrayBufferLike>) => void): void;
    on(evento: "close", fn: () => void): void;
    on(evento: "error", fn: () => void): void;
    destroy(): void;
  }

  // Proceso HTTP que también acepta el WebSocket en el mismo puerto.
  export interface Server {
    listen(puerto: number, callback: () => void): void;
    close(callback: () => void): void;
    closeAllConnections(): void;
    address(): { port: number } | string | null;
    on(
      evento: "upgrade",
      fn: (
        pedido: IncomingMessage,
        socket: SocketCrudo,
        cabeza: Uint8Array<ArrayBufferLike>,
      ) => void,
    ): void;
    on(evento: "error", fn: (error: Error) => void): void;
  }

  // Crea el servidor HTTP del campus.
  export function createServer(
    atender: (pedido: IncomingMessage, respuesta: ServerResponse) => void,
  ): Server;
}

declare module "node:crypto" {
  // Resumen SHA-1 en base64, solo para el apretón de manos del socket.
  export interface ResumenSha {
    update(dato: string): { digest(formato: "base64"): string };
  }

  // Bytes aleatorios para la sal del hash y para la ficha de sesión.
  export function randomBytes(cantidad: number): Uint8Array<ArrayBufferLike>;
  // Compara hashes sin revelar el primer byte diferente.
  export function timingSafeEqual(a: Uint8Array<ArrayBufferLike>, b: Uint8Array<ArrayBufferLike>): boolean;
  // Deriva la clave con scrypt. El resultado no sirve para recuperar la contraseña.
  export function scryptSync(
    clave: string,
    sal: Uint8Array<ArrayBufferLike>,
    largo: number,
    opciones?: { N?: number },
  ): Uint8Array<ArrayBufferLike>;
  // Prepara el resumen que pide el protocolo del socket.
  export function createHash(algoritmo: string): ResumenSha;
}

declare module "node:fs" {
  // Gestiona directorios temporales de las pruebas de persistencia.
  export function mkdtempSync(prefijo: string): string;
  export function rmSync(ruta: string, opciones: { recursive: boolean; force: boolean }): void;
  // Crea la carpeta del archivo SQLite antes de abrir la base del campus.
  export function mkdirSync(
    ruta: string,
    opciones?: { recursive?: boolean },
  ): void;
}

declare module "node:os" {
  // Ubica el directorio temporal del sistema para probar la reapertura de SQLite.
  export function tmpdir(): string;
}

declare module "node:path" {
  // Construye rutas portables para las bases temporales de prueba.
  export function join(...partes: string[]): string;
}

declare module "node:url" {
  // Pasa la ruta del archivo arrancado a la forma que usa import.meta.url.
  export function pathToFileURL(ruta: string): { href: string };
}

declare module "node:test" {
  // Registra una comprobación del campus que Node ejecuta con npm test.
  export function test(nombre: string, fn: () => void | Promise<void>): void;
}

declare module "node:assert/strict" {
  // Compara un resultado del campus con el valor esperado.
  export function equal(
    actual: unknown,
    esperado: unknown,
    mensaje?: string,
  ): void;
  // Exige que una condición del campus se cumpla.
  export function ok(valor: unknown, mensaje?: string): void;
  // Compara listas, como los rectángulos dibujados en una sala.
  export function deepEqual(
    actual: unknown,
    esperado: unknown,
    mensaje?: string,
  ): void;
}
