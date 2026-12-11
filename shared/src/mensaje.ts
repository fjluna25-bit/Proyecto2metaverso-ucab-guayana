// Nombra los avisos que circulan entre el cliente y el servidor del campus.
export type NombreMensaje =
  | "entrarSala"
  | "salirSala"
  | "mover"
  | "emote"
  | "chat"
  | "perfil"
  | "monedas"
  | "apariencia";

type ListaQueCubrenNombres<Lista extends readonly NombreMensaje[]> =
  Exclude<NombreMensaje, Lista[number]> extends never ? Lista : never;

// Lista cerrada de esos avisos, para rechazar un texto que no pertenezca al campus.
export const nombresMensaje: ListaQueCubrenNombres<
  [
    "entrarSala",
    "salirSala",
    "mover",
    "emote",
    "chat",
    "perfil",
    "monedas",
    "apariencia",
  ]
> = [
  "entrarSala",
  "salirSala",
  "mover",
  "emote",
  "chat",
  "perfil",
  "monedas",
  "apariencia",
];

export interface Mensaje<T> {
  tipo: NombreMensaje;
  origen: string;
  salaId: string;
  carga: T;
}

export interface SobreMensaje {
  tipo: NombreMensaje;
  origen: string;
  salaId: string;
}

export function esNombreMensaje(valor: string): valor is NombreMensaje {
  for (const nombre of nombresMensaje) {
    if (nombre === valor) {
      return true;
    }
  }
  return false;
}

export function crearMensaje<T>(
  tipo: NombreMensaje,
  origen: string,
  salaId: string,
  carga: T,
): Mensaje<T> {
  return {
    tipo,
    origen,
    salaId,
    carga,
  };
}

export function sobreDe<T>(mensaje: Mensaje<T>): SobreMensaje {
  return {
    tipo: mensaje.tipo,
    origen: mensaje.origen,
    salaId: mensaje.salaId,
  };
}

export function conCarga<T, CargaNueva>(
  mensaje: Mensaje<T>,
  carga: CargaNueva,
): Mensaje<CargaNueva> {
  return {
    tipo: mensaje.tipo,
    origen: mensaje.origen,
    salaId: mensaje.salaId,
    carga,
  };
}

export function copiarMensaje<T>(mensaje: Mensaje<T>): Mensaje<T> {
  return conCarga(mensaje, mensaje.carga);
}

export function esTipo<T, Nombre extends NombreMensaje>(
  mensaje: Mensaje<T>,
  tipo: Nombre,
): mensaje is Mensaje<T> & { tipo: Nombre } {
  return mensaje.tipo === tipo;
}

export function mismaSala<T, CargaAjena>(
  mensaje: Mensaje<T>,
  otro: Mensaje<CargaAjena>,
): boolean {
  return mensaje.salaId === otro.salaId;
}

export function mensajeTieneSala<T>(mensaje: Mensaje<T>): boolean {
  return mensaje.salaId.trim().length > 0;
}

function textoDeCampo(valor: unknown): string | null {
  if (typeof valor !== "string") {
    return null;
  }
  const texto = valor.trim();
  if (texto.length === 0) {
    return null;
  }
  return texto;
}

// Recibe un valor desconocido y devuelve el mensaje con la carga intacta, o null si falta el sobre.
export function leerMensaje(entrada: unknown): Mensaje<unknown> | null {
  if (entrada === null || typeof entrada !== "object") {
    return null;
  }

  const campos = entrada as Record<string, unknown>;
  if (typeof campos.tipo !== "string" || !esNombreMensaje(campos.tipo)) {
    return null;
  }

  const origen = textoDeCampo(campos.origen);
  const salaId = textoDeCampo(campos.salaId);
  if (origen === null || salaId === null) {
    return null;
  }

  return {
    tipo: campos.tipo,
    origen,
    salaId,
    carga: campos.carga,
  };
}

export function mensajeATexto<T>(mensaje: Mensaje<T>): string {
  return JSON.stringify(copiarMensaje(mensaje));
}

export function textoAMensaje(texto: string): Mensaje<unknown> | null {
  try {
    return leerMensaje(JSON.parse(texto));
  } catch {
    return null;
  }
}
