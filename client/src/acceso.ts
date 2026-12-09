import {
  puertoServidor,
  rutaCerrarSesion,
  rutaInicioSesion,
  rutaRegistro,
} from "../../shared/src/contratoServidor.js";

/**
 * Sesión que conserva el cliente después de registrarse o iniciar sesión.
 * La ficha es opaca: el cliente nunca necesita conocer cómo fue generada.
 */
export interface SesionCliente {
  readonly usuarioId: number;
  readonly nombre: string;
  readonly ficha: string;
  readonly venceEn: number | null;
}

/** Resultado uniforme utilizado por los formularios de acceso. */
export type ResultadoAcceso =
  | {
      readonly ok: true;
      readonly sesion: SesionCliente;
    }
  | {
      readonly ok: false;
      readonly mensaje: string;
    };

/**
 * Dirección del servidor del campus durante la ejecución local.
 * Se mantiene centralizada para evitar repetir puertos en la interfaz.
 */
export const origenServidor = `http://127.0.0.1:${puertoServidor}`;

/** Comprueba que una respuesta desconocida contiene una cuenta válida. */
function leerSesion(
  valor: unknown,
  incluyeVencimiento: boolean,
): SesionCliente | null {
  if (valor === null || typeof valor !== "object") {
    return null;
  }

  const campos = valor as Record<string, unknown>;

  if (campos.ok !== true) {
    return null;
  }

  const cuenta = campos.cuenta;

  if (cuenta === null || typeof cuenta !== "object") {
    return null;
  }

  const datos = cuenta as Record<string, unknown>;

  if (
    typeof datos.usuarioId !== "number" ||
    !Number.isInteger(datos.usuarioId) ||
    datos.usuarioId <= 0 ||
    typeof datos.nombre !== "string" ||
    datos.nombre.trim().length === 0 ||
    typeof datos.ficha !== "string" ||
    datos.ficha.length === 0
  ) {
    return null;
  }

  let venceEn: number | null = null;

  if (incluyeVencimiento) {
    if (
      typeof datos.venceEn !== "number" ||
      !Number.isFinite(datos.venceEn)
    ) {
      return null;
    }

    venceEn = datos.venceEn;
  }

  return {
    usuarioId: datos.usuarioId,
    nombre: datos.nombre,
    ficha: datos.ficha,
    venceEn,
  };
}

/** Obtiene un mensaje legible sin exponer detalles internos del servidor. */
function mensajeError(valor: unknown): string {
  if (valor === null || typeof valor !== "object") {
    return "No fue posible completar la solicitud.";
  }

  const error = (valor as Record<string, unknown>).error;

  switch (error) {
    case "usuarioDuplicado":
      return "Ese nombre de usuario ya está registrado.";

    case "nombreInvalido":
      return "El nombre de usuario no cumple el formato requerido.";

    case "claveInvalida":
      return "La contraseña no cumple el formato requerido.";

    case "credencialesInvalidas":
      return "Usuario o contraseña incorrectos.";

    case "sesionInvalida":
      return "La sesión ya no es válida.";

    default:
      return "No fue posible completar la solicitud.";
  }
}

/** Ejecuta una petición POST JSON al servidor del campus. */
async function enviar(
  ruta: string,
  cuerpo: unknown,
): Promise<{
  readonly estado: number;
  readonly cuerpo: unknown;
}> {
  const respuesta = await fetch(`${origenServidor}${ruta}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify(cuerpo),
  });

  let cuerpoRespuesta: unknown = null;

  try {
    cuerpoRespuesta = await respuesta.json();
  } catch {
    cuerpoRespuesta = null;
  }

  return {
    estado: respuesta.status,
    cuerpo: cuerpoRespuesta,
  };
}

/** Crea una cuenta y conserva la ficha emitida por el servidor. */
export async function registrar(
  nombre: string,
  clave: string,
): Promise<ResultadoAcceso> {
  try {
    const respuesta = await enviar(rutaRegistro, {
      nombre,
      clave,
    });

    const sesion = leerSesion(respuesta.cuerpo, false);

    if (respuesta.estado === 201 && sesion !== null) {
      return {
        ok: true,
        sesion,
      };
    }

    return {
      ok: false,
      mensaje: mensajeError(respuesta.cuerpo),
    };
  } catch {
    return {
      ok: false,
      mensaje: "No se pudo contactar con el servidor del campus.",
    };
  }
}

/** Comprueba las credenciales y devuelve una sesión con vencimiento. */
export async function iniciarSesion(
  nombre: string,
  clave: string,
): Promise<ResultadoAcceso> {
  try {
    const respuesta = await enviar(rutaInicioSesion, {
      nombre,
      clave,
    });

    const sesion = leerSesion(respuesta.cuerpo, true);

    if (respuesta.estado === 200 && sesion !== null) {
      return {
        ok: true,
        sesion,
      };
    }

    return {
      ok: false,
      mensaje: mensajeError(respuesta.cuerpo),
    };
  } catch {
    return {
      ok: false,
      mensaje: "No se pudo contactar con el servidor del campus.",
    };
  }
}

/** Revoca la ficha activa en el servidor. */
export async function cerrarSesion(
  sesion: SesionCliente,
): Promise<boolean> {
  try {
    const respuesta = await enviar(rutaCerrarSesion, {
      ficha: sesion.ficha,
    });

    return respuesta.estado === 200;
  } catch {
    return false;
  }
}

/**
 * Comprueba localmente si una acción protegida dispone de una sesión usable.
 * La validación definitiva siempre corresponde al servidor.
 */
export function sesionDisponible(
  sesion: SesionCliente | null,
  ahora: number = Date.now(),
): boolean {
  if (sesion === null) {
    return false;
  }

  if (sesion.venceEn === null) {
    return true;
  }

  return ahora < sesion.venceEn;
}

/** Devuelve la sesión o impide ejecutar una operación protegida. */
export function exigirSesion(
  sesion: SesionCliente | null,
  ahora: number = Date.now(),
): SesionCliente {
  if (!sesionDisponible(sesion, ahora)) {
    throw new Error("Se requiere una sesión válida.");
  }

  return sesion as SesionCliente;
}