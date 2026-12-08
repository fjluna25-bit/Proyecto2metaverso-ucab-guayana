import { randomBytes, scryptSync } from "node:crypto";
import type { RepositorioPersistencia } from "./persistencia.js";
import type {
  ErrorRegistro,
  RegistroAceptado,
  SolicitudRegistro,
} from "../../shared/src/contratoServidor.js";

// Alta aceptada o el motivo del rechazo, sin devolver la clave ni el hash.
export type ResultadoRegistro =
  | { ok: true; cuenta: RegistroAceptado }
  | { ok: false; error: ErrorRegistro };

// Largos que acepta el campus para el nombre visible y la clave.
const limitesRegistro = {
  nombreMinimo: 3,
  nombreMaximo: 20,
  claveMinima: 8,
  claveMaxima: 64,
} as const;

// Costo scrypt y tamaños de la sal y del hash. La clave en claro no se escribe.
const parametrosHash = {
  costo: 16384,
  bytesSal: 16,
  bytesHash: 32,
  bytesFicha: 24,
} as const;

// Pasa bytes a hex para poder guardar la sal y el hash en una columna de texto.
function aHexadecimal(bytes: Uint8Array): string {
  let texto = "";
  for (const byte of bytes) {
    texto += byte.toString(16).padStart(2, "0");
  }
  return texto;
}

// Arma un hash scrypt con sal propia. Dos altas iguales no producen el mismo texto.
export function derivarClaveHash(clave: string): string {
  const sal = randomBytes(parametrosHash.bytesSal);
  const hash = scryptSync(clave, sal, parametrosHash.bytesHash, {
    N: parametrosHash.costo,
  });
  return `scrypt$${aHexadecimal(sal)}$${aHexadecimal(hash)}`;
}

// Crea la ficha opaca que después asocia el socket con esta cuenta.
function crearFicha(): string {
  return aHexadecimal(randomBytes(parametrosHash.bytesFicha));
}

// Acepta un nombre visible de estudiante: letra inicial, letras o dígitos, sin espacios.
function nombreValido(nombre: string): boolean {
  if (nombre !== nombre.trim()) {
    return false;
  }
  if (
    nombre.length < limitesRegistro.nombreMinimo ||
    nombre.length > limitesRegistro.nombreMaximo
  ) {
    return false;
  }
  return /^[A-Za-zÁÉÍÓÚáéíóúÑñ][A-Za-zÁÉÍÓÚáéíóúÑñ0-9]*$/.test(nombre);
}

// Exige una clave usable y distinta del nombre. No la recorta: el hash usa el texto tal cual.
function claveValida(clave: string, nombre: string): boolean {
  if (
    clave.length < limitesRegistro.claveMinima ||
    clave.length > limitesRegistro.claveMaxima
  ) {
    return false;
  }
  if (clave.trim().length === 0) {
    return false;
  }
  return clave.toLowerCase() !== nombre.toLowerCase();
}

// Reconoce el rechazo de la persistencia cuando el nombre ya está en usuarios.
function esUsuarioDuplicado(error: unknown): boolean {
  return error instanceof Error && error.message.includes("ya existe");
}

// Valida el alta, deriva el hash y lo entrega a la persistencia. Nunca guarda la clave.
export function registrarUsuario(
  persistencia: RepositorioPersistencia,
  solicitud: SolicitudRegistro,
  ficha: string = crearFicha(),
): ResultadoRegistro {
  if (!nombreValido(solicitud.nombre)) {
    return { ok: false, error: "nombreInvalido" };
  }
  if (!claveValida(solicitud.clave, solicitud.nombre)) {
    return { ok: false, error: "claveInvalida" };
  }
  if (persistencia.consultarUsuarioPorNombre(solicitud.nombre) !== null) {
    return { ok: false, error: "usuarioDuplicado" };
  }
  const claveHash = derivarClaveHash(solicitud.clave);
  try {
    const guardado = persistencia.crearUsuario(solicitud.nombre, claveHash);
    return {
      ok: true,
      cuenta: {
        usuarioId: guardado.id,
        nombre: guardado.nombreUsuario,
        ficha,
      },
    };
  } catch (error) {
    if (esUsuarioDuplicado(error)) {
      return { ok: false, error: "usuarioDuplicado" };
    }
    throw error;
  }
}
