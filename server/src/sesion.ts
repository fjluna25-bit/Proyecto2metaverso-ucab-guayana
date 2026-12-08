import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import type { RepositorioPersistencia } from "./persistencia.js";

// Identidad mínima y fecha límite asociadas a una ficha de acceso opaca.
export interface SesionCampus {
  readonly usuarioId: string;
  readonly nombre: string;
  readonly venceEn: number;
}

// Vigencia de ocho horas para limitar la vida de una ficha robada.
export const duracionSesion = 8 * 60 * 60 * 1000;

// Comprueba el formato guardado por registro y compara el hash en tiempo constante.
export function verificarClave(clave: string, almacenada: string): boolean {
  const partes = almacenada.split("$");
  const sal = partes[1];
  const hash = partes[2];
  if (partes.length !== 3 || partes[0] !== "scrypt" || sal === undefined || hash === undefined || !/^[0-9a-f]{32}$/.test(sal) || !/^[0-9a-f]{64}$/.test(hash) || clave.length > 64) return false;
  const bytes = (texto: string): Uint8Array => Uint8Array.from(texto.match(/../g) ?? [], (par) => parseInt(par, 16));
  return timingSafeEqual(scryptSync(clave, bytes(sal), 32, { N: 16384 }), bytes(hash));
}

// Administra fichas en memoria; reiniciar el servidor invalida las sesiones anteriores.
export function crearGestorSesiones(persistencia: RepositorioPersistencia, ahora: () => number = Date.now) {
  const sesiones = new Map<string, SesionCampus>();
  // Emite una ficha aleatoria para una cuenta ya verificada o recién registrada.
  function emitir(usuarioId: number, nombre: string, ficha?: string): { ficha: string; sesion: SesionCampus } {
    const token = ficha ?? Array.from(randomBytes(32), (byte) => byte.toString(16).padStart(2, "0")).join("");
    const sesion = { usuarioId: String(usuarioId), nombre, venceEn: ahora() + duracionSesion };
    sesiones.set(token, sesion);
    return { ficha: token, sesion };
  }
  // Rechaza por igual nombres desconocidos y claves incorrectas.
  function iniciar(nombre: string, clave: string): { ficha: string; sesion: SesionCampus } | null {
    const usuario = persistencia.consultarUsuarioPorNombre(nombre);
    if (usuario === null || !verificarClave(clave, usuario.claveHash)) return null;
    return emitir(usuario.id, usuario.nombreUsuario);
  }
  // Descarta fichas vencidas al consultarlas, también para conexiones ya abiertas.
  function consultar(ficha: string): SesionCampus | null {
    const sesion = sesiones.get(ficha);
    if (sesion === undefined) return null;
    if (ahora() >= sesion.venceEn) { sesiones.delete(ficha); return null; }
    return sesion;
  }
  // Revoca inmediatamente la ficha presentada al cerrar sesión.
  function cerrar(ficha: string): void { sesiones.delete(ficha); }
  return { emitir, iniciar, consultar, cerrar };
}
